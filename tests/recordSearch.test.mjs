import test from 'node:test';
import assert from 'node:assert/strict';
import {searchScope,headerResults} from '../src/lib/recordSearch.ts';

const clients=[{id:'a',name:'Alpha',gstNumber:'XYZ'}];
const invoices=[{id:'i',invoiceNumber:'OB-100',amount:499}];
const staff=[{id:'s',name:'Sam'}];
const tasks=[{assignedStaffId:'s'},{assignedStaffIds:['s']},{verificationCheckerId:'s'},
  {tickets:[{assignedTo:'s'}]},{assignedStaffId:'other'}].map((data,i)=>({...data,id:String(i),title:'Return'}));
const scope=user=>searchScope(user,clients,tasks,invoices,staff);

test('signed-out search exposes no records',()=>{
  const result=scope(null);
  for(const key of ['clients','invoices','tasks','staff']) assert.deepEqual(result[key],[]);
});
test('staff can search assigned tasks and reviews but cannot search denied tabs',()=>{
  const result=scope({id:'s',role:'Staff',permissions:{tasks:true,team:false,clients:false,billing:false}});
  assert.deepEqual(result.tasks,tasks.slice(0,4));
  assert.deepEqual([result.clients,result.staff,result.invoices],[[],[],[]]);
  assert.equal(result.canVisit('billing'),false);
  assert.equal(scope({id:'s',role:'Staff',permissions:{tasks:false}}).tasks.length,0);
});
test('admin search trims whitespace, matches GST and amounts and caps header groups',()=>{
  const result=scope({id:'admin',role:'Admin'});
  assert.equal(result.tasks.length,5);
  assert.equal(headerResults(result,'   '),null);
  assert.deepEqual(headerResults(result,'  xYz ').clients,clients);
  assert.deepEqual(headerResults(result,'499').invoices,invoices);
  assert.equal(headerResults(result,' RETURN ').tasks.length,3);
  assert.equal(headerResults(result,'missing').hasResults,false);
});
