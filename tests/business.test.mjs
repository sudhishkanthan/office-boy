import test from 'node:test';
import assert from 'node:assert/strict';
import {officeDay,addDays,lateDays,currentAttendance,startAttendance,closeAttendance,markAttendance,
  payrollAmounts,paise,invoiceAmounts,splitTax,supplyType,numberTaken,nextNumber,ledgerTotal,
  clearManualCredits,removeInvoices,invoicePayment,linkedPayment} from '../src/lib/business.ts';
import {validateWorkflowTransition,statusProgress} from '../src/lib/workflow.ts';

const at = time => new Date('2026-12-30T'+time+':00+05:30');
const start = (time,previous)=>startAttendance(previous,'S','office',at(time));

test('office date changes at Indian midnight independent of host timezone',()=>{
  assert.equal(officeDay(new Date('2026-12-29T18:29:59Z')),'2026-12-29');
  assert.equal(officeDay(new Date('2026-12-29T18:30:00Z')),'2026-12-30');
  assert.equal(officeDay(at('05:20')),'2026-12-30');
});
test('same-day sessions accumulate hours, excluding breaks and duplicate actions',()=>{
  const first=start('09:00');
  assert.equal(start('09:01',first),first);
  const lunch=closeAttendance(first,at('13:00'));
  assert.equal(lunch.hours,4);
  assert.equal(closeAttendance(lunch.updated,at('13:01')),null);
  const result=closeAttendance(start('14:00',lunch.updated),at('18:00'));
  assert.equal(result.hours,8);
  assert.equal(result.updated.sessions.length,2);
  assert.equal(result.updated.id,first.id);
});
test('short sessions, legacy records and invalid clock order',()=>{
  const old={...start('09:00'),sessions:undefined};
  assert.equal(closeAttendance(old,at('09:01')).hours,1/60);
  assert.equal(closeAttendance(old,at('08:59')),null);
  assert.equal(closeAttendance({...old,checkInTime:'invalid'},at('10:00')),null);
});
test('overnight session stays on the work date and stale open records are ignored',()=>{
  const night=start('22:00'),end=new Date('2026-12-31T02:00:00+05:30');
  const open=currentAttendance([night],'S',end);
  assert.equal(closeAttendance(open,end).hours,4);
  assert.equal(open.date,'2026-12-30');
  assert.equal(currentAttendance([night],'S',new Date('2027-01-02')),undefined);
});
test('absence is recorded and a correction preserves the original punch history',()=>{
  const row=start('09:00');
  const rows=markAttendance([row],'S',row.date,'office','Absent');
  assert.equal(rows.length,1);
  assert.equal(rows[0].status,'Absent');
  assert.deepEqual(markAttendance(rows,'S',row.date,'office','Half Day')[0].sessions,row.sessions);
  assert.equal(markAttendance([],'S',row.date,'office','Absent')[0].checkInTime,undefined);
});
test('payroll counts distinct dates, prorates half days and keeps the existing 30-day divisor',()=>{
  const rows=['Present','Absent','Half Day'].map((status,i)=>({date:'2026-12-0'+(i+1),status}));
  const result=payrollAmounts(30000,[...rows,rows[1]],500,250);
  assert.equal(result.deductions,1500);
  assert.equal(result.attendanceRate,50);
  assert.equal(result.netSalary,28750);
  assert.equal(payrollAmounts(0,[],0,0).netSalary,0);
  assert.equal(payrollAmounts(1000,[],0,1200).netSalary,0);
  const saved={...result,status:'Paid'};
  assert.equal(payrollAmounts(60000,[],0,0,saved),saved);
});
test('invoice totals round each input to paise and reconcile an odd GST split',()=>{
  assert.equal(paise(1.005),101);
  assert.deepEqual(invoiceAmounts([{amount:100.05},{amount:1}],true),{base:101.05,gst:18.19,total:119.24});
  assert.deepEqual(splitTax(18.19),[9.10,9.09]);
  assert.deepEqual(invoiceAmounts([{amount:0.1},{amount:0.2}],false),{base:0.30,gst:0,total:0.30});
  for(let i=0;i<1000;i++)assert.equal(splitTax(i/100).map(paise).reduce((a,b)=>a+b),i);
  assert.equal(supplyType('27ABC','27XYZ').interstate,false);
  assert.equal(supplyType('27ABC','33XYZ').interstate,true);
});
test('number selection handles gaps, custom numbers and duplicate edits',()=>{
  const invoices=[{id:'a',invoiceNumber:'INV-000003'},{id:'b',invoiceNumber:'custom-2027'}];
  assert.equal(nextNumber(invoices),'INV-000004');
  assert.equal(numberTaken(invoices,' CUSTOM-2027 '),true);
  assert.equal(numberTaken(invoices,'inv-000003','a'),false);
});
const invoice={clientId:'c',id:'i',invoiceNumber:'INV-1',amount:118,status:'Paid'};
const client={id:'c',totalBilled:218,totalPaid:168,balance:50};
const credit={type:'Credit',clientId:'c',id:'tx-auto-i',invoiceId:'i',amount:118,description:'old'};
const manual={type:'Credit',clientId:'c',id:'manual',amount:50,description:'Payment received for Invoice INV-1'};
test('invoice rename and reversal link both legacy receipt formats without touching manual credits',()=>{
  assert.ok(invoicePayment(credit,{...invoice,invoiceNumber:'INV-2'}));
  for(const [id,description] of [['tx-auto-123','Payment received for Invoice INV-1'],['tx-billing-1','Payment Receipt - Invoice #INV-1']]){
    assert.ok(invoicePayment({...credit,invoiceId:undefined,id,description},invoice));
    assert.equal(invoicePayment({...credit,invoiceId:undefined,id,description}, {...invoice,invoiceNumber:'INV-10'}),false);
  }
  assert.equal(invoicePayment({...manual,amount:118},invoice),false);
  assert.deepEqual(removeInvoices([client],[invoice]),[{id:'c',totalBilled:100,totalPaid:50,balance:50}]);
});
test('clearing manual ledger history retains salary and invoice postings',()=>{
  const debit={type:'Debit',id:'tx-payroll-123',amount:10.55};
  assert.equal(ledgerTotal([credit,manual,debit]),157.45);
  assert.deepEqual([credit,manual,debit].filter(linkedPayment),[credit,debit]);
  assert.deepEqual(clearManualCredits([client],[credit,manual,debit]),[{id:'c',totalBilled:218,totalPaid:118,balance:100}]);
});
test('calendar arithmetic handles leap years, year rollover, early filing and invalid dates',()=>{
  assert.equal(addDays('2028-02-14',15),'2028-02-29');
  assert.equal(addDays('2026-12-31',30),'2027-01-30');
  assert.equal(lateDays('2028-02-28','2028-03-01'),2);
  assert.equal(lateDays('2027-02-29','2027-03-01'),null);
  assert.equal(lateDays('','2027-03-01'),null);
  assert.equal(lateDays('2026-12-31','2026-12-30'),0);
});
test('active workflow enforces linked synced files, resolved tickets, verification and valid routes',()=>{
  const task={id:'t',type:'GST',status:'Pending',verificationStatus:'Completed',tickets:[{status:'Resolved'}]};
  const workflow={isActive:true,associatedTaskType:'GST',stages:[{id:'p',status:'Pending'},{id:'r',status:'Review'},{id:'c',status:'Completed'}],
    connections:[{fromStageId:'p',toStageId:'r',conditions:[{type:'document_upload'},{type:'ticket_resolved'},{type:'verification_completed'}]}]};
  const valid={linkedTaskId:'t',googleDriveSyncStatus:'synced'};
  const check=(t,status,docs)=>validateWorkflowTransition(t,status,[workflow],docs).allowed;
  assert.ok(check(task,'Review',[valid]));
  assert.equal(check(task,'Completed',[valid]),false);
  assert.equal(check(task,'In Progress',[valid]),false);
  assert.equal(check(task,'Review',[{...valid,linkedTaskId:'other'}]),false);
  assert.equal(check({...task,tickets:[{status:'Open'}]},'Review',[valid]),false);
  assert.equal(check({...task,verificationStatus:'Pending'},'Review',[valid]),false);
  assert.equal(statusProgress('Review'),75);
  assert.equal(statusProgress('Completed'),100);
});

test('draft, issue, payment and reversal post each amount once, including legacy drafts',async()=>{
  const {postingDelta}=await import('../src/lib/business.ts');
  const draft={...invoice,status:'Draft',postedToClient:false};
  assert.deepEqual(removeInvoices([client],[draft]),[client]);
  assert.deepEqual(postingDelta(draft,'Sent'),{billed:118,paid:0});
  assert.deepEqual(postingDelta({...draft,postedToClient:undefined},'Sent'),{billed:0,paid:0});
  assert.deepEqual(postingDelta({...invoice,status:'Sent'},'Paid'),{billed:0,paid:118});
  assert.deepEqual(postingDelta(invoice,'Draft'),{billed:-118,paid:-118});
});
