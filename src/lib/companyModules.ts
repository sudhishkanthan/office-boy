import type {Company} from '../types/task';

export const moduleLabels = {
  mayoori:'Mayoori Chat', news:'Industry News', ledger:'Ledger', payroll:'Payroll'
} as const;
export type ModuleKey = keyof typeof moduleLabels;
export function companyModules(company?: Pick<Company,'modules'>){
  const saved=company?.modules;
  return {
    mayoori:saved?.mayoori!==false, news:saved?.news!==false,
    ledger:saved?.ledger!==false, payroll:saved?.payroll!==false
  };
}

// A refresh must not reset a local choice that is waiting to be uploaded.
export function keepPendingModules(rows:Company[],queue:{collection:string;docId:string;type:string;data?:any}[]){
  const pending=new Map(queue.filter(op=>op.collection==='companies' && op.type==='upsert' &&
    op.data?.id===op.docId && op.data?.modules).map(op=>[op.docId,op.data.modules]));
  return rows.map(c=>pending.has(c.id)?{...c,modules:pending.get(c.id)}:c);
}

export function updateModules(rows:Company[],id:string,settings:Company['modules']){
  const index=rows.findIndex(c=>c.id===id);
  if(index<0 || !settings || !Object.values(settings).every(value=>typeof value==='boolean')) return rows;
  const previous=companyModules(rows[index]);
  const next=companyModules({modules:settings});
  if(Object.keys(moduleLabels).every(k=>previous[k as ModuleKey]===next[k as ModuleKey])) return rows;
  const copy=rows.slice();
  copy[index]={...rows[index],modules:settings};
  return copy;
}
