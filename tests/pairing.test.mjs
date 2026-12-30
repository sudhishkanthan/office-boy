import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {generatePairingOtp,publishPairingCode,verifyAndConsumePairing} from '../src/lib/pairingService.ts';

const db=new DatabaseSync(':memory:');
db.exec('CREATE TABLE office_boy_data(id TEXT,collection TEXT,company_id TEXT,data TEXT,updated_at TEXT,PRIMARY KEY(collection,id))');
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:key=>key==='cloudflare-d1-config'?JSON.stringify({workerUrl:'https://local.invalid'}):null
}});
globalThis.fetch=async(url,{body})=>{
  assert.equal(url,'https://local.invalid');
  const {sql,params}=JSON.parse(body);
  return Response.json({result:[{results:db.prepare(sql).all(...params)}]});
};
const email='member@example.invalid';
const meta={companyId:'firm',companyName:'Test firm',company:{adminPin:'sensitive'}};
test('pairing code is scoped, single use and carries no company credentials',async()=>{
  const code=generatePairingOtp();
  assert.match(code,/^\d{4}$/);
  assert.ok(await publishPairingCode(email,code,meta));
  assert.doesNotMatch(db.prepare('SELECT data FROM office_boy_data').get().data,/sensitive/);
  assert.equal((await verifyAndConsumePairing('other@example.invalid',code)).success,false);
  const results=await Promise.all([verifyAndConsumePairing(email,code),verifyAndConsumePairing(email,code)]);
  assert.equal(results.filter(r=>r.success).length,1);
  assert.equal(results.find(r=>r.success).companyId,'firm');
});
test('database expiry and attempt limit apply even with a correct code',async()=>{
  const code=generatePairingOtp();
  const wrong=String((Number(code)+1)%10000).padStart(4,'0');
  await publishPairingCode(email,code,meta);
  for(let i=0;i<5;i++) assert.equal((await verifyAndConsumePairing(email,wrong)).success,false);
  assert.equal((await verifyAndConsumePairing(email,code)).success,false);
  await publishPairingCode(email,code,meta);
  db.exec("UPDATE office_boy_data SET data=json_set(data,'$.expires',unixepoch())");
  assert.equal((await verifyAndConsumePairing(email,code)).success,false);
});
