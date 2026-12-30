import type { User, Task, Client, Invoice, Staff } from '../types/task';
import { DEFAULT_STAFF_PERMISSIONS } from '../services/permissionService.ts';

export type SearchTarget = { tab: 'clients' | 'billing'; id: string; company: string };
export const normalizeQuery = (text: string) => text.trim().toLowerCase();

export function searchScope(user: User | null, clients: Client[], tasks: Task[], invoices: Invoice[], staff: Staff[]) {
  const admin = user?.role === 'Admin';
  const permissions = user?.permissions || DEFAULT_STAFF_PERMISSIONS;
  const canVisit = (tab: string) => !!user && (admin || (tab === 'settings' ||
    !!permissions[tab as keyof typeof permissions]));
  return {
    canVisit,
    clients: canVisit('clients') ? clients : [],
    invoices: canVisit('billing') ? invoices : [],
    staff: canVisit('team') ? staff : [],
    tasks: !user || !canVisit('tasks') ? [] : admin ? tasks : tasks.filter(t =>
      t.assignedStaffId === user.id || t.assignedStaffIds?.includes(user.id) ||
      t.verificationCheckerId === user.id || t.tickets?.some(ticket => ticket.assignedTo === user.id))
  };
}

export function headerResults(scope: ReturnType<typeof searchScope>, query: string) {
  const q = normalizeQuery(query);
  if (!q) return null;
  const matches = (...fields: unknown[]) => fields.some(field => String(field ?? '').toLowerCase().includes(q));
  const clients = scope.clients.filter(c => matches(c.name,c.gstNumber)).slice(0,3);
  const tasks = scope.tasks.filter(t => matches(t.title,t.type)).slice(0,3);
  const invoices = scope.invoices.filter(i => matches(i.invoiceNumber,i.amount)).slice(0,3);
  return { clients, tasks, invoices, hasResults: Boolean(clients.length || tasks.length || invoices.length) };
}
