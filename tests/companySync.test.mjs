import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {createCompanyReader, mayOpen, scoped, replaceScoped} from '../src/lib/companySync.ts';
import {saveDoc, deleteDoc, requireSynced, getQueue, saveQueue} from '../src/lib/cloudflareD1.ts';

const storage = new Map([['cloudflare-d1-config',JSON.stringify({workerUrl:'https://local.invalid'})]]);
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:k=>storage.get(k)??null, setItem:(k,v)=>storage.set(k,v)
}});
const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE office_boy_data(id TEXT,collection TEXT,company_id TEXT,data TEXT,updated_at TEXT,PRIMARY KEY(collection,id))');
const add = db.prepare("INSERT INTO office_boy_data VALUES(?, 'tasks', ?, ?, '2025-01-01')");
let calls=0, payloads=0, failAt=0;
globalThis.fetch = async (_, {body}) => {
  const {sql, params} = JSON.parse(body);
  if (++calls === failAt) throw Error('interrupted');
  const results = db.prepare(sql).all(...params);
  if (sql.includes('updated_at,data FROM')) payloads+=results.length;
  return Response.json({result:[{results}]});
};

test('scoped edits and empty snapshots preserve other companies',()=>{
  const a={id:'same',companyId:'a'}, b={id:'same',companyId:'b'};
  assert.deepEqual(scoped([a,b],'b'),[b]);
  assert.deepEqual(replaceScoped([a,b],'a',[]),[b]);
  assert.throws(()=>replaceScoped([a,b],'a',[b]));
  assert.deepEqual(scoped([a,b],''),[]);
});

test('switch permissions for staff, team leads and owners',()=>{
  const company={id:'b',ownerEmail:'Owner@local.invalid'};
  for (const role of ['Staff','Team Lead']) {
    assert.equal(mayOpen({role,companyId:'a'},company),false);
    assert.equal(mayOpen({role,companyId:'b'},company),true);
  }
  assert.equal(mayOpen({role:'Admin',email:'owner@local.invalid'},company),true);
  assert.equal(mayOpen({role:'Admin',email:'other@local.invalid'},company),false);
  assert.equal(mayOpen(null,company),false);
});

test('unchanged poll, one edit, deletion, independent cache and overlapping reads',async()=>{
  add.run('a1','a','{"id":"a1"}');
  add.run('b1','b','{"id":"b1"}');
  const read=createCompanyReader();
  assert.equal((await read('a'))[1].length,1);
  assert.equal((await read('b'))[1][0].id,'b1');
  calls=payloads=0;
  await Promise.all([read('a'),read('a')]);
  assert.deepEqual([calls,payloads],[1,0]);
  db.exec("UPDATE office_boy_data SET data='{\"id\":\"a1\",\"edit\":1}', updated_at='2026-02-01' WHERE id='a1'");
  calls=payloads=0;
  assert.equal((await read('a'))[1][0].edit,1);
  assert.deepEqual([calls,payloads],[2,1]);
  db.exec("DELETE FROM office_boy_data WHERE company_id='a'");
  assert.deepEqual((await read('a'))[1],[]);
  assert.equal((await read('b'))[1].length,1);
});

test('pagination handles interruption and does not publish partial results',async()=>{
  for(let i=0;i<1001;i++) add.run('row'+i,'large',JSON.stringify({id:'row'+i}));
  const read=createCompanyReader();
  failAt=calls+5;
  await assert.rejects(read('large'),/interrupted/);
  payloads=calls=failAt=0;
  assert.equal((await read('large'))[1].length,1001);
  assert.deepEqual([calls,payloads],[16,1001]);
  calls=payloads=0;
  await read('large');
  assert.deepEqual([calls,payloads],[3,0]);
});

test('cross-company writes and deletes cannot overwrite an existing ID',async()=>{
  await saveDoc('tasks','b1',{id:'b1'},'a');
  await assert.rejects(requireSynced());
  await deleteDoc('tasks','b1','a');
  await assert.rejects(requireSynced());
  assert.equal(getQueue().length,1);
  assert.equal(db.prepare("SELECT company_id FROM office_boy_data WHERE id='b1'").get().company_id,'b');
  saveQueue([]);
});

test('cached flags and invitations do not grant company ownership',()=>{
  const other={id:'other',ownerEmail:'elsewhere@example.org',invitedEmails:['me@example.org']};
  assert.equal(mayOpen({role:'Admin',isSuperAdmin:true,email:'me@example.org'},other),false);
});

test('pending saves for matching IDs remain independent by company',async()=>{
  Object.defineProperty(navigator,'onLine',{value:false,configurable:true});
  await saveDoc('tasks','same',{id:'same'},'a');
  await saveDoc('tasks','same',{id:'same'},'b');
  assert.deepEqual(getQueue().map(op=>op.companyId),['a','b']);
  saveQueue([]);
  delete navigator.onLine;
});
