import type { Task, TaskAuditLog, User, ClientQuery } from '../types/task';
import { addDays } from './attendanceService.ts';

export type RemovedTask = Task & { removedAt:string; removedBy:string };
const makers = (t:Task) => new Set([t.assignedStaffId,...(t.assignedStaffIds || [])].filter(Boolean));

export function validateChecker(task:Task) {
  if (task.verificationCheckerId && makers(task).has(task.verificationCheckerId))
    throw Error('Choose a checker who is not assigned to do the work.');
}

function log(task:Task,user:User,description:string,action:TaskAuditLog['action']='Field Edit'):Task {
  const entry:TaskAuditLog={id:crypto.randomUUID(),timestamp:new Date().toISOString(),
    userId:user.id,userName:user.name,userRole:user.role,action,description};
  return {...task,auditLogs:[entry,...(task.auditLogs||[])]};
}

// Only local mutations pass here. Remote snapshots must never generate new events.
export function taskChanges(current:Task[], proposed:Task[], bin:RemovedTask[], user:User) {
  const before=new Map(current.map(t=>[t.id,t]));
  const ids=new Set(proposed.map(t=>t.id));
  const removed=current.filter(t=>!ids.has(t.id));
  if(removed.length && user.role!=='Admin') throw Error('Only administrators can delete tasks.');
  const recycled=new Map(bin.map(t=>[t.id,t]));
  const tasks=proposed.map(row=>{
    const old=before.get(row.id);
    if(old===row) return row;
    if(!old) {
      if(recycled.has(row.id)) {
        if(user.role!=='Admin') throw Error('Only administrators can restore tasks.');
        const {removedAt,removedBy,...restored}=recycled.get(row.id)!;
        return log(restored,user,'Restored from Recycle Bin');
      }
      validateChecker(row);
      if(row.verificationCheckerId && user.role!=='Admin') throw Error('Only administrators can assign checkers.');
      return log({...row,verificationStatus:'Pending'},user,'Created task');
    }
    const reassigned=old.verificationCheckerId!==row.verificationCheckerId;
    if(reassigned && user.role!=='Admin') throw Error('Only administrators can change the checker.');
    const changedMakers=JSON.stringify([...makers(old)].sort())!==JSON.stringify([...makers(row)].sort());
    if(reassigned || changedMakers) validateChecker(row);
    let next=row;
    const verifying=old.verificationStatus!==row.verificationStatus;
    if(verifying && row.verificationStatus && row.verificationStatus!=='Pending') {
      validateChecker(row);
      if(!row.verificationCheckerId || row.verificationCheckerId!==user.id || row.status!=='Completed' ||
         old.status!=='Completed' || reassigned || changedMakers)
        throw Error('Only the assigned independent checker can verify completed work.');
    }
    const fields=(Object.keys({...old,...row}) as (keyof Task)[]).filter(key=>
      key!=='auditLogs' && JSON.stringify(old[key])!==JSON.stringify(row[key]));
    if(!fields.length) return row;
    if(old.verificationCheckerId && !reassigned && verifying && user.id!==old.verificationCheckerId &&
      row.status==='Completed' && !changedMakers) throw Error('Only the assigned checker can change verification.');
    if(reassigned || changedMakers || row.status!=='Completed' ||
      (old.verificationStatus==='Completed' && fields.some(f=>!['verificationStatus','chat'].includes(f))))
      next={...next,verificationStatus:'Pending'};
    if(next.auditLogs?.[0]?.id!==old.auditLogs?.[0]?.id && next.auditLogs?.length &&
       next.verificationStatus===row.verificationStatus) return next;
    const details=fields.map(f=>['status','priority','dueDate','verificationStatus'].includes(f)
      ? f+' '+(old[f]??'unset')+' → '+(next[f]??'unset') : f);
    if(next.verificationStatus!==row.verificationStatus) details.push('verification reset');
    return log({...next,auditLogs:old.auditLogs},user,details.join(', '),
      verifying?'Verification Update':old.status!==next.status?'Status Change':'Field Edit');
  });
  const deleted=removed.map(t=>({...log(t,user,'Moved to Recycle Bin'),removedAt:new Date().toISOString(),removedBy:user.id}));
  return {tasks,bin:[...deleted,...bin.filter(t=>!ids.has(t.id))]};
}

export function financialYear(day:string) {
  if(!addDays(day,0)) return '';
  const start=Number(day.slice(0,4))-(day.slice(5,7)<'04'?1:0);
  return start+'-'+String(start+1).slice(-2);
}

export function assignments(task:Task, months:number, checklist:string, user:User) {
  if(!Number.isInteger(months)||months<1||months>12||!addDays(task.dueDate,0))
    throw Error('Choose a valid due date and 1–12 months.');
  validateChecker(task);
  const docs=[...new Set(checklist.split('\n').map(line=>line.trim()).filter(Boolean))];
  const first=new Date(task.dueDate+'T00:00:00Z');
  return Array.from({length:months},(_,i)=>{
    const date=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+i+1,0));
    date.setUTCDate(Math.min(first.getUTCDate(),date.getUTCDate()));
    const clientQueries:ClientQuery[]=docs.map((question,index)=>({
      id:crypto.randomUUID(),queryNo:'PBC-'+String(index+1).padStart(3,'0'),question,
      category:'Missing Document',status:'Draft',raisedBy:user.name,raisedAt:new Date().toISOString()
    }));
    return {...task,id:i?crypto.randomUUID():task.id,dueDate:date.toISOString().slice(0,10),
      month:date.toLocaleString('en-US',{month:'long',timeZone:'UTC'}),year:String(date.getUTCFullYear()),
      ...(i?{status:'Pending' as const,progress:0}:{}),clientQueries};
  });
}
