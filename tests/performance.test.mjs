import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {changes,stableRows} from '../src/services/syncService.ts';
import {replaceScoped} from '../src/services/companyService.ts';
import {readDirectory} from '../src/services/databaseService.ts';
import {getQueue,prepareSnapshot} from '../src/lib/cloudflareD1.ts';
import {collections} from '../src/lib/companySync.ts';
import createUpdates from '../updateService.cjs';

test('large sync uses linear ID lookups and emits only the changed rows',()=>{
  let reads=0;
  const rows=Array.from({length:10000},(_,i)=>({get id(){reads++; return String(i)}}));
  const next=rows.slice(1);
  next[0]={id:'1',changed:true};
  next.push({id:'new'});
  const diff=changes(rows,next);
  assert.deepEqual(diff.writes,[next[0],next.at(-1)]);
  assert.deepEqual(diff.deletes,[rows[0]]);
  assert.ok(reads<rows.length*6);
});

test('unchanged refresh preserves references and a changed record replaces only its company',()=>{
  const a={id:'1',companyId:'a',tickets:[{status:'Open'}]};
  const b={id:'2',companyId:'b'};
  const before=[a,b];
  assert.equal(stableRows(before,structuredClone(before)),before);
  assert.equal(replaceScoped(before,'a',[structuredClone(a)]),before);
  const changed=structuredClone(a);
  changed.tickets[0].status='Resolved';
  assert.deepEqual(replaceScoped(before,'a',[changed]),[b,changed]);
  assert.deepEqual(replaceScoped(before,'a',[]),[b]);
});

test('one queue read per refresh and zero unchanged index writes across 11 collections',()=>{
  const store=new Map();
  let reads=0,writes=0;
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem(k){if(k==='office-boy-sync-queue') reads++; return store.get(k)??null},
    setItem(k,v){writes++;store.set(k,v)}
  }});
  function refresh(){
    const queue=getQueue();
    return collections.map(name=>prepareSnapshot('a',name,[{id:'1'}],queue)([]));
  }
  refresh();
  assert.equal(writes,11);
  reads=writes=0;
  store.set('office-boy-sync-queue',JSON.stringify([{id:'op',companyId:'a',type:'delete',collection:'tasks',docId:'1'}]));
  assert.deepEqual(refresh()[collections.indexOf('tasks')],[]);
  assert.equal(reads,1);
  assert.equal(writes,0);
});

test('startup directory takes one SQL query and supports older workers',async()=>{
  const db=new DatabaseSync(':memory:');
  db.exec('CREATE TABLE office_boy_data(collection TEXT,data TEXT)');
  const add=db.prepare('INSERT INTO office_boy_data VALUES(?,?)');
  for(const name of ['staff','companies','tasks']) add.run(name,JSON.stringify({id:name}));
  let calls=0;
  const expected=[[{id:'companies'}],[{id:'staff'}]];
  assert.deepEqual(await readDirectory((sql,args)=>{calls++;return db.prepare(sql).all(...args)}),expected);
  assert.equal(calls,1);
  assert.deepEqual(await readDirectory(()=>{throw Error('legacy')},name=>[{id:name}]),expected);
  db.close();
});

test('updater blocks restart and automatic installation when backup fails',()=>{
  const handlers=new Map(), updater=new EventEmitter();
  let installed=0,ok=false,quitting=false;
  updater.checkForUpdatesAndNotify=async()=>{};
  updater.quitAndInstall=()=>installed++;
  const service=createUpdates({app:{isPackaged:true},ipcMain:{handle:(k,v)=>handlers.set(k,v)},
    autoUpdater:updater,getWindow:()=>null,checkpoint:()=>ok,onQuit:()=>quitting=true});
  service.start();
  updater.emit('update-downloaded',{version:'test'});
  handlers.get('install-update')();
  service.beforeQuit();
  assert.equal(updater.autoInstallOnAppQuit,false);
  assert.equal(installed,0);
  assert.equal(quitting,false);
  ok=true;
  handlers.get('install-update')();
  assert.equal(installed,1);
  assert.equal(quitting,true);
});
