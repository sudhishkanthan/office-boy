// node --test tests/sync.test.mjs (Node 24). No real D1 calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';

const storage = new Map([['cloudflare-d1-config', JSON.stringify({workerUrl:'https://local.invalid'})]]);
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value)
}});
let online = false;
Object.defineProperty(navigator, 'onLine', { get: () => online });
const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE office_boy_data(id TEXT, collection TEXT, company_id TEXT, data TEXT, updated_at TEXT, PRIMARY KEY(collection,id))');
let beforeWrite;
globalThis.fetch = async (_, {body}) => {
  const {sql, params} = JSON.parse(body);
  if (!sql.startsWith('SELECT')) await beforeWrite?.(params);
  const results = db.prepare(sql).all(...params);
  return Response.json({result:[{success:true, results}]});
};
const load = () => import('../src/lib/cloudflareD1.ts?instance=' + Math.random());
let api = await load();
const put = (id, value) => api.saveDoc('tasks', id, {id, value}, 'one');
const read = id => api.fetchDoc('tasks', id);
const remove = id => api.deleteDoc('tasks', id, 'one');

test('100 offline records, edits, deletes and recreation survive restart', async () => {
  for (let i=0; i<100; i++) await put(String(i), i);
  await remove('2');
  await put('2', 'recreated');
  await put('8', 'edited');
  api = await load();
  assert.equal(api.getQueue().length,100);
  online = true;
  await api.requireSynced();
  assert.equal((await api.fetchDocs('tasks','one')).length,100);
  assert.equal((await read('2')).value, 'recreated');
  assert.equal((await read('8')).value, 'edited');
  online = false;
  for (let i=0; i<100; i++) await remove(String(i));
  api = await load();
  online = true;
  await api.requireSynced();
  assert.deepEqual(await api.fetchDocs('tasks','one'), []);
});

test('acknowledgement preserves new documents and same-document edits', async () => {
  beforeWrite = async () => {
    beforeWrite = null;
    await put('B',2);
    await put('A',3);
  };
  await put('A',1);
  await api.requireSynced();
  assert.equal((await read('A')).value,3);
  assert.equal((await read('B')).value,2);
});

test('persistent errors survive retries without blocking unrelated records', async () => {
  beforeWrite = ([id]) => { if (id === 'bad') throw Error('413'); };
  await put('bad','x'.repeat(400001));
  await put('ok',1);
  for (let i=0;i<4;i++) await assert.rejects(api.requireSynced(), /Pending/);
  assert.equal((await read('ok')).value,1);
  assert.ok(api.getQueue()[0].failures.length >= 4);
  beforeWrite = null;
  await api.requireSynced();
});

test('pending edits, pending deletes, remote removal and unuploaded data', async () => {
  online = false;
  const remote = [{id:'A',value:1},{id:'B'},{id:'C'}];
  await put('A',5);
  await remove('B');
  const first = api.prepareSnapshot('one','tasks',remote)([{id:'legacy'}]);
  assert.deepEqual(first,[{id:'A',value:5},{id:'C'},{id:'legacy'}]);
  assert.deepEqual(api.prepareSnapshot('one','tasks',[])(first),[{id:'A',value:5},{id:'legacy'}]);
  online = true;
  await api.requireSynced();
});

test('newer server versions survive stale edits and deletes', async () => {
  db.exec("UPDATE office_boy_data SET updated_at='2099-01-01T00:00:00.000Z' WHERE id='A'");
  await put('A',6);
  await assert.rejects(api.requireSynced());
  await remove('A');
  await assert.rejects(api.requireSynced());
  assert.equal((await read('A')).value,5);
  await api.resolvePending(api.getQueue()[0],'cloud');
});

test('corrupt storage is not silently cleared', async () => {
  storage.set('office-boy-sync-queue','{');
  assert.throws(api.getQueue);
  assert.equal(storage.get('office-boy-sync-queue'),'{');
});

test('cloud edit after review leaves pending operation intact',async()=>{
  const op={id:'review',collection:'tasks',docId:'review',companyId:'one',type:'upsert',timestamp:1,data:{id:'review'}};
  api.saveQueue([op]);
  db.prepare("INSERT INTO office_boy_data VALUES(?, 'tasks', 'one', ?, 'v1')").run('review','{"id":"review","status":"Updated"}');
  await assert.rejects(api.resolvePending(op,'cloud',{id:'review',status:'Earlier'}),/Cloud record changed/);
  assert.equal(api.getQueue()[0].id,'review');
  await api.resolvePending(op,'cloud',{id:'review',status:'Updated'});
  assert.equal(api.getQueue().length,0);
});
