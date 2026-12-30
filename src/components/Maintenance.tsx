import React, { useState } from 'react';
import { 
  Trash2, AlertTriangle, ShieldCheck, Database, 
  RotateCcw, History, Users, ClipboardCheck, Banknote
} from 'lucide-react';
import { cn } from '../lib/utils';
import ConfirmDialog from './ui/ConfirmDialog';

interface MaintenanceProps {
  onClearClients: () => void;
  onClearTasks: () => void;
  onClearInvoices: () => void;
  onClearTransactions: () => void;
  onResetEverything: () => void;
  onImportDummyData?: () => void;
}

export default function Maintenance({
  onClearClients,
  onClearTasks,
  onClearInvoices,
  onClearTransactions,
  onResetEverything,
  onImportDummyData
}: MaintenanceProps) {
  const [confirm, setConfirm] = useState<{
    isOpen: boolean;
    type: 'clients' | 'tasks' | 'billing' | 'ledger' | 'all' | null;
    title: string;
    message: string;
    action: () => void;
  }>({
    isOpen: false,
    type: null,
    title: '',
    message: '',
    action: () => {}
  });

  const showConfirm = (type: typeof confirm['type'], title: string, message: string, action: () => void) => {
    setConfirm({ isOpen: true, type, title, message, action });
  };

  const maintenanceTasks = [
    {
      id: 'clients',
      label: 'Clients Registry',
      description: 'Remove all corporate and individual client records.',
      icon: Users,
      action: onClearClients,
      count: 'Full Reset'
    },
    {
      id: 'tasks',
      label: 'Task History',
      description: 'Clear all pending and completed task tracking data.',
      icon: ClipboardCheck,
      action: onClearTasks,
      count: 'History Wipe'
    },
    {
      id: 'billing',
      label: 'Billing Records',
      description: 'Delete all invoices and revenue summaries.',
      icon: History,
      action: onClearInvoices,
      count: 'Books Clear'
    },
    {
      id: 'ledger',
      label: 'Cash Ledger',
      description: 'Reset all cash-in, cash-out and transaction logs.',
      icon: Banknote,
      action: onClearTransactions,
      count: 'Log Cleanup'
    }
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 font-display tracking-tight">System Maintenance</h1>
          <p className="text-slate-500 text-sm font-medium mt-1">Advanced tools for data cleanup and administrative resets.</p>
        </div>
        <div className="px-4 py-2 bg-rose-50 border border-rose-100 rounded-2xl flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-rose-500" />
          <p className="text-[10px] font-bold text-rose-600 uppercase tracking-widest leading-none">Security Mode Enabled</p>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-100 rounded-md p-6 flex items-start gap-4">
        <div className="p-3 bg-white rounded-2xl shadow-sm text-amber-600">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Data Erasure Notice</h3>
          <p className="text-xs text-slate-600 leading-relaxed mt-1 font-medium">
            Actions performed in this console are irreversible. Deleting records will permanently remove them from the session state. Associate records (e.g. tasks for a deleted client) will also be impacted.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {maintenanceTasks.map((task) => (
          <div key={task.id} className="bg-white p-6 rounded-md border border-slate-100 shadow-sm hover:shadow-md transition-all group flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 group-hover:bg-rose-50 group-hover:text-rose-600 transition-all">
                <task.icon className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 group-hover:text-rose-600 transition-colors uppercase text-[11px] tracking-widest">{task.label}</h4>
                <p className="text-xs text-slate-500 font-medium mt-0.5">{task.description}</p>
              </div>
            </div>
            <button 
              onClick={() => showConfirm(task.id as any, `Clear ${task.label}?`, `This will permanently delete all data in the ${task.label} section. Are you absolutely sure?`, task.action)}
              className="px-4 py-2 bg-slate-50 text-slate-400 hover:bg-rose-600 hover:text-white rounded-md text-[10px] font-bold uppercase tracking-widest transition-all"
            >
              Clear {task.id}
            </button>
          </div>
        ))}
      </div>

      {onImportDummyData && (
        <div className="bg-[#215893]/5 border border-[#215893]/20 rounded-md p-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 text-left">
            <div className="w-12 h-12 bg-[#215893] text-[#ffd133] rounded-2xl flex items-center justify-center font-black text-xl shadow-md shrink-0">
              ⚡
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm uppercase tracking-wider">Testing & Demo Data Suite</h3>
              <p className="text-xs text-slate-600 font-medium mt-0.5 max-w-lg">
                Populate your workspace with sample clients, audit mandates, GST invoices, cash ledger transactions, and documents for feature testing.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              onImportDummyData();
            }}
            className="px-6 py-3 bg-[#215893] hover:bg-slate-900 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all shrink-0 cursor-pointer"
          >
            Import Dummy Testing Data
          </button>
        </div>
      )}

      <div className="pt-8 block">
        <div className="bg-rose-600 rounded-md p-8 text-white shadow-xl shadow-rose-100 flex flex-col md:flex-row items-center justify-between gap-8 text-center md:text-left">
           <div className="space-y-2">
              <div className="flex items-center justify-center md:justify-start gap-3">
                 <Database className="w-6 h-6" />
                 <h2 className="text-2xl font-black font-display tracking-tight">Full System Factory Reset</h2>
              </div>
              <p className="text-rose-100 text-sm font-medium max-w-lg">
                Completely wipes the entire session database. This will return the application to its original state by clearing all clients, tasks, invoices, and ledger entries.
              </p>
           </div>
           <button 
             onClick={() => showConfirm('all', 'FACTORY RESET?', 'WARNING: This will delete EVERY record in the system. The application will be completely empty. Proceed?', onResetEverything)}
             className="px-8 py-4 bg-white text-rose-600 rounded-2xl font-bold text-sm uppercase tracking-widest hover:bg-slate-900 hover:text-white transition-all shadow-xl shadow-rose-900/20 shrink-0"
           >
              Reset All Data
           </button>
        </div>
      </div>

      <ConfirmDialog 
        isOpen={confirm.isOpen}
        onClose={() => setConfirm({ ...confirm, isOpen: false })}
        onConfirm={confirm.action}
        title={confirm.title}
        message={confirm.message}
      />
    </div>
  );
}
