import type { Attendance, PayrollRecord } from '../types/task';
import { money } from './billingService.ts';

const dateFormat = new Intl.DateTimeFormat('sv-SE',{ timeZone:'Asia/Kolkata',
  year:'numeric',month:'2-digit',day:'2-digit' });
export function officeDay(now = new Date()) { return dateFormat.format(now); }

export function addDays(day: string, days: number) {
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== day) return '';
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0,10);
}

export function currentAttendance(rows: Attendance[], staffId: string, now = new Date()) {
  const day = officeDay(now);
  const mine = rows.filter(row => row.staffId === staffId);
  // Permit a prior-day checkout only for a recent ISO check-in.
  return mine.find(row => row.date === day && row.status!=='Absent' && !row.checkOutTime && row.checkInTime)
    ?? mine.find(row => row.date === addDays(day,-1) && !row.checkOutTime && row.status !== 'Absent'
      && Date.parse(row.checkInTime || '') <= now.getTime() && now.getTime() - Date.parse(row.checkInTime || '') < 86400000)
    ?? mine.find(row => row.date === day);
}

function sessions(row: Attendance) {
  if (row.sessions?.length) return row.sessions;
  return row.checkInTime ? [{start:row.checkInTime,end:row.checkOutTime}] : [];
}
export function startAttendance(prior: Attendance | undefined, staffId: string, companyId: string, now = new Date()): Attendance {
  const day = officeDay(now);
  const existing = prior?.date === day ? prior : undefined;
  if (existing?.checkInTime && !existing.checkOutTime) return existing;
  const start = now.toISOString();
  return {id:existing?.id || 'att-' + crypto.randomUUID(),companyId,staffId,date:day,
    status:existing?.status === 'Half Day' ? 'Half Day' : 'Present',
    checkInTime:start,sessions:[...(existing ? sessions(existing) : []),{start}]};
}

export function closeAttendance(entry: Attendance, now = new Date()) {
  if (entry.status==='Absent' || !entry.checkInTime || entry.checkOutTime || !Number.isFinite(Date.parse(entry.checkInTime)) ||
      Date.parse(entry.checkInTime) > now.getTime()) return null;
  const end = now.toISOString();
  const list = sessions(entry);
  const completed = list.map((part,i) => i === list.length-1 ? {...part,end} : part);
  const elapsed = completed.reduce((sum,part) => {
    const duration = Date.parse(part.end || '') - Date.parse(part.start);
    return sum + (Number.isFinite(duration) && duration > 0 ? duration : 0);
  },0);
  return {updated:{...entry,checkOutTime:end,sessions:completed},hours:elapsed/3600000};
}

export function payrollAmounts(base: number, logs: Attendance[], bonus: number, adjustments: number,
  saved?: PayrollRecord) {
  if (saved?.status === 'Paid') return saved;
  const daily = new Map(logs.map(row => [row.date,row.status]));
  const statuses = [...daily.values()];
  const absentDays = statuses.filter(s=>s==='Absent').length;
  const halfDays = statuses.filter(s=>s==='Half Day').length;
  const unpaid = absentDays + halfDays/2;
  const deductions = Math.round(base * unpaid / 30);
  return {baseSalary:base,attendanceRate:daily.size ? Math.round(100*(daily.size-unpaid)/daily.size) : 0,
    absentDays,halfDays,deductions,bonus,adjustments,netSalary:Math.max(0,money(base-deductions-adjustments+bonus))};
}

export function markAttendance(rows:Attendance[], staffId:string, day:string, companyId:string,
  status:Attendance['status']): Attendance[] {
  const row = rows.find(item=>item.staffId===staffId && item.date===day);
  if (row) return rows.map(item=>item.id===row.id ? {...item,status} : item);
  return [...rows,{id:'att-'+crypto.randomUUID(),staffId,companyId,date:day,status}];
}

export function lateDays(due:string, filed:string) {
  if (!addDays(due,0) || !addDays(filed,0)) return null;
  return Math.max(0,(Date.parse(filed)-Date.parse(due))/86400000);
}
