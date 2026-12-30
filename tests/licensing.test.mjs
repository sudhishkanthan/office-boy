// Bundle the actual services with isolated adapters. No live credentials, sends or payments.
import {build} from 'esbuild';
import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {issue,verify,reviewer,administrator,graceMs} from '../src/services/licensing/policy.ts';
import {LICENSING_CONFIG as config} from '../src/services/licensing/config.ts';

const admin=config.superAdmins[0];
const store=new Map(), browser=new Map(), events=[];
let failure,interrupt;
const doc=(parent,id,key)=>key ? id+'/'+key : parent+'/'+crypto.randomUUID();
const snapshot=(db,ref)=>({ref,id:ref.split('/')[1],data:()=>structuredClone(db.get(ref)),exists:()=>db.has(ref)});
const mocks={
  db:{},auth:{currentUser:{email:admin,emailVerified:true}},
  collection:(_,name)=>name,doc,deleteField:()=>null,where:(_,op,id)=>id,
  query:(name,id)=>({name,id}),
  getDocsFromServer:async ({name,id})=>({docs:[...store.keys()].filter(k=>k.startsWith(name+'/')&&store.get(k).userUid===id).map(k=>snapshot(store,k))}),
  getDocFromServer:async ref=>{
    if(failure) throw {code:failure};
    return snapshot(store,ref);
  },
  runTransaction:async (_,fn)=>{
    if(failure) throw {code:failure};
    const staged=structuredClone(store);
    const result=await fn({
      get:async ref=>snapshot(staged,ref),
      set:(ref,value)=>{assert.ok(!Object.values(value).includes(undefined));staged.set(ref,value)},
      update:(ref,patch)=>staged.set(ref,{...staged.get(ref),...patch}),
      delete:ref=>staged.delete(ref)
    });
    if(interrupt) throw Error('commit interrupted');
    store.clear();
    for(const [k,v] of staged) store.set(k,v);
    return result;
  },
  emailService:new Proxy({},{get:(_,name)=>async()=>events.push(name)})
};
globalThis.licenseMocks=mocks;
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:k=>browser.get(k)??null,setItem:(k,v)=>browser.set(k,v),removeItem:k=>browser.delete(k)
}});
const bundle=await build({stdin:{resolveDir:process.cwd()+'/src/services/licensing',
  contents:"export * from './adminService';export * from './paymentService';export * from './licenseService';"},
  bundle:true,write:false,format:'esm',platform:'node',plugins:[{name:'fake-io',setup(b){
    b.onResolve({filter:/^(firebase\/firestore|\.\.\/\.\.\/lib\/firebase|\.\/emailService)$/},()=>({path:'io',namespace:'fake'}));
    b.onLoad({filter:/.*/,namespace:'fake'},()=>({contents:'export const {'+Object.keys(mocks).join(',')+'}=globalThis.licenseMocks;'}));
  }}]});
const {licenseService:lic,paymentService:pay,adminService:admins}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const email='buyer@example.org', uid='user-1';
const check=()=>lic.check(uid,email,'Buyer');
const submit=(ref='abc123',plan='yearly',amount=10)=>pay.submitPaymentRequest(uid,email,'Buyer',plan,amount,ref);
const approve=async()=>{const id=await submit();await admins.approvePayment(id,admin);return id};
beforeEach(async()=>{
  events.length=0; failure=undefined; interrupt=false;store.clear();browser.clear();
  mocks.auth.currentUser.emailVerified=true;await check();
});

test('approval commits the linked profile, payment, key and history once',async()=>{
  const id=await approve();
  const info=await check();
  assert.equal(info.licenseStatus,'Active');
  assert.match(info.licenseKey,/^OBSS(-[A-Z0-9]{4}){4}$/);
  assert.equal(store.get('payment_requests/'+id).licenseKey,info.licenseKey);
  assert.equal(store.get('license_events/'+id).status,'Approved');
  await assert.rejects(admins.approvePayment(id,admin));
  await assert.rejects(submit('ABC123'));
  assert.equal(events.length,2);
  assert.ok((await lic.validateLicense(info.licenseKey,email,uid)).isValid);
  assert.equal((await lic.validateLicense('wrong',email,uid)).isValid,false);
});

test('failed submission is never reported successful; duplicate and invalid amounts refused',async()=>{
  failure='unavailable'; await assert.rejects(submit()); failure=null;
  await assert.rejects(submit('abc123','yearly',0));
  assert.equal(events.length,0);
  await submit();await assert.rejects(submit('xyz123'));
});

test('failed commit rolls back all approval writes and sends no approval notification',async()=>{
  const id=await submit();interrupt=true;
  await assert.rejects(admins.approvePayment(id,admin));
  assert.equal(store.get('payment_requests/'+id).status,'Awaiting Approval');
  assert.equal(events.length,1);assert.equal(store.size,2);
});

test('only a verified configured reviewer can decide a payment',async()=>{
  const id=await submit();
  await assert.rejects(admins.approvePayment(id,'prefix'+admin));
  mocks.auth.currentUser.emailVerified=false;
  await assert.rejects(admins.approvePayment(id,admin));
  assert.equal(administrator('prefix'+admin),false);
  assert.equal(reviewer('contest@example.org'),false);
});

test('renewal preserves remaining days, retires old key and respects expiry boundary',async()=>{
  await approve();const old=await check();
  await admins.approvePayment(await submit('renew01'),admin);
  const info=await check(), key=store.get('licenses/'+info.licenseKey);
  assert.equal(store.get('licenses/'+old.licenseKey).status,'Revoked');
  assert.equal(Date.parse(info.expiryDate)-Date.parse(old.expiryDate),365*86400000);
  assert.equal(verify(info,key,uid,email,Date.parse(info.expiryDate)).licenseStatus,'Expired');
  assert.equal(verify(info,key,'other',email).licenseStatus,'Unlicensed');
  assert.equal(verify(info,key,uid,'other@example.org').licenseStatus,'Unlicensed');
});

test('rejection leaves an existing plan intact; lifetime upgrade clears expiry',async()=>{
  await approve();
  await admins.rejectPayment(await submit('renew02'),'Reference not found',admin);
  assert.equal((await check()).licenseStatus,'Active');
  await admins.approvePayment(await submit('life123','lifetime',20),admin);
  const info=await check();
  assert.equal(info.licenseStatus,'Active');assert.ok(!info.expiryDate);
  await assert.rejects(submit('again01'));
});

test('network grace is bounded and old status flags cannot grant access',async()=>{
  browser.set('license_status_'+uid,'Active'); failure='unavailable';
  assert.equal((await check()).licenseStatus,'Unlicensed');
  failure=null;await approve();await check();failure='unavailable';
  assert.equal((await check()).licenseStatus,'Active');
  const k='office-boy-verified-v1:'+uid, entry=JSON.parse(browser.get(k));
  browser.set(k,JSON.stringify({...entry,at:Date.now()-graceMs}));
  assert.equal((await check()).licenseStatus,'Unlicensed');
});

test('confirmed revocation and permission denial invalidate cached access',async()=>{
  await approve();const info=await check();const key=store.get('licenses/'+info.licenseKey);
  key.status='Revoked'; assert.equal((await check()).licenseStatus,'Unlicensed');
  failure='unavailable';assert.equal((await check()).licenseStatus,'Unlicensed');
  failure=null;key.status='Active';await check();failure='permission-denied';
  assert.equal((await check()).licenseStatus,'Unlicensed');
  failure='unavailable';assert.equal((await check()).licenseStatus,'Unlicensed');
});

test('account deletion revokes linked licences',async()=>{
  await approve();const info=await check();await admins.deleteUserAndLicense(uid);
  assert.equal(store.has('users/'+uid),false);
  assert.equal(store.get('licenses/'+info.licenseKey).status,'Revoked');
  assert.equal((await check()).licenseStatus,'Unlicensed');
});

test('optional receipt stays with the pending request, invalid external references fail',async()=>{
  await assert.rejects(pay.submitPaymentRequest(uid,email,'Buyer','yearly',10,'123456','https://invalid.example/'));
  const data='data:image/jpeg;base64,/9j/2Q==';
  const id=await pay.submitPaymentRequest(uid,email,'Buyer','yearly',10,'123456',data);
  assert.equal(store.get('payment_requests/'+id).screenshotUrl,data);
});

test('offline grace stops at yearly expiry and refuses invalid dates',async()=>{
  await approve();const info=await check();
  const key=store.get('licenses/'+info.licenseKey);
  const end=new Date(Date.now()-1000).toISOString();
  const cache='office-boy-verified-v1:'+uid;
  browser.set(cache,JSON.stringify({at:Date.now()-2000,info:{...info,expiryDate:end},license:{...key,expiryDate:end}}));
  failure='unavailable';assert.equal((await check()).licenseStatus,'Expired');
  assert.equal(verify(info,{...key,expiryDate:'invalid'},uid,email).licenseStatus,'Unlicensed');
});
