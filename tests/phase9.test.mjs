import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {companyModules,moduleLabels} from '../src/lib/companyModules.ts';
import {assignments,financialYear,taskChanges} from '../src/services/taskOperations.ts';
import {importClients} from '../src/services/clientImport.ts';
import {createStore} from '../backup.cjs';

const admin={role:'Admin',name:'Owner',id:'a'};
const checker={role:'Staff',name:'Reviewer',id:'c'};
const task={id:'t',clientId:'client',assignedStaffId:'m',verificationCheckerId:'c',verificationStatus:'Pending',
  title:'Audit',status:'Completed',dueDate:'2028-01-31',progress:100};
test('module defaults are independent, with all 16 company configurations',()=>{
  const keys=Object.keys(moduleLabels);
  for(let mask=0;mask<16;mask++){
    const modules=Object.fromEntries(keys.map((k,i)=>[k,!!(mask&(1<<i))]));
    assert.deepEqual(companyModules({modules}),modules);
    assert.ok(Object.values(companyModules({})).every(Boolean));
  }
  assert.equal(companyModules({modules:{news:false}}).payroll,true);
});
test('year boundary is April 1, invalid dates are excluded',()=>{
  assert.equal(financialYear('2027-03-31'),'2026-27');
  assert.equal(financialYear('2027-04-01'),'2027-28');
  assert.equal(financialYear('2027-02-29'),'');
});
test('recurring work clamps month end without drifting and checklist drafts are independent',()=>{
  const batch=assignments(task,3,'Statement\nStatement\n Ledger ',admin);
  assert.deepEqual(batch.map(t=>t.dueDate),['2028-01-31','2028-02-29','2028-03-31']);
  assert.equal(new Set(batch.map(t=>t.id)).size,3);
  assert.equal(batch[1].status,'Pending');
  assert.equal(batch[1].clientQueries.length,2);
  assert.notEqual(batch[0].clientQueries[0].id,batch[1].clientQueries[0].id);
  assert.ok(batch.every(t=>t.clientQueries.every(q=>q.status==='Draft')));
  assert.throws(()=>assignments(task,13,'',admin));
});
test('independent approval, reassignment and reopening are audited',()=>{
  const approved={...task,verificationStatus:'Completed'};
  const apply=(old,next,user)=>taskChanges([old],[next],[],user).tasks[0];
  assert.throws(()=>apply(task,approved,admin));
  assert.throws(()=>apply(task,{...task,assignedStaffIds:['m','c']},admin));
  assert.throws(()=>apply(task,{...task,verificationCheckerId:undefined},checker));
  const checked=apply(task,approved,checker);
  assert.equal(checked.auditLogs[0].userId,'c');
  assert.equal(checked.verificationStatus,'Completed');
  assert.equal(apply(checked,{...checked,status:'Review'},admin).verificationStatus,'Pending');
  assert.equal(apply(checked,{...checked,verificationCheckerId:'d'},admin).verificationStatus,'Pending');
});
test('deleted tasks and module choices survive backup and company restore without mutating other records',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'office-modules-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  assert.throws(()=>taskChanges([task],[],[],checker));
  const {bin}=taskChanges([task],[],[],admin);
  const data={companies:[{id:'one',modules:{payroll:false,ledger:false}},{id:'two'}],
    companyData:{one:{tasks:[],removedTasks:bin,transactions:[{id:'cash'}]},two:{tasks:[{id:'other'}]}},
    payroll:[{id:'pay',companyId:'one'}]};
  const store=createStore(root);
  store.save(data);
  const copy=fs.readFileSync(store.primary,'utf8');
  store.save({...data,payroll:[]});
  store.restore(copy);
  assert.deepEqual(store.load().data,data);
  const restored=taskChanges([],bin,bin,admin);
  assert.equal(restored.bin.length,0);
  assert.equal(restored.tasks[0].auditLogs.length,2);
  assert.equal(restored.tasks[0].removedAt,undefined);
  assert.throws(()=>store.save({...data,companyData:{two:{tasks:[],removedTasks:[{...bin[0],companyId:'one'}]}}}));
});
test('Excel XML client column mapping and duplicate checks before import',()=>{
  const rows=[['Identity / Registered Name','Legal Type','Tax Identification'],['Test','Firm','GST: SAMPLE | PAN: N/A']];
  const clients=importClients(rows,[]);
  assert.equal(clients[0].gstNumber,'SAMPLE');
  assert.equal(clients[0].panNumber,'');
  assert.throws(()=>importClients(rows,clients));
  assert.throws(()=>importClients([['Name'],['Demo'],['demo']],[]));
  assert.throws(()=>importClients([['Name','Extra'],['Test','oops']],[]));
});

test('module polling changes only the intended company and protects unsent edits',async()=>{
  const {keepPendingModules,updateModules}=await import('../src/lib/companyModules.ts');
  const rows=[{id:'one',name:'North'},{id:'two',name:'South'}];
  const changed=updateModules(rows,'two',{news:false});
  assert.equal(changed[0],rows[0]);
  assert.equal(changed[1].name,'South');
  assert.equal(updateModules(changed,'two',{news:false}),changed);
  assert.equal(updateModules(changed,'unknown',{news:true}),changed);
  const queued=keepPendingModules(changed,[{collection:'companies',type:'upsert',docId:'two',data:{id:'two',modules:{payroll:false},name:'Wrong'}}]);
  assert.deepEqual(queued[1],{id:'two',name:'South',modules:{payroll:false}});
});
