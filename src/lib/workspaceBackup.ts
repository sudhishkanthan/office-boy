import type {Company, User} from '../types/task';
import {mayOpen} from './companySync.ts';

export const deadlinePrefix = 'rmk_custom_compliance_';
export function readDeadlines(companies: Company[]) {
  return Object.fromEntries(companies.map(({id}) => {
    const events = JSON.parse(localStorage.getItem(deadlinePrefix+id) ?? '[]');
    if (!Array.isArray(events)) throw Error('Invalid local deadlines');
    return [id,events];
  }));
}

// Manual exports are scoped independently of the device-wide recovery copy.
export async function exportWorkspace(source: any, user: User, companies: Company[]) {
  if (user.role !== 'Admin') throw Error('Only an administrator can export a workspace.');
  const ids = new Set(companies.filter(company=>mayOpen(user,company)).map(company=>company.id));
  if (!ids.size || !Array.isArray(source?.companies) || !source?.companyData)
    throw Error('No accessible workspace to export.');
  const allowed = source.companies.filter((company: Company)=>ids.has(company.id) && mayOpen(user,company));
  if (allowed.length !== ids.size) throw Error('Company records changed. Refresh before exporting.');
  const data: any = {
    companies:allowed.map(({adminPin,activationKey,geminiApiKey,...company}:any)=>company),
    activeCompanyId:ids.has(source.activeCompanyId) ? source.activeCompanyId : allowed[0].id,
    deadlines:readDeadlines(allowed),
    companyData:Object.fromEntries(allowed.map((company:Company)=>[company.id,
      source.companyData[company.id] ?? {clients:[],tasks:[],invoices:[],transactions:[],documents:[],workflows:[]}]))
  };
  for (const field of ['staffList','attendance','reports','timesheets','payroll']) {
    data[field]=(source[field] || []).filter((record:any)=>ids.has(record.companyId));
  }
  data.staffList=data.staffList.map(({pin,password,...row}:any)=>row);
  // Keep workspace data only. Never copy the browser's login, licence or sync stores.
  const body = {format:'office-boy-backup-v1',scope:'companies',createdAt:new Date().toISOString(),data};
  const bytes = new TextEncoder().encode(JSON.stringify(body));
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const sha256 = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  return JSON.stringify({...body,sha256});
}
