import { executeD1Query, getD1Config } from './cloudflareD1.ts';

export const collections = ['clients','tasks','invoices','transactions','documents','workflows',
  'staff','attendance','reports','timesheets','payroll'] as const;

type Row = { collection: string; id: string; updated_at: string | null; data?: any };
type Cache = Map<string, Row>;
const key = (row: Row) => JSON.stringify([row.collection, row.id]);
const indexSize = 500;
const batchSize = 80;

export function mayOpen(user: {role: string; companyId?: string; email?: string; isSuperAdmin?: boolean} | null,
  company?: {id: string; ownerEmail?: string; invitedEmails?: string[]}) {
  if (!user || !company?.id) return false;
  if (user.role !== 'Admin') return user.companyId === company.id;
  const email = user.email?.trim().toLowerCase();
  if (company.ownerEmail) return !!email && company.ownerEmail.toLowerCase() === email;
  return user.companyId === company.id || (!user.companyId && !email);
}

export function scoped<T>(items: T[], company: string): T[] {
  if (!company) return [];
  return items.filter(item => (item as any).companyId === company);
}

export function replaceScoped<T>(items: T[], company: string, next: T[]): T[] {
  if (!company) return items;
  const keep = items.filter(item => (item as any).companyId !== company);
  return [...keep, ...next.map(item => {
    if ((item as any).companyId && (item as any).companyId !== company) throw Error('Company mismatch');
    return { ...item, companyId: company };
  })];
}

// Compare the complete ID/version index so physical deletes and late writes
// are detected even when client clocks differ. Publish only complete reads.
export function createCompanyReader() {
  const caches = new Map<string, Cache>();
  const flights = new Map<string, Promise<any[][]>>();
  async function read(company: string, scope: string, force: boolean) {
    const old = force ? undefined : caches.get(scope);
    const next: Cache = new Map();
    const changed: Row[] = [];
    let cursor: string[] = [];
    for (;;) {
      const rows: Row[] = await executeD1Query(
        `SELECT collection,id,updated_at FROM office_boy_data
          WHERE company_id=? AND collection IN (SELECT value FROM json_each(?))
          ${cursor.length ? 'AND (collection,id) > (?,?)' : ''}
          ORDER BY collection,id LIMIT ${indexSize}`, [company, JSON.stringify(collections), ...cursor]);
      for (const row of rows) {
        if (!row.id || next.has(key(row))) throw Error('Invalid company index');
        const cached = old?.get(key(row));
        if (cached && row.updated_at && cached.updated_at === row.updated_at) next.set(key(row),cached);
        else {
          next.set(key(row), row);
          changed.push(row);
        }
      }
      if (rows.length < indexSize) break;
      const last = rows[rows.length - 1];
      cursor = [last.collection,last.id];
    }
    for (let i=0; i<changed.length; i+=batchSize) {
      const batch = changed.slice(i,i+batchSize);
      const rows: Row[] = await executeD1Query(
        `SELECT collection,id,updated_at,data FROM office_boy_data WHERE company_id=?
          AND (collection,id) IN (SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]') FROM json_each(?))`,
        [company, JSON.stringify(batch.map(row => [row.collection,row.id]))]);
      const expected = new Set(batch.map(key));
      for (const row of rows) {
        if (!expected.delete(key(row)) || next.get(key(row))?.updated_at !== row.updated_at)
          throw Error('Company records changed during refresh');
        const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
        if (!data || (data.id && data.id !== row.id) || (data.companyId && data.companyId !== company))
          throw Error('Company record mismatch');
        next.set(key(row), {...row, data: {...data,id:row.id,companyId:company}});
      }
      if (expected.size) throw Error('Incomplete company refresh');
    }
    caches.delete(scope);
    caches.set(scope,next);
    if (caches.size > 3) caches.delete(caches.keys().next().value!);
    const result = collections.map(() => [] as any[]);
    for (const row of next.values()) result[collections.indexOf(row.collection as typeof collections[number])].push(row.data);
    return result;
  }
  return (company: string, force = false) => {
    const config = getD1Config();
    if (!company || !config) throw Error('Company or database missing');
    const scope = JSON.stringify([config.workerUrl,config.accountId,config.databaseId,company]);
    const pending = flights.get(scope);
    if (pending) return pending;
    const request = read(company,scope,force).finally(() => flights.delete(scope));
    flights.set(scope,request);
    return request;
  };
}
