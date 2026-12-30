import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createStore,decode,slots} from '../backup.cjs';
import {exportWorkspace} from '../src/lib/workspaceBackup.ts';

const admin={id:'owner',role:'Admin',email:'a@example.org'};
const data=(amount=118)=>({
  companies:[{id:'a',ownerEmail:admin.email,adminPin:'hidden',geminiApiKey:'hidden',activationKey:'hidden'},
    {id:'b',ownerEmail:'b@example.org'}],
  activeCompanyId:'a',
  companyData:{a:{clients:[{id:'c',totalBilled:amount}],invoices:[{id:'i',amount}],
    transactions:[{id:'t',amount}],tasks:[{id:'todo'}],documents:[{id:'d'}],workflows:[{id:'w'}]},
    b:{tasks:[{id:'other'}]}},
  staffList:[{id:'s',companyId:'a',password:'hidden',pin:'hidden'},{id:'private',companyId:'b'}],
  attendance:[{id:'punch',companyId:'a'}],reports:[],timesheets:[],
  payroll:[{id:'pay',companyId:'a',netSalary:1000}],usedKeys:['hidden'],
  deadlines:{a:[{id:'gst'}],b:[{id:'other-event'}]}
});
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:key=>key==='rmk_custom_compliance_a'?'[{"id":"gst"}]':'hidden'
}});
function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'ob-recovery-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  let now=Date.parse('2026-12-30T10:00:00Z');
  const clock=()=>new Date(now);
  const store=createStore(root,clock);
  const files=kind=>fs.readdirSync(store.dir).filter(file=>file.startsWith(kind+'-'));
  return {store,root,files,clock,advance:(hours=1)=>{now+=hours*3600000;}};
}
const read=file=>fs.readFileSync(file,'utf8');

test('new profile, first save, restart and exact record totals',t=>{
  const {store,root}=fixture(t);
  assert.equal(store.load().data,null);
  store.save(data());
  assert.deepEqual(createStore(root).load().data,data());
  assert.equal(decode(read(store.primary)).data.companyData.a.transactions[0].amount,118);
});

test('interrupted replacement retains the complete prior primary and cleans temporary files',t=>{
  const {store}=fixture(t);
  store.save(data());
  const before=read(store.primary);
  const rename=fs.renameSync;
  t.mock.method(fs,'renameSync',(from,to)=>{
    if (to===store.primary) throw Error('simulated disk failure');
    return rename(from,to);
  });
  assert.throws(()=>store.save(data(200)),/simulated/);
  assert.equal(read(store.primary),before);
  assert.ok(!fs.readdirSync(path.dirname(store.primary)).some(file=>file.endsWith('.tmp')));
});
test('damaged primary falls back to most recent verified save and quarantines original',t=>{
  const {store,advance,files}=fixture(t);
  store.save(data(1));advance(.01);store.save(data(2));advance(.01);store.save(data(3));
  fs.writeFileSync(store.primary,'{"broken":');
  const result=store.load();
  assert.equal(result.recovered,'previous.json');
  assert.deepEqual(result.data,data(2));
  assert.equal(read(path.join(store.dir,files('damaged')[0])),'{"broken":');
});
test('newer scheduled snapshot wins; checksum failure and missing primary are handled',t=>{
  const {store,advance}=fixture(t);
  store.save(data(1));advance();store.save(data(2));
  const corrupt=JSON.parse(read(store.primary));
  corrupt.data.companyData.a.transactions[0].amount=100000;
  fs.writeFileSync(store.primary,JSON.stringify(corrupt));
  assert.deepEqual(store.load().data,data(2));
  fs.unlinkSync(store.primary);
  assert.deepEqual(store.load().data,data(2));
});
test('all copies damaged stops recovery without overwriting anything',t=>{
  const {store}=fixture(t);store.save(data());
  for (const file of fs.readdirSync(store.dir)) fs.writeFileSync(path.join(store.dir,file),'bad');
  fs.writeFileSync(store.primary,'bad');
  assert.throws(()=>store.load(),/No valid/);
  assert.throws(()=>store.save(data(2)));
  assert.equal(read(store.primary),'bad');
});
test('retention separates hourly, daily, weekly and safety copies; unrelated files survive',t=>{
  const {store,advance,files}=fixture(t);store.save(data());
  const other=path.join(store.dir,'customer.json');
  fs.writeFileSync(other,'keep');
  for(let i=0;i<60;i++){advance(24);store.backup();}
  for(let i=0;i<11;i++){advance(.01);store.backup('update');}
  assert.deepEqual(['hourly','daily','weekly','safety'].map(k=>files(k).length),[48,14,8,10]);
  assert.equal(read(other),'keep');
  assert.equal(slots(new Date('2026-12-27T18:30Z')).weekly,'2026-12-28');
});
test('manual export round trip isolates companies and omits unrelated storage and sign-in fields',async t=>{
  const {store,files}=fixture(t);
  const original=data();
  const raw=await exportWorkspace(original,admin,original.companies);
  assert.doesNotMatch(raw,/hidden|private|other-event|localStorageDump/);
  assert.equal(decode(raw).scope,'companies');
  const newer=data(500);newer.companyData.b.tasks=[{id:'newer-b'}];
  store.save(newer);
  store.restore(raw);
  const restored=store.load().data;
  assert.deepEqual(restored.companyData.a,original.companyData.a);
  assert.deepEqual(restored.companyData.b,newer.companyData.b);
  assert.equal(restored.staffList.find(s=>s.id==='s').pin,'hidden');
  assert.deepEqual(restored.deadlines,original.deadlines);
  const safety=files('safety').find(f=>f.includes('-restore-'));
  assert.deepEqual(decode(read(path.join(store.dir,safety))).data,newer);
  await assert.rejects(exportWorkspace(original,{...admin,role:'Staff'},original.companies));
});
test('invalid restore is rejected before any primary change',async t=>{
  const {store}=fixture(t);
  store.save(data());const before=read(store.primary);
  const raw=await exportWorkspace(data(),admin,data().companies);
  for (const bad of ['{}','{',raw.replace('"amount":118','"amount":222'),JSON.stringify({...data(),staffList:[null]})])
    assert.throws(()=>store.restore(bad));
  assert.equal(read(store.primary),before);
});
test('legacy raw and legacy browser exports recover only the database',t=>{
  const {store,files}=fixture(t);
  fs.writeFileSync(store.primary,JSON.stringify(data()));
  assert.equal(store.load().legacy,true);
  store.save(data(3));
  assert.ok(files('safety').some(f=>f.includes('-upgrade-')));
  store.restore(JSON.stringify({localStorageDump:{'office-boy-data':JSON.stringify(data(4)),token:'never-copy'}}));
  assert.deepEqual(store.load().data,data(4));
  assert.doesNotMatch(read(store.primary),/never-copy/);
});
test('fresh directory can restore a verified full backup with financial records unchanged',t=>{
  const {store}=fixture(t), target=fixture(t).store;
  store.save(data(236.15));store.backup('reset');
  const file=fs.readdirSync(store.dir).find(f=>f.includes('-reset-'));
  target.restore(read(path.join(store.dir,file)));
  assert.deepEqual(target.load().data,data(236.15));
});

test('company restore recovers other companies when the primary is missing',async t=>{
  const {store}=fixture(t);
  const original=data();
  const raw=await exportWorkspace(original,admin,original.companies);
  const local=data(500);
  local.companyData.b.tasks=[{id:'preserved'}];
  store.save(local);
  fs.unlinkSync(store.primary);
  store.restore(raw);
  assert.deepEqual(store.load().data.companyData.b,local.companyData.b);
});
