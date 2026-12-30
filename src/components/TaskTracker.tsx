import { assignments } from '../services/taskOperations';
import { officeDay } from '../lib/business';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  CheckCircle2, Clock, PlayCircle, ClipboardList,
  Calendar, User, ArrowRight,
  PackageCheck, Truck, MessageSquare, Plus, X, Trash2, AlertCircle, Paperclip,
  Flag, Flame, ChevronDown, GitBranch, Download, Maximize2, Minimize2, ExternalLink,
  Inbox, Activity, Search, LayoutGrid, List, ChevronLeft, ChevronRight
} from 'lucide-react';
import {
  Task, Client, UserRole, User as UserType, AppDocument, Staff, TaskStatus,
  DocumentStatus, Workflow, TicketPriority
} from '../types/task';
import { cn, exportToCSV } from '../lib/utils';
import { getValidGoogleToken } from '../lib/googleDrive';
import { statusProgress, validateWorkflowTransition } from '../lib/workflow';
import CustomSelect from './ui/CustomSelect';
import { AnimatePresence, motion } from 'motion/react';
import WorkflowBuilder from './WorkflowBuilder';
import ConfirmDialog from './ui/ConfirmDialog';

interface TaskTrackerProps {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  clients: Client[];
  userRole: UserRole;
  currentUser?: UserType | null;
  onTaskClick: (taskId: string) => void;
  documents?: AppDocument[];
  staffList?: Staff[];
  isVerificationMode?: boolean;
  workflows?: Workflow[];
  setWorkflows: React.Dispatch<React.SetStateAction<Workflow[]>>;
}

const statusConfig: Record<TaskStatus, { icon: any, color: string, bg: string }> = {
  'Pending': { icon: Clock, color: 'text-slate-500', bg: 'bg-slate-50' },
  'In Progress': { icon: PlayCircle, color: 'text-blue-500', bg: 'bg-blue-50' },
  'Review': { icon: ClipboardList, color: 'text-amber-500', bg: 'bg-amber-50' },
  'Completed': { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50' },
};

const docStatusConfig: Record<DocumentStatus, { icon: any, color: string }> = {
  'Not Received': { icon: Clock, color: 'text-slate-400' },
  'Received': { icon: PackageCheck, color: 'text-indigo-500' },
  'Processing': { icon: PlayCircle, color: 'text-blue-500' },
  'Delivered': { icon: Truck, color: 'text-emerald-500' },
};



export default function TaskTracker({
  tasks,
  setTasks,
  clients,
  userRole,
  currentUser,
  onTaskClick,
  documents = [],
  staffList = [],
  isVerificationMode = false,
  workflows = [],
  setWorkflows
}: TaskTrackerProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [months, setMonths] = useState(1);
  const [checklist, setChecklist] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [confirm, setConfirm] = useState<{ isOpen: boolean, type: 'single' | 'all', id: string }>({ isOpen: false, type: 'single', id: '' });
  const [sortBy, setSortBy] = useState<'dueDate-asc' | 'dueDate-desc' | 'progress-desc' | 'progress-asc' | 'title-asc' | 'type-asc'>('dueDate-asc');
  const [activeSubTab, setActiveSubTab] = useState<'active' | 'verification' | 'completed' | 'workflows'>('active');

  const [validationError, setValidationError] = useState<{ taskId: string; unmetConditions: string[] } | null>(null);

  const handleOpenFile = async (doc: AppDocument) => {
    if (doc.type === 'Physical') {
      alert(`Physical Document "${doc.name}" is stored physically.\nLocation info: ${doc.notes || 'No notes specified.'}`);
      return;
    }
    if (!doc.filePath) {
      alert(`No file path specified for "${doc.name}"`);
      return;
    }
    if (window.electronAPI?.openFile) {
      const googleAccessToken = await getValidGoogleToken() || undefined;
      const res = await window.electronAPI.openFile({
        filePath: doc.filePath,
        googleDriveFileId: doc.googleDriveFileId,
        googleAccessToken
      });
      if (!res.success) {
        alert(`Failed to open document: ${res.error || 'Unknown error'}`);
      }
    } else {
      alert(`Web Browser Mode: Simulated opening file at path:\n${doc.filePath}`);
    }
  };

  const isAdmin = userRole === 'Admin';
  const activeStaffList = staffList.filter(s => !s.isArchived);

  const stats = React.useMemo(() => {
    return {
      pending: tasks.filter(t => t.status === 'Pending').length,
      inProgress: tasks.filter(t => t.status === 'In Progress').length,
      review: tasks.filter(t => t.status === 'Review').length,
      completed: tasks.filter(t => t.status === 'Completed').length,
    };
  }, [tasks]);

  const [newTask, setNewTask] = useState({
    title: '',
    clientId: '',
    type: 'GST' as Task['type'],
    assignedStaffIds: [] as string[],
    verificationCheckerId: '',
    month: new Date(officeDay()).toLocaleString('en-US',{month:'long',timeZone:'UTC'}),
    year: officeDay().slice(0,4),
    dueDate: officeDay(),
    status: 'Pending' as TaskStatus,
    priority: 'Medium' as TicketPriority
  });

  const handleCreateTask = () => {
    if (!newTask.title || !newTask.clientId) return;

    // Calculate initial task progress based on selected initial status
    const initialProgress =
      newTask.status === 'Completed' ? 100 :
        newTask.status === 'Review' ? 75 :
          newTask.status === 'In Progress' ? 25 : 0;

    const task: Task = {
      id: `task-${Date.now()}`,
      title: newTask.title,
      clientId: newTask.clientId,
      type: newTask.type,
      assignedStaffId: newTask.assignedStaffIds[0] || '', // Fallback primary assignee
      assignedStaffIds: newTask.assignedStaffIds,
      verificationCheckerId: newTask.verificationCheckerId || undefined,
      verificationStatus: 'Pending',
      month: newTask.month,
      year: newTask.year,
      dueDate: newTask.dueDate,
      status: newTask.status,
      priority: newTask.priority,
      progress: initialProgress,
      docStatus: 'Not Received',
      tickets: [],
      chat: []
    };

    const initial = workflows.find(w=>w.isActive && w.associatedTaskType===task.type)?.stages[0];
    if (initial && task.status !== initial.status) {
      const validation = validateWorkflowTransition({...task,status:initial.status},task.status,workflows,documents);
      if (!validation.allowed) return alert(validation.unmetConditions.join('\n'));
    }
    if (!currentUser) return;
    try {
      const batch = assignments(task, isAdmin ? months : 1, checklist, currentUser);
      if (batch.length > 1 && !window.confirm('Create '+batch.length+' monthly tasks through '+batch[batch.length-1].dueDate+'?')) return;
      setTasks([...batch, ...tasks]);
    } catch (error) { return alert(String(error)); }
    setMonths(1);
    setChecklist('');
    setShowAddModal(false);
    setNewTask({
      title: '',
      clientId: '',
      type: 'GST',
      assignedStaffIds: [],
      verificationCheckerId: '',
      month: new Date(officeDay()).toLocaleString('en-US',{month:'long',timeZone:'UTC'}),
      year: officeDay().slice(0,4),
      dueDate: officeDay(),
      status: 'Pending',
      priority: 'Medium'
    });
  };

  const handleUpdateStatus = (id: string, newStatus: TaskStatus) => {
    const taskObj = tasks.find(t => t.id === id);
    if (taskObj) {
      const validation = validateWorkflowTransition(taskObj, newStatus, workflows, documents);
      if (!validation.allowed) {
        setValidationError({ taskId: id, unmetConditions: validation.unmetConditions });
        return;
      }
    }
    setValidationError(null);
    setTasks(tasks.map(t => {
      if (t.id === id) {
        const progress = statusProgress(newStatus);
        return { ...t, status: newStatus, progress };
      }
      return t;
    }));
  };

  const handleDeleteTask = (id: string) => {
    setTasks(tasks.filter(t => t.id !== id));
  };

  const handleClearAllTasks = () => {
    setTasks([]);
  };

  // Helper to count tickets status
  const getTicketStats = (task: Task) => {
    const list = task.tickets || [];
    const open = list.filter(t => t.status === 'Open').length;
    return { open, total: list.length };
  };

  const taskExportConfigs = React.useMemo(() => [
    {
      label: 'Task Title',
      getValue: (t: Task) => t.title
    },
    {
      label: 'Client Organization',
      getValue: (t: Task) => {
        const client = clients.find(c => c.id === t.clientId);
        return client ? client.name : 'Unknown Client';
      }
    },
    {
      label: 'Task Type',
      getValue: (t: Task) => t.type
    },
    {
      label: 'Status',
      getValue: (t: Task) => t.status
    },
    {
      label: 'Verification Status',
      getValue: (t: Task) => t.verificationStatus || 'Pending'
    },
    {
      label: 'Due Date',
      getValue: (t: Task) => t.dueDate
    },
    {
      label: 'Assigned Staff',
      getValue: (t: Task) => {
        const primaryStaff = staffList.find(s => s.id === t.assignedStaffId);
        const assignees = (t.assignedStaffIds && t.assignedStaffIds.length > 0)
          ? t.assignedStaffIds.map(id => staffList.find(s => s.id === id)).filter(Boolean) as Staff[]
          : (primaryStaff ? [primaryStaff] : []);
        return assignees.map(s => s.name).join(', ') || 'Unassigned';
      }
    },
    {
      label: 'Verification Checker',
      getValue: (t: Task) => {
        const checker = staffList.find(s => s.id === t.verificationCheckerId);
        return checker ? checker.name : 'Auto-Verify';
      }
    },
    {
      label: 'Priority',
      getValue: (t: Task) => t.priority
    },
    {
      label: 'Progress (%)',
      getValue: (t: Task) => t.progress
    }
  ], [clients, staffList]);

  const sortedTasks = [...tasks].sort((a, b) => {
    switch (sortBy) {
      case 'dueDate-asc':
        return a.dueDate.localeCompare(b.dueDate);
      case 'dueDate-desc':
        return b.dueDate.localeCompare(a.dueDate);
      case 'progress-desc':
        return b.progress - a.progress;
      case 'progress-asc':
        return a.progress - b.progress;
      case 'title-asc':
        return a.title.localeCompare(b.title);
      case 'type-asc':
        return a.type.localeCompare(b.type);
      default:
        return 0;
    }
  });

  const visibleTasks = sortedTasks.filter(task => {
    if (!currentUser || currentUser.role === 'Admin') return true;
    const isAssignedToSubTicket = task.tickets?.some(ticket => ticket.assignedTo === currentUser.id);
    return task.assignedStaffId === currentUser.id ||
      task.assignedStaffIds?.includes(currentUser.id) ||
      task.verificationCheckerId === currentUser.id ||
      isAssignedToSubTicket;
  });

  const filteredTasks = visibleTasks.filter(task => {
    if (activeSubTab === 'active') {
      return task.status !== 'Completed';
    } else if (activeSubTab === 'verification') {
      // Verification tab: task must be completed but not verified
      const isCompleted = task.status === 'Completed';
      const isNotVerified = task.verificationStatus !== 'Completed';
      if (!isCompleted || !isNotVerified) return false;

      // If no checker is assigned, it shouldn't show in the verification queue
      if (!task.verificationCheckerId) return false;

      // If Staff (non-Admin), only show tasks where they are the assigned checker
      if (currentUser?.role !== 'Admin') {
        return task.verificationCheckerId === currentUser?.id;
      }
      return true;
    } else {
      // Completed tab: task is Completed AND (no checker assigned OR verification status is Completed)
      return task.status === 'Completed' && (!task.verificationCheckerId || task.verificationStatus === 'Completed');
    }
  });

  return (
    <div className={cn("space-y-8 animate-in fade-in duration-500", isFullscreen ? "fixed inset-0 z-50 bg-[#f8fafc] p-8 overflow-auto" : "slide-in-from-bottom-4")}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200/60 pb-5">
        <div>
          <h1 className="text-2xl font-black text-[#215893] font-display uppercase tracking-tight">Task & Operations Hub</h1>
          <p className="text-slate-500 text-sm font-medium mt-1">
              {activeSubTab === 'verification'
                ? 'Verification Queue - Manage and check completed tasks assigned to you for verification.'
                : activeSubTab === 'workflows'
                  ? 'Build custom validation checks and transition conditions for specialized engagements.'
                  : 'Lifecycle monitoring of GST, Tax, Tally Entry, and Statutory Audit tasks.'}
          </p>
        </div>
        {activeSubTab !== 'workflows' && (
          <div className="flex items-center gap-3 shrink-0">
            {/* Sorting Option */}
            <div className="flex items-center gap-2 bg-white px-3.5 py-1.5 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700 shadow-sm min-w-[200px]">
              <span className="text-slate-400 uppercase text-[9px] tracking-wider font-bold shrink-0">Sort By</span>
              <CustomSelect
                value={sortBy}
                onChange={(val) => setSortBy(val as any)}
                options={[
                  { value: 'dueDate-asc', label: 'Due Date (Earliest)' },
                  { value: 'dueDate-desc', label: 'Due Date (Latest)' },
                  { value: 'progress-desc', label: 'Progress (High to Low)' },
                  { value: 'progress-asc', label: 'Progress (Low to High)' },
                  { value: 'title-asc', label: 'Title (A-Z)' },
                  { value: 'type-asc', label: 'Type (A-Z)' }
                ]}
                className="bg-transparent border-none p-0 hover:bg-transparent font-extrabold uppercase text-[10px] tracking-wide text-[#215893] w-full"
                optionsClassName="w-48"
                size="sm"
              />
            </div>

            {activeSubTab === 'active' && isAdmin && (
              <button
                onClick={() => setConfirm({ isOpen: true, type: 'all', id: '' })}
                className="flex items-center gap-2 px-6 py-3 border border-rose-100 bg-rose-50 text-rose-600 rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-rose-100 transition-all shadow-sm shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                Clear All Tasks
              </button>
            )}
            {filteredTasks.length > 0 && (
              <button
                type="button"
                onClick={() => exportToCSV(filteredTasks, taskExportConfigs, `tasks_${activeSubTab}`)}
                className="flex items-center gap-2 px-6 py-3 border border-slate-200 bg-white text-slate-700 rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export CSV
              </button>
            )}
            {activeSubTab === 'active' && (
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 px-6 py-3 bg-[#215893] text-white rounded-2xl text-[10px] font-bold uppercase tracking-widest hover:bg-[#1a4675] transition-all shadow-xl shadow-blue-100 shrink-0"
              >
                <Plus className="w-4 h-4" />
                New Task
              </button>
            )}
          </div>
        )}
      </div>

      {/* High-Contrast Status Counters Ribbon */}
      {activeSubTab !== 'workflows' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-slate-400" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Pending Intake</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{stats.pending}</h4>
              </div>
              <Inbox className="w-5 h-5 text-slate-400 shrink-0" />
            </div>
          </div>

          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-blue-500" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-blue-500 uppercase tracking-wider">In Progress</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{stats.inProgress}</h4>
              </div>
              <Activity className="w-5 h-5 text-blue-500 shrink-0" />
            </div>
          </div>

          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-amber-500" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">Under Review</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{stats.review}</h4>
              </div>
              <Search className="w-5 h-5 text-amber-500 shrink-0" />
            </div>
          </div>

          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-emerald-500" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-wider">Completed</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{stats.completed}</h4>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            </div>
          </div>
        </div>
      )}

      {/* Sub-tabs header for Tasks Tracker */}
      <div className="flex border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveSubTab('active')}
          className={cn(
            "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all",
            activeSubTab === 'active'
              ? "border-[#215893] text-[#215893]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          )}
        >
          Active Tasks
        </button>
        <button
          onClick={() => setActiveSubTab('verification')}
          className={cn(
            "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all",
            activeSubTab === 'verification'
              ? "border-[#215893] text-[#215893]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          )}
        >
          Verification
        </button>
        <button
          onClick={() => setActiveSubTab('completed')}
          className={cn(
            "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all",
            activeSubTab === 'completed'
              ? "border-[#215893] text-[#215893]"
              : "border-transparent text-slate-500 hover:text-slate-800"
          )}
        >
          Completed Tasks
        </button>
        {isAdmin && (
          <button
            onClick={() => setActiveSubTab('workflows')}
            className={cn(
              "px-4 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-1.5",
              activeSubTab === 'workflows'
                ? "border-[#215893] text-[#215893]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            )}
          >
            <GitBranch className="w-4 h-4" />
            Workflows
          </button>
        )}
      </div>

      <div className="space-y-6">
        {/* Add Task Modal */}
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <div className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-md shadow-2xl p-8 space-y-6 animate-in zoom-in duration-200">
              <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                <h3 className="font-bold text-[#215893] uppercase text-xs tracking-widest">Create New Task Engagement</h3>
                <button onClick={() => setShowAddModal(false)}><X className="w-5 h-5 text-slate-400" /></button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Task Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Monthly GST Filing"
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-[#215893] text-slate-900 font-semibold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Client</label>
                    <CustomSelect
                      value={newTask.clientId}
                      onChange={(val) => setNewTask({ ...newTask, clientId: val })}
                      options={[
                        { value: '', label: 'Choose Client...' },
                        ...clients.map(c => ({ value: c.id, label: c.name }))
                      ]}
                      placeholder="Choose Client..."
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Task Type</label>
                    <CustomSelect
                      value={newTask.type}
                      onChange={(val) => setNewTask({ ...newTask, type: val as any })}
                      options={[
                        { value: 'GST', label: 'GST Compliance' },
                        { value: 'Tax', label: 'Income Tax' },
                        { value: 'TDS', label: 'TDS / TCS Returns' },
                        { value: 'MCA/ROC', label: 'MCA / ROC Corporate' },
                        { value: 'Statutory', label: 'Statutory Audit' },
                        { value: 'Internal', label: 'Internal Audit' },
                        { value: 'Audit', label: 'Tax & Compliance Audit' },
                        { value: 'Tally Entry', label: 'Accounting (Tally)' },
                        { value: 'Payroll', label: 'Payroll & PF/ESI' },
                        { value: 'Consulting', label: 'Financial Advisory & Consulting' }
                      ]}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Assign Staff (Multiple)</label>
                  <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-md">
                    {activeStaffList.map(s => {
                      const isSelected = newTask.assignedStaffIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            const ids = isSelected
                              ? newTask.assignedStaffIds.filter(id => id !== s.id)
                              : [...newTask.assignedStaffIds, s.id];
                            setNewTask({ ...newTask, assignedStaffIds: ids });
                          }}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border",
                            isSelected
                              ? "bg-[#215893] text-white border-[#215893] shadow-sm"
                              : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                          )}
                        >
                          <div className={cn("w-1.5 h-1.5 rounded-full", isSelected ? "bg-white" : "bg-slate-300")} />
                          <span>{s.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {isAdmin ? (
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Verification Checker</label>
                      <CustomSelect
                        value={newTask.verificationCheckerId}
                        onChange={(val) => setNewTask({ ...newTask, verificationCheckerId: val })}
                        options={[
                          { value: '', label: 'No Checker (Auto-Verify)' },
                          ...activeStaffList.map(s => ({ value: s.id, label: s.name }))
                        ]}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Verification Checker</label>
                      <div className="w-full p-3 bg-slate-100 border border-slate-200 rounded-md text-sm text-slate-500 font-semibold select-none">
                        Only Admins can assign checker
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Due Date</label>
                    <input
                      type="date"
                      value={newTask.dueDate}
                      onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-[#215893] text-slate-900 font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Initial Status</label>
                    <CustomSelect
                      value={newTask.status}
                      onChange={(val) => setNewTask({ ...newTask, status: val as TaskStatus })}
                      options={[
                        { value: 'Pending', label: 'Pending' },
                        { value: 'In Progress', label: 'In Progress' },
                        { value: 'Review', label: 'Review' },
                        { value: 'Completed', label: 'Completed' }
                      ]}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">Priority</label>
                    <CustomSelect
                      value={newTask.priority}
                      onChange={(val) => setNewTask({ ...newTask, priority: val as TicketPriority })}
                      options={[
                        { value: 'Low', label: 'Low' },
                        { value: 'Medium', label: 'Medium' },
                        { value: 'High', label: 'High' },
                        { value: 'Critical', label: 'Critical' }
                      ]}
                    />
                  </div>
                </div>
              </div>
              <details className="text-xs text-slate-600 space-y-2">
                <summary className="cursor-pointer font-bold text-[#215893]">{isAdmin ? 'Repeat and document checklist' : 'Document checklist'}</summary>
                {isAdmin && <label className="block">Monthly tasks including this one
                  <input type="number" min={1} max={12} value={months || ''} onChange={e=>setMonths(Number(e.target.value))}
                    className="ml-2 w-16 p-2 bg-slate-50 border border-slate-200 rounded-md" />
                </label>}
                <textarea value={checklist} onChange={e=>setChecklist(e.target.value)} aria-label="Document checklist"
                  placeholder="One required document per line. Saved as draft client queries."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md" />
              </details>
              <button
                onClick={handleCreateTask}
                className="w-full py-3 bg-[#215893] text-white rounded-md font-bold text-xs uppercase tracking-widest hover:bg-[#1a4675] transition-all shadow-xl shadow-blue-100"
              >
                Launch Task
              </button>
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeSubTab}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.15 }}
            className="space-y-6"
          >
            {activeSubTab === 'workflows' ? (
              <div className="bg-[#fafbfe] rounded-2xl border border-slate-200 overflow-hidden shadow-sm h-[750px] flex flex-col">
                <WorkflowBuilder
                  workflows={workflows}
                  setWorkflows={setWorkflows}
                  documents={documents}
                  tasks={tasks}
                />
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="bg-white rounded-md border border-slate-100 shadow-sm p-12 text-center">
                <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="font-bold text-slate-700 text-sm">No tasks found</h3>
                <p className="text-slate-400 text-xs mt-1">There are no tasks in this queue matching your current filters.</p>
              </div>
            ) : (
              filteredTasks.map((task) => {
                const client = clients.find(c => c.id === task.clientId);
                const primaryStaff = staffList.find(s => s.id === task.assignedStaffId);

                // Resolve multi-assignees
                const assignees = (task.assignedStaffIds && task.assignedStaffIds.length > 0)
                  ? task.assignedStaffIds.map(id => staffList.find(s => s.id === id)).filter(Boolean) as Staff[]
                  : (primaryStaff ? [primaryStaff] : []);

                const docConfig = docStatusConfig[task.docStatus] || { icon: Clock, color: 'text-slate-400' };
                const ticketsCount = getTicketStats(task);
                const chatCount = task.chat ? task.chat.length : 0;

                const statusCardStyles =
                  task.status === 'Completed' ? "bg-white border-emerald-100 hover:border-emerald-200" :
                    task.status === 'Review' ? "bg-white border-amber-100 hover:border-amber-200" :
                      task.status === 'In Progress' ? "bg-white border-blue-100 hover:border-blue-200" :
                        "bg-white border-slate-200 hover:border-slate-300";

                return (
                  <div key={task.id} className={cn("rounded-md border shadow-sm pl-6 pr-6 py-5 hover:shadow-lg transition-all group relative bg-white",
                    task.status === 'Completed' ? "border-emerald-100 hover:border-emerald-200 hover:shadow-emerald-500/5" :
                      task.status === 'Review' ? "border-amber-100 hover:border-amber-200 hover:shadow-amber-500/5" :
                        task.status === 'In Progress' ? "border-blue-100 hover:border-blue-200 hover:shadow-blue-500/5" :
                          "border-slate-100 hover:border-slate-200 hover:shadow-slate-500/5"
                  )}>
                    {/* Permanent, color-coded left indicator strip for quick identification */}
                    <div className={cn("absolute top-0 left-0 w-1.5 h-full rounded-l-3xl transition-all",
                      task.status === 'Completed' ? "bg-emerald-500" :
                        task.status === 'Review' ? "bg-amber-500" :
                          task.status === 'In Progress' ? "bg-blue-500" : "bg-slate-400"
                    )} />

                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                      {/* Main Content Info Column */}
                      <div className="flex-1 min-w-0 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn("px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border",
                            task.type === 'GST' ? "bg-amber-50 text-amber-700 border-amber-200" :
                              task.type === 'Tally Entry' ? "bg-blue-50 text-blue-700 border-blue-200" :
                                task.type === 'Tax' ? "bg-rose-50 text-rose-700 border-rose-200" :
                                  task.type === 'Internal' ? "bg-purple-50 text-purple-700 border-purple-200" :
                                    task.type === 'TDS' ? "bg-sky-50 text-sky-700 border-sky-200" :
                                      task.type === 'MCA/ROC' ? "bg-violet-50 text-violet-700 border-violet-200" :
                                        task.type === 'Payroll' ? "bg-teal-50 text-teal-700 border-teal-200" :
                                          task.type === 'Consulting' ? "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200" :
                                            task.type === 'Audit' ? "bg-indigo-50 text-indigo-700 border-indigo-200" :
                                              "bg-emerald-50 text-emerald-700 border-emerald-200"
                          )}>
                            {task.type} {task.tdsSection ? `| ${task.tdsSection}` : ''}
                          </span>
                          {task.month && (
                            <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border border-slate-200">
                              {task.month} {task.year}
                            </span>
                          )}
                          <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border",
                            (task.priority || 'Medium') === 'Critical' ? "bg-rose-50 text-rose-700 border-rose-100" :
                              (task.priority || 'Medium') === 'High' ? "bg-amber-50 text-amber-700 border-amber-100" :
                                (task.priority || 'Medium') === 'Medium' ? "bg-blue-50 text-blue-700 border-blue-100" :
                                  "bg-slate-50 text-slate-700 border-slate-200"
                          )}>
                            {(task.priority || 'Medium') === 'Critical' || (task.priority || 'Medium') === 'High' ? (
                              <Flame className="w-2.5 h-2.5 shrink-0" />
                            ) : (
                              <Flag className="w-2.5 h-2.5 shrink-0" />
                            )}
                            {(task.priority || 'Medium')}
                          </span>

                          {task.status === 'Completed' && task.verificationCheckerId && (
                            <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border",
                              task.verificationStatus === 'Completed' ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                                task.verificationStatus === 'In Progress' ? "bg-blue-50 text-blue-700 border-blue-100" :
                                  "bg-amber-50 text-amber-700 border-amber-100"
                            )}>
                              Verify: {task.verificationStatus || 'Pending'}
                            </span>
                          )}

                          <button
                            onClick={() => onTaskClick(task.id)}
                            className="font-bold text-slate-800 text-sm font-display tracking-tight text-left hover:text-[#215893] hover:underline decoration-2 transition-all uppercase truncate"
                          >
                            {task.title}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 text-xs pt-1">
                          <div>
                            <p className="text-[9px] uppercase font-black text-slate-400 tracking-wider min-h-[20px] mb-1">Client Organization</p>
                            <p className="font-extrabold text-slate-800 truncate max-w-[180px]">{client?.name}</p>
                          </div>

                          {activeSubTab === 'verification' ? (
                            <div>
                              <p className="text-[9px] uppercase font-black text-slate-400 tracking-wider min-h-[20px] mb-1">Verification Status</p>
                              <CustomSelect
                                size="sm"
                                value={task.verificationStatus || 'Pending'}
                                disabled={task.verificationCheckerId !== currentUser?.id}
                                onChange={(val) => {
                                  const newVerStatus = val as any;
                                  setTasks(tasks.map(t => {
                                    if (t.id === task.id) {
                                      return { ...t, verificationStatus: newVerStatus };
                                    }
                                    return t;
                                  }));
                                }}
                                options={[
                                  { value: 'Pending', label: 'Pending' },
                                  { value: 'In Progress', label: 'In Progress' },
                                  { value: 'Completed', label: 'Completed (Close)' }
                                ]}
                                className="bg-transparent border-none text-amber-600 hover:bg-amber-50/50 shadow-none font-extrabold py-0.5 px-0 focus:ring-0 max-w-[140px]"
                                optionsClassName="text-slate-800 w-[160px]"
                              />
                            </div>
                          ) : (
                            <div>
                              <p className="text-[9px] uppercase font-black text-slate-400 tracking-wider min-h-[20px] mb-1">Task Status</p>
                              <CustomSelect
                                size="sm"
                                value={task.status}
                                disabled={activeSubTab === 'completed'}
                                onChange={(val) => handleUpdateStatus(task.id, val as TaskStatus)}
                                options={[
                                  { value: 'Pending', label: 'Pending' },
                                  { value: 'In Progress', label: 'In Progress' },
                                  { value: 'Review', label: 'Review' },
                                  { value: 'Completed', label: 'Completed' }
                                ]}
                                className="bg-transparent border-none text-[#215893] hover:bg-[#215893]/5 shadow-none font-extrabold py-0.5 px-0 focus:ring-0 max-w-[130px]"
                                optionsClassName="text-slate-800 w-[140px]"
                              />
                            </div>
                          )}

                          <div>
                            <p className="text-[9px] uppercase font-black text-slate-400 tracking-wider min-h-[20px] mb-1">Task Owners</p>
                            <div className="flex items-center gap-1.5">
                              {assignees.length === 0 ? (
                                <p className="font-extrabold text-slate-500 text-xs">Unassigned</p>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <div className="flex -space-x-1.5 overflow-hidden">
                                    {assignees.slice(0, 3).map((assignee, idx) => (
                                      <div
                                        key={assignee.id}
                                        className="w-5 h-5 rounded-full bg-[#215893] text-white flex items-center justify-center text-[8px] font-bold ring-2 ring-white uppercase shrink-0 leading-none"
                                        title={assignee.name}
                                      >
                                        {assignee.name[0]}
                                      </div>
                                    ))}
                                    {assignees.length > 3 && (
                                      <div
                                        className="w-5 h-5 rounded-full bg-slate-300 text-slate-600 flex items-center justify-center text-[8px] font-bold ring-2 ring-white shrink-0 leading-none"
                                        title={assignees.slice(3).map(a => a.name).join(', ')}
                                      >
                                        +{assignees.length - 3}
                                      </div>
                                    )}
                                  </div>
                                  <span className="font-extrabold text-slate-700 truncate max-w-[80px]" title={assignees.map(a => a.name).join(', ')}>
                                    {assignees.map(a => a.name).join(', ')}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div>
                            <p className="text-[9px] uppercase font-black text-slate-400 tracking-wider min-h-[20px] mb-1">Verification Checker</p>
                            {task.verificationCheckerId ? (
                              <div className="flex items-center gap-1.5">
                                <div className="w-5 h-5 rounded-full bg-amber-500 text-white flex items-center justify-center text-[8px] font-bold uppercase shrink-0 leading-none">
                                  {staffList.find(s => s.id === task.verificationCheckerId)?.name?.[0] ?? '?'}
                                </div>
                                <p className="font-extrabold text-slate-700 truncate" title={staffList.find(s => s.id === task.verificationCheckerId)?.name ?? ''}>
                                  {staffList.find(s => s.id === task.verificationCheckerId)?.name ?? 'Unknown'}
                                </p>
                              </div>
                            ) : (
                              <p className="font-semibold text-slate-400 italic">Auto-Verify</p>
                            )}
                          </div>

                          <div>
                            <p className="text-[9px] uppercase font-black text-slate-400 tracking-wider min-h-[20px] mb-1">Statutory Deadline</p>
                            <p className="font-extrabold text-rose-500 tabular-nums">{task.dueDate}</p>
                          </div>
                        </div>

                        {/* Sub-issues and Chat metrics */}
                        <div className="flex items-center gap-4 text-slate-400 text-[10px] pt-1.5 border-t border-slate-50">
                          <span className={cn("inline-flex items-center gap-1 font-semibold", ticketsCount.open > 0 ? "text-amber-600 font-bold" : "text-slate-400")}>
                            <AlertCircle className="w-3 h-3" />
                            {ticketsCount.open} / {ticketsCount.total} Issues
                          </span>
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-100" />
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-400">
                            <MessageSquare className="w-3 h-3" />
                            {chatCount} Chats
                          </span>
                          {documents.filter(d => d.linkedTaskId === task.id).length > 0 && (
                            <>
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-100" />
                              <span className="inline-flex items-center gap-1 font-bold text-[#215893]">
                                <Paperclip className="w-3 h-3" />
                                {documents.filter(d => d.linkedTaskId === task.id).length} Docs
                              </span>
                            </>
                          )}
                        </div>

                        {/* Horizontal list of linked documents */}
                        {documents.filter(d => d.linkedTaskId === task.id).length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-50">
                            {documents.filter(d => d.linkedTaskId === task.id).map(doc => (
                              <button
                                key={doc.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenFile(doc);
                                }}
                                className={cn(
                                  "inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase border transition-all hover:bg-slate-100",
                                  doc.type === 'Digital'
                                    ? "bg-blue-50/50 text-blue-700 border-blue-100 hover:border-blue-300"
                                    : "bg-amber-50/50 text-amber-700 border-amber-100 hover:border-amber-300"
                                )}
                                title={doc.type === 'Digital' ? `Locate: ${doc.filePath}` : `Shelf: ${doc.notes}`}
                              >
                                <Paperclip className="w-2.5 h-2.5 shrink-0" />
                                <span className="max-w-[120px] truncate">{doc.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Right Column: Progress & Actions */}
                      <div className="flex items-center gap-6 w-full lg:w-auto pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100 shrink-0 justify-between lg:justify-end">
                        {/* Progress */}
                        <div className="w-36 space-y-1.5">
                          <div className="flex justify-between items-center text-[9px] font-black text-slate-400 uppercase tracking-wider">
                            <span>Progress</span>
                            <span className="font-black text-slate-700 tabular-nums">{task.progress}%</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden relative shadow-inner">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${task.progress}%` }}
                              className={cn("h-full rounded-full transition-all duration-500",
                                task.status === 'Completed' ? "bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.7)]" :
                                  task.status === 'Review' ? "bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.7)]" :
                                    task.status === 'In Progress' ? "bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.7)]" :
                                      "bg-slate-400 shadow-[0_0_8px_rgba(148,163,184,0.3)]"
                              )}
                              transition={{ duration: 0.8, ease: "easeOut" }}
                            />
                          </div>
                        </div>

                        {/* Actions: Open Task details in right corner */}
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onTaskClick(task.id)}
                            className="flex items-center gap-1 px-4 py-2 bg-[#215893] text-white hover:bg-slate-900 rounded-2xl text-[10px] font-extrabold uppercase tracking-wider transition-all shadow-md active:scale-95"
                            title="Open Task Details"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          {activeSubTab === 'active' && isAdmin && (
                            <button
                              onClick={() => setConfirm({ isOpen: true, type: 'single', id: task.id })}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-2xl transition-all"
                              title="Delete Task"
                            >
                              <Trash2 className="w-4.5 h-4.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    {validationError && validationError.taskId === task.id && (
                      <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs space-y-2 animate-in slide-in-from-top-1 relative">
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-1.5 font-bold text-amber-900">
                            <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                            Transition Blocked: Unmet Workflow Conditions
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); setValidationError(null); }} className="text-amber-400 hover:text-amber-800 p-0.5 rounded cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <ul className="list-disc list-inside pl-1 space-y-1 font-semibold text-amber-700">
                          {validationError.unmetConditions.map((cond, idx) => (
                            <li key={idx}>{cond}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <ConfirmDialog
        isOpen={confirm.isOpen}
        onClose={() => setConfirm({ ...confirm, isOpen: false })}
        onConfirm={() => confirm.type === 'all' ? handleClearAllTasks() : handleDeleteTask(confirm.id)}
        title={confirm.type === 'all' ? "Clear Task History?" : "Delete Task Record?"}
        message={confirm.type === 'all' ? "Move all tasks to the Recycle Bin on this device?" : "Move this task to the Recycle Bin on this device?"}
        confirmLabel={confirm.type === 'all' ? "Clear All" : "Delete Task"}
      />
    </div>
  );
}
