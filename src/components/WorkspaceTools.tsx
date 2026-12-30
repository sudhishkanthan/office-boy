import React, {useState,useRef} from 'react';
import type {Client,Task,Invoice,Staff} from '../types/task';
import {officeDay} from '../lib/business';
import {financialYear,type RemovedTask} from '../services/taskOperations';
import {importClients,spreadsheetRows} from '../services/clientImport';
import {exportToCSV} from '../lib/utils';

type Props={tasks:Task[]; bin:RemovedTask[]; clients:Client[]; invoices:Invoice[]; staff:Staff[];
  restore:(task:Task)=>void; add:(clients:Client[])=>void};

export default function WorkspaceTools({tasks,bin,clients,invoices,staff,restore,add}:Props){
  const today=officeDay();
  const [year,setYear]=useState(financialYear(today));
  const [rows,setRows]=useState<string[][]>([]);
  const file=useRef<HTMLInputElement>(null);
  const years=new Set([financialYear(today),...tasks.map(t=>financialYear(t.dueDate)),...invoices.map(i=>financialYear(i.date))]);
  const pending=tasks.filter(t=>financialYear(t.dueDate)===year &&
    (t.status!=='Completed'||(t.verificationCheckerId && t.verificationStatus!=='Completed')));
  const due=invoices.filter(i=>financialYear(i.date)===year && ['Sent','Overdue'].includes(i.status) && i.dueDate && i.dueDate<today);
  const people=new Map(staff.map(s=>[s.id,s.name]));
  const names=new Map(clients.map(c=>[c.id,c.name]));
  const button="px-4 py-2 bg-slate-50 text-[#215893] rounded-md text-xs font-bold hover:bg-slate-100";
  function report(){
    const work=pending.map(t=>({client:names.get(t.clientId)||'',item:t.title,date:t.dueDate,status:t.status==='Completed'?'Awaiting check':t.status,
      owner:(t.status==='Completed'?[t.verificationCheckerId]:t.assignedStaffIds?.length?t.assignedStaffIds:[t.assignedStaffId])
        .map(id=>people.get(id||'')||'Unassigned').join(', '),amount:''}));
    const payments=due.map(i=>({client:names.get(i.clientId)||'',item:i.invoiceNumber,date:i.dueDate,status:'Payment follow-up',owner:'',amount:String(i.amount)}));
    exportToCSV([...work,...payments],['client','item','date','status','owner','amount'].map(key=>({
      label:key,getValue:(row:typeof work[number])=>row[key as keyof typeof row]
    })),'pending-'+year);
  }
  return <div className="space-y-4 text-left text-xs text-slate-600">
    <div className="flex gap-3 flex-wrap items-center">
      <label>Financial year <select className={button} value={year} onChange={e=>setYear(e.target.value)}>
        {[...years].filter(Boolean).sort().reverse().map(y=><option key={y}>{y}</option>)}
      </select></label>
      <span>{pending.length} pending tasks · {due.length} overdue invoices</span>
      <button type="button" className={button} disabled={!pending.length&&!due.length} onClick={report}>Export follow-ups</button>
    </div>
    <details>
      <summary className="cursor-pointer font-bold text-[#215893]">Task Recycle Bin ({bin.length})</summary>
      <p className="my-2">Tasks deleted on this device. Restored tasks sync with the active company.</p>
      <div className="max-h-48 overflow-auto">{bin.map(task=>
        <div className="flex items-center justify-between gap-2" key={task.id}>
          <span>{task.title} · {names.get(task.clientId)||'Missing client'} · {task.removedAt.slice(0,10)}</span>
          <button type="button" className={button} disabled={!names.has(task.clientId)||tasks.some(t=>t.id===task.id)}
            onClick={()=>{if(confirm('Restore '+task.title+' to this company?')) restore(task);}}>Restore</button>
        </div>)}</div>
    </details>
    <details>
      <summary className="cursor-pointer font-bold text-[#215893]">Import clients from Excel</summary>
      <p className="my-2">Use the Office Boy client export or Excel XML 2003 with Name, Type, GST, PAN, Phone, Email and Address. Only Name is required.</p>
      <input type="file" ref={file} aria-label="Client spreadsheet" accept=".xml,.xls" onChange={async e=>{
        const input=e.currentTarget, selected=input.files?.[0];
        setRows([]);
        if(!selected) return;
        try {
          if(selected.size>8*1024*1024) throw Error('Choose a spreadsheet under 8 MB.');
          const parsed=spreadsheetRows(await selected.text());
          if(input.files?.[0]!==selected) return;
          importClients(parsed,clients);
          setRows(parsed);
        } catch(error){alert(String(error));}
      }}/>
      {!!rows.length && <button type="button" className={button} onClick={()=>{
        try {
          const batch=importClients(rows,clients);
          if(!confirm('Add '+batch.length+' clients to this company?')) return;
          add(batch);
          setRows([]);
          if(file.current) file.current.value='';
        } catch(error){alert(String(error));}
      }}>Import {rows.length-1} clients</button>}
    </details>
  </div>;
}
