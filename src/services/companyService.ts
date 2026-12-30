import { stableRows } from './syncService.ts';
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
  const existing = scoped(items, company);
  if (stableRows(existing, next) === existing) return items;
  const keep = items.filter(item => (item as any).companyId !== company);
  return [...keep, ...next.map(item => {
    if ((item as any).companyId && (item as any).companyId !== company) throw Error('Company mismatch');
    return { ...item, companyId: company };
  })];
}
