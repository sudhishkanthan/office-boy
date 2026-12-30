import React, { useState, useEffect, useMemo } from 'react';
import { Search, Plus, X, Trash2, FileText, CheckCircle2, Clock, ClipboardList, ArrowLeft, Edit, Download, Maximize2, Minimize2, ExternalLink } from 'lucide-react';
import { cn, exportToCSV } from '../lib/utils';
import { Client, UserRole, Task, AppDocument, Staff, User } from '../types/task';
import ConfirmDialog from './ui/ConfirmDialog';
import { useExcelTableFilter, ExcelTableHeader } from '../hooks/useExcelTableFilter';

interface ClientsProps {
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  userRole: UserRole;
  tasks: Task[];
  documents: AppDocument[];
  staffList: Staff[];
  searchId?: string;
  onSearchHandled?: (value: null) => void;
  filterQuery?: string;
  currentUser?: User | null;
}

export default function Clients({ clients, setClients, userRole, tasks, documents, staffList, searchId, onSearchHandled, filterQuery, currentUser }: ClientsProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(filterQuery || '');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  useEffect(() => {
    if (!searchId) return;
    const match = clients.find(record => record.id === searchId);
    if (match) {
      setActiveModalTab('tasks');
      setSelectedClient(match);
    }
    onSearchHandled?.(null);
  }, [searchId, clients, onSearchHandled]);

  const [activeModalTab, setActiveModalTab] = useState<'tasks' | 'documents'>('tasks');
  
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean, id: string }>({ isOpen: false, id: '' });
  
  const isAdmin = userRole === 'Admin';
  const [newClient, setNewClient] = useState({
    name: '',
    type: 'Individual' as Client['type'],
    gstNumber: '',
    panNumber: '',
    email: '',
    phone: '',
    address: ''
  });

  useEffect(() => {
    if (filterQuery !== undefined) {
      setSearchTerm(filterQuery);
    }
  }, [filterQuery]);

  const handleOpenAddModal = () => {
    setEditingClient(null);
    setNewClient({ name: '', type: 'Individual', gstNumber: '', panNumber: '', email: '', phone: '', address: '' });
    setShowAddModal(true);
  };

  const handleOpenEditModal = (client: Client, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingClient(client);
    setNewClient({
      name: client.name,
      type: client.type,
      gstNumber: client.gstNumber || '',
      panNumber: client.panNumber || '',
      email: client.email || '',
      phone: client.phone || '',
      address: client.address || ''
    });
    setShowAddModal(true);
  };

  const handleAddClient = () => {
    if (!newClient.name) return;
    
    if (editingClient) {
      // Edit mode
      setClients(prev => prev.map(c => c.id === editingClient.id ? { ...c, ...newClient } : c));
      if (selectedClient && selectedClient.id === editingClient.id) {
        setSelectedClient(prev => prev ? { ...prev, ...newClient } : null);
      }
      setEditingClient(null);
    } else {
      // Add mode
      const client: Client = {
        id: `cli-${Date.now()}`,
        createdAt: new Date().getFullYear().toString(),
        totalBilled: 0,
        totalPaid: 0,
        balance: 0,
        ...newClient
      } as Client;
      setClients([client, ...clients]);
    }
    setShowAddModal(false);
    setNewClient({ name: '', type: 'Individual', gstNumber: '', panNumber: '', email: '', phone: '', address: '' });
  };

  const searchFilteredClients = useMemo(() => {
    return clients.filter(client => {
      return client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.gstNumber && client.gstNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (client.panNumber && client.panNumber.toLowerCase().includes(searchTerm.toLowerCase()));
    });
  }, [clients, searchTerm]);

  const clientColumnConfigs = useMemo(() => [
    {
      key: 'name',
      label: 'Identity / Registered Name',
      getValue: (c) => c.name
    },
    {
      key: 'type',
      label: 'Legal Type',
      getValue: (c) => c.type
    },
    {
      key: 'taxId',
      label: 'Tax Identification',
      getValue: (c) => `GST: ${c.gstNumber || 'N/A'} | PAN: ${c.panNumber || 'N/A'}`,
      getFilterValue: (c) => `GST: ${c.gstNumber || 'N/A'} | PAN: ${c.panNumber || 'N/A'}`
    }
  ], []);

  const {
    filteredData: excelFilteredClients,
    getFilterProps: getClientFilterProps,
    clearFilters: clearClientFilters,
    activeFilters: activeClientFilters
  } = useExcelTableFilter(searchFilteredClients, clientColumnConfigs);

  const userFilteredTasks = !currentUser || currentUser.role === 'Admin'
    ? tasks
    : tasks.filter(t => 
        t.assignedStaffId === currentUser.id || 
        t.assignedStaffIds?.includes(currentUser.id) || 
        t.verificationCheckerId === currentUser.id ||
        t.tickets?.some(ticket => ticket.assignedTo === currentUser.id)
      );

  const userFilteredDocs = !currentUser || currentUser.role === 'Admin'
    ? documents
    : documents.filter(doc => {
        const isReceived = doc.receivedById === currentUser.id;
        const linkedTask = doc.linkedTaskId ? tasks.find(t => t.id === doc.linkedTaskId) : null;
        const isLinkedToMyTask = linkedTask 
          ? (linkedTask.assignedStaffId === currentUser.id || 
             linkedTask.assignedStaffIds?.includes(currentUser.id) || 
             linkedTask.verificationCheckerId === currentUser.id ||
             linkedTask.tickets?.some(ticket => ticket.assignedTo === currentUser.id))
          : false;
        return isReceived || isLinkedToMyTask;
      });

  const allocatedTasks = selectedClient ? userFilteredTasks.filter(t => t.clientId === selectedClient.id) : [];
  const allocatedDocs = selectedClient ? userFilteredDocs.filter(d => d.clientId === selectedClient.id) : [];

  const taskColumnConfigs = useMemo(() => [
    {
      key: 'title',
      label: 'Task Details',
      getValue: (t) => t.title
    },
    {
      key: 'type',
      label: 'Type',
      getValue: (t) => t.type
    },
    {
      key: 'status',
      label: 'Status',
      getValue: (t) => t.status
    },
    {
      key: 'verificationStatus',
      label: 'Verification',
      getValue: (t) => t.verificationStatus || 'Pending'
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      getValue: (t) => t.dueDate
    },
    {
      key: 'assignedStaff',
      label: 'Assigned Staff',
      getValue: (t) => {
        return staffList
          .filter(s => t.assignedStaffId === s.id || t.assignedStaffIds?.includes(s.id))
          .map(s => s.name)
          .join(', ') || 'Unassigned';
      }
    }
  ], [staffList]);

  const {
    filteredData: excelFilteredAllocatedTasks,
    getFilterProps: getTaskFilterProps,
    clearFilters: clearTaskFilters,
    activeFilters: activeTaskFilters
  } = useExcelTableFilter(allocatedTasks, taskColumnConfigs);

  const docColumnConfigs = useMemo(() => [
    {
      key: 'name',
      label: 'Document Name',
      getValue: (d) => d.name
    },
    {
      key: 'category',
      label: 'Category / Type',
      getValue: (d) => `${d.category} - ${d.type}`,
      getFilterValue: (d) => `${d.category} (${d.type})`
    },
    {
      key: 'status',
      label: 'Status',
      getValue: (d) => d.status
    },
    {
      key: 'logistics',
      label: 'Flow Status (Given/Received)',
      getValue: (d) => {
        const given = d.givenBy ? `Given: ${d.givenBy}` : '';
        const returned = d.returnedTo ? `Returned: ${d.returnedTo}` : '';
        return [given, returned].filter(Boolean).join(' | ') || '-';
      }
    },
    {
      key: 'addedDate',
      label: 'Added Date',
      getValue: (d) => d.addedDate
    },
    {
      key: 'receivedByName',
      label: 'Received By',
      getValue: (d) => d.receivedByName || 'N/A'
    }
  ], []);

  const {
    filteredData: excelFilteredAllocatedDocs,
    getFilterProps: getDocFilterProps,
    clearFilters: clearDocFilters,
    activeFilters: activeDocFilters
  } = useExcelTableFilter(allocatedDocs, docColumnConfigs);

  if (selectedClient) {
    return (
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400 text-slate-900">
        {/* Breadcrumb / Back Navigation */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setSelectedClient(null)}
            className="flex items-center gap-1.5 text-slate-500 hover:text-[#215893] text-xs font-bold uppercase tracking-widest transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Client Registry</span>
          </button>
          <span className="text-slate-300 text-sm">/</span>
          <span className="text-slate-400 text-xs font-bold font-mono">#{selectedClient.id}</span>
        </div>

        {/* Client Identity Header Card */}
        <div className="bg-white rounded-md border border-slate-100 shadow-sm p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-md bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#215893] text-2xl font-black shadow-sm shrink-0">
              {selectedClient.name[0]}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn(
                  "px-2.5 py-0.5 rounded-sm text-[9px] font-black uppercase tracking-widest border",
                  selectedClient.type === 'Company' ? "bg-purple-50 text-purple-700 border-purple-100" :
                  selectedClient.type === 'Firm' ? "bg-blue-50 text-blue-700 border-blue-100" : "bg-emerald-50 text-emerald-700 border-emerald-100"
                )}>
                  {selectedClient.type}
                </span>
                {selectedClient.email && (
                  <span className="text-[10px] text-slate-400 font-semibold">{selectedClient.email}</span>
                )}
                {selectedClient.phone && (
                  <span className="text-[10px] text-slate-400 font-semibold">| {selectedClient.phone}</span>
                )}
              </div>
              <h2 className="text-2xl font-bold font-display text-slate-900 tracking-tight">{selectedClient.name}</h2>
              <p className="text-xs text-slate-500 font-mono font-semibold">
                GST: {selectedClient.gstNumber || 'N/A'} | PAN: {selectedClient.panNumber || 'N/A'}
              </p>
            </div>
          </div>
          <div className="flex flex-col md:flex-row md:items-center gap-6 shrink-0 text-left md:text-right">
            <div>
              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Client Location / Address</p>
              <p className="text-xs font-semibold text-slate-700 mt-1 max-w-[200px] leading-relaxed">
                {selectedClient.address || 'No registered address.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={(e) => handleOpenEditModal(selectedClient, e)}
                className="p-2.5 bg-slate-50 border border-slate-200 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-md transition-all cursor-pointer"
                title="Edit Client Details"
              >
                <Edit className="w-4 h-4" />
              </button>
              {isAdmin && (
                <button 
                  onClick={() => setConfirmDelete({ isOpen: true, id: selectedClient.id })}
                  className="p-2.5 bg-rose-50 border border-rose-100 text-rose-300 hover:text-rose-600 hover:bg-rose-100 rounded-md transition-all cursor-pointer"
                  title="Remove Client"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-md border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col">
            <div className="h-3 w-full bg-[#215893] shrink-0" />
            <div className="p-5 pt-3 flex flex-col justify-between flex-1 relative z-10 bg-transparent">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Total Tasks</p>
              <p className="text-2xl font-black text-slate-800 mt-1">{allocatedTasks.length}</p>
            </div>
            <img 
              src="./superhero_overlay.png" 
              alt="" 
              className="absolute right-0 bottom-0 w-24 h-24 object-contain pointer-events-none opacity-[0.08] mix-blend-multiply grayscale transition-all duration-500 group-hover:scale-110 group-hover:opacity-[0.12]" 
            />
          </div>
          <div className="bg-white rounded-md border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col">
            <div className="h-3 w-full bg-amber-500 shrink-0" />
            <div className="p-5 pt-3 flex flex-col justify-between flex-1 relative z-10 bg-transparent">
              <p className="text-[9px] font-bold text-amber-600 uppercase tracking-widest">Pending Tasks</p>
              <p className="text-2xl font-black text-amber-700 mt-1">
                {allocatedTasks.filter(t => t.status !== 'Completed').length}
              </p>
            </div>
            <img 
              src="./superhero_overlay.png" 
              alt="" 
              className="absolute right-0 bottom-0 w-24 h-24 object-contain pointer-events-none opacity-[0.08] mix-blend-multiply grayscale transition-all duration-500 group-hover:scale-110 group-hover:opacity-[0.12]" 
            />
          </div>
          <div className="bg-white rounded-md border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col">
            <div className="h-3 w-full bg-[#215893] shrink-0" />
            <div className="p-5 pt-3 flex flex-col justify-between flex-1 relative z-10 bg-transparent">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Total Documents</p>
              <p className="text-2xl font-black text-slate-800 mt-1">{allocatedDocs.length}</p>
            </div>
            <img 
              src="./superhero_overlay.png" 
              alt="" 
              className="absolute right-0 bottom-0 w-24 h-24 object-contain pointer-events-none opacity-[0.08] mix-blend-multiply grayscale transition-all duration-500 group-hover:scale-110 group-hover:opacity-[0.12]" 
            />
          </div>
          <div className="bg-white rounded-md border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col">
            <div className="h-3 w-full bg-emerald-500 shrink-0" />
            <div className="p-5 pt-3 flex flex-col justify-between flex-1 relative z-10 bg-transparent">
              <p className="text-[9px] font-bold text-emerald-600 uppercase tracking-widest">Verified Docs</p>
              <p className="text-2xl font-black text-emerald-700 mt-1">
                {allocatedDocs.filter(d => d.status === 'Verified' || d.status === 'Submitted').length}
              </p>
            </div>
            <img 
              src="./superhero_overlay.png" 
              alt="" 
              className="absolute right-0 bottom-0 w-24 h-24 object-contain pointer-events-none opacity-[0.08] mix-blend-multiply grayscale transition-all duration-500 group-hover:scale-110 group-hover:opacity-[0.12]" 
            />
          </div>
        </div>

        {/* Allocated Items Panel */}
        <div className="bg-white rounded-md border border-slate-100 shadow-sm overflow-hidden flex flex-col">
          {/* Tabs header */}
          <div className="flex border-b border-slate-100 bg-slate-50/50 px-6 select-none gap-2 justify-between items-center pr-6">
            <div className="flex gap-2">
              <button
                onClick={() => setActiveModalTab('tasks')}
                className={cn(
                  "px-4 py-3.5 text-xs font-bold uppercase tracking-widest border-b-2 transition-all active:scale-95 cursor-pointer",
                  activeModalTab === 'tasks' 
                    ? "border-[#215893] text-[#215893]" 
                    : "border-transparent text-slate-400 hover:text-slate-600"
                )}
              >
                Tasks ({allocatedTasks.length})
              </button>
              <button
                onClick={() => setActiveModalTab('documents')}
                className={cn(
                  "px-4 py-3.5 text-xs font-bold uppercase tracking-widest border-b-2 transition-all active:scale-95 cursor-pointer",
                  activeModalTab === 'documents' 
                    ? "border-[#215893] text-[#215893]" 
                    : "border-transparent text-slate-400 hover:text-slate-600"
                )}
              >
                Documents ({allocatedDocs.length})
              </button>
            </div>
            {activeModalTab === 'tasks' ? (
              excelFilteredAllocatedTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportToCSV(excelFilteredAllocatedTasks, taskColumnConfigs, `${selectedClient.name.replace(/\s+/g, '_')}_tasks`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export Tasks
                </button>
              )
            ) : (
              excelFilteredAllocatedDocs.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportToCSV(excelFilteredAllocatedDocs, docColumnConfigs, `${selectedClient.name.replace(/\s+/g, '_')}_documents`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export Documents
                </button>
              )
            )}
          </div>

          {/* List panel */}
          <div className="p-6">
            {activeModalTab === 'tasks' ? (
              allocatedTasks.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-sm">No tasks allocated to this client.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-[9px] uppercase tracking-widest font-bold text-slate-700 border-b border-slate-200">
                      <tr className="divide-x divide-slate-200">
                        <ExcelTableHeader label="Task Details" columnKey="title" className="px-4 py-3" {...getTaskFilterProps('title')} />
                        <ExcelTableHeader label="Type" columnKey="type" className="px-4 py-3" {...getTaskFilterProps('type')} />
                        <ExcelTableHeader label="Status" columnKey="status" className="px-4 py-3" {...getTaskFilterProps('status')} />
                        <ExcelTableHeader label="Verification" columnKey="verificationStatus" className="px-4 py-3" {...getTaskFilterProps('verificationStatus')} />
                        <ExcelTableHeader label="Due Date" columnKey="dueDate" className="px-4 py-3" {...getTaskFilterProps('dueDate')} />
                        <ExcelTableHeader label="Assigned Staff" columnKey="assignedStaff" className="px-4 py-3" {...getTaskFilterProps('assignedStaff')} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {Object.keys(activeTaskFilters).length > 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-2 bg-blue-50/30 text-left border-b border-slate-200">
                            <button
                              onClick={clearTaskFilters}
                              className="text-[#215893] hover:underline text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                            >
                              Clear Active Task Filters ({Object.keys(activeTaskFilters).length})
                            </button>
                          </td>
                        </tr>
                      )}
                      {excelFilteredAllocatedTasks.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400 font-medium">
                            No tasks found matching filter criteria.
                          </td>
                        </tr>
                      ) : (
                        excelFilteredAllocatedTasks.map(task => {
                        const assignedNames = staffList
                          .filter(s => task.assignedStaffId === s.id || task.assignedStaffIds?.includes(s.id))
                          .map(s => s.name)
                          .join(', ');

                        return (
                          <tr key={task.id} className="hover:bg-slate-50/50 divide-x divide-slate-200">
                            <td className="px-4 py-3 font-bold text-slate-800">{task.title}</td>
                            <td className="px-4 py-3">
                              <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-semibold rounded">
                                {task.type}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest border",
                                task.status === 'Completed' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                task.status === 'Review' ? "bg-amber-50 text-amber-600 border-amber-100" :
                                task.status === 'In Progress' ? "bg-blue-50 text-blue-600 border-blue-100" : "bg-slate-50 text-slate-500 border-slate-100"
                              )}>
                                {task.status}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest border",
                                task.verificationStatus === 'Completed' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                task.verificationStatus === 'In Progress' ? "bg-blue-50 text-blue-600 border-blue-100" :
                                "bg-slate-50 text-slate-500 border-slate-100"
                              )}>
                                {task.verificationStatus || 'Pending'}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-500">{task.dueDate}</td>
                            <td className="px-4 py-3 text-xs text-slate-600 font-semibold">{assignedNames || 'Unassigned'}</td>
                          </tr>
                        );
                      }))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              allocatedDocs.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-sm">No documents uploaded for this client.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-[9px] uppercase tracking-widest font-bold text-slate-700 border-b border-slate-200">
                      <tr className="divide-x divide-slate-200">
                        <ExcelTableHeader label="Document Name" columnKey="name" className="px-4 py-3" {...getDocFilterProps('name')} />
                        <ExcelTableHeader label="Category / Type" columnKey="category" className="px-4 py-3" {...getDocFilterProps('category')} />
                        <ExcelTableHeader label="Status" columnKey="status" className="px-4 py-3" {...getDocFilterProps('status')} />
                        <ExcelTableHeader label="Flow Status (Given/Received)" columnKey="logistics" className="px-4 py-3" {...getDocFilterProps('logistics')} />
                        <ExcelTableHeader label="Added Date" columnKey="addedDate" className="px-4 py-3" {...getDocFilterProps('addedDate')} />
                        <ExcelTableHeader label="Received By" columnKey="receivedByName" className="px-4 py-3" {...getDocFilterProps('receivedByName')} />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {Object.keys(activeDocFilters).length > 0 && (
                        <tr>
                          <td colSpan={6} className="px-4 py-2 bg-blue-50/30 text-left border-b border-slate-200">
                            <button
                              onClick={clearDocFilters}
                              className="text-[#215893] hover:underline text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                            >
                              Clear Active Document Filters ({Object.keys(activeDocFilters).length})
                            </button>
                          </td>
                        </tr>
                      )}
                      {excelFilteredAllocatedDocs.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-slate-400 font-medium">
                            No documents found matching filter criteria.
                          </td>
                        </tr>
                      ) : (
                        excelFilteredAllocatedDocs.map(doc => (
                        <tr key={doc.id} className="hover:bg-slate-50/50 divide-x divide-slate-200">
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-800">{doc.name}</div>
                            {doc.notes && <div className="text-[10px] text-slate-400 italic max-w-xs truncate">{doc.notes}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium text-slate-700 text-xs">{doc.category}</span>
                              <span className="text-[9px] text-slate-400 uppercase font-semibold">{doc.type}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest border",
                              doc.status === 'Verified' || doc.status === 'Submitted' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                              doc.status === 'Pending Review' ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-rose-50 text-rose-600 border-rose-100"
                            )}>
                              {doc.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="space-y-0.5">
                              {doc.givenBy && (
                                <div>
                                  <span className="text-slate-400 font-medium">Given: </span>
                                  <span className="font-semibold text-slate-700">{doc.givenBy}</span>
                                </div>
                              )}
                              {doc.returnedTo && (
                                <div>
                                  <span className="text-slate-400 font-medium">Returned: </span>
                                  <span className="font-semibold text-slate-700">{doc.returnedTo}</span>
                                </div>
                              )}
                              {!doc.givenBy && !doc.returnedTo && <span className="text-slate-400">-</span>}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">{doc.addedDate}</td>
                          <td className="px-4 py-3 text-xs text-slate-600 font-semibold">{doc.receivedByName || 'N/A'}</td>
                        </tr>
                      )))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 slide-in-from-bottom-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/60 pb-5">
        <div>
          <h1 className="text-2xl font-black text-[#215893] font-display uppercase tracking-tight">Client Registry</h1>
          <p className="text-slate-500 text-sm mt-1">Enterprise directory of all individual and corporate entities.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-6 py-3 bg-[#215893] text-white rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-[#1a4675] transition-all shadow-xl cursor-pointer border-none"
          >
            <Plus className="w-4 h-4" />
            Add New Client
          </button>
        </div>
      </div>

      <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden flex flex-col", isFullscreen ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
        {/* Filters and Search */}
        <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4 bg-slate-50/30">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <div className="relative flex-1 group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-[#215893] transition-colors" />
              <input 
                type="text"
                placeholder="Search by name, GST, or PAN..."
                className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-md text-sm outline-none focus:ring-4 focus:ring-[#215893]/10 focus:border-[#215893] transition-all font-bold tracking-tight placeholder:text-slate-350 text-slate-800"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            {Object.keys(activeClientFilters).length > 0 && (
              <button
                onClick={clearClientFilters}
                className="flex items-center gap-1.5 px-4 py-3 border border-dashed border-[#215893] text-[#215893] bg-blue-50/50 rounded-md hover:bg-blue-55 transition-all text-xs font-bold uppercase cursor-pointer shrink-0"
              >
                Clear Filters ({Object.keys(activeClientFilters).length})
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {excelFilteredClients.length > 0 && (
              <button
                type="button"
                onClick={() => exportToCSV(excelFilteredClients, clientColumnConfigs, 'clients')}
                className="flex items-center gap-2 px-5 py-3 border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 transition-all text-xs font-bold uppercase cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" /> Export CSV
              </button>
            )}
            {!window.location.hash.startsWith('#floating-') && (
              <>
                <button 
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="p-3 bg-white hover:bg-slate-50 text-slate-650 rounded-md border border-slate-200 transition-all cursor-pointer"
                  title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button 
                  type="button"
                  onClick={() => window.electronAPI?.openWindow('floating-table?type=clients', { width: 1100, height: 750, title: 'Client Registry' })}
                  className="p-3 bg-white hover:bg-slate-50 text-slate-650 rounded-md border border-slate-200 transition-all cursor-pointer"
                  title="Open in Separate Window"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Client Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-bold border-b border-slate-200">
              <tr className="divide-x divide-slate-200">
                <ExcelTableHeader label="Identity / Registered Name" columnKey="name" className="px-8 py-4" {...getClientFilterProps('name')} />
                <ExcelTableHeader label="Legal Type" columnKey="type" className="px-8 py-4" {...getClientFilterProps('type')} />
                <ExcelTableHeader label="Tax Identification" columnKey="taxId" className="px-8 py-4" {...getClientFilterProps('taxId')} />
                <th className="px-8 py-4 text-right border-b border-slate-200">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {excelFilteredClients.map((client) => (
                <tr key={client.id} className="hover:bg-indigo-50/30 transition-all group cursor-default divide-x divide-slate-200">
                  <td className="px-8 py-5" onClick={() => setSelectedClient(client)}>
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-md bg-slate-100 flex items-center justify-center text-slate-500 font-bold text-sm border border-slate-200 group-hover:bg-white group-hover:text-indigo-600 group-hover:border-indigo-200 transition-all shrink-0">
                        {client.name[0]}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors tracking-tight truncate max-w-[200px] sm:max-w-sm md:max-w-md block">{client.name}</span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Since {client.createdAt}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-5" onClick={() => setSelectedClient(client)}>
                    <span className={cn(
                      "px-2.5 py-1 rounded-sm text-[10px] font-bold uppercase tracking-widest border",
                      client.type === 'Company' ? "bg-purple-50 text-purple-700 border-purple-100" :
                      client.type === 'Firm' ? "bg-blue-50 text-blue-700 border-blue-100" : "bg-emerald-50 text-emerald-700 border-emerald-100"
                    )}>
                      {client.type}
                    </span>
                  </td>
                  <td className="px-8 py-5 font-mono text-xs text-slate-500" onClick={() => setSelectedClient(client)}>
                    <div className="space-y-1">
                      <div className="flex gap-2">
                        <span className="text-slate-350 font-bold uppercase text-[9px] tracking-widest">GST</span> 
                        <span className="font-bold text-slate-700">{client.gstNumber || 'N/A'}</span>
                      </div>
                      <div className="flex gap-2">
                        <span className="text-slate-350 font-bold uppercase text-[9px] tracking-widest">PAN</span> 
                        <span className="font-bold text-slate-700">{client.panNumber || 'N/A'}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => {
                          setSelectedClient(client);
                          setActiveModalTab('tasks');
                        }} 
                        className="px-4 py-2 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-md text-[10px] font-bold uppercase tracking-widest hover:bg-indigo-600 hover:text-white transition-all shadow-sm cursor-pointer"
                      >
                        Tasks & Docs
                      </button>
                      <button 
                        onClick={(e) => handleOpenEditModal(client, e)}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-all cursor-pointer"
                        title="Edit Client"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      {isAdmin && (
                        <button 
                          onClick={() => setConfirmDelete({ isOpen: true, id: client.id })}
                          className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-md transition-all cursor-pointer"
                          title="Delete Client"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {excelFilteredClients.length === 0 && (
          <div className="p-12 text-center">
            <div className="mx-auto w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <Search className="w-6 h-6 text-slate-400" />
            </div>
            <h3 className="text-slate-900 font-medium">No clients found</h3>
            <p className="text-slate-500 text-sm">Try adjusting your search terms or active filters.</p>
          </div>
        )}
      </div>

      {/* Unified Add/Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-lg rounded-md shadow-2xl p-6 md:p-8 space-y-6 animate-in zoom-in duration-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 uppercase text-xs tracking-widest">
                {editingClient ? 'Modify Registry Entry' : 'Register New Entity'}
              </h3>
              <button 
                onClick={() => {
                  setShowAddModal(false);
                  setEditingClient(null);
                }}
                className="p-1 hover:bg-slate-100 rounded-sm transition-colors cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Registered Name</label>
                <input 
                  type="text" 
                  placeholder="e.g. Acme Corporation"
                  value={newClient.name}
                  onChange={(e) => setNewClient({...newClient, name: e.target.value})}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-indigo-500 text-slate-900 focus:bg-white transition-all font-semibold" 
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Legal Type</label>
                <select 
                  value={newClient.type}
                  onChange={(e) => setNewClient({...newClient, type: e.target.value as any})}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-indigo-500 text-slate-900 focus:bg-white transition-all font-semibold" 
                >
                  <option value="Individual">Individual</option>
                  <option value="Firm">Firm / Partnership</option>
                  <option value="Company">Pvt Ltd / Public Co</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Phone No</label>
                <input 
                  type="text" 
                  placeholder="+91..."
                  value={newClient.phone}
                  onChange={(e) => setNewClient({...newClient, phone: e.target.value})}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-indigo-500 text-slate-900 focus:bg-white transition-all font-semibold" 
                />
              </div>
              <div className="col-span-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Email Address</label>
                <input 
                  type="email" 
                  placeholder="billing@acme.com"
                  value={newClient.email}
                  onChange={(e) => setNewClient({...newClient, email: e.target.value})}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-indigo-500 text-slate-900 focus:bg-white transition-all font-semibold" 
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">GST Number</label>
                <input 
                  type="text" 
                  placeholder="33AAAAA..."
                  value={newClient.gstNumber}
                  onChange={(e) => setNewClient({...newClient, gstNumber: e.target.value.toUpperCase()})}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-indigo-500 text-slate-900 focus:bg-white transition-all font-semibold font-mono" 
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">PAN Number</label>
                <input 
                  type="text" 
                  placeholder="ABCDE..."
                  value={newClient.panNumber}
                  onChange={(e) => setNewClient({...newClient, panNumber: e.target.value.toUpperCase()})}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-indigo-500 text-slate-900 focus:bg-white transition-all font-semibold font-mono" 
                />
              </div>
              <div className="col-span-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Registered Address</label>
                <textarea 
                  placeholder="Street details..."
                  value={newClient.address}
                  onChange={(e) => setNewClient({...newClient, address: e.target.value})}
                  rows={2}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-indigo-500 text-slate-900 focus:bg-white transition-all resize-none font-semibold" 
                />
              </div>
            </div>
            <button 
              onClick={handleAddClient}
              className="w-full py-3 bg-indigo-600 text-white rounded-md font-bold text-xs uppercase tracking-widest hover:bg-slate-900 transition-all shadow-xl shadow-indigo-100 cursor-pointer"
            >
              {editingClient ? 'Update Registry Entry' : 'Save Registry Entry'}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog 
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, id: '' })}
        onConfirm={() => {
          setClients(clients.filter(c => c.id !== confirmDelete.id));
          if (selectedClient && selectedClient.id === confirmDelete.id) {
            setSelectedClient(null);
          }
          setConfirmDelete({ isOpen: false, id: '' });
        }}
        title="Remove Client?"
        message="This will permanently delete this client and all their history from the system. Proceed?"
        confirmLabel="Remove Client"
      />
    </div>
  );
}
