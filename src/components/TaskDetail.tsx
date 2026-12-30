import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, CheckSquare, Plus, Send, Check,
  ExternalLink, ShieldAlert,
  MessageSquare, Clock, CheckCircle2, AlertCircle,
  Flame, ChevronDown, X, Flag, Filter, Trash2, RotateCcw, Circle,
  FolderOpen, FileText, FileDown, Paperclip, Search, Smile, Reply,
  CornerDownRight, Edit3, MoreHorizontal, Sparkles, Share2, Info, Bell,
  HelpCircle, History, Copy, Lock, FileQuestion, ShieldCheck
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { 
  Task, Ticket, TicketPriority, ChatMessage, ChatAttachment, Client, Staff, 
  UserRole, User as UserType, AppDocument, TaskStatus, Company, Workflow,
  ClientQuery, ClientQueryStatus, ClientQueryCategory, TaskAuditLog, TaskAuditAction
} from '../types/task';
import { cn } from '../lib/utils';
import CustomSelect from './ui/CustomSelect';
import { isInappropriateContent } from '../lib/workdesk';
import { validateWorkflowTransition } from '../lib/workflow';
import { getValidGoogleToken } from '../lib/googleDrive';

const statusColorsMap: Record<TaskStatus, string> = {
  'Pending': '#f59e0b',     // Amber 500
  'In Progress': '#3b82f6',  // Blue 500
  'Review': '#8b5cf6',       // Violet 500
  'Completed': '#10b981',    // Emerald 500
};

const suggestedSubtasksMap: Record<Task['type'], string[]> = {
  GST: [
    'Retrieve GSTR-1 & GSTR-3B data sheets',
    'Reconcile Purchase Register with GSTR-2B',
    'Prepare GSTR-1 Draft & Obtain Client Approval',
    'File GSTR-1 and GSTR-3B returns'
  ],
  Tax: [
    'Collect Form 16, 26AS, and AIS statements',
    'Compute total income and tax liability',
    'File Income Tax Return (ITR)',
    'Send filing confirmation and e-verification'
  ],
  'Tally Entry': [
    'Collect bank statements and sales invoices',
    'Import transactions to Tally ERP',
    'Perform bank reconciliation',
    'Generate monthly P&L and Balance Sheet'
  ],
  Statutory: [
    'Send audit engagement letter and checklist',
    'Verify trial balance and ledger entries',
    'Verify statutory compliance (TDS, GST, PF/ESI)',
    'Prepare draft audit report and notes'
  ],
  Internal: [
    'Review internal operational controls',
    'Prepare monthly MIS reports',
    'Conduct departmental review meetings'
  ],
  TDS: [
    'Collect TDS challans and deduction registers',
    'Validate PANs and verify section-wise rates',
    'Generate and validate quarterly FVU return (Form 24Q / 26Q / 27Q)',
    'Download Conso file & generate Form 16 / 16A certificates'
  ],
  'MCA/ROC': [
    'Draft Board Resolutions & annual meeting minutes',
    'Collate financial statements and Director disclosures',
    'Prepare ROC e-forms (AOC-4 / MGT-7 / DIR-3 KYC)',
    'Upload forms on MCA portal & generate payment SRN challans'
  ],
  Payroll: [
    'Collate monthly attendance, timesheets, and leaves',
    'Calculate gross pay, PF, ESI, professional tax, and net salary',
    'Generate employee payslips & bank disbursement advisory',
    'Deposit monthly PF/ESI challans on official portals'
  ],
  Audit: [
    'Issue audit engagement documentation & sample queries',
    'Perform substantive analytical procedures & vouching',
    'Discuss significant audit findings with management',
    'Issue final Independent Auditor Report & Form 3CD'
  ],
  Consulting: [
    'Review client transaction structure & relevant legal provisions',
    'Conduct technical case law and statutory research',
    'Draft written advisory note & executive memorandum',
    'Present strategic recommendations to client board'
  ]
};

const QUICK_EMOJIS = ['👍', '❤️', '🎯', '🚀', '💡', '👏'];

interface TaskDetailProps {
  taskId: string;
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  clients: Client[];
  staffList: Staff[];
  userRole: UserRole;
  currentUser: UserType;
  documents: AppDocument[];
  companies?: Company[];
  onNavigateToClient: (clientName: string) => void;
  onNavigateToBilling: (clientName: string) => void;
  onNavigateToLedger: (clientName: string) => void;
  onNavigateToTeam: (staffName: string) => void;
  onNavigateToUploadDoc?: (taskId: string, clientId: string) => void;
  onClose: () => void;
  workflows?: Workflow[];
}

export default function TaskDetail({
  taskId,
  tasks,
  setTasks,
  clients,
  staffList,
  userRole,
  currentUser,
  documents,
  companies = [],
  onNavigateToClient,
  onNavigateToBilling,
  onNavigateToLedger,
  onNavigateToTeam,
  onNavigateToUploadDoc,
  onClose,
  workflows = [],
}: TaskDetailProps) {
  const task = tasks.find(t => t.id === taskId);
  const activeStaffList = staffList.filter(s => !s.isArchived);
  const client = clients.find(c => c.id === task?.clientId);
  const staff = staffList.find(s => s.id === task?.assignedStaffId);
  const linkedDocs = documents.filter(d => d.linkedTaskId === task?.id);
  const assignees = (task?.assignedStaffIds && task.assignedStaffIds.length > 0)
    ? task.assignedStaffIds.map(id => staffList.find(s => s.id === id)).filter(Boolean) as Staff[]
    : (staff ? [staff] : []);

  const handleOpenFile = async (doc: AppDocument | ChatAttachment) => {
    if (doc.type === 'Physical') {
      alert(`Physical Document "${doc.name}" is stored physically.`);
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
        googleDriveFileId: (doc as AppDocument).googleDriveFileId,
        googleAccessToken
      });
      if (!res.success) {
        alert(`Failed to open document: ${res.error || 'Unknown error'}`);
      }
    } else {
      alert(`Web Browser Mode: Simulated opening file at path:\n${doc.filePath}`);
    }
  };

  // ── Upgraded Chat System State ──
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>(['all']); // 'all' or specific user ids
  const [showRecipientDropdown, setShowRecipientDropdown] = useState(false);
  const [validationError, setValidationError] = useState<string[] | null>(null);
  
  // Chat Reply, Edit, Attachment & Emoji Picker States
  const [replyToMsg, setReplyToMsg] = useState<{ id: string; senderName: string; text: string } | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState('');
  const [activeEmojiPickerMsgId, setActiveEmojiPickerMsgId] = useState<string | null>(null);
  const [showAttachDocPicker, setShowAttachDocPicker] = useState(false);
  const [selectedAttachments, setSelectedAttachments] = useState<ChatAttachment[]>([]);
  
  const chatEndRef = useRef<HTMLDivElement>(null);



  // Get all relevant users for this task
  const getAllRelevantUsers = (): Array<{ id: string; name: string; role: UserRole }> => {
    const users: Array<{ id: string; name: string; role: UserRole }> = [];
    
    // Dynamically resolve admin from active company settings
    const activeCompany = companies.find(c => c.id === currentUser.companyId);
    let adminId = 'admin1';
    let adminName = 'Murali (Admin)';
    
    if (activeCompany && activeCompany.ownerEmail) {
      adminId = `admin-${activeCompany.ownerEmail}`;
      const emailPrefix = activeCompany.ownerEmail.split('@')[0];
      const capitalized = emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
      adminName = `${capitalized} (Admin)`;
    } else if (currentUser.role === 'Admin') {
      adminId = currentUser.id;
      adminName = `${currentUser.name} (Admin)`;
    }
    
    users.push({ id: adminId, name: adminName, role: 'Admin' });

    // Add all assigned staff
    assignees.forEach(a => {
      users.push({ id: a.id, name: a.name, role: 'Staff' });
    });
    // Add verification checker if exists and not already added
    if (task.verificationCheckerId) {
      const checker = staffList.find(s => s.id === task.verificationCheckerId);
      if (checker && !users.find(u => u.id === checker.id)) {
        users.push({ id: checker.id, name: checker.name, role: 'Staff' });
      }
    }
    return users;
  };

  // ── Issue Tracker State ──
  const [showAddIssue, setShowAddIssue] = useState(false);
  const [issueFilter, setIssueFilter] = useState<'All' | 'Open' | 'In Progress' | 'Blocked' | 'Resolved'>('All');
  const [showDocsDropdown, setShowDocsDropdown] = useState(false);
  const [showAssigneeDropdown, setShowAssigneeDropdown] = useState(false);
  const [showCheckerDropdown, setShowCheckerDropdown] = useState(false);
  const [newIssue, setNewIssue] = useState<{
    title: string;
    priority: TicketPriority;
    assignedTo: string;
    dueDate: string;
    notes: string;
    status: Ticket['status'];
    linkedDocId: string;
  }>({
    title: '',
    priority: 'Medium',
    assignedTo: task?.assignedStaffId || '',
    dueDate: '',
    notes: '',
    status: 'Open',
    linkedDocId: '',
  });

  // ── Workspace Tab State (Sub-tasks, Client Queries PBC, Audit Trail) ──
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<'subtasks' | 'queries' | 'audit'>('subtasks');

  // ── Client Query & Audit Observation Tracker (PBC) State ──
  const [showAddQuery, setShowAddQuery] = useState(false);
  const [queryFilter, setQueryFilter] = useState<'All' | 'Open' | 'Responded' | 'Resolved'>('All');
  const [newQueryCategory, setNewQueryCategory] = useState<ClientQueryCategory>('Bank Clarification');
  const [newQueryQuestion, setNewQueryQuestion] = useState('');
  const [newQueryRefDoc, setNewQueryRefDoc] = useState('');
  const [newQueryAmount, setNewQueryAmount] = useState<string>('');
  const [editingResponseQueryId, setEditingResponseQueryId] = useState<string | null>(null);
  const [clientResponseInput, setClientResponseInput] = useState('');
  const [editingResolutionQueryId, setEditingResolutionQueryId] = useState<string | null>(null);
  const [resolutionNoteInput, setResolutionNoteInput] = useState('');

  // ── Audit Trail State ──
  const [auditFilter, setAuditFilter] = useState<string>('All');
  const [showAddAuditNote, setShowAddAuditNote] = useState(false);
  const [newAuditNoteText, setNewAuditNoteText] = useState('');

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [task?.chat]);

  if (!task) {
    return (
      <div className="p-8 text-center bg-white rounded-md border border-slate-100">
        <p className="text-slate-500 font-medium">Task not found or has been deleted.</p>
        <button onClick={onClose} className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-md text-xs font-bold uppercase">
          Close Tab
        </button>
      </div>
    );
  }

  const handleUpdateField = (
    updates: Partial<Task>, 
    auditAction?: TaskAuditAction, 
    auditDesc?: string, 
    prevVal?: string, 
    newVal?: string
  ) => {
    let updatedLogs = task.auditLogs || [];
    if (auditAction && auditDesc) {
      const newLog: TaskAuditLog = {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        action: auditAction,
        description: auditDesc,
        previousValue: prevVal,
        newValue: newVal
      };
      updatedLogs = [newLog, ...updatedLogs];
    }

    setTasks(tasks.map(t => {
      if (t.id === taskId) {
        return { 
          ...t, 
          ...updates,
          ...(auditAction ? { auditLogs: updatedLogs } : {})
        };
      }
      return t;
    }));
  };

  // ── Client Query & PBC Handlers ──
  const handleCreateQuery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQueryQuestion.trim()) return;

    const existingQueries = task.clientQueries || [];
    const queryNo = `PBC-${String(existingQueries.length + 1).padStart(3, '0')}`;
    const amountVal = newQueryAmount ? parseFloat(newQueryAmount) : undefined;

    const newQ: ClientQuery = {
      id: `query-${Date.now()}`,
      queryNo,
      category: newQueryCategory,
      question: newQueryQuestion.trim(),
      referenceDoc: newQueryRefDoc.trim() || undefined,
      amountInvolved: amountVal && !isNaN(amountVal) ? amountVal : undefined,
      status: 'Sent to Client',
      raisedBy: currentUser.name,
      raisedAt: new Date().toISOString()
    };

    const updatedQueries = [...existingQueries, newQ];
    handleUpdateField(
      { clientQueries: updatedQueries },
      'Query Raised',
      `Raised audit query ${queryNo} (${newQueryCategory}): "${newQueryQuestion.trim().substring(0, 60)}${newQueryQuestion.length > 60 ? '...' : ''}"`
    );

    setNewQueryQuestion('');
    setNewQueryRefDoc('');
    setNewQueryAmount('');
    setShowAddQuery(false);
  };

  const handleUpdateQueryStatus = (queryId: string, newStatus: ClientQueryStatus) => {
    const updatedQueries = (task.clientQueries || []).map(q => {
      if (q.id === queryId) {
        return {
          ...q,
          status: newStatus,
          resolvedBy: (newStatus === 'Resolved' || newStatus === 'Waived') ? currentUser.name : q.resolvedBy,
          resolvedAt: (newStatus === 'Resolved' || newStatus === 'Waived') ? new Date().toISOString() : q.resolvedAt,
        };
      }
      return q;
    });

    const targetQuery = (task.clientQueries || []).find(q => q.id === queryId);
    handleUpdateField(
      { clientQueries: updatedQueries },
      newStatus === 'Resolved' ? 'Query Resolved' : 'Field Edit',
      `Query ${targetQuery?.queryNo || 'PBC'} status updated to "${newStatus}"`,
      targetQuery?.status,
      newStatus
    );
  };

  const handleSaveClientResponse = (queryId: string) => {
    if (!clientResponseInput.trim()) return;
    const updatedQueries = (task.clientQueries || []).map(q => {
      if (q.id === queryId) {
        return {
          ...q,
          clientResponse: clientResponseInput.trim(),
          respondedAt: new Date().toISOString(),
          status: 'Client Responded' as const
        };
      }
      return q;
    });

    const targetQuery = (task.clientQueries || []).find(q => q.id === queryId);
    handleUpdateField(
      { clientQueries: updatedQueries },
      'Query Responded',
      `Recorded client response for ${targetQuery?.queryNo || 'PBC'}`
    );

    setEditingResponseQueryId(null);
    setClientResponseInput('');
  };

  const handleSaveResolutionNote = (queryId: string) => {
    const updatedQueries = (task.clientQueries || []).map(q => {
      if (q.id === queryId) {
        return {
          ...q,
          resolutionNote: resolutionNoteInput.trim() || undefined,
          status: 'Resolved' as const,
          resolvedBy: currentUser.name,
          resolvedAt: new Date().toISOString()
        };
      }
      return q;
    });

    const targetQuery = (task.clientQueries || []).find(q => q.id === queryId);
    handleUpdateField(
      { clientQueries: updatedQueries },
      'Query Resolved',
      `Resolved query ${targetQuery?.queryNo || 'PBC'} with audit conclusion`
    );

    setEditingResolutionQueryId(null);
    setResolutionNoteInput('');
  };

  const handleDeleteQuery = (queryId: string) => {
    if (!confirm("Are you sure you want to delete this query observation?")) return;
    const targetQuery = (task.clientQueries || []).find(q => q.id === queryId);
    const updatedQueries = (task.clientQueries || []).filter(q => q.id !== queryId);
    handleUpdateField(
      { clientQueries: updatedQueries },
      'Field Edit',
      `Deleted query observation ${targetQuery?.queryNo || 'PBC'}`
    );
  };

  const handleCopyQueriesForClient = () => {
    const activeQueries = (task.clientQueries || []).filter(q => q.status !== 'Resolved' && q.status !== 'Waived');
    if (activeQueries.length === 0) {
      alert("No pending client queries to copy.");
      return;
    }

    const clientName = client?.name || 'Client';
    const lines = [
      `*Client Query & Document Observation List (PBC)*`,
      `*Task:* ${task.title}`,
      `*Client:* ${clientName}`,
      `*Date:* ${new Date().toLocaleDateString('en-GB')}`,
      `-------------------------------------------`,
      ...activeQueries.map((q, idx) => 
        `${idx + 1}. *[${q.queryNo || `PBC-${idx+1}`}] [${q.category}]*\n   • *Observation:* ${q.question}${q.referenceDoc ? `\n   • *Reference:* ${q.referenceDoc}` : ''}${q.amountInvolved ? `\n   • *Amount Involved:* ₹${q.amountInvolved.toLocaleString()}` : ''}${q.clientResponse ? `\n   • *Client Reply:* ${q.clientResponse}` : ''}\n   • *Status:* ${q.status}`
      ),
      `-------------------------------------------`,
      `Please provide the necessary clarifications/documents at your earliest convenience.`
    ];

    navigator.clipboard.writeText(lines.join('\n\n'));
    alert(`Copied ${activeQueries.length} pending client queries to clipboard!\nYou can paste this directly to WhatsApp or Email.`);
  };

  // ── Manual Audit Note Handler ──
  const handleAddManualAuditNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAuditNoteText.trim()) return;

    handleUpdateField(
      {},
      'Audit Note',
      newAuditNoteText.trim()
    );

    setNewAuditNoteText('');
    setShowAddAuditNote(false);
  };

  const queryStatusConfig: Record<ClientQueryStatus, { label: string; color: string; dot: string }> = {
    'Draft': { label: 'Draft', color: 'text-slate-700 bg-slate-100 border-slate-200', dot: 'bg-slate-400' },
    'Sent to Client': { label: 'Sent to Client', color: 'text-amber-700 bg-amber-50 border-amber-200', dot: 'bg-amber-500 animate-pulse' },
    'Client Responded': { label: 'Client Responded', color: 'text-blue-700 bg-blue-50 border-blue-200', dot: 'bg-blue-500' },
    'Resolved': { label: 'Resolved', color: 'text-emerald-700 bg-emerald-50 border-emerald-200', dot: 'bg-emerald-500' },
    'Waived': { label: 'Waived', color: 'text-purple-700 bg-purple-50 border-purple-200', dot: 'bg-purple-400' },
  };

  const queryCategoryConfig: Record<ClientQueryCategory, { label: string; color: string }> = {
    'Bank Clarification': { label: 'Bank Clarification', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    'Missing Document': { label: 'Missing Document', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    'Ledger Mismatch': { label: 'Ledger Mismatch', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    'Tax Discrepancy': { label: 'Tax Discrepancy', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    'Statutory Inquiry': { label: 'Statutory Inquiry', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    'General': { label: 'General', color: 'bg-slate-50 text-slate-700 border-slate-200' },
  };

  const toggleStaffAssignment = (staffId: string) => {
    const currentIds = task.assignedStaffIds || (task.assignedStaffId ? [task.assignedStaffId] : []);
    const isAdding = !currentIds.includes(staffId);
    const updatedIds = isAdding
      ? [...currentIds, staffId]
      : currentIds.filter(id => id !== staffId);
    const targetStaff = activeStaffList.find(s => s.id === staffId);
    const staffName = targetStaff?.name || 'Staff';

    handleUpdateField(
      {
        assignedStaffIds: updatedIds,
        assignedStaffId: updatedIds[0] || ''
      },
      'Assignee Update',
      isAdding ? `Assigned ${staffName} to task` : `Removed ${staffName} from task assignees`
    );
  };

  const handleAddIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIssue.title.trim()) return;

    const ticket: Ticket = {
      id: `ticket-${Date.now()}`,
      title: newIssue.title.trim(),
      status: newIssue.status,
      priority: newIssue.priority,
      assignedTo: newIssue.assignedTo || undefined,
      dueDate: newIssue.dueDate || undefined,
      notes: newIssue.notes || undefined,
      createdAt: new Date().toISOString(),
      linkedDocId: newIssue.linkedDocId || undefined,
    };

    const updatedTickets = [...(task.tickets || []), ticket];
    const resolvedCount = updatedTickets.filter(t => t.status === 'Resolved').length;
    const progress = Math.round((resolvedCount / updatedTickets.length) * 100);
    handleUpdateField(
      { tickets: updatedTickets, progress },
      'Subtask Logged',
      `Added milestone: "${ticket.title}"`
    );
    setNewIssue({ title: '', priority: 'Medium', assignedTo: task.assignedStaffId || '', dueDate: '', notes: '', status: 'Open', linkedDocId: '' });
    setShowAddIssue(false);
  };

  const handleCycleTicketStatus = (ticketId: string) => {
    const cycle: Ticket['status'][] = ['Open', 'In Progress', 'Blocked', 'Resolved'];
    const currentTickets = task.tickets || [];
    const updatedTickets = currentTickets.map(t => {
      if (t.id === ticketId) {
        const idx = cycle.indexOf(t.status);
        return { ...t, status: cycle[(idx + 1) % cycle.length] };
      }
      return t;
    });
    const resolvedCount = updatedTickets.filter(t => t.status === 'Resolved').length;
    const progress = Math.round((resolvedCount / updatedTickets.length) * 100);
    handleUpdateField({ tickets: updatedTickets, progress });
  };

  const handleUpdateTicketStatus = (ticketId: string, newStatus: Ticket['status']) => {
    const currentTickets = task.tickets || [];
    const targetTicket = currentTickets.find(t => t.id === ticketId);
    const updatedTickets = currentTickets.map(t => {
      if (t.id === ticketId) {
        return { ...t, status: newStatus };
      }
      return t;
    });
    const resolvedCount = updatedTickets.filter(t => t.status === 'Resolved').length;
    const progress = updatedTickets.length ? Math.round((resolvedCount / updatedTickets.length) * 100) : 0;
    handleUpdateField(
      { tickets: updatedTickets, progress },
      newStatus === 'Resolved' ? 'Subtask Resolved' : 'Field Edit',
      `Milestone "${targetTicket?.title || 'Subtask'}" marked as ${newStatus}`,
      targetTicket?.status,
      newStatus
    );
  };

  const handleDeleteTicket = (ticketId: string) => {
    const updatedTickets = (task.tickets || []).filter(t => t.id !== ticketId);
    const resolvedCount = updatedTickets.filter(t => t.status === 'Resolved').length;
    const progress = updatedTickets.length ? Math.round((resolvedCount / updatedTickets.length) * 100) : 0;
    handleUpdateField({ tickets: updatedTickets, progress });
  };

  // Priority config helper
  const priorityConfig: Record<TicketPriority, { label: string; color: string; icon: React.ReactNode }> = {
    Low:      { label: 'Low',      color: 'text-slate-500 bg-slate-100 border-slate-200',      icon: <Flag className="w-3 h-3" /> },
    Medium:   { label: 'Medium',   color: 'text-blue-600 bg-blue-50 border-blue-200',          icon: <Flag className="w-3 h-3" /> },
    High:     { label: 'High',     color: 'text-amber-600 bg-amber-50 border-amber-200',        icon: <Flame className="w-3 h-3" /> },
    Critical: { label: 'Critical', color: 'text-rose-600 bg-rose-50 border-rose-200',          icon: <Flame className="w-3 h-3" /> },
  };

  const statusConfig: Record<Ticket['status'], { label: string; color: string; dot: string }> = {
    Open:        { label: 'Open',        color: 'text-amber-700 bg-amber-50 border-amber-200',   dot: 'bg-amber-400' },
    'In Progress':{ label: 'In Progress', color: 'text-blue-700 bg-blue-50 border-blue-200',    dot: 'bg-blue-500 animate-pulse' },
    Blocked:     { label: 'Blocked',     color: 'text-rose-700 bg-rose-50 border-rose-200',     dot: 'bg-rose-500' },
    Resolved:    { label: 'Resolved',    color: 'text-emerald-700 bg-emerald-50 border-emerald-200', dot: 'bg-emerald-500' },
  };

  // ── Upgraded Task Chat Handlers & Automated System Activity Logger ──

  const logSystemActivity = (actionText: string, extraUpdates: Partial<Task> = {}) => {
    const sysMsg: ChatMessage = {
      id: `chat-sys-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      senderId: 'system',
      senderName: 'System Activity',
      text: actionText,
      timestamp: new Date().toISOString(),
      recipientIds: ['all'],
      isSystemMessage: true
    };
    const currentChat = extraUpdates.chat || task.chat || [];
    handleUpdateField({
      ...extraUpdates,
      chat: [...currentChat, sysMsg]
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim() && selectedAttachments.length === 0) return;

    let senderName = currentUser.name;
    if (currentUser.role === 'Admin') {
      senderName = `${currentUser.name} (Admin)`;
    } else {
      const isChecker = task.verificationCheckerId === currentUser.id;
      senderName = `${currentUser.name} (${isChecker ? 'Checker' : 'Staff'})`;
    }

    const textToSend = chatMessage.trim();
    const isFlagged = textToSend ? isInappropriateContent(textToSend) : false;
    if (isFlagged) {
      alert("Warning: Your message contains inappropriate content (e.g. company secrets, GSTIN, sexual or abusive talks) and has been banned and reported to the administrator.");
    }

    const newMsg: ChatMessage = {
      id: `chat-${Date.now()}`,
      senderId: currentUser.id,
      senderName,
      text: textToSend || (selectedAttachments.length > 0 ? `Shared ${selectedAttachments.length} document attachment(s)` : ''),
      timestamp: new Date().toISOString(),
      recipientIds: selectedRecipients,
      flagged: isFlagged,
      flagReason: isFlagged ? 'Inappropriate content (Policy Violation)' : undefined,
      replyTo: replyToMsg ? { ...replyToMsg } : undefined,
      attachments: selectedAttachments.length > 0 ? [...selectedAttachments] : undefined,
      reactions: {}
    };

    const currentChat = task.chat || [];
    handleUpdateField({
      chat: [...currentChat, newMsg]
    });

    setChatMessage('');
    setReplyToMsg(null);
    setSelectedAttachments([]);
  };

  const handleToggleReaction = (msgId: string, emoji: string) => {
    const updatedChat = (task.chat || []).map(msg => {
      if (msg.id !== msgId) return msg;
      const currentReactions = msg.reactions || {};
      const usersWhoReacted = currentReactions[emoji] || [];
      const hasReacted = usersWhoReacted.includes(currentUser.id);
      
      const newUsers = hasReacted 
        ? usersWhoReacted.filter(id => id !== currentUser.id)
        : [...usersWhoReacted, currentUser.id];
      
      const newReactions = { ...currentReactions };
      if (newUsers.length > 0) {
        newReactions[emoji] = newUsers;
      } else {
        delete newReactions[emoji];
      }

      return { ...msg, reactions: newReactions };
    });

    handleUpdateField({ chat: updatedChat });
    setActiveEmojiPickerMsgId(null);
  };

  const handleStartEdit = (msg: ChatMessage) => {
    setEditingMsgId(msg.id);
    setEditingMsgText(msg.text);
  };

  const handleSaveEdit = (msgId: string) => {
    if (!editingMsgText.trim()) return;
    const isFlagged = isInappropriateContent(editingMsgText.trim());
    
    const updatedChat = (task.chat || []).map(msg => {
      if (msg.id === msgId) {
        return {
          ...msg,
          text: editingMsgText.trim(),
          editedAt: new Date().toISOString(),
          flagged: isFlagged,
          flagReason: isFlagged ? 'Inappropriate content (Policy Violation)' : msg.flagReason
        };
      }
      return msg;
    });

    handleUpdateField({ chat: updatedChat });
    setEditingMsgId(null);
    setEditingMsgText('');
  };

  const handleDeleteMessage = (msgId: string) => {
    if (!confirm("Are you sure you want to delete this message?")) return;
    const updatedChat = (task.chat || []).filter(msg => msg.id !== msgId);
    handleUpdateField({ chat: updatedChat });
  };

  const handleFlagMessage = (msgId: string) => {
    const reason = prompt("Please enter a reason for flagging this message (inappropriate, confidential, etc.):");
    if (!reason) return;

    const updatedChat = (task.chat || []).map(msg => 
      msg.id === msgId ? { ...msg, flagged: true, flagReason: reason } : msg
    );

    handleUpdateField({ chat: updatedChat });
  };

  const handleUnflagMessage = (msgId: string) => {
    if (currentUser.role !== 'Admin') {
      alert("Only admins can unflag messages.");
      return;
    }
    const updatedChat = (task.chat || []).map(msg => 
      msg.id === msgId ? { ...msg, flagged: false, flagReason: undefined } : msg
    );
    handleUpdateField({ chat: updatedChat });
  };

  const tickets = task.tickets || [];
  const openTickets = tickets.filter(t => t.status === 'Open');
  const resolvedTickets = tickets.filter(t => t.status === 'Resolved');

  // Derive status color scheme
  const statusColor = {
    'Pending': { bg: 'bg-amber-100', text: 'text-amber-700', dot: 'bg-amber-400', border: 'border-amber-200' },
    'In Progress': { bg: 'bg-blue-100', text: 'text-blue-700', dot: 'bg-blue-500', border: 'border-blue-200' },
    'Review': { bg: 'bg-violet-100', text: 'text-violet-700', dot: 'bg-violet-500', border: 'border-violet-200' },
    'Completed': { bg: 'bg-emerald-100', text: 'text-emerald-700', dot: 'bg-emerald-500', border: 'border-emerald-200' },
  }[task.status] ?? { bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400', border: 'border-slate-200' };

  const priorityAccent = (task.priority || 'Medium') === 'Critical' ? 'bg-rose-500' :
    (task.priority || 'Medium') === 'High' ? 'bg-amber-500' :
    (task.priority || 'Medium') === 'Medium' ? 'bg-blue-500' : 'bg-slate-400';



  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-400">

      {/* ── Hero Header ── */}
      <div 
        className="bg-white rounded-md border border-slate-100 shadow-sm"
        style={{
          background: `linear-gradient(to bottom, ${statusColorsMap[task.status] || '#94a3b8'} 6px, #ffffff 6px)`
        }}
      >
        <div className="p-4 md:p-5 space-y-3">
          {/* Breadcrumb / back nav row */}
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 text-slate-400 hover:text-[#215893] text-[11px] font-bold uppercase tracking-widest transition-colors group"
              title="Back to Tasks"
            >
              <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
              Task Hub
            </button>
            <span className="text-slate-200 text-sm">/</span>
            <span className={cn(
              "px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest border",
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
              {task.type}{task.tdsSection ? ` · ${task.tdsSection}` : ''}
            </span>
            <span className="text-[10px] font-semibold text-slate-300">#{task.id}</span>
          </div>

          {/* Title row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-lg md:text-xl font-black text-slate-900 font-display tracking-tight uppercase leading-snug">
              {task.title}
            </h1>
            {client && (
              <button
                onClick={() => onNavigateToClient(client.name)}
                className="self-start shrink-0 flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 hover:border-[#215893]/30 rounded-md text-[11px] font-bold text-slate-600 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#215893]" />
                {client.name}
              </button>
            )}
          </div>

          {/* Inline metadata bar */}
          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">

            {/* Status chip */}
            <div className={cn("flex items-center gap-2 px-2.5 py-1 rounded-md border text-xs font-bold relative min-w-[140px]", statusColor.bg, statusColor.text, statusColor.border)}>
              <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse shrink-0", statusColor.dot)} />
              <CustomSelect
                size="sm"
                value={task.status}
                onChange={(val) => {
                  const newStatus = val as Task['status'];
                  const validation = validateWorkflowTransition(task, newStatus, workflows, documents);
                  if (!validation.allowed) {
                    setValidationError(validation.unmetConditions);
                    return;
                  }
                  setValidationError(null);
                  const progress = newStatus === 'Completed' ? 100 : task.progress;
                  handleUpdateField(
                    { status: newStatus, progress },
                    'Status Change',
                    `Status updated from "${task.status}" to "${newStatus}"`,
                    task.status,
                    newStatus
                  );
                }}
                options={[
                  { value: 'Pending', label: 'Pending' },
                  { value: 'In Progress', label: 'In Progress' },
                  { value: 'Review', label: 'Review' },
                  { value: 'Completed', label: 'Completed' }
                ]}
                className={cn("bg-transparent border-none shadow-none font-bold py-0.5 px-0 focus:ring-0 w-full", statusColor.text)}
                optionsClassName="text-slate-800 w-[150px]"
              />
            </div>

            {/* Assignee multi-select popover */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowAssigneeDropdown(!showAssigneeDropdown)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-[#215893]/30 text-xs font-bold text-slate-600 transition-all select-none"
              >
                {assignees.length === 0 ? (
                  <div className="w-5 h-5 rounded-lg bg-slate-200 text-slate-500 flex items-center justify-center text-[9px] font-black uppercase shrink-0">
                    ?
                  </div>
                ) : (
                  <div className="flex -space-x-1.5 overflow-hidden">
                    {assignees.slice(0, 3).map((assignee) => (
                      <div 
                        key={assignee.id} 
                        className="w-5 h-5 rounded-lg bg-[#215893] text-white flex items-center justify-center text-[8px] font-bold ring-2 ring-white uppercase shrink-0"
                        title={assignee.name}
                      >
                        {assignee.name[0]}
                      </div>
                    ))}
                    {assignees.length > 3 && (
                      <div className="w-5 h-5 rounded-lg bg-slate-300 text-slate-600 flex items-center justify-center text-[8px] font-bold ring-2 ring-white shrink-0">
                        +{assignees.length - 3}
                      </div>
                    )}
                  </div>
                )}
                <span>
                  {assignees.length === 0 
                    ? 'Unassigned' 
                    : assignees.map(a => a.name).join(', ')}
                </span>
                <ChevronDown className={cn("w-3 h-3 text-slate-400 transition-transform", showAssigneeDropdown && "rotate-180")} />
              </button>

              {showAssigneeDropdown && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowAssigneeDropdown(false)} />
                  <div className="absolute left-0 mt-2 w-56 bg-white border border-slate-200 rounded-md shadow-xl z-50 p-2 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-3 pb-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-1">
                      Assign Staff
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-0.5">
                      {activeStaffList.map(s => {
                        const isAssigned = (task.assignedStaffIds || (task.assignedStaffId ? [task.assignedStaffId] : [])).includes(s.id);
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => toggleStaffAssignment(s.id)}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-md text-left text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-all"
                          >
                            <span>{s.name}</span>
                            {isAssigned && <Check className="w-4 h-4 text-[#215893]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Verification status and checker if task status is Completed */}
            {task.status === 'Completed' && (
              <>
                {/* Verification Status Chip */}
                <div className={cn(
                  "flex items-center gap-2 px-2.5 py-1 rounded-md border text-xs font-bold relative min-w-[170px]",
                  task.verificationStatus === 'Completed' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                  task.verificationStatus === 'In Progress' ? "bg-blue-50 text-blue-700 border-blue-200" :
                  "bg-amber-50 text-amber-700 border-amber-200"
                )}>
                  <div className={cn(
                    "w-1.5 h-1.5 rounded-full animate-pulse shrink-0",
                    task.verificationStatus === 'Completed' ? "bg-emerald-500" :
                    task.verificationStatus === 'In Progress' ? "bg-blue-500" :
                    "bg-amber-500"
                  )} />
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider mr-1 shrink-0">Verify:</span>
                  <CustomSelect
                    size="sm"
                    value={task.verificationStatus || 'Pending'}
                    disabled={currentUser.role !== 'Admin' && task.verificationCheckerId !== currentUser.id}
                    onChange={(val) => {
                      const newVerStatus = val as any;
                      handleUpdateField({ verificationStatus: newVerStatus });
                    }}
                    options={[
                      { value: 'Pending', label: 'Pending' },
                      { value: 'In Progress', label: 'In Progress' },
                      { value: 'Completed', label: 'Completed' }
                    ]}
                    className={cn(
                      "bg-transparent border-none shadow-none font-bold py-0.5 px-0 focus:ring-0 w-full",
                      task.verificationStatus === 'Completed' ? "text-emerald-700" :
                      task.verificationStatus === 'In Progress' ? "text-blue-700" :
                      "text-amber-700"
                    )}
                    optionsClassName="text-slate-800 w-[150px]"
                  />
                </div>

                {/* Verification Checker Chip */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (currentUser.role === 'Admin') {
                        setShowCheckerDropdown(!showCheckerDropdown);
                      } else {
                        alert("Only Admins can assign/change the verification checker.");
                      }
                    }}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-[#215893]/30 text-xs font-bold text-slate-600 transition-all select-none"
                  >
                    <div className="w-5 h-5 rounded-lg bg-amber-500 text-white flex items-center justify-center text-[9px] font-black uppercase shrink-0">
                      {staffList.find(s => s.id === task.verificationCheckerId)?.name?.[0] ?? '?'}
                    </div>
                    <span>
                      Checker: {staffList.find(s => s.id === task.verificationCheckerId)?.name ?? 'Auto-Verify'}
                    </span>
                    {currentUser.role === 'Admin' && (
                      <ChevronDown className={cn("w-3 h-3 text-slate-400 transition-transform", showCheckerDropdown && "rotate-180")} />
                    )}
                  </button>

                  {showCheckerDropdown && currentUser.role === 'Admin' && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowCheckerDropdown(false)} />
                      <div className="absolute left-0 mt-2 w-56 bg-white border border-slate-200 rounded-md shadow-xl z-50 p-2 py-3 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                        <div className="px-3 pb-1.5 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-1">
                          Assign Checker
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              handleUpdateField({ verificationCheckerId: undefined });
                              setShowCheckerDropdown(false);
                            }}
                            className={cn(
                              "w-full flex items-center justify-between px-3 py-2 rounded-md text-left text-xs font-semibold hover:bg-slate-50 transition-all",
                              !task.verificationCheckerId ? "text-[#215893] bg-[#215893]/5 font-bold" : "text-slate-600"
                            )}
                          >
                            <span>No Checker (Auto-Verify)</span>
                            {!task.verificationCheckerId && <Check className="w-4 h-4 text-[#215893]" />}
                          </button>
                          {activeStaffList.map(s => {
                            const isSelected = task.verificationCheckerId === s.id;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => {
                                  handleUpdateField({ verificationCheckerId: s.id });
                                  setShowCheckerDropdown(false);
                                }}
                                className={cn(
                                  "w-full flex items-center justify-between px-3 py-2 rounded-md text-left text-xs font-semibold hover:bg-slate-50 transition-all",
                                  isSelected ? "text-[#215893] bg-[#215893]/5 font-bold" : "text-slate-600"
                                )}
                              >
                                <span>{s.name}</span>
                                {isSelected && <Check className="w-4 h-4 text-[#215893]" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}

            {/* Due date chip */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="date"
                value={task.dueDate}
                onChange={(e) => handleUpdateField({ dueDate: e.target.value })}
                className="bg-transparent border-none outline-none font-bold cursor-pointer text-xs text-slate-600"
              />
            </div>

            {/* Progress chip */}
            <div className="flex items-center gap-3 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 flex-1 min-w-[180px] max-w-xs">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wide shrink-0">Progress</span>
              <div className="relative flex-1 flex items-center">
                <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden pointer-events-none">
                  <div
                    className={cn("h-1.5 rounded-full transition-all duration-500", priorityAccent)}
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={task.progress}
                  onChange={(e) => handleUpdateField({ progress: parseInt(e.target.value) })}
                  className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
                  title={`${task.progress}%`}
                />
              </div>
              <span className="text-[11px] font-black text-[#215893] tabular-nums shrink-0">{task.progress}%</span>
            </div>

            {/* Linked Documents chip */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowDocsDropdown(!showDocsDropdown)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-[#215893]/30 text-xs font-bold text-slate-600 transition-all select-none"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Docs</span>
                <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-[#215893]/10 text-[#215893] border border-[#215893]/20">
                  {linkedDocs.length}
                </span>
                <ChevronDown className={cn("w-3 h-3 text-slate-400 transition-transform", showDocsDropdown && "rotate-180")} />
              </button>

              {showDocsDropdown && (
                <>
                  {/* Backdrop to dismiss */}
                  <div className="fixed inset-0 z-40" onClick={() => setShowDocsDropdown(false)} />
                  <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-72 bg-white border border-slate-200 rounded-md shadow-xl z-50 p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-1.5">
                        <FolderOpen className="w-4 h-4 text-[#215893]" />
                        <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Linked Documents</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#215893]/10 text-[#215893] border border-[#215893]/20">
                        {linkedDocs.length}
                      </span>
                    </div>

                    {linkedDocs.length === 0 ? (
                      <div className="py-2 text-center space-y-2">
                        <p className="text-[10px] text-slate-400 font-semibold leading-normal">
                          No documents linked to this task.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowDocsDropdown(false);
                            if (onNavigateToUploadDoc) {
                              onNavigateToUploadDoc(task.id, task.clientId);
                            }
                          }}
                          className="w-full py-2 bg-[#215893]/10 hover:bg-[#215893] text-[#215893] hover:text-white rounded-md text-[10px] font-black uppercase tracking-wider transition-all border border-[#215893]/20 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Document</span>
                        </button>
                      </div>
                    ) : (
                      <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                        {linkedDocs.map(doc => (
                          <div key={doc.id} className="flex items-center justify-between p-2 bg-slate-50 border border-slate-100 rounded-md text-xs hover:border-[#215893]/20 transition-all">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-slate-700 truncate" title={doc.name}>{doc.name}</p>
                                <p className="text-[8px] font-black text-slate-400 uppercase leading-none mt-0.5">
                                  {doc.type} | {doc.purpose}{doc.googleDriveSyncStatus === 'synced' ? ' | Drive Synced' : ''}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                handleOpenFile(doc);
                                setShowDocsDropdown(false);
                              }}
                              className="ml-2 shrink-0 px-2.5 py-1 bg-[#215893]/5 hover:bg-[#215893] hover:text-white rounded-lg text-[9px] font-black text-[#215893] uppercase tracking-wider transition-all"
                            >
                              Open
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {validationError && (
              <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs space-y-2 animate-in slide-in-from-top-1 relative">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    Transition Blocked: Unmet Workflow Conditions
                  </div>
                  <button onClick={() => setValidationError(null)} className="text-amber-400 hover:text-amber-800 p-0.5 rounded cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <ul className="list-disc list-inside pl-1 space-y-1 font-semibold text-amber-700">
                  {validationError.map((cond, idx) => (
                    <li key={idx}>{cond}</li>
                  ))}
                </ul>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="w-full space-y-6">

        {/* ── WORKSPACE TABS (Subtasks, Client Queries PBC, Audit Trail) ── */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveWorkspaceTab('subtasks')}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                activeWorkspaceTab === 'subtasks'
                  ? "bg-white text-[#215893] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Sub-Tasks & Milestones</span>
              <span className={cn(
                "px-1.5 py-0.2 rounded-full text-[9px] font-black",
                activeWorkspaceTab === 'subtasks' ? "bg-[#215893]/10 text-[#215893]" : "bg-slate-200 text-slate-600"
              )}>
                {(task.tickets || []).length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveWorkspaceTab('queries')}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer relative",
                activeWorkspaceTab === 'queries'
                  ? "bg-white text-[#215893] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Client Queries & Observations (PBC)</span>
              <span className={cn(
                "px-1.5 py-0.2 rounded-full text-[9px] font-black",
                activeWorkspaceTab === 'queries' ? "bg-amber-500/15 text-amber-800" : "bg-slate-200 text-slate-600"
              )}>
                {(task.clientQueries || []).length}
              </span>
              {(task.clientQueries || []).some(q => q.status === 'Sent to Client' || q.status === 'Draft') && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping absolute -top-0.5 -right-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveWorkspaceTab('audit')}
              className={cn(
                "flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                activeWorkspaceTab === 'audit'
                  ? "bg-white text-[#215893] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit Trail & History</span>
              <span className={cn(
                "px-1.5 py-0.2 rounded-full text-[9px] font-black",
                activeWorkspaceTab === 'audit' ? "bg-[#215893]/10 text-[#215893]" : "bg-slate-200 text-slate-600"
              )}>
                {(task.auditLogs || []).length}
              </span>
            </button>
          </div>

          {/* Tab Contextual Actions */}
          <div className="flex items-center gap-2">
            {activeWorkspaceTab === 'queries' && (
              <>
                <button
                  type="button"
                  onClick={handleCopyQueriesForClient}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 shadow-sm transition-all cursor-pointer"
                  title="Copy formatted open queries list to clipboard for WhatsApp / Email"
                >
                  <Copy className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copy for WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddQuery(!showAddQuery)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#215893] hover:bg-[#1a4675] text-white rounded-lg text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
                >
                  {showAddQuery ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{showAddQuery ? 'Cancel' : 'Raise Query'}</span>
                </button>
              </>
            )}

            {activeWorkspaceTab === 'audit' && (
              <button
                type="button"
                onClick={() => setShowAddAuditNote(!showAddAuditNote)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#215893] hover:bg-[#1a4675] text-white rounded-lg text-xs font-black uppercase tracking-wider shadow-sm transition-all cursor-pointer"
              >
                {showAddAuditNote ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{showAddAuditNote ? 'Cancel' : 'Log Audit Note'}</span>
              </button>
            )}
          </div>
        </div>

        {/* ── 1. SUB-TICKETS & ISSUES ── */}
        {activeWorkspaceTab === 'subtasks' && (
          <div className="bg-white border border-slate-100 rounded-md shadow-sm overflow-visible">

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <CheckSquare className="w-4 h-4 text-[#215893]" />
                <h3 className="font-black text-slate-800 text-xs uppercase tracking-widest">Sub-Tickets & Issues</h3>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#215893]/10 text-[#215893] border border-[#215893]/20">
                  {tickets.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {/* Resolved counter */}
                <span className="text-[10px] font-bold text-slate-400">
                  <span className="text-emerald-600 font-black">{resolvedTickets.length}</span>/{tickets.length} resolved
                </span>
                <button
                  onClick={() => setShowAddIssue(v => !v)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all",
                    showAddIssue
                      ? "bg-slate-100 text-slate-600"
                      : "bg-[#215893] text-white hover:bg-[#1a4675] shadow-md shadow-blue-100"
                  )}
                >
                  {showAddIssue ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {showAddIssue ? 'Cancel' : 'Add'}
                </button>
              </div>
            </div>

            {/* Add Issue Form Panel */}
            {showAddIssue && (
              <form onSubmit={handleAddIssue} className="border-b border-slate-100 bg-slate-50/50 p-5 space-y-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">New Issue / Milestone</p>

                {/* Title */}
                <input
                  type="text"
                  required
                  placeholder="Issue title or milestone description..."
                  value={newIssue.title}
                  onChange={e => setNewIssue(p => ({ ...p, title: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-md text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] placeholder:text-slate-300"
                />

                {/* Row: Priority · Status · Assignee · Due */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Priority</label>
                    <CustomSelect
                      size="sm"
                      value={newIssue.priority}
                      onChange={val => setNewIssue(p => ({ ...p, priority: val as TicketPriority }))}
                      options={[
                        { value: 'Low', label: '🟢 Low' },
                        { value: 'Medium', label: '🔵 Medium' },
                        { value: 'High', label: '🟠 High' },
                        { value: 'Critical', label: '🔴 Critical' }
                      ]}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50/50"
                      optionsClassName="text-slate-800"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Status</label>
                    <CustomSelect
                      size="sm"
                      value={newIssue.status}
                      onChange={val => setNewIssue(p => ({ ...p, status: val as Ticket['status'] }))}
                      options={[
                        { value: 'Open', label: 'Open' },
                        { value: 'In Progress', label: 'In Progress' },
                        { value: 'Blocked', label: 'Blocked' },
                        { value: 'Resolved', label: 'Resolved' }
                      ]}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50/50"
                      optionsClassName="text-slate-800"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Assignee</label>
                    <CustomSelect
                      size="sm"
                      value={newIssue.assignedTo}
                      onChange={val => setNewIssue(p => ({ ...p, assignedTo: val }))}
                      options={[
                        { value: '', label: 'Unassigned' },
                        ...activeStaffList.map(s => ({ value: s.id, label: s.name }))
                      ]}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50/50"
                      optionsClassName="text-slate-800"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">Due Date</label>
                    <input
                      type="date"
                      value={newIssue.dueDate}
                      onChange={e => setNewIssue(p => ({ ...p, dueDate: e.target.value }))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none"
                    />
                  </div>
                </div>

                {/* Notes */}
                <textarea
                  placeholder="Notes or description (optional)..."
                  value={newIssue.notes}
                  onChange={e => setNewIssue(p => ({ ...p, notes: e.target.value }))}
                  rows={2}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] placeholder:text-slate-300 resize-none"
                />

                {/* Link Related Document */}
                <div className="space-y-1">
                  <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-0.5">Link Related Document</label>
                  {linkedDocs.length === 0 ? (
                    <p className="text-[10px] text-slate-400 font-semibold italic bg-white border border-slate-100 rounded-lg px-2.5 py-1.5">
                      No documents linked to this task. Link them in the Documents Vault page first.
                    </p>
                  ) : (
                    <CustomSelect
                      size="sm"
                      value={newIssue.linkedDocId}
                      onChange={val => setNewIssue(p => ({ ...p, linkedDocId: val }))}
                      options={[
                        { value: '', label: 'No document linked' },
                        ...linkedDocs.map(doc => ({ value: doc.id, label: `[${doc.type}] ${doc.name}` }))
                      ]}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50/50"
                      optionsClassName="text-slate-800"
                    />
                  )}
                </div>

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowAddIssue(false)} className="px-4 py-2 rounded-md border border-slate-200 text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all">
                    Cancel
                  </button>
                  <button type="submit" className="px-5 py-2 bg-[#215893] hover:bg-[#1a4675] text-white rounded-md text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-blue-100">
                    Log Issue
                  </button>
                </div>
              </form>
            )}

            {/* Filter bar */}
            {tickets.length > 0 && (
              <div className="flex items-center gap-2 px-5 py-3 bg-slate-50 border-b border-slate-100 overflow-x-auto">
                <Filter className="w-3 h-3 text-slate-400 shrink-0" />
                {(['All', 'Open', 'In Progress', 'Blocked', 'Resolved'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setIssueFilter(f)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wide transition-all shrink-0",
                      issueFilter === f
                        ? "bg-[#215893] text-white"
                        : "bg-white border border-slate-200 text-slate-500 hover:border-[#215893]/30"
                    )}
                  >
                    {f}
                  </button>
                ))}
              </div>
            )}

            {/* Issue list */}
            <div className="divide-y divide-slate-200">
              {tickets.length === 0 ? (
                <div className="flex flex-col items-center gap-4 py-8 text-center px-6">
                  <div className="space-y-1">
                    <CheckSquare className="w-8 h-8 text-slate-200 mx-auto" />
                    <p className="text-xs font-bold text-slate-400">No issues logged yet.</p>
                    <p className="text-[10px] text-slate-300">Click "Add" to create the first sub-ticket manually.</p>
                  </div>
                  
                  {/* Automated Suggestions */}
                  {suggestedSubtasksMap[task.type] && (
                    <div className="w-full max-w-md mt-4 border border-dashed border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                      <p className="text-[10px] font-black text-slate-450 uppercase tracking-wider flex items-center justify-center gap-1">
                        <span>⚡ Suggested Subtasks (Automated)</span>
                      </p>
                      <div className="grid grid-cols-1 gap-2 text-left">
                        {suggestedSubtasksMap[task.type].map((title, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              const ticket: Ticket = {
                                id: `ticket-auto-${Date.now()}-${idx}`,
                                title,
                                status: 'Open',
                                priority: 'Medium',
                                createdAt: new Date().toISOString(),
                                assignedTo: task.assignedStaffId || undefined
                              };
                              const updatedTickets = [...(task.tickets || []), ticket];
                              const resolvedCount = updatedTickets.filter(t => t.status === 'Resolved').length;
                              const progress = Math.round((resolvedCount / updatedTickets.length) * 100);
                              handleUpdateField({ tickets: updatedTickets, progress });
                            }}
                            className="w-full text-left px-3 py-2 bg-white hover:bg-[#215893]/5 hover:border-[#215893]/30 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 transition-all flex items-center justify-between group"
                          >
                            <span className="truncate pr-2">{title}</span>
                            <span className="text-[9px] font-black uppercase text-[#215893] opacity-0 group-hover:opacity-100 transition-opacity">Add +</span>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const newTickets = suggestedSubtasksMap[task.type].map((title, idx) => ({
                              id: `ticket-auto-${Date.now()}-${idx}`,
                              title,
                              status: 'Open' as const,
                              priority: 'Medium' as const,
                              createdAt: new Date().toISOString(),
                              assignedTo: task.assignedStaffId || undefined
                            }));
                            const updatedTickets = [...(task.tickets || []), ...newTickets];
                            const resolvedCount = updatedTickets.filter(t => t.status === 'Resolved').length;
                            const progress = Math.round((resolvedCount / updatedTickets.length) * 100);
                            handleUpdateField({ tickets: updatedTickets, progress });
                          }}
                          className="w-full text-center py-2 bg-[#215893] hover:bg-[#1a4675] text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all mt-1 shadow-sm"
                        >
                          Add All Suggestions
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                tickets
                  .filter(t => issueFilter === 'All' || t.status === issueFilter)
                  .map(t => {
                    const pCfg = priorityConfig[t.priority ?? 'Medium'];
                    const sCfg = statusConfig[t.status];
                    const assignedStaff = staffList.find(s => s.id === t.assignedTo);
                    const isResolved = t.status === 'Resolved';
                    const ticketDoc = documents.find(d => d.id === t.linkedDocId);
                    return (
                      <div
                        key={t.id}
                        className={cn(
                          "px-5 py-5 group transition-all hover:bg-slate-50/60",
                          isResolved && "opacity-60"
                        )}
                      >
                        {/* Top row: status dot + title + priority + delete */}
                        <div className="flex items-start gap-3">
                          {/* Quick Toggle Checkbox */}
                          <button
                            onClick={() => handleUpdateTicketStatus(t.id, isResolved ? 'Open' : 'Resolved')}
                            title={isResolved ? "Mark as Open" : "Mark as Resolved"}
                            className="mt-0.5 shrink-0 hover:scale-105 active:scale-95 transition-all"
                          >
                            {isResolved
                              ? <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500" />
                              : t.status === 'Blocked'
                                ? <AlertCircle className="w-4.5 h-4.5 text-rose-500" />
                                : t.status === 'In Progress'
                                  ? <Circle className="w-4.5 h-4.5 text-blue-500 fill-blue-100" />
                                  : <Circle className="w-4.5 h-4.5 text-slate-300" />
                            }
                          </button>

                          <div className="flex-1 min-w-0">
                            <span className={cn(
                               "text-sm font-semibold text-slate-800 leading-snug",
                               isResolved && "line-through text-slate-400"
                            )}>{t.title}</span>

                            {/* Meta row */}
                            <div className="flex flex-wrap items-center gap-2 mt-1.5">
                              {/* Status Dropdown */}
                              <div className={cn("flex items-center gap-1 px-2 py-0 rounded-full border text-[9px] font-black uppercase tracking-wide", sCfg.color)}>
                                <span className={cn("w-1 h-1 rounded-full shrink-0", sCfg.dot)} />
                                <CustomSelect
                                  size="sm"
                                  value={t.status}
                                  onChange={(val) => handleUpdateTicketStatus(t.id, val as Ticket['status'])}
                                  options={[
                                    { value: 'Open', label: 'Open' },
                                    { value: 'In Progress', label: 'In Progress' },
                                    { value: 'Blocked', label: 'Blocked' },
                                    { value: 'Resolved', label: 'Resolved' }
                                  ]}
                                  className={cn("bg-transparent border-none shadow-none font-black py-0.5 px-0 focus:ring-0 text-[9px] w-[90px]", sCfg.color)}
                                  optionsClassName="text-slate-800 w-[140px]"
                                />
                              </div>

                              {/* Priority badge */}
                              <span className={cn("flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide", pCfg.color)}>
                                {pCfg.icon}
                                {pCfg.label}
                              </span>

                              {/* Assignee */}
                              {assignedStaff && (
                                <span className="flex items-center gap-1 text-[9px] font-bold text-slate-500">
                                  <div className="w-3.5 h-3.5 rounded bg-[#215893] text-white flex items-center justify-center text-[7px] font-black">
                                    {assignedStaff.name[0]}
                                  </div>
                                  {assignedStaff.name}
                                </span>
                              )}

                              {/* Due date */}
                              {t.dueDate && (
                                <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400">
                                  <Clock className="w-3 h-3" />
                                  {t.dueDate}
                                </span>
                              )}

                              {/* Linked Document */}
                              {ticketDoc && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenFile(ticketDoc);
                                  }}
                                  className={cn(
                                    "flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide hover:bg-slate-100 transition-all",
                                    ticketDoc.type === 'Digital' 
                                      ? "bg-blue-50 text-blue-700 border-blue-200" 
                                      : "bg-amber-50 text-amber-700 border-amber-200"
                                  )}
                                  title={ticketDoc.type === 'Digital' ? `Locate: ${ticketDoc.filePath}` : `Shelf: ${ticketDoc.notes}`}
                                >
                                  <Paperclip className="w-2.5 h-2.5" />
                                  <span className="max-w-[120px] truncate">{ticketDoc.name}</span>
                                </button>
                              )}
                            </div>

                            {/* Notes */}
                            {t.notes && (
                              <p className="mt-1.5 text-[10px] text-slate-400 leading-relaxed font-medium bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1.5">
                                {t.notes}
                              </p>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              onClick={() => handleDeleteTicket(t.id)}
                              title="Delete issue"
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-all"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>

            {/* Footer summary */}
            {tickets.length > 0 && (
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-4 text-[10px] font-bold text-slate-400">
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    {tickets.filter(t => t.status === 'Open').length} Open
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    {tickets.filter(t => t.status === 'In Progress').length} In Progress
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    {tickets.filter(t => t.status === 'Blocked').length} Blocked
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {resolvedTickets.length} Resolved
                  </span>
                </div>
                <div className="w-24 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                    style={{ width: `${tickets.length ? Math.round((resolvedTickets.length / tickets.length) * 100) : 0}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── 2. CLIENT QUERIES & AUDIT OBSERVATION TRACKER (PBC) ── */}
        {activeWorkspaceTab === 'queries' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Summary Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Total PBC Queries</span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-xl font-black text-slate-900">{(task.clientQueries || []).length}</span>
                  <HelpCircle className="w-4 h-4 text-slate-300" />
                </div>
              </div>

              <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-200 shadow-sm">
                <span className="text-[9px] font-black text-amber-700 uppercase tracking-wider block">Pending Client</span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-xl font-black text-amber-800">
                    {(task.clientQueries || []).filter(q => q.status === 'Sent to Client' || q.status === 'Draft').length}
                  </span>
                  <Clock className="w-4 h-4 text-amber-500" />
                </div>
              </div>

              <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-200 shadow-sm">
                <span className="text-[9px] font-black text-blue-700 uppercase tracking-wider block">Client Responded</span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-xl font-black text-blue-800">
                    {(task.clientQueries || []).filter(q => q.status === 'Client Responded').length}
                  </span>
                  <MessageSquare className="w-4 h-4 text-blue-500" />
                </div>
              </div>

              <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200 shadow-sm">
                <span className="text-[9px] font-black text-emerald-700 uppercase tracking-wider block">Resolved & Closed</span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-xl font-black text-emerald-800">
                    {(task.clientQueries || []).filter(q => q.status === 'Resolved' || q.status === 'Waived').length}
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
              </div>
            </div>

            {/* Main Queries Container */}
            <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-visible">
              {/* Header & Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1">Filter:</span>
                  {(['All', 'Open', 'Responded', 'Resolved'] as const).map(f => (
                    <button
                      key={f}
                      onClick={() => setQueryFilter(f)}
                      className={cn(
                        "px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wide transition-all cursor-pointer",
                        queryFilter === f
                          ? "bg-[#215893] text-white shadow-sm"
                          : "bg-white border border-slate-200 text-slate-500 hover:border-[#215893]/40"
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>

                {/* Total Value Under Query */}
                {(() => {
                  const totalAmt = (task.clientQueries || [])
                    .filter(q => q.status !== 'Resolved' && q.status !== 'Waived')
                    .reduce((sum, q) => sum + (q.amountInvolved || 0), 0);
                  if (!totalAmt) return null;
                  return (
                    <div className="text-[10px] font-bold text-slate-500">
                      Total Amount in Discrepancy: <span className="font-mono font-black text-rose-700">₹{totalAmt.toLocaleString()}</span>
                    </div>
                  );
                })()}
              </div>

              {/* Add Query Form (Collapsible) */}
              {showAddQuery && (
                <form onSubmit={handleCreateQuery} className="border-b border-slate-200 bg-blue-50/30 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-[#215893] uppercase tracking-widest flex items-center gap-1.5">
                      <FileQuestion className="w-3.5 h-3.5" />
                      Log New Audit Query / Observation (PBC)
                    </span>
                    <span className="text-[10px] text-slate-400 font-bold">
                      Auto ID: PBC-{String((task.clientQueries || []).length + 1).padStart(3, '0')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">Observation Category</label>
                      <CustomSelect
                        size="sm"
                        value={newQueryCategory}
                        onChange={val => setNewQueryCategory(val as ClientQueryCategory)}
                        options={[
                          { value: 'Bank Clarification', label: 'Bank Clarification' },
                          { value: 'Missing Document', label: 'Missing Document' },
                          { value: 'Ledger Mismatch', label: 'Ledger Mismatch' },
                          { value: 'Tax Discrepancy', label: 'Tax Discrepancy' },
                          { value: 'Statutory Inquiry', label: 'Statutory Inquiry' },
                          { value: 'General', label: 'General' }
                        ]}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-700"
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">Reference Document / Voucher</label>
                      <input
                        type="text"
                        placeholder="e.g. HDFC Statement Line 42 / Inv #104"
                        value={newQueryRefDoc}
                        onChange={e => setNewQueryRefDoc(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#215893]"
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">Discrepancy Amount (₹ Optional)</label>
                      <input
                        type="number"
                        placeholder="e.g. 142500"
                        value={newQueryAmount}
                        onChange={e => setNewQueryAmount(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#215893]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1">Observation & Clarification Required from Client *</label>
                    <textarea
                      required
                      rows={2}
                      placeholder="Detail the transaction discrepancy, missing proof, or clarification required from the client..."
                      value={newQueryQuestion}
                      onChange={e => setNewQueryQuestion(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] resize-none"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddQuery(false)}
                      className="px-4 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-1.5 bg-[#215893] hover:bg-[#1a4675] text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-[#215893]/20 cursor-pointer"
                    >
                      Record Query
                    </button>
                  </div>
                </form>
              )}

              {/* Queries List */}
              <div className="divide-y divide-slate-100">
                {(() => {
                  const allQueries = task.clientQueries || [];
                  const filtered = allQueries.filter(q => {
                    if (queryFilter === 'Open') return q.status === 'Draft' || q.status === 'Sent to Client';
                    if (queryFilter === 'Responded') return q.status === 'Client Responded';
                    if (queryFilter === 'Resolved') return q.status === 'Resolved' || q.status === 'Waived';
                    return true;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="p-12 text-center text-slate-400 space-y-2">
                        <HelpCircle className="w-10 h-10 mx-auto text-slate-200" />
                        <p className="text-xs font-bold text-slate-600">No client queries found.</p>
                        <p className="text-[10px] text-slate-400 max-w-sm mx-auto">
                          Raise queries for missing source bills, ledger discrepancies, or bank reconciliation items.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowAddQuery(true)}
                          className="mt-2 px-4 py-1.5 bg-[#215893] text-white rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer"
                        >
                          + Raise First Query
                        </button>
                      </div>
                    );
                  }

                  return filtered.map((q) => {
                    const sCfg = queryStatusConfig[q.status] || queryStatusConfig['Draft'];
                    const cCfg = queryCategoryConfig[q.category] || queryCategoryConfig['General'];
                    const isEditingResponse = editingResponseQueryId === q.id;
                    const isEditingResolution = editingResolutionQueryId === q.id;

                    return (
                      <div key={q.id} className="p-5 hover:bg-slate-50/50 transition-colors space-y-3">
                        {/* Query Top Line: ID + Category + Reference + Status selector + Delete */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-black text-xs text-[#215893] bg-[#215893]/10 px-2 py-0.5 rounded">
                              {q.queryNo || 'PBC'}
                            </span>
                            <span className={cn("px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border", cCfg.color)}>
                              {q.category}
                            </span>
                            {q.referenceDoc && (
                              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                                Ref: {q.referenceDoc}
                              </span>
                            )}
                            {q.amountInvolved !== undefined && q.amountInvolved > 0 && (
                              <span className="text-[10px] font-mono font-black text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                                ₹{q.amountInvolved.toLocaleString()}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Status Dropdown */}
                            <div className={cn("flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[9px] font-black uppercase tracking-wide", sCfg.color)}>
                              <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", sCfg.dot)} />
                              <CustomSelect
                                size="sm"
                                value={q.status}
                                onChange={val => handleUpdateQueryStatus(q.id, val as ClientQueryStatus)}
                                options={[
                                  { value: 'Draft', label: 'Draft' },
                                  { value: 'Sent to Client', label: 'Sent to Client' },
                                  { value: 'Client Responded', label: 'Client Responded' },
                                  { value: 'Resolved', label: 'Resolved' },
                                  { value: 'Waived', label: 'Waived' },
                                ]}
                                className={cn("bg-transparent border-none shadow-none font-black py-0.5 px-0 focus:ring-0 text-[9px] w-[110px]", sCfg.color)}
                                optionsClassName="text-slate-800 w-[140px]"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteQuery(q.id)}
                              className="p-1 text-slate-300 hover:text-rose-600 rounded transition-colors cursor-pointer"
                              title="Delete Query"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Query Question */}
                        <div className="text-xs font-semibold text-slate-800 leading-relaxed pl-1">
                          {q.question}
                        </div>

                        {/* Meta: Raised by */}
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 pl-1">
                          <span>Raised by: <strong className="text-slate-600">{q.raisedBy}</strong></span>
                          <span>·</span>
                          <span>{new Date(q.raisedAt).toLocaleDateString('en-GB')}</span>
                        </div>

                        {/* Client Response Bubble */}
                        {q.clientResponse ? (
                          <div className="ml-2 pl-3 border-l-2 border-blue-400 bg-blue-50/50 p-3 rounded-r-xl space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-black uppercase text-blue-700 tracking-wider">
                                Client Response {q.respondedAt && `· ${new Date(q.respondedAt).toLocaleDateString('en-GB')}`}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingResponseQueryId(q.id);
                                  setClientResponseInput(q.clientResponse || '');
                                }}
                                className="text-[9px] font-bold text-blue-600 hover:underline cursor-pointer"
                              >
                                Edit Reply
                              </button>
                            </div>
                            <p className="text-xs text-slate-700 font-medium whitespace-pre-line leading-relaxed">
                              {q.clientResponse}
                            </p>
                          </div>
                        ) : isEditingResponse ? null : (
                          <div className="pl-1 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingResponseQueryId(q.id);
                                setClientResponseInput('');
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 border border-slate-200 rounded-lg text-[10px] font-bold text-slate-600 transition-all cursor-pointer"
                            >
                              <MessageSquare className="w-3 h-3" />
                              Record Client Reply
                            </button>
                          </div>
                        )}

                        {/* Edit Response Form */}
                        {isEditingResponse && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                            <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider block">
                              Enter Explanation / Clarification Received from Client
                            </span>
                            <textarea
                              rows={2}
                              value={clientResponseInput}
                              onChange={e => setClientResponseInput(e.target.value)}
                              placeholder="Type client's explanation or attach reference note..."
                              className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-[#215893] resize-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingResponseQueryId(null)}
                                className="px-3 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-200 rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveClientResponse(q.id)}
                                className="px-4 py-1 text-[10px] font-black uppercase tracking-wider bg-[#215893] text-white rounded cursor-pointer"
                              >
                                Save Reply
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Resolution Note if resolved */}
                        {q.resolutionNote && (
                          <div className="ml-2 pl-3 border-l-2 border-emerald-500 bg-emerald-50/50 p-2.5 rounded-r-xl text-xs space-y-0.5">
                            <div className="flex items-center gap-2 text-[9px] font-black uppercase text-emerald-800 tracking-wider">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Auditor Resolution Conclusion {q.resolvedBy && `· ${q.resolvedBy}`}</span>
                            </div>
                            <p className="text-slate-700 text-xs font-semibold">{q.resolutionNote}</p>
                          </div>
                        )}

                        {/* Add Resolution Note inline */}
                        {isEditingResolution && (
                          <div className="bg-emerald-50/40 border border-emerald-200 rounded-xl p-3 space-y-2">
                            <span className="text-[9px] font-black text-emerald-800 uppercase tracking-wider block">
                              Audit Resolution Conclusion & Closure Note
                            </span>
                            <input
                              type="text"
                              value={resolutionNoteInput}
                              onChange={e => setResolutionNoteInput(e.target.value)}
                              placeholder="e.g. Verified with bank statement line 42, no tax implication."
                              className="w-full p-2 bg-white border border-emerald-300 rounded-lg text-xs outline-none focus:border-emerald-600"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingResolutionQueryId(null)}
                                className="px-3 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-200 rounded cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveResolutionNote(q.id)}
                                className="px-4 py-1 text-[10px] font-black uppercase tracking-wider bg-emerald-600 text-white rounded cursor-pointer"
                              >
                                Confirm Resolution
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Quick Resolve Button if not resolved */}
                        {q.status !== 'Resolved' && q.status !== 'Waived' && !isEditingResolution && (
                          <div className="pl-1 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingResolutionQueryId(q.id);
                                setResolutionNoteInput('');
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Close & Resolve Query
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        )}

        {/* ── 3. IMMUTABLE AUDIT TRAIL & HISTORY LOG ── */}
        {activeWorkspaceTab === 'audit' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Header Security & Compliance Banner */}
            <div className="bg-gradient-to-r from-slate-900 to-[#173e68] p-4 rounded-2xl text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-emerald-400 shrink-0 shadow-inner">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-black text-xs uppercase tracking-widest text-white">
                      Immutable Compliance Audit Trail
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 uppercase">
                      Tamper-Evident
                    </span>
                  </div>
                  <p className="text-[10px] text-white/70 mt-0.5">
                    All operational status transitions, staff assignments, verification sign-offs, and client observations are timestamped.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-white/80 bg-white/10 px-2.5 py-1 rounded-lg">
                  {(task.auditLogs || []).length} Event Logs
                </span>
              </div>
            </div>

            {/* Add Audit Note Form (Collapsible) */}
            {showAddAuditNote && (
              <form onSubmit={handleAddManualAuditNote} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
                <span className="text-[10px] font-black text-[#215893] uppercase tracking-widest block">
                  Record Manual Audit Observation or Progress Milestone
                </span>
                <textarea
                  required
                  rows={2}
                  placeholder="Enter audit finding, technical conclusion, or partner direction to be sealed in the log..."
                  value={newAuditNoteText}
                  onChange={e => setNewAuditNoteText(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] resize-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddAuditNote(false)}
                    className="px-4 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-1.5 bg-[#215893] hover:bg-[#1a4675] text-white rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-[#215893]/20 cursor-pointer"
                  >
                    Commit Log Note
                  </button>
                </div>
              </form>
            )}

            {/* Timeline Card */}
            <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm p-6">
              {/* Timeline Filters */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-4 mb-6">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1">Filter Events:</span>
                {(['All', 'Status Change', 'Assignee Update', 'Query Raised', 'Query Resolved', 'Subtask Logged', 'Verification Update', 'Audit Note'] as const).map(actionType => (
                  <button
                    key={actionType}
                    onClick={() => setAuditFilter(actionType)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wide transition-all cursor-pointer",
                      auditFilter === actionType
                        ? "bg-[#215893] text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    )}
                  >
                    {actionType === 'All' ? 'All Events' : actionType}
                  </button>
                ))}
              </div>

              {/* Timeline Stream */}
              {(() => {
                const logs = (task.auditLogs || [])
                  .filter(log => auditFilter === 'All' || log.action === auditFilter)
                  .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

                if (logs.length === 0) {
                  return (
                    <div className="py-12 text-center text-slate-400 space-y-2">
                      <History className="w-10 h-10 mx-auto text-slate-200" />
                      <p className="text-xs font-bold text-slate-600">No audit log entries recorded yet.</p>
                      <p className="text-[10px] text-slate-400">
                        Status updates, staff assignments, queries, and verification sign-offs will be tracked here automatically.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                    {logs.map((log) => {
                      const isStatus = log.action === 'Status Change';
                      const isQuery = log.action === 'Query Raised' || log.action === 'Query Resolved';
                      const isVerify = log.action === 'Verification Update';
                      const isNote = log.action === 'Audit Note';

                      const dotColor = isStatus ? 'bg-blue-500 ring-blue-100' :
                        isQuery ? 'bg-amber-500 ring-amber-100' :
                        isVerify ? 'bg-emerald-500 ring-emerald-100' :
                        isNote ? 'bg-purple-500 ring-purple-100' :
                        'bg-slate-500 ring-slate-100';

                      return (
                        <div key={log.id} className="relative group">
                          {/* Dot */}
                          <div className={cn("absolute -left-6 top-1.5 w-3 h-3 rounded-full ring-4 transition-all", dotColor)} />

                          <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-4 hover:bg-white hover:shadow-sm transition-all space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border",
                                  isStatus ? "bg-blue-50 text-blue-700 border-blue-200" :
                                  isQuery ? "bg-amber-50 text-amber-700 border-amber-200" :
                                  isVerify ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                  isNote ? "bg-purple-50 text-purple-700 border-purple-200" :
                                  "bg-slate-100 text-slate-700 border-slate-200"
                                )}>
                                  {log.action}
                                </span>
                                <span className="text-[10px] font-bold text-slate-700">
                                  {log.userName} {log.userRole && <span className="text-slate-400 font-normal">({log.userRole})</span>}
                                </span>
                              </div>

                              <div className="text-[9px] font-mono text-slate-400">
                                {new Date(log.timestamp).toLocaleString('en-GB', {
                                  day: '2-digit', month: 'short', year: 'numeric',
                                  hour: '2-digit', minute: '2-digit', second: '2-digit'
                                })}
                              </div>
                            </div>

                            <p className="text-xs font-semibold text-slate-800 leading-relaxed">
                              {log.description}
                            </p>

                            {/* Previous vs New Value Diff Pills */}
                            {(log.previousValue || log.newValue) && (
                              <div className="flex items-center gap-2 pt-1 text-[10px]">
                                {log.previousValue && (
                                  <span className="px-2 py-0.5 bg-slate-200/80 text-slate-600 rounded font-mono font-bold line-through">
                                    {log.previousValue}
                                  </span>
                                )}
                                {log.previousValue && log.newValue && (
                                  <span className="text-slate-400 font-black">➔</span>
                                )}
                                {log.newValue && (
                                  <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-mono font-bold">
                                    {log.newValue}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* ── Floating Pop-up Chat Toggle Button at the bottom of the task ── */}
      <div className="fixed bottom-5 right-6 z-40">
        <button
          type="button"
          onClick={() => setIsChatOpen(!isChatOpen)}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold text-xs transition-all duration-200 shadow-md cursor-pointer active:scale-95 border select-none",
            isChatOpen
              ? "bg-slate-900 text-white border-slate-700 hover:bg-slate-800"
              : "bg-[#215893] hover:bg-[#1a4675] text-white border-[#215893]/30 shadow-[#215893]/20 hover:scale-105"
          )}
        >
          <div className="relative flex items-center justify-center">
            {isChatOpen ? <X className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
            {!isChatOpen && (
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400 ring-2 ring-[#215893]" />
            )}
          </div>
          <span>{isChatOpen ? 'Close' : 'Chat'}</span>
          {(task.chat || []).length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-white/20 text-white">
              {(task.chat || []).length}
            </span>
          )}
        </button>
      </div>

      {/* ── Compact Floating Chat Pop-up Window ── */}
      {isChatOpen && (
        <div className="fixed bottom-14 right-5 sm:right-6 z-50 w-[340px] sm:w-[360px] h-[430px] max-h-[calc(100vh-90px)] bg-white rounded-xl shadow-2xl shadow-slate-900/20 border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-2 duration-150">
          
          {/* ── Chat Header Bar ── */}
          <div className="flex items-center justify-between px-3 py-2 bg-slate-900 text-white shrink-0 select-none">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold text-xs tracking-tight text-white">Task Chat</span>
                <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black bg-white/15 text-white shrink-0">
                  {(task.chat || []).length}
                </span>
              </div>
            </div>

            {/* Header Right Actions */}
            <div className="flex items-center gap-1 shrink-0">
              {/* Recipient Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowRecipientDropdown(!showRecipientDropdown)}
                  className="flex items-center gap-1 px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-[9px] font-bold text-slate-200 transition-all cursor-pointer"
                  title="Filter or target recipients"
                >
                  <span className="text-slate-400">To:</span>
                  <span className="max-w-[48px] truncate">
                    {selectedRecipients.includes('all')
                      ? 'All'
                      : selectedRecipients.length === 1
                        ? getAllRelevantUsers().find(u => u.id === selectedRecipients[0])?.name.split(' ')[0] || '1'
                        : `${selectedRecipients.length}`}
                  </span>
                  <ChevronDown className="w-2.5 h-2.5 text-slate-400" />
                </button>

                {showRecipientDropdown && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowRecipientDropdown(false)} />
                    <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-xl z-50 p-2 space-y-1 animate-in fade-in slide-in-from-top-1 text-slate-800">
                      <div className="text-[8px] font-black text-slate-400 uppercase tracking-wider pb-1 border-b border-slate-100">
                        Select Recipients
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRecipients(['all']);
                          setShowRecipientDropdown(false);
                        }}
                        className={cn(
                          "w-full flex items-center justify-between px-2 py-1 text-left text-[11px] font-semibold rounded transition-all",
                          selectedRecipients.includes('all') ? "bg-[#215893]/10 text-[#215893] font-bold" : "hover:bg-slate-50 text-slate-700"
                        )}
                      >
                        <span>Everyone (All)</span>
                        {selectedRecipients.includes('all') && <Check className="w-3 h-3 text-[#215893]" />}
                      </button>
                      {getAllRelevantUsers()
                        .filter(u => u.id !== currentUser.id)
                        .map(u => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => {
                              if (selectedRecipients.includes(u.id)) {
                                const next = selectedRecipients.filter(id => id !== u.id);
                                setSelectedRecipients(next.length === 0 ? ['all'] : next);
                              } else {
                                setSelectedRecipients(['all'].includes(selectedRecipients[0]) ? [u.id] : [...selectedRecipients.filter(id => id !== 'all'), u.id]);
                              }
                            }}
                            className={cn(
                              "w-full flex items-center justify-between px-2 py-1 text-left text-[11px] font-semibold rounded transition-all",
                              selectedRecipients.includes(u.id) ? "bg-[#215893]/10 text-[#215893] font-bold" : "hover:bg-slate-50 text-slate-700"
                            )}
                          >
                            <span className="truncate">{u.name}</span>
                            {selectedRecipients.includes(u.id) && <Check className="w-3 h-3 text-[#215893]" />}
                          </button>
                        ))}
                    </div>
                  </>
                )}
              </div>

              {/* In-chat Compact Search */}
              <div className="relative flex items-center">
                <Search className="w-2.5 h-2.5 text-slate-400 absolute left-1.5 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Find..."
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  className="pl-5 pr-4 py-0.5 bg-slate-800 border border-slate-700 rounded text-[10px] outline-none text-slate-200 placeholder:text-slate-500 w-16 focus:w-24 transition-all"
                />
                {chatSearchQuery && (
                  <button onClick={() => setChatSearchQuery('')} className="absolute right-1 text-slate-400 hover:text-white">
                    <X className="w-2 h-2" />
                  </button>
                )}
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setIsChatOpen(false)}
                className="w-5 h-5 flex items-center justify-center rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Close chat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* ── Messages Stream ── */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 bg-slate-50/50">
            {(!task.chat || task.chat.length === 0) ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 text-center px-4 space-y-1">
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-[11px] font-bold text-slate-600">No messages yet</p>
                <p className="text-[9px] text-slate-400 max-w-[200px]">Send updates, ask questions, or link task documents.</p>
              </div>
            ) : (
              task.chat
                .filter((msg) => {
                  const isSelf = msg.senderId === currentUser.id;
                  const isAdmin = currentUser.role === 'Admin';
                  const isRecipient = msg.recipientIds && (msg.recipientIds.includes('all') || msg.recipientIds.includes(currentUser.id));
                  const isPublic = !msg.recipientIds;
                  const matchesSearch = !chatSearchQuery.trim() || 
                    msg.text.toLowerCase().includes(chatSearchQuery.toLowerCase()) || 
                    msg.senderName.toLowerCase().includes(chatSearchQuery.toLowerCase());
                  return (isSelf || isAdmin || isRecipient || isPublic) && matchesSearch;
                })
                .map((msg) => {
                  // System Message Render
                  if (msg.isSystemMessage) {
                    return (
                      <div key={msg.id} className="flex justify-center my-1">
                        <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-200/80 text-[9px] font-semibold text-slate-600">
                          <Sparkles className="w-2.5 h-2.5 text-[#215893]" />
                          <span>{msg.text}</span>
                        </div>
                      </div>
                    );
                  }

                  const isSelf = msg.senderId === currentUser.id;
                  const reactionsObj = msg.reactions || {};
                  const reactionKeys = Object.keys(reactionsObj);

                  return (
                    <div key={msg.id} className={cn("flex flex-col max-w-[86%] relative group/msg", isSelf ? "ml-auto items-end" : "mr-auto items-start")}>
                      
                      {/* Sender Info Line */}
                      <div className={cn("flex items-center gap-1 mb-0.5 text-slate-400 text-[8px] font-bold", isSelf ? "justify-end" : "justify-start")}>
                        <span className="text-slate-600 font-semibold">{msg.senderName}</span>
                        <span>•</span>
                        <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {msg.editedAt && <span className="italic">(edited)</span>}
                        {msg.recipientIds && !msg.recipientIds.includes('all') && (
                          <span className="text-[7px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1 rounded">
                            Direct
                          </span>
                        )}
                      </div>

                      {/* Message Content Bubble */}
                      <div className={cn(
                        "px-2.5 py-1.5 rounded-xl text-[11px] leading-snug font-medium shadow-xs relative group/msg max-w-full break-words",
                        isSelf 
                          ? "bg-[#215893] text-white rounded-tr-none" 
                          : "bg-white border border-slate-200 text-slate-800 rounded-tl-none",
                        msg.flagged && "border-l-2 border-l-rose-500 bg-rose-50/50"
                      )}>

                        {/* Quoted Reply Box */}
                        {msg.replyTo && (
                          <div className={cn(
                            "mb-1 p-1 rounded border-l-2 text-[9px] max-w-full overflow-hidden",
                            isSelf 
                              ? "bg-white/10 border-white/40 text-slate-100" 
                              : "bg-slate-100 border-[#215893] text-slate-600"
                          )}>
                            <span className="font-bold">{msg.replyTo.senderName}: </span>
                            <span className="italic line-clamp-1">{msg.replyTo.text}</span>
                          </div>
                        )}

                        {/* Inline Edit Input or Text */}
                        {editingMsgId === msg.id ? (
                          <div className="space-y-1.5 min-w-[200px]">
                            <textarea
                              value={editingMsgText}
                              onChange={(e) => setEditingMsgText(e.target.value)}
                              className="w-full p-1.5 bg-white text-slate-900 border border-slate-300 rounded text-xs outline-none font-medium focus:ring-1 focus:ring-[#215893]"
                              rows={2}
                            />
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingMsgId(null)}
                                className="px-2 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-[9px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(msg.id)}
                                className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[9px] font-bold cursor-pointer"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            {msg.flagged ? (
                              currentUser.role === 'Admin' ? (
                                <div>
                                  <span className="text-rose-600 font-bold block text-[9px] mb-0.5">⚠️ Violation Detected</span>
                                  <span className="italic line-through opacity-75">{msg.text}</span>
                                </div>
                              ) : (
                                <span className="text-slate-400 italic text-[10px]">
                                  ⚠️ [Message blocked due to policy violation]
                                </span>
                              )
                            ) : (
                              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                            )}
                          </div>
                        )}

                        {/* Attachments Card List */}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-1 pt-1 border-t border-current/10 space-y-0.5">
                            {msg.attachments.map(att => (
                              <div 
                                key={att.id}
                                onClick={() => handleOpenFile(att)}
                                className={cn(
                                  "flex items-center justify-between gap-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer transition-all",
                                  isSelf 
                                    ? "bg-white/15 hover:bg-white/25 text-white" 
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                                )}
                                title={att.name}
                              >
                                <span className="truncate flex items-center gap-1">
                                  <Paperclip className="w-2.5 h-2.5 shrink-0" />
                                  {att.name}
                                </span>
                                <span className="text-[8px] font-black uppercase opacity-75 shrink-0">Open</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Flagged moderation warning bar */}
                        {msg.flagged && (
                          <div className="mt-1 pt-0.5 border-t border-dashed border-rose-300 text-[8px] text-rose-600 flex items-center justify-between">
                            <span className="truncate">Reason: {msg.flagReason}</span>
                            {currentUser.role === 'Admin' && (
                              <button
                                onClick={() => handleUnflagMessage(msg.id)}
                                className="text-emerald-600 hover:underline font-bold ml-1 shrink-0"
                              >
                                Approve
                              </button>
                            )}
                          </div>
                        )}

                        {/* Hover Action Bar */}
                        <div className={cn(
                          "absolute -top-3 opacity-0 group-hover/msg:opacity-100 transition-all duration-150 bg-white border border-slate-200 rounded-full shadow-md px-1 py-0.5 flex items-center gap-0.5 z-20 select-none",
                          isSelf ? "left-1" : "right-1"
                        )}>
                          <button
                            type="button"
                            onClick={() => setReplyToMsg({ id: msg.id, senderName: msg.senderName, text: msg.text })}
                            className="p-0.5 text-slate-500 hover:text-[#215893] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                            title="Reply"
                          >
                            <Reply className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveEmojiPickerMsgId(activeEmojiPickerMsgId === msg.id ? null : msg.id)}
                            className="p-0.5 text-slate-500 hover:text-amber-500 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                            title="React"
                          >
                            <Smile className="w-2.5 h-2.5" />
                          </button>
                          {(isSelf || currentUser.role === 'Admin') && (
                            <button
                              type="button"
                              onClick={() => handleStartEdit(msg)}
                              className="p-0.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-2.5 h-2.5" />
                            </button>
                          )}
                          {(isSelf || currentUser.role === 'Admin') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg.id)}
                              className="p-0.5 text-slate-500 hover:text-rose-600 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                            </button>
                          )}
                          {!msg.flagged && (
                            <button
                              type="button"
                              onClick={() => handleFlagMessage(msg.id)}
                              className="p-0.5 text-slate-500 hover:text-rose-500 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                              title="Report"
                            >
                              <Flag className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>

                        {/* Inline Quick Emoji Reaction Selector Popover */}
                        {activeEmojiPickerMsgId === msg.id && (
                          <div className={cn(
                            "absolute -top-7 bg-white border border-slate-200 rounded-full shadow-lg p-0.5 flex items-center gap-0.5 z-30 animate-in fade-in zoom-in-95",
                            isSelf ? "right-0" : "left-0"
                          )}>
                            {QUICK_EMOJIS.map(emoji => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleToggleReaction(msg.id, emoji)}
                                className="w-5 h-5 hover:bg-slate-100 rounded-full flex items-center justify-center text-[11px] transition-transform hover:scale-125 cursor-pointer"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}

                      </div>

                      {/* Reaction Badges Row */}
                      {reactionKeys.length > 0 && (
                        <div className={cn("flex flex-wrap gap-1 mt-0.5 z-10", isSelf ? "justify-end" : "justify-start")}>
                          {reactionKeys.map(emoji => {
                            const uList = reactionsObj[emoji];
                            const hasReacted = uList.includes(currentUser.id);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleToggleReaction(msg.id, emoji)}
                                className={cn(
                                  "flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold border transition-all cursor-pointer",
                                  hasReacted 
                                    ? "bg-[#215893]/10 border-[#215893] text-[#215893]" 
                                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                                )}
                                title={`Reacted by ${uList.length} member(s)`}
                              >
                                <span>{emoji}</span>
                                <span className="text-[8px] font-bold">{uList.length}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                    </div>
                  );
                })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* ── Compact Bottom Composer ── */}
          <div className="p-2 bg-white border-t border-slate-200 shrink-0 space-y-1">
            
            {/* Quoted Reply Banner */}
            {replyToMsg && (
              <div className="flex items-center justify-between px-2 py-0.5 bg-blue-50 border border-blue-200 rounded text-[10px] font-semibold text-blue-900 animate-in slide-in-from-bottom-1">
                <div className="flex items-center gap-1.5 truncate">
                  <CornerDownRight className="w-2.5 h-2.5 text-[#215893] shrink-0" />
                  <span className="font-bold text-[#215893]">{replyToMsg.senderName}:</span>
                  <span className="truncate text-slate-600 italic">"{replyToMsg.text}"</span>
                </div>
                <button onClick={() => setReplyToMsg(null)} className="text-blue-400 hover:text-blue-700 p-0.5 cursor-pointer">
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            )}

            {/* Selected Attachment Badges */}
            {selectedAttachments.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {selectedAttachments.map(att => (
                  <div key={att.id} className="flex items-center gap-1 px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[9px] font-bold text-slate-700">
                    <Paperclip className="w-2.5 h-2.5 text-[#215893]" />
                    <span className="truncate max-w-[110px]">{att.name}</span>
                    <button
                      onClick={() => setSelectedAttachments(selectedAttachments.filter(a => a.id !== att.id))}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Form Input Row */}
            <form onSubmit={handleSendChat} className="flex items-center gap-1.5">
              
              {/* Document Picker Toggle Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAttachDocPicker(!showAttachDocPicker)}
                  className={cn(
                    "w-7 h-7 rounded-lg border transition-all cursor-pointer flex items-center justify-center",
                    selectedAttachments.length > 0 
                      ? "bg-[#215893] text-white border-[#215893]" 
                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-500"
                  )}
                  title="Attach Task Document"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                </button>

                {/* Document selector dropdown popover */}
                {showAttachDocPicker && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowAttachDocPicker(false)} />
                    <div className="absolute left-0 bottom-9 w-56 bg-white border border-slate-200 rounded-lg shadow-xl z-50 p-2 space-y-1 animate-in fade-in slide-in-from-bottom-1">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1">
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider">Task Documents</span>
                        <span className="text-[8px] font-bold text-[#215893]">{linkedDocs.length} Linked</span>
                      </div>
                      {linkedDocs.length === 0 ? (
                        <p className="text-[9px] text-slate-400 font-medium py-1.5 text-center">No documents linked to this task.</p>
                      ) : (
                        <div className="max-h-32 overflow-y-auto space-y-0.5">
                          {linkedDocs.map(doc => {
                            const isAlreadySelected = selectedAttachments.some(a => a.id === doc.id);
                            return (
                              <button
                                key={doc.id}
                                type="button"
                                onClick={() => {
                                  if (!isAlreadySelected) {
                                    setSelectedAttachments([...selectedAttachments, {
                                      id: doc.id,
                                      name: doc.name,
                                      type: doc.type,
                                      filePath: doc.filePath,
                                      googleDriveLink: doc.googleDriveLink
                                    }]);
                                  }
                                  setShowAttachDocPicker(false);
                                }}
                                className={cn(
                                  "w-full flex items-center justify-between p-1.5 rounded text-left text-[10px] font-semibold transition-all",
                                  isAlreadySelected ? "bg-slate-100 text-slate-400 cursor-not-allowed" : "hover:bg-slate-50 text-slate-700"
                                )}
                              >
                                <span className="truncate">{doc.name}</span>
                                {isAlreadySelected ? <Check className="w-2.5 h-2.5 text-emerald-600" /> : <Plus className="w-2.5 h-2.5 text-[#215893]" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Text Message Input */}
              <input
                type="text"
                placeholder="Write a message..."
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 focus:border-[#215893] focus:bg-white rounded-lg text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition-all shadow-inner"
              />

              {/* Submit Send Button */}
              <button 
                type="submit"
                disabled={!chatMessage.trim() && selectedAttachments.length === 0}
                className="w-7 h-7 bg-[#215893] hover:bg-[#1a4675] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg flex items-center justify-center shrink-0 transition-all cursor-pointer active:scale-95 border-none"
                title="Send"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

          </div>
        </div>
      )}
    </div>
  );
}
