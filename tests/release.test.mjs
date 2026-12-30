// Node 24. All network requests terminate at the in-memory SQL fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {AsyncLocalStorage} from 'node:async_hooks';
import {DatabaseSync} from 'node:sqlite';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createStore,decode} from '../backup.cjs';
import {createCompanyReader} from '../src/lib/companySync.ts';

const device = new AsyncLocalStorage();
let sequence=0;
const profile = () => ({id:sequence++,online:false, data:new Map([
  ['cloudflare-d1-config',JSON.stringify({workerUrl:'https://local.invalid'})]
])});
const home=profile();
const current=()=>device.getStore() ?? home;
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:k=>current().data.get(k)??null, setItem:(k,v)=>current().data.set(k,v)
}});
Object.defineProperty(navigator,'onLine',{get:()=>current().online});
// Independent computers do not share one browser lock manager.
const locks=navigator.locks;
if (locks) Object.defineProperty(navigator,'locks',{value:{
  request(name,work) {
    const owner=current();
    return locks.request(owner.id+'-'+name,()=>device.run(owner,work));
  }
}});
function database(t) {
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('CREATE TABLE office_boy_data(id TEXT,collection TEXT,company_id TEXT,data TEXT,updated_at TEXT,PRIMARY KEY(collection,id))');
  globalThis.fetch=async (url,{body})=>{
    assert.equal(url,'https://local.invalid');
    const {sql,params}=JSON.parse(body);
    await new Promise(resolve=>setImmediate(resolve));
    const results=db.prepare(sql).all(...params);
    return Response.json({result:[{success:true,results}]});
  };
  return db;
}
function temp(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'office-release-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  return root;
}
const workspace=()=>({companies:[{id:'a'},{id:'b'}],activeCompanyId:'a',
  companyData:{a:{clients:[],tasks:[]},b:{tasks:[{id:'private'}]}},
  attendance:[],staffList:[],payroll:[],reports:[],timesheets:[],usedKeys:[]});

test('10 isolated queues reconnect concurrently after offline edits and a module restart',async t=>{
  const db=database(t);
  const profiles=Array.from({length:10},profile);
  await Promise.all(profiles.map((p,i)=>device.run(p,async()=>{
    const api=await import('../src/lib/cloudflareD1.ts?writer='+i);
    for(let j=0;j<10;j++){
      const id=i+'-'+j;
      await api.saveDoc('tasks',id,{id,owner:i},'a');
    }
    assert.equal(api.getQueue().length,10);
  })));
  assert.equal(db.prepare('SELECT count(*) n FROM office_boy_data').get().n,0);
  await Promise.all(profiles.map((p,i)=>device.run(p,async()=>{
    const api=await import('../src/lib/cloudflareD1.ts?restart='+i);
    assert.ok(api.getQueue().every(op=>op.docId.startsWith(i+'-')));
    p.online=true;
    await api.requireSynced();
    assert.equal(api.getQueue().length,0);
  })));
  const readers=profiles.map(()=>createCompanyReader());
  await Promise.all(profiles.map((p,i)=>device.run(p,async()=>{
    const tasks=(await readers[i]('a'))[1];
    assert.equal(tasks.length,100);
    assert.equal(new Set(tasks.map(row=>row.id)).size,100);
    assert.ok(tasks.every(row=>row.id.startsWith(row.owner+'-')));
  })));
});

test('5,000 clients and 10,000 tasks survive pagination, company switch, legacy upgrade and full restore',async t=>{
  const db=database(t);
  const add=db.prepare("INSERT INTO office_boy_data VALUES(?,?,?,?,'v1')");
  const data=workspace();
  for(const [name,count] of [['clients',5000],['tasks',10000]]){
    for(let i=0;i<count;i++){
      const id=name+i;
      const record={id,companyId:'a',clientId:'clients'+(i%5000),name:'Fixture '+i};
      add.run(id,name,'a',JSON.stringify(record));
    }
  }
  add.run('private','tasks','b','{"id":"private"}');
  const read=createCompanyReader();
  home.online=true;
  const [clients,tasks]=await read('a');
  assert.equal(clients.length,5000);
  assert.equal(tasks.length,10000);
  const ids=new Set(clients.map(row=>row.id));
  assert.ok(tasks.every(row=>ids.has(row.clientId)));
  assert.deepEqual((await read('b'))[1].map(row=>row.id),['private']);
  assert.deepEqual((await read('a'))[1],tasks);
  data.companyData.a={clients,tasks};
  const store=createStore(temp(t));
  fs.writeFileSync(store.primary,JSON.stringify(data));
  assert.ok(store.load().legacy);
  store.save(data);
  const file=fs.readdirSync(store.dir).find(f=>f.includes('-upgrade-'));
  const target=createStore(temp(t));
  target.restore(fs.readFileSync(path.join(store.dir,file),'utf8'));
  assert.deepEqual(target.load().data,data);
  assert.deepEqual(store.load().data,data);
});

test('abrupt process exit just before primary replacement keeps committed data',t=>{
  const root=temp(t),store=createStore(root),data=workspace();
  store.save(data);
  const child=spawnSync(process.execPath,['--input-type=commonjs','-e',`
    const fs=require('node:fs'), store=require('./backup.cjs').createStore(process.argv[1]);
    const old=fs.renameSync;
    fs.renameSync=(from,to)=>{if(to===store.primary)process.exit(71);return old(from,to)};
    const next=store.load().data;
    next.companyData.a.tasks.push({id:'unfinished'});
    store.save(next);
  `,root],{encoding:'utf8'});
  assert.equal(child.status,71,child.stderr);
  assert.deepEqual(createStore(root).load().data,data);
});

test('12 simulated hourly changes across Indian midnight and weekly rollover',t=>{
  let now=Date.parse('2026-12-27T13:00:00Z');
  const store=createStore(temp(t),()=>new Date(now));
  const data=workspace();
  for(let hour=0;hour<12;hour++){
    data.companyData.a.tasks.push({id:String(hour)});
    store.save(data);
    now+=3600000;
  }
  for(const [kind,count] of [['hourly',12],['daily',2],['weekly',2]]){
    const files=fs.readdirSync(store.dir).filter(f=>f.startsWith(kind+'-')).sort();
    assert.equal(files.length,count);
    files.forEach((file,i)=>{
      const saved=decode(fs.readFileSync(path.join(store.dir,file),'utf8')).data;
      if(kind==='hourly') assert.equal(saved.companyData.a.tasks.length,i+1);
    });
  }
});
