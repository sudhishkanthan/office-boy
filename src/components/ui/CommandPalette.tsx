import React, { useState, useEffect, useRef } from 'react';
import { Search, Command, X, CheckSquare, Users, FileText, User, ArrowRight, PlusCircle, Clock, Shield, Settings, Briefcase } from 'lucide-react';
import { Client, Task, Invoice, Staff } from '../../types/task';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
  tasks: Task[];
  invoices: Invoice[];
  staffList: Staff[];
  canVisit: (tab: string) => boolean;
  onSelectInvoice: (id: string) => void;
  onSelectTab: (tab: string) => void;
  onSelectTask?: (taskId: string) => void;
  onSelectClient?: (clientId: string) => void;
  onOpenNewInvoice?: () => void;
  onOpenNewTask?: () => void;
  onOpenNewClient?: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  clients = [],
  tasks = [],
  invoices = [],
  staffList = [],
  canVisit, onSelectInvoice, onSelectTab,
  onSelectTask,
  onSelectClient,
  onOpenNewInvoice,
  onOpenNewTask,
  onOpenNewClient
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const listId = React.useId();
  const selectedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    setQuery('');
    setSelectedIndex(0);
    inputRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) selectedRef.current?.scrollIntoView({block:'nearest'});
  }, [selectedIndex, query, isOpen]);

  if (!isOpen) return null;

  // Build searchable items
  const items: Array<{
    id: string;
    category: 'Actions' | 'Navigation' | 'Clients' | 'Tasks' | 'Invoices' | 'Staff';
    title: string;
    subtitle?: string;
    icon: React.ReactNode;
    action: () => void;
  }> = [];

  // Quick Actions
  if (onOpenNewTask) {
    items.push({
      id: 'act-new-task',
      category: 'Actions',
      title: 'Create New Task',
      subtitle: 'Assign work to team members',
      icon: <PlusCircle className="w-4 h-4 text-emerald-500" />,
      action: () => { onOpenNewTask(); onClose(); }
    });
  }
  if (onOpenNewInvoice) {
    items.push({
      id: 'act-new-invoice',
      category: 'Actions',
      title: 'Generate New Invoice',
      subtitle: 'Create a GST/Non-GST invoice',
      icon: <PlusCircle className="w-4 h-4 text-blue-500" />,
      action: () => { onOpenNewInvoice(); onClose(); }
    });
  }
  if (onOpenNewClient) {
    items.push({
      id: 'act-new-client',
      category: 'Actions',
      title: 'Add New Client',
      subtitle: 'Register new client profile',
      icon: <PlusCircle className="w-4 h-4 text-purple-500" />,
      action: () => { onOpenNewClient(); onClose(); }
    });
  }

  // Navigation Tabs
  const navTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: <Briefcase className="w-4 h-4 text-indigo-500" /> },
    { id: 'clients', label: 'Clients CRM', icon: <Users className="w-4 h-4 text-purple-500" /> },
    { id: 'tasks', label: 'Task Tracker & Workflows', icon: <CheckSquare className="w-4 h-4 text-emerald-500" /> },
    { id: 'billing', label: 'Billing & Invoices', icon: <FileText className="w-4 h-4 text-blue-500" /> },
    { id: 'team', label: 'Team & Attendance', icon: <User className="w-4 h-4 text-amber-500" /> },
    { id: 'documents', label: 'Document Vault', icon: <FileText className="w-4 h-4 text-rose-500" /> },
    { id: 'settings', label: 'App Settings & Database', icon: <Settings className="w-4 h-4 text-slate-500" /> }
  ];

  navTabs.filter(tab => canVisit(tab.id)).forEach(t => {
    items.push({
      id: `nav-${t.id}`,
      category: 'Navigation',
      title: `Go to ${t.label}`,
      icon: t.icon,
      action: () => { onSelectTab(t.id); onClose(); }
    });
  });

  // Lookup maps for client and staff names
  const clientMap = new Map(clients.map(c => [c.id, c.name]));
  const staffMap = new Map(staffList.map(s => [s.id, s.name]));

  // Dynamic Search Filter
  const q = query.toLowerCase().trim();

  if (q) {
    // Clients
    clients.filter(c => c.name.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q) || (c as any).company?.toLowerCase().includes(q) || c.gstNumber?.toLowerCase().includes(q)).slice(0, 5).forEach(c => {
      items.push({
        id: `client-${c.id}`,
        category: 'Clients',
        title: c.name,
        subtitle: `${c.type} • ${c.email || c.phone || 'Client'}`,
        icon: <Users className="w-4 h-4 text-purple-500" />,
        action: () => {
          if (onSelectClient) onSelectClient(c.id);
          else onSelectTab('clients');
          onClose();
        }
      });
    });

    // Tasks
    tasks.filter(t => {
      const clientName = clientMap.get(t.clientId) || (t as any).clientName || '';
      const assignedName = staffMap.get(t.assignedStaffId) || (t as any).assignedToName || '';
      return t.title.toLowerCase().includes(q) || clientName.toLowerCase().includes(q) || assignedName.toLowerCase().includes(q);
    }).slice(0, 5).forEach(t => {
      const clientName = clientMap.get(t.clientId) || (t as any).clientName;
      items.push({
        id: `task-${t.id}`,
        category: 'Tasks',
        title: t.title,
        subtitle: `Status: ${t.status}${clientName ? ` • ${clientName}` : ''} • Due: ${t.dueDate || 'N/A'}`,
        icon: <CheckSquare className="w-4 h-4 text-emerald-500" />,
        action: () => {
          onSelectTab('tasks');
          if (onSelectTask) onSelectTask(t.id);
          onClose();
        }
      });
    });

    // Invoices
    invoices.filter(i => {
      const clientName = clientMap.get(i.clientId) || (i as any).clientName || '';
      return i.invoiceNumber.toLowerCase().includes(q) || clientName.toLowerCase().includes(q);
    }).slice(0, 5).forEach(i => {
      const clientName = clientMap.get(i.clientId) || (i as any).clientName || 'Client';
      items.push({
        id: `inv-${i.id}`,
        category: 'Invoices',
        title: `Invoice #${i.invoiceNumber}`,
        subtitle: `${clientName} • ₹${i.amount} • ${i.status}`,
        icon: <FileText className="w-4 h-4 text-blue-500" />,
        action: () => {
          onSelectInvoice(i.id);
          onClose();
        }
      });
    });

    // Staff
    staffList.filter(s => s.name.toLowerCase().includes(q) || s.role.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q)).slice(0, 5).forEach(s => {
      items.push({
        id: `staff-${s.id}`,
        category: 'Staff',
        title: s.name,
        subtitle: `${s.role} • ${s.email}`,
        icon: <User className="w-4 h-4 text-amber-500" />,
        action: () => {
          onSelectTab('team');
          onClose();
        }
      });
    });
  }

  const filteredItems = q
    ? items.filter(item => !["Actions", "Navigation"].includes(item.category) || item.title.toLowerCase().includes(q) || item.subtitle?.toLowerCase().includes(q) || item.category.toLowerCase().includes(q))
    : items;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-start justify-center pt-20 px-4 bg-slate-900/60 backdrop-blur-md animate-fade-in font-sans">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col animate-in zoom-in-95 duration-150">
        
        {/* Search Header */}
        <div className="p-4 border-b border-slate-100 flex items-center gap-3 bg-slate-50/50">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            role="combobox"
            aria-label="Search commands and records"
            aria-expanded={true}
            aria-controls={listId}
            aria-activedescendant={filteredItems[selectedIndex] ? listId + '-' + selectedIndex : undefined}
            type="text"
            placeholder="Type a command or search clients, tasks, invoices... (Press Esc to close)"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
            onKeyDown={handleKeyDown}
            className="w-full bg-transparent text-sm font-semibold text-slate-800 placeholder-slate-400 outline-none"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => {
              setQuery('');
              setSelectedIndex(0);
              inputRef.current?.focus();
            }} className="p-1 hover:bg-slate-200/50 rounded-lg text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          )}
          <div className="hidden sm:flex items-center gap-1 px-2 py-1 bg-slate-200/60 rounded-md text-[10px] font-bold text-slate-500">
            <Command className="w-3 h-3" />
            <span>K</span>
          </div>
        </div>

        {/* Results List */}
        <div id={listId} role="listbox" aria-label="Search results" className="max-h-96 overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs font-medium">
              No matching commands, clients, or tasks found for "{query}"
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  id={listId + '-' + idx}
                  ref={isSelected ? selectedRef : undefined}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => item.action()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                    isSelected ? 'bg-[#215893] text-white shadow-sm' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {item.icon}
                    </div>
                    <div>
                      <p className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-900'}`}>{item.title}</p>
                      {item.subtitle && (
                        <p className={`text-[10px] font-medium ${isSelected ? 'text-white/80' : 'text-slate-400'}`}>{item.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {item.category}
                    </span>
                    <ArrowRight className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-300'}`} />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="p-3 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400 font-semibold flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>Esc Close</span>
          </div>
          <span>OBSS Office Boy Command Palette</span>
        </div>
      </div>
    </div>
  );
};
