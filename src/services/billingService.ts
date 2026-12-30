import type { Invoice, Transaction } from '../types/task';
// Convert decimal amounts before accumulation so a line is rounded exactly once.
export function paise(value: number) {
  if (!Number.isFinite(value)) throw Error('Invalid amount');
  const [whole,decimal=''] = Math.abs(value).toString().split('.');
  if (Math.abs(value)<0.001) return 0;
  const amount = Number(whole)*100 + Number(decimal.padEnd(2,'0').slice(0,2)) + Number(Number(decimal[2])>=5);
  if (!Number.isSafeInteger(amount)) throw Error('Amount exceeds supported range');
  return value < 0 ? -amount : amount;
}
export const money = (value:number) => paise(value)/100;
export function invoiceAmounts(items: {amount:number}[], gstEnabled:boolean) {
  const base = items.reduce((sum,item)=>sum+paise(item.amount),0);
  const gst = gstEnabled ? Math.round(base*18/100) : 0;
  return {base:base/100,gst:gst/100,total:(base+gst)/100};
}
export function splitTax(amount:number) {
  const tax = paise(amount);
  return [Math.ceil(tax/2)/100,Math.floor(tax/2)/100];
}
export function nextNumber(invoices: Pick<Invoice,'invoiceNumber'>[]) {
  const highest = invoices.reduce((max,inv)=>{
    const digits = /^INV-(\d+)$/i.exec(inv.invoiceNumber.trim())?.[1];
    return digits ? Math.max(max,Number(digits)) : max;
  },0);
  return 'INV-'+String(highest+1).padStart(6,'0');
}
export const numberTaken = (items: Pick<Invoice,'invoiceNumber'|'id'>[], value:string, except?:string) =>
  items.some(i=>i.id!==except && i.invoiceNumber.trim().toUpperCase()===value.trim().toUpperCase());

export function invoicePayment(tx:Transaction, inv:Invoice) {
  return tx.type === 'Credit' && tx.clientId === inv.clientId && (tx.invoiceId
    ? tx.invoiceId === inv.id : paise(tx.amount)===paise(inv.amount) && (
      (tx.id.startsWith('tx-auto-') && tx.description === 'Payment received for Invoice '+inv.invoiceNumber) ||
      (tx.id.startsWith('tx-billing-') && tx.description === 'Payment Receipt - Invoice #'+inv.invoiceNumber)));
}
export function linkedPayment(tx:Transaction) {
  return !!tx.invoiceId || tx.id.startsWith('tx-payroll-') || tx.id.startsWith('tx-billing-') ||
    (tx.id.startsWith('tx-auto-') && tx.description.startsWith('Payment received for Invoice '));
}
export function adjustClient<T extends {totalBilled?:number; totalPaid?:number}>(client:T, billed:number,paid:number) {
  const totalBilled = (paise(client.totalBilled ?? 0)+paise(billed))/100;
  const totalPaid = (paise(client.totalPaid ?? 0)+paise(paid))/100;
  return {...client,totalBilled,totalPaid,balance:money(totalBilled-totalPaid)};
}
export function removeInvoices<T extends {id:string;totalBilled?:number;totalPaid?:number}>(clients:T[], invoices:Invoice[]) {
  const amounts = new Map<string,{billed:number;paid:number}>();
  for (const inv of invoices) {
    const sum = amounts.get(inv.clientId) || {billed:0,paid:0};
    if (inv.postedToClient !== false) sum.billed+=paise(inv.amount);
    if (inv.status==='Paid') sum.paid+=paise(inv.amount);
    amounts.set(inv.clientId,sum);
  }
  return clients.map(c=>{
    const sum=amounts.get(c.id);
    return sum ? adjustClient(c,-sum.billed/100,-sum.paid/100) : c;
  });
}

export function supplyType(supplier?:string,buyer?:string) {
  const state = supplier?.trim().match(/^\d{2}/)?.[0];
  const recipient = buyer?.trim().match(/^\d{2}/)?.[0];
  return {interstate:!!state && !!recipient && state!==recipient,
    localLabel:state==='33' ? '33 - Tamil Nadu' : state || '—'};
}
export function ledgerTotal(rows:Transaction[]) {
  return rows.reduce((sum,t)=>sum+(t.type==='Credit'?1:-1)*paise(t.amount),0)/100;
}
export function clearManualCredits<T extends {id:string;totalBilled?:number;totalPaid?:number}>(clients:T[],rows:Transaction[]) {
  const paid = new Map<string,number>();
  for (const tx of rows) {
    if (!linkedPayment(tx) && tx.type==='Credit' && tx.clientId)
      paid.set(tx.clientId,(paid.get(tx.clientId)||0)+paise(tx.amount));
  }
  return clients.map(c=>paid.has(c.id) ? adjustClient(c,0,-paid.get(c.id)!/100) : c);
}

// Legacy drafts were included in client balances. Preserve that fact until
// the first status change instead of silently rewriting historical totals.
export function postingDelta(inv: Invoice, next: Invoice['status']) {
  const wasPosted = inv.postedToClient ?? true;
  return {billed:(Number(next !== 'Draft') - Number(wasPosted))*inv.amount,
    paid:(Number(next === 'Paid') - Number(inv.status === 'Paid'))*inv.amount};
}
