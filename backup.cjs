'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash,randomUUID} = require('node:crypto');

const name = 'office-boy-data.json';
const format = 'office-boy-backup-v1';
const limits = {hourly:48,daily:14,weekly:8,safety:10};
const fields = ['staffList','attendance','reports','timesheets','payroll'];
const tables = ['clients','tasks','transactions','invoices','documents','workflows','removedTasks'];
const object = value => !!value && typeof value === 'object' && !Array.isArray(value);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function validate(data) {
  if (!object(data) || !Array.isArray(data.companies) || !object(data.companyData))
    throw Error('Missing workspace or company list');
  const list = (rows,key) => {
    if (!Array.isArray(rows) || rows.some(row=>!object(row) || typeof row.id !== 'string' || !row.id))
      throw Error('Invalid records in ' + key);
  };
  list(data.companies,'companies');
  for (const field of fields) if (field in data) list(data[field],field);
  for (const [id,workspace] of Object.entries(data.companyData)) {
    if (!id || !object(workspace) || !tables.some(key=>key in workspace)) throw Error('Invalid company data');
    for (const key of tables) if (key in workspace) list(workspace[key],key);
    if (workspace.removedTasks?.some(row=>typeof row.removedAt!=='string' || !Number.isFinite(Date.parse(row.removedAt)) ||
        (row.companyId && row.companyId!==id))) throw Error('Invalid recycled task');
  }
  if (data.deadlines !== undefined) {
    if (!object(data.deadlines)) throw Error('Invalid deadline map');
    for (const events of Object.values(data.deadlines)) list(events,'deadlines');
  }
  if ('usedKeys' in data && !Array.isArray(data.usedKeys)) throw Error('Invalid registration data');
  return data;
}
function encode(data,clock) {
  validate(data);
  const body = {format,scope:'device',createdAt:clock().toISOString(),data};
  return JSON.stringify({...body,sha256:hash(body)});
}
function decode(raw,legacy=false) {
  const parsed=JSON.parse(raw);
  if (parsed?.format===format) {
    const {sha256,...body}=parsed;
    if (hash(body)!==sha256 || !['device','companies'].includes(body.scope) ||
        !Number.isFinite(Date.parse(body.createdAt))) throw Error('Backup integrity check failed');
    validate(body.data);
    return body;
  }
  if (!legacy || parsed?.format || parsed?.sha256) throw Error('Unsupported or missing backup format');
  // The old export contained all browser storage. Import workspace records only.
  const data = parsed?.localStorageDump ? JSON.parse(parsed.localStorageDump['office-boy-data']) : parsed;
  return {scope:'device',data:validate(data)};
}

function mergeScoped(current,incoming) {
  const ids = new Set(incoming.companies.map(c=>c.id));
  if (!ids.size || Object.keys(incoming.companyData).some(id=>!ids.has(id)) ||
      Object.keys(incoming.deadlines || {}).some(id=>!ids.has(id))) throw Error('Invalid export scope');
  const base=current || {companies:[],companyData:{}};
  const restoreLocalFields = (items,original,keys) => items.map(row=>{
    const prior=original?.find(item=>item.id===row.id && item.companyId===row.companyId);
    const result={...row};
    for (const key of keys) {
      delete result[key];
      if (prior && Object.hasOwn(prior,key)) result[key]=prior[key];
    }
    return result;
  });
  const imported=restoreLocalFields(incoming.companies,base.companies,['adminPin','activationKey','geminiApiKey']);
  const next={...base,companies:[...base.companies.filter(c=>!ids.has(c.id)),...imported],
    companyData:{...base.companyData,...incoming.companyData},deadlines:{...base.deadlines,...incoming.deadlines},
    activeCompanyId:base.activeCompanyId || incoming.activeCompanyId || incoming.companies[0].id};
  for (const id of ids) {
    if (!Object.hasOwn(incoming.companyData,id)) throw Error('Company data missing');
    for (const key of tables) {
      if ((incoming.companyData[id][key]||[]).some(row=>row.companyId && row.companyId!==id))
        throw Error('Mismatched company record');
    }
  }
  for (const key of fields) {
    if (!Array.isArray(incoming[key]) || incoming[key].some(row=>!ids.has(row.companyId))) throw Error('Invalid company scope');
    const rows=key==='staffList' ? restoreLocalFields(incoming[key],base[key],['pin','password']) : incoming[key];
    next[key]=[...(base[key]||[]).filter(row=>!ids.has(row.companyId)),...rows];
  }
  return validate(next);
}

// Synchronous main-process operations serialize writers. No truncation of the
// previous file until the replacement has been flushed, reopened and checked.
function atomic(file,raw,check) {
  const tmp=file+'.'+randomUUID()+'.tmp';
  try {
    const fd=fs.openSync(tmp,'wx',0o600);
    try { fs.writeFileSync(fd,raw,'utf8'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    const reread=fs.readFileSync(tmp,'utf8');
    if (reread!==raw) throw Error('Incomplete disk write');
    check(reread);
    fs.renameSync(tmp,file);
  } finally { fs.rmSync(tmp,{force:true}); }
}
function slots(now) {
  const date=new Date(now.getTime()+330*60000);
  const hour=date.toISOString().slice(0,13);
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  return {hourly:hour,daily:hour.slice(0,10),weekly:date.toISOString().slice(0,10)};
}
function createStore(root,clock=()=>new Date()) {
  const primary=path.join(root,name);
  const dir=path.join(root,'backups');
  const previous=path.join(dir,'previous.json');
  const read=file=>fs.readFileSync(file,'utf8');
  const ensure=()=>fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const managed=/^(hourly|daily|weekly|safety)-[0-9a-zT-]+\.json$/;
  function candidates() {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir,{withFileTypes:true}).filter(entry=>entry.isFile() &&
      (entry.name==='previous.json'||managed.test(entry.name)))
      .map(entry=>path.join(dir,entry.name)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs);
  }
  function prune(kind) {
    const files=candidates().filter(file=>path.basename(file).startsWith(kind+'-')).sort().reverse();
    if (files.length<=limits[kind]) return;
    let good=0;
    for (const file of files) {
      try { decode(read(file)); } catch { continue; }
      if (++good>limits[kind]) fs.unlinkSync(file);
    }
  }
  function snapshot(kind,slot,raw) {
    const file=path.join(dir,kind+'-'+slot+'.json');
    if (fs.existsSync(file)) {
      try { decode(read(file)); return; } catch { fs.renameSync(file,file+'.corrupt-'+randomUUID()); }
    }
    atomic(file,raw,decode);
    prune(kind);
  }
  function backup(reason) {
    if (!fs.existsSync(primary)) return false;
    ensure();
    const raw=read(primary);
    const record=decode(raw,true);
    const safe=record.format ? raw : encode(record.data,clock);
    if (reason) {
      if (!['update','reset','restore','upgrade','delete'].includes(reason)) throw Error('Unknown checkpoint');
      snapshot('safety',clock().getTime()+'-'+reason+'-'+randomUUID(),safe);
    } else {
      for (const [kind,slot] of Object.entries(slots(clock()))) snapshot(kind,slot,safe);
    }
    return true;
  }
  function quarantine() {
    if (fs.existsSync(primary)) fs.renameSync(primary,path.join(dir,'damaged-'+randomUUID()+'.json'));
  }
  function load() {
    ensure();
    let broken=false;
    if (fs.existsSync(primary)) {
      const raw=read(primary);
      try {
        const record=decode(raw,true);
        return {data:record.data,legacy:!record.format};
      } catch { broken=true; }
    }
    const files=candidates();
    // A scheduled snapshot can be newer than the previous save.
    let newest;
    for (const file of files) {
      let record;
      try { record=decode(read(file)); } catch { continue; }
      if (record.scope==='device' && (!newest || record.createdAt>newest.record.createdAt))
        newest={file,record};
    }
    if (newest) {
      quarantine();
      atomic(primary,encode(newest.record.data,clock),decode);
      return {data:newest.record.data,recovered:path.basename(newest.file)};
    }
    if (broken || files.length) throw Error('No valid local snapshot. Restore a verified backup before continuing.');
    return {data:null};
  }
  let scheduledHour;
  function save(data) {
    ensure();
    const raw=encode(data,clock);
    if (fs.existsSync(primary)) {
      const old=read(primary);
      const record=decode(old,true);
      if (record.format && JSON.stringify(record.data)===JSON.stringify(data)) {
        schedule();
        return;
      }
      if (!record.format) backup('upgrade');
      atomic(previous,record.format ? old : encode(record.data,clock),decode);
    }
    atomic(primary,raw,decode);
    schedule();
  }
  function schedule() {
    const hour=slots(clock()).hourly;
    if (scheduledHour!==hour) { backup(); scheduledHour=hour; }
  }
  function restore(raw) {
    const source=decode(raw,true);
    ensure();
    let current;
    if (source.scope==='companies') {
      // Recover other companies before replacing the selected records.
      current=load().data;
    } else if (fs.existsSync(primary)) {
      const old=read(primary);
      try { current=decode(old,true).data; }
      catch { /* A full restore can quarantine an unreadable database. */ }
    }
    const next=source.scope==='companies' ? mergeScoped(current,source.data) : source.data;
    const encoded=encode(next,clock);
    decode(encoded);
    if (current) {
      backup('restore');
      atomic(previous,encode(current,clock),decode);
    } else quarantine();
    atomic(primary,encoded,decode);
    return next;
  }
  return {primary,dir,load,save,backup,restore};
}
module.exports={createStore,decode,slots,mergeScoped};
