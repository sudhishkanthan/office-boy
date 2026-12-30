import React, { useState, useMemo, useEffect } from 'react';
import { 
  FolderOpen, FileText, Upload, Download, Trash2, Search, Plus, 
  CheckCircle, Clock, Filter, Eye, AlertCircle, Calendar, FileDown, 
  ArrowUpRight, Building2, CheckSquare, X, Monitor, Archive, Link as LinkIcon, UserCheck, Paperclip,
  RefreshCw, Cloud, Link2, Unlink, Maximize2, Minimize2, ExternalLink,
  Camera, Package, Smartphone, RotateCcw, KeyRound
} from 'lucide-react';
import { Client, UserRole, AppDocument, Task, Staff, User, Company, PhysicalCustodyStatus } from '../types/task';
import { cn, exportToCSV } from '../lib/utils';
import CustomSelect from './ui/CustomSelect';
import { getFirebaseConfig } from '../lib/firebase';
import { getValidGoogleToken } from '../lib/googleDrive';
import { useExcelTableFilter, ExcelTableHeader } from '../hooks/useExcelTableFilter';
import MobileRunnerApp from '../mobile/MobileRunnerApp';


interface DocumentsProps {
  clients: Client[];
  userRole: UserRole;
  documents: AppDocument[];
  setDocuments: React.Dispatch<React.SetStateAction<AppDocument[]>>;
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  staffList: Staff[];
  companies?: Company[];
  activeCompanyId?: string;
  onSwitchCompany?: (companyId: string) => void;
  initialTaskId?: string | null;
  initialClientId?: string | null;
  onClearInitialParams?: () => void;
  currentUser?: User | null;
  onOpenPairingModal?: () => void;
}

export default function Documents({ 
  clients, 
  userRole, 
  documents, 
  setDocuments, 
  tasks, 
  setTasks, 
  staffList,
  companies,
  activeCompanyId,
  onSwitchCompany,
  initialTaskId,
  initialClientId,
  onClearInitialParams,
  currentUser,
  onOpenPairingModal
}: DocumentsProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedPhysicalDoc, setSelectedPhysicalDoc] = useState<AppDocument | null>(null);
  const [showMobileRunnerView, setShowMobileRunnerView] = useState(false);
  const [inspectPhoto, setInspectPhoto] = useState<{ url: string; title: string } | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'active' | 'verification' | 'completed'>('active');
  const [googleConnected, setGoogleConnected] = useState<boolean>(() => !!localStorage.getItem('google-access-token'));
  const [googleEmail, setGoogleEmail] = useState<string>(() => localStorage.getItem('google-auth-email') || '');
  const isAdmin = userRole === 'Admin';
  const activeStaffList = staffList.filter(s => !s.isArchived);

  const handleConnectGoogle = async () => {
    try {
      const config = getFirebaseConfig();
      if (!config) {
        alert("Firebase Google Sign-in config is missing. Please contact your administrator.");
        return;
      }
      if (window.electronAPI?.startGoogleSignIn) {
        const userProfile = await window.electronAPI.startGoogleSignIn(config);
        if (userProfile && userProfile.googleAccessToken) {
          localStorage.setItem('google-access-token', userProfile.googleAccessToken);
          localStorage.setItem('google-token-timestamp', Date.now().toString());
          if (userProfile.email) localStorage.setItem('google-auth-email', userProfile.email);
          if (userProfile.name) localStorage.setItem('google-auth-name', userProfile.name);
          setGoogleConnected(true);
          setGoogleEmail(userProfile.email || 'Connected');
          alert("Successfully linked Google Drive account!");
        } else {
          alert("Failed to retrieve Google Access Token.");
        }
      } else {
        alert("Google Sign-in is only supported in desktop app mode.");
      }
    } catch (err: any) {
      console.error("Connect Google error:", err);
      alert(`Google Connection failed: ${err.message || err}`);
    }
  };

  const handleDisconnectGoogle = () => {
    if (confirm("Are you sure you want to disconnect Google Drive? Auto-sync and cloud downloads will be disabled.")) {
      localStorage.removeItem('google-access-token');
      localStorage.removeItem('google-token-timestamp');
      localStorage.removeItem('google-auth-email');
      localStorage.removeItem('google-auth-name');
      setGoogleConnected(false);
      setGoogleEmail('');
    }
  };

  const handleManualSync = async (docId: string) => {
    const doc = documents.find(d => d.id === docId);
    if (!doc || doc.type !== 'Digital' || !doc.filePath) return;

    setDocuments(prev => prev.map(d => d.id === docId ? { ...d, googleDriveSyncStatus: 'syncing' } : d));

    try {
      let assignedEmails: string[] = [];
      if (doc.linkedTaskId) {
        const linkedTask = tasks.find(t => t.id === doc.linkedTaskId);
        const staffIds = linkedTask?.assignedStaffIds || (linkedTask?.assignedStaffId ? [linkedTask.assignedStaffId] : []);
        assignedEmails = staffIds.map(id => staffList.find(s => s.id === id)?.email).filter(Boolean) as string[];
      }

      if (window.electronAPI?.syncToGoogleDrive) {
        const googleAccessToken = await getValidGoogleToken() || undefined;
        const addedYear = doc.addedDate ? doc.addedDate.split('-')[0] : new Date().getFullYear().toString();
        const folderPath = ['Clients', doc.clientName || 'General', doc.category || 'Other', addedYear];
        const res = await window.electronAPI.syncToGoogleDrive({
          docId,
          filePath: doc.filePath,
          fileName: doc.name,
          assignedEmails,
          googleAccessToken,
          folderPath
        });
        if (res && res.success) {
          setDocuments(prev => prev.map(d => d.id === docId ? {
            ...d,
            googleDriveSyncStatus: 'synced',
            googleDriveFileId: res.fileId,
            googleDriveLink: res.webViewLink
          } : d));
        } else {
          setDocuments(prev => prev.map(d => d.id === docId ? {
            ...d,
            googleDriveSyncStatus: 'failed'
          } : d));
          if (res?.error?.includes('No Google access token available')) {
            const connect = confirm("Google Drive sync failed because you are not logged in with Google. Would you like to connect your Google Account now?");
            if (connect) {
              await handleConnectGoogle();
              if (localStorage.getItem('google-access-token')) {
                // Retry sync automatically after a short timeout to let localStorage sync
                setTimeout(() => handleManualSync(docId), 500);
              }
            }
          } else {
            alert(`Google Drive sync failed: ${res?.error || 'Unknown error'}`);
          }
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, 2000));
        setDocuments(prev => prev.map(d => d.id === docId ? {
          ...d,
          googleDriveSyncStatus: 'synced',
          googleDriveFileId: `mock-drive-${Date.now()}`,
          googleDriveLink: `https://drive.google.com/open?id=mock-drive-${Date.now()}`
        } : d));
      }
    } catch (err: any) {
      console.error("Manual sync error:", err);
      setDocuments(prev => prev.map(d => d.id === docId ? {
        ...d,
        googleDriveSyncStatus: 'failed'
      } : d));
      alert(`Google Drive sync error: ${err.message || err}`);
    }
  };

  const [newDoc, setNewDoc] = useState({
    name: '',
    type: 'Digital' as 'Physical' | 'Digital',
    filePath: '',
    clientId: '',
    category: 'GST' as AppDocument['category'],
    status: 'Pending Review' as AppDocument['status'],
    notes: '',
    receivedById: '',
    givenBy: '',
    purpose: 'Ready to Work' as 'Shelf' | 'Ready to Work',
    deadline: '',
    taskLinking: 'none' as 'none' | 'existing' | 'create',
    linkedTaskId: '',
    newTaskTitle: '',
    newTaskType: 'GST' as Task['type'],
    newTaskAssignedStaffId: '',
    newTaskAssignedStaffIds: [] as string[],
    newTaskDueDate: ''
  });

  React.useEffect(() => {
    if (initialTaskId || initialClientId) {
      setShowUploadModal(true);
      setNewDoc(prev => ({
        ...prev,
        clientId: initialClientId || prev.clientId || '',
        taskLinking: initialTaskId ? 'existing' : 'none',
        linkedTaskId: initialTaskId || '',
      }));
      if (onClearInitialParams) {
        onClearInitialParams();
      }
    }
  }, [initialTaskId, initialClientId, onClearInitialParams]);

  const getFileNameFromPath = (pathStr: string) => {
    const parts = pathStr.split(/[\\/]/);
    return parts[parts.length - 1];
  };

  const handleLocateFile = async () => {
    if (window.electronAPI?.selectFile) {
      const selectedPath = await window.electronAPI.selectFile();
      if (selectedPath) {
        const name = getFileNameFromPath(selectedPath);
        setNewDoc(prev => ({
          ...prev,
          filePath: selectedPath,
          name: name
        }));
      }
    } else {
      // Browser Mock
      const mockPaths = [
        "C:\\Users\\sudhi\\Documents\\Audits\\GSTR1_Filing_April.pdf",
        "C:\\Users\\sudhi\\Documents\\Clients\\Tally_Balance_Sheet_Q4.xlsx",
        "C:\\Users\\sudhi\\Documents\\Invoices\\Client_Payment_Receipt.png",
        "C:\\Users\\sudhi\\Documents\\Taxes\\Form_16A_Certificate.pdf"
      ];
      const randomPath = mockPaths[Math.floor(Math.random() * mockPaths.length)];
      const name = getFileNameFromPath(randomPath);
      setNewDoc(prev => ({
        ...prev,
        filePath: randomPath,
        name: name
      }));
      alert(`Web Mode Mockup: Selected path:\n${randomPath}`);
    }
  };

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

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDoc.name || !newDoc.clientId || !newDoc.receivedById) {
      alert("Please fill in all required fields (Name, Client, Received By).");
      return;
    }

    const selectedClient = clients.find(c => c.id === newDoc.clientId);
    const selectedStaff = staffList.find(s => s.id === newDoc.receivedById);
    const docId = `doc-${Date.now()}`;
    let finalLinkedTaskId = newDoc.linkedTaskId;

    // Handle creating a new task
    if (newDoc.taskLinking === 'create') {
      const newTaskId = `a-${Date.now()}`;
      const primaryStaffId = newDoc.newTaskAssignedStaffIds[0] || newDoc.newTaskAssignedStaffId || newDoc.receivedById;
      const staffIds = newDoc.newTaskAssignedStaffIds.length > 0 
        ? newDoc.newTaskAssignedStaffIds 
        : (primaryStaffId ? [primaryStaffId] : []);

      const newTaskObj: Task = {
        id: newTaskId,
        clientId: newDoc.clientId,
        title: newDoc.newTaskTitle || `Process ${newDoc.name}`,
        type: newDoc.newTaskType,
        status: 'Pending',
        priority: 'Medium',
        docStatus: 'Received',
        dueDate: newDoc.newTaskDueDate || newDoc.deadline || new Date().toISOString().split('T')[0],
        assignedStaffId: primaryStaffId,
        assignedStaffIds: staffIds,
        progress: 0,
        tickets: [],
        chat: []
      };
      setTasks([newTaskObj, ...tasks]);
      finalLinkedTaskId = newTaskId;
    }

    // Extract assigned staff emails for sharing
    let assignedEmails: string[] = [];
    if (newDoc.taskLinking === 'create') {
      const primaryStaffId = newDoc.newTaskAssignedStaffIds[0] || newDoc.newTaskAssignedStaffId || newDoc.receivedById;
      const staffIds = newDoc.newTaskAssignedStaffIds.length > 0 
        ? newDoc.newTaskAssignedStaffIds 
        : (primaryStaffId ? [primaryStaffId] : []);
      assignedEmails = staffIds.map(id => staffList.find(s => s.id === id)?.email).filter(Boolean) as string[];
    } else if (newDoc.taskLinking === 'existing') {
      const linkedTask = tasks.find(t => t.id === newDoc.linkedTaskId);
      const staffIds = linkedTask?.assignedStaffIds || (linkedTask?.assignedStaffId ? [linkedTask.assignedStaffId] : []);
      assignedEmails = staffIds.map(id => staffList.find(s => s.id === id)?.email).filter(Boolean) as string[];
    }

    const doc: AppDocument = {
      id: docId,
      name: newDoc.name,
      type: newDoc.type,
      filePath: newDoc.type === 'Digital' ? newDoc.filePath : undefined,
      clientId: newDoc.clientId,
      clientName: selectedClient ? selectedClient.name : 'Unknown Client',
      category: newDoc.category,
      status: newDoc.status,
      addedDate: new Date().toISOString().split('T')[0],
      size: newDoc.type === 'Digital' ? '1.5 MB' : 'N/A',
      uploadedBy: selectedStaff ? selectedStaff.name : 'Staff Member',
      notes: newDoc.notes,
      receivedById: newDoc.receivedById,
      receivedByName: selectedStaff ? selectedStaff.name : 'Unknown Staff',
      purpose: newDoc.purpose,
      deadline: newDoc.purpose === 'Ready to Work' ? newDoc.deadline : undefined,
      linkedTaskId: newDoc.taskLinking !== 'none' ? finalLinkedTaskId : undefined,
      givenBy: newDoc.givenBy || undefined,
      googleDriveSyncStatus: newDoc.type === 'Digital' ? 'syncing' : undefined,
      sharedStaffEmails: newDoc.type === 'Digital' ? assignedEmails : undefined
    };

    setDocuments([doc, ...documents]);
    setShowUploadModal(false);

    if (newDoc.type === 'Digital') {
      (async () => {
        try {
          if (window.electronAPI?.syncToGoogleDrive) {
            const googleAccessToken = await getValidGoogleToken() || undefined;
            const addedYear = doc.addedDate ? doc.addedDate.split('-')[0] : new Date().getFullYear().toString();
            const folderPath = ['Clients', doc.clientName || 'General', doc.category || 'Other', addedYear];
            const res = await window.electronAPI.syncToGoogleDrive({
              docId,
              filePath: newDoc.filePath,
              fileName: newDoc.name,
              assignedEmails,
              googleAccessToken,
              folderPath
            });
            if (res && res.success) {
              setDocuments(prev => prev.map(d => d.id === docId ? {
                ...d,
                googleDriveSyncStatus: 'synced',
                googleDriveFileId: res.fileId,
                googleDriveLink: res.webViewLink
              } : d));
            } else {
              setDocuments(prev => prev.map(d => d.id === docId ? {
                ...d,
                googleDriveSyncStatus: 'failed'
              } : d));
            }
          } else {
            // Simulated fallback for Web Mode
            await new Promise(resolve => setTimeout(resolve, 2500));
            setDocuments(prev => prev.map(d => d.id === docId ? {
              ...d,
              googleDriveSyncStatus: 'synced',
              googleDriveFileId: `mock-drive-${Date.now()}`,
              googleDriveLink: `https://drive.google.com/open?id=mock-drive-${Date.now()}`
            } : d));
          }
        } catch (err) {
          console.error("Google Drive sync error:", err);
          setDocuments(prev => prev.map(d => d.id === docId ? {
            ...d,
            googleDriveSyncStatus: 'failed'
          } : d));
        }
      })();
    }
    
    // Reset state
    setNewDoc({
      name: '',
      type: 'Digital',
      filePath: '',
      clientId: '',
      category: 'GST',
      status: 'Pending Review',
      notes: '',
      receivedById: '',
      givenBy: '',
      purpose: 'Ready to Work',
      deadline: '',
      taskLinking: 'none',
      linkedTaskId: '',
      newTaskTitle: '',
      newTaskType: 'GST',
      newTaskAssignedStaffId: '',
      newTaskAssignedStaffIds: [],
      newTaskDueDate: ''
    });
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this document receipt?")) {
      setDocuments(documents.filter(d => d.id !== id));
    }
  };

  const handleStatusChange = (id: string, newStatus: AppDocument['status']) => {
    setDocuments(documents.map(d => d.id === id ? { ...d, status: newStatus } : d));
  };

  const visibleDocs = documents.filter(doc => {
    if (!currentUser || currentUser.role === 'Admin') return true;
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

  const tabFilteredDocs = useMemo(() => {
    return visibleDocs.filter(doc => {
      const matchesSearch = doc.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            doc.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            (doc.notes && doc.notes.toLowerCase().includes(searchTerm.toLowerCase()));
      if (!matchesSearch) return false;

      // Check tab filter
      const linkedTask = tasks.find(t => t.id === doc.linkedTaskId);
      if (linkedTask) {
        const isCompleted = linkedTask.status === 'Completed';
        const isNotVerified = linkedTask.verificationStatus !== 'Completed';
        const hasChecker = !!linkedTask.verificationCheckerId;

        if (activeSubTab === 'verification') {
          return isCompleted && hasChecker && isNotVerified;
        } else if (activeSubTab === 'completed') {
          return isCompleted && (!hasChecker || !isNotVerified);
        } else {
          return !isCompleted;
        }
      } else {
        if (doc.type === 'Physical') {
          if (activeSubTab === 'completed') {
            return doc.physicalStatus === 'Returned';
          } else if (activeSubTab === 'verification') {
            return doc.physicalStatus === 'Ready to Return';
          } else {
            // Active Tab: In Office, With Accountant, or anything not yet returned to client
            return doc.physicalStatus !== 'Returned';
          }
        } else {
          if (activeSubTab === 'completed') {
            return doc.status === 'Verified' || doc.status === 'Submitted';
          } else if (activeSubTab === 'verification') {
            return false;
          } else {
            return doc.status === 'Pending Review' || doc.status === 'Rejected';
          }
        }
      }
    });
  }, [visibleDocs, tasks, searchTerm, activeSubTab]);

  const docColumnConfigs = useMemo(() => [
    {
      key: 'type',
      label: 'Document Details',
      getValue: (d) => d.type,
      getFilterValue: (d) => d.type === 'Digital' ? 'Digital Documents' : 'Physical Documents'
    },
    {
      key: 'client',
      label: 'Client Name',
      getValue: (d) => d.clientName
    },
    {
      key: 'category',
      label: 'Category',
      getValue: (d) => d.category
    },
    {
      key: 'logistics',
      label: 'Received By & Logistics',
      getValue: (d) => {
        const purposeText = d.purpose === 'Ready to Work' ? 'Ready to Work' : 'For Shelf';
        return `Rcvd By: ${d.receivedByName} [${purposeText}]`;
      }
    },
    {
      key: 'taskStatus',
      label: 'Linked Task Status',
      getValue: (d) => {
        const t = tasks.find(task => task.id === d.linkedTaskId);
        return t ? t.status : 'Unlinked';
      }
    }
  ], [tasks]);

  const {
    filteredData: excelFilteredDocs,
    getFilterProps,
    clearFilters,
    activeFilters
  } = useExcelTableFilter(tabFilteredDocs, docColumnConfigs);

  // Calculate quick stats
  const totalDocs = documents.length;
  const pendingDocs = documents.filter(d => d.status === 'Pending Review').length;
  const readyDocs = documents.filter(d => d.purpose === 'Ready to Work').length;

  const categoryColors = {
    GST: 'bg-amber-50 text-amber-700 border-amber-200',
    Tax: 'bg-rose-50 text-rose-700 border-rose-200',
    'Tally Entry': 'bg-blue-50 text-blue-700 border-blue-200',
    'Firm Document': 'bg-purple-50 text-purple-700 border-purple-200',
    Other: 'bg-slate-50 text-slate-700 border-slate-200'
  };

  const statusColors = {
    'Pending Review': 'bg-amber-100 text-amber-800 border-amber-200 dot-amber-500',
    Verified: 'bg-emerald-100 text-emerald-800 border-emerald-200 dot-emerald-500',
    Submitted: 'bg-blue-100 text-blue-800 border-blue-200 dot-blue-500',
    Rejected: 'bg-rose-100 text-rose-800 border-rose-200 dot-rose-500'
  };

  // Get tasks filtered by selected client in modal
  // Removed renderHeaderWithFilter helper

  const clientTasks = tasks.filter(t => t.clientId === newDoc.clientId);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* removed activeHeaderFilterDropdown overlay click catcher */}
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200/60 pb-5">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-black text-[#215893] font-display uppercase tracking-tight">Documents Vault</h1>
            <p className="text-slate-500 text-sm">Store, organize, verify and link client physical & digital document folders.</p>
          </div>
        </div>
        <div className="flex flex-row items-center gap-2.5 self-start lg:self-center shrink-0 max-w-full overflow-x-auto no-scrollbar">
          {googleConnected ? (
            <div className="h-10 flex items-center gap-2 px-3.5 bg-emerald-50 border border-emerald-100 rounded-xl text-xs font-bold text-emerald-800">
              <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate max-w-[120px]" title={googleEmail}>Linked: {googleEmail.split('@')[0]}</span>
              <button
                onClick={handleDisconnectGoogle}
                className="text-emerald-600 hover:text-rose-600 transition-colors ml-1 p-0.5 cursor-pointer"
                title="Disconnect Google Drive"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleConnectGoogle}
              className="h-10 flex items-center justify-center gap-1.5 px-3.5 bg-white border border-blue-200 text-[#215893] rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-blue-50 transition-all cursor-pointer shadow-sm"
            >
              <Link2 className="w-4 h-4 text-[#215893]" />
              Link Google Drive
            </button>
          )}
          <button
            onClick={async () => {
              if (window.electronAPI?.openGoogleDriveSyncFolder) {
                await window.electronAPI.openGoogleDriveSyncFolder();
              } else {
                alert("Google Drive Sync Folder: C:\\Users\\<user>\\GoogleDriveSync");
              }
            }}
            className="h-10 flex items-center justify-center gap-1.5 px-3.5 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-slate-50 transition-all cursor-pointer shadow-sm"
          >
            <FolderOpen className="w-4 h-4 text-[#215893]" />
            Drive Folder
          </button>
          {onOpenPairingModal && (
            <button
              onClick={onOpenPairingModal}
              className="h-10 flex items-center justify-center gap-1.5 px-3.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-all cursor-pointer"
              title="View 60s Dynamic OTP Code to connect Phone Companion App"
            >
              <KeyRound className="w-4 h-4 text-[#215893]" />
              <span>Mobile OTP</span>
            </button>
          )}
          <button
            onClick={() => setShowMobileRunnerView(true)}
            className="h-10 flex items-center justify-center gap-1.5 px-3.5 bg-gradient-to-r from-slate-900 to-slate-800 hover:from-slate-800 hover:to-slate-700 text-white border border-slate-700 rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all cursor-pointer"
            title="Open Mobile Runner App (Camera & Bag Logging Simulator)"
          >
            <Smartphone className="w-4 h-4 text-emerald-400" />
            <span>Runner App</span>
          </button>
          <button
            onClick={() => setShowUploadModal(true)}
            className="h-10 flex items-center justify-center gap-1.5 px-4 bg-[#215893] text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-[#1a4675] shadow-md shadow-blue-100/50 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Document
          </button>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-md border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col">
          <div className="h-3 w-full bg-[#215893] shrink-0" />
          <div className="p-5 pt-3.5 flex items-center justify-between flex-1">
            <div className="space-y-1 text-left">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Document Records</p>
              <h4 className="text-2xl font-black text-slate-900 tabular-nums">{totalDocs}</h4>
              <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wide">Digital & Physical Files</p>
            </div>
            <FolderOpen className="w-5 h-5 text-[#215893] shrink-0" />
          </div>
        </div>

        <div className="bg-white rounded-md border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col">
          <div className="h-3 w-full bg-amber-500 shrink-0" />
          <div className="p-5 pt-3.5 flex items-center justify-between flex-1">
            <div className="space-y-1 text-left">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Pending Verification</p>
              <h4 className="text-2xl font-black text-slate-900 tabular-nums">{pendingDocs}</h4>
              <p className="text-[11px] text-amber-600 font-black uppercase tracking-wide">Review Required</p>
            </div>
            <Clock className="w-5 h-5 text-amber-500 shrink-0" />
          </div>
        </div>

        <div className="bg-white rounded-md border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-all duration-300 flex flex-col">
          <div className="h-3 w-full bg-emerald-500 shrink-0" />
          <div className="p-5 pt-3.5 flex items-center justify-between flex-1">
            <div className="space-y-1 text-left">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Ready to Work</p>
              <h4 className="text-2xl font-black text-slate-900 tabular-nums">{readyDocs}</h4>
              <p className="text-[11px] text-emerald-600 font-black uppercase tracking-wide">Assigned for Processing</p>
            </div>
            <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
          </div>
        </div>
      </div>

      {/* Sub-tabs header for Documents */}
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
          Active Documents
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
          Completed Documents
        </button>
      </div>

      {/* Main Content Area */}
      <div className={cn("bg-white border border-slate-200 rounded-md shadow-sm overflow-hidden flex flex-col", isFullscreen ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
        <div className="p-5 border-b border-slate-200 bg-slate-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Search */}
          <div className="flex items-center gap-3 flex-1 max-w-xl w-full">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by name, client, or notes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-md text-xs font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] placeholder:text-slate-350"
              />
            </div>
            {Object.keys(activeFilters).length > 0 && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1.5 px-4 py-2.5 border border-dashed border-[#215893] text-[#215893] bg-blue-50/50 rounded-md hover:bg-blue-55 transition-all text-xs font-bold uppercase cursor-pointer shrink-0"
              >
                Clear Filters ({Object.keys(activeFilters).length})
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {excelFilteredDocs.length > 0 && (
              <button
                type="button"
                onClick={() => exportToCSV(excelFilteredDocs, docColumnConfigs, 'documents')}
                className="flex items-center gap-2 px-4.5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-md hover:bg-slate-50 transition-all text-xs font-bold uppercase cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" /> Export CSV
              </button>
            )}
            {!window.location.hash.startsWith('#floating-') && (
              <>
                <button 
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="p-2.5 bg-white hover:bg-slate-50 text-slate-650 rounded-md border border-slate-200 transition-all cursor-pointer"
                  title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <button 
                  type="button"
                  onClick={() => window.electronAPI?.openWindow('floating-table?type=documents', { width: 1100, height: 750, title: 'Documents Vault' })}
                  className="p-2.5 bg-white hover:bg-slate-50 text-slate-650 rounded-md border border-slate-200 transition-all cursor-pointer"
                  title="Open in Separate Window"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Documents Table */}
        <div className="overflow-x-auto w-full">
          {excelFilteredDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400">
              <FolderOpen className="w-12 h-12 mb-3 opacity-30" />
              <p className="font-bold text-sm">No documents found</p>
              <p className="text-xs mt-1">Try adjusting your search or filters</p>
            </div>
          ) : (
            <table className="w-full text-xs text-left min-w-[1100px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-left divide-x divide-slate-200">
                  <ExcelTableHeader
                    label="Document Details"
                    columnKey="type"
                    className="px-4 py-3"
                    {...getFilterProps('type')}
                  />
                  <ExcelTableHeader
                    label="Client Name"
                    columnKey="client"
                    className="px-4 py-3"
                    {...getFilterProps('client')}
                  />
                  <ExcelTableHeader
                    label="Category"
                    columnKey="category"
                    className="px-4 py-3"
                    {...getFilterProps('category')}
                  />
                  <ExcelTableHeader
                    label="Received By & Logistics"
                    columnKey="logistics"
                    className="px-4 py-3"
                    {...getFilterProps('logistics')}
                  />
                  {activeSubTab !== 'completed' && (
                    <ExcelTableHeader
                      label="Linked Task Status"
                      columnKey="taskStatus"
                      className="px-4 py-3"
                      {...getFilterProps('taskStatus')}
                    />
                  )}
                  {activeSubTab === 'completed' && (
                    <th className="px-4 py-3 font-black text-slate-700 uppercase tracking-widest text-[9px] whitespace-nowrap border-b border-slate-200">Returned To (Client Recipient)</th>
                  )}
                  <th className="px-4 py-3 font-black text-slate-700 uppercase tracking-widest text-[9px] whitespace-nowrap text-right border-b border-slate-200">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {excelFilteredDocs.map((doc) => {
                  const linkedTask = tasks.find(t => t.id === doc.linkedTaskId);
                  const taskAssigneeIds = linkedTask?.assignedStaffIds || (linkedTask?.assignedStaffId ? [linkedTask.assignedStaffId] : []);
                  const assignedStaffNames = taskAssigneeIds.map(id => staffList.find(s => s.id === id)?.name).filter(Boolean).join(', ');
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors group divide-x divide-slate-200">
                      {/* Document Details */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "p-2.5 rounded-md shrink-0 transition-colors",
                            doc.type === 'Digital' ? "bg-blue-50 text-blue-600" : "bg-amber-50 text-amber-600"
                          )}>
                            {doc.type === 'Physical' ? <Package className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                          </div>
                          <div>
                            <span
                              onClick={() => {
                                if (doc.type === 'Physical' && (doc.bagImageUrl || doc.coverPageImageUrl)) {
                                  setSelectedPhysicalDoc(doc);
                                } else {
                                  handleOpenFile(doc);
                                }
                              }}
                              className="font-bold text-slate-800 hover:text-[#215893] transition-colors block cursor-pointer truncate max-w-[200px] sm:max-w-[280px]"
                              title={doc.name}
                            >
                              {doc.name}
                            </span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className={cn(
                                "text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border",
                                doc.type === 'Digital' ? "bg-blue-50 text-blue-600 border-blue-100" : "bg-amber-50 text-amber-600 border-amber-100"
                              )}>
                                {doc.type}
                              </span>
                              <span className="text-[10px] text-slate-400 font-bold">Size: {doc.size}</span>
                              {doc.type === 'Digital' && (
                                <span className={cn(
                                  "text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded flex items-center gap-1 border",
                                  doc.googleDriveSyncStatus === 'syncing' ? "bg-slate-100 text-slate-500 border-slate-200" :
                                  doc.googleDriveSyncStatus === 'synced' ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                                  doc.googleDriveSyncStatus === 'failed' ? "bg-rose-50 text-rose-700 border-rose-100" :
                                  "bg-slate-50 text-slate-400 border-slate-200"
                                )}>
                                  {doc.googleDriveSyncStatus === 'syncing' && (
                                    <><div className="w-1.5 h-1.5 border border-current border-t-transparent rounded-full animate-spin shrink-0" /><span>Syncing Drive...</span></>
                                  )}
                                  {doc.googleDriveSyncStatus === 'synced' && (
                                    <a
                                      href={doc.googleDriveLink}
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (window.electronAPI?.openFile && doc.googleDriveLink) {
                                          window.electronAPI.openFile(doc.googleDriveLink);
                                        } else {
                                          window.open(doc.googleDriveLink, '_blank');
                                        }
                                      }}
                                      className="flex items-center gap-0.5 hover:underline text-emerald-700 font-black"
                                    >
                                      <span>Drive Synced</span><ArrowUpRight className="w-2.5 h-2.5" />
                                    </a>
                                  )}
                                  {doc.googleDriveSyncStatus === 'failed' && (
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleManualSync(doc.id); }}
                                      className="flex items-center gap-1 text-rose-700 hover:text-rose-900 cursor-pointer select-none font-black"
                                      title="Click to retry Google Drive sync"
                                    >
                                      <span>Sync Failed</span>
                                      <RefreshCw className="w-2 h-2" />
                                    </button>
                                  )}
                                  {!doc.googleDriveSyncStatus && (
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleManualSync(doc.id); }}
                                      className="flex items-center gap-1 text-slate-500 hover:text-[#215893] cursor-pointer select-none font-black"
                                      title="Click to sync to Google Drive"
                                    >
                                      <span>Not Synced</span>
                                      <Upload className="w-2 h-2" />
                                    </button>
                                  )}
                                </span>
                              )}
                            </div>

                            {/* Physical Bag & Cover Tracking Badges */}
                            {doc.type === 'Physical' && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                {doc.bagTokenNumber && (
                                  <span className="text-[8px] font-mono font-black px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                    {doc.bagTokenNumber}
                                  </span>
                                )}
                                {doc.rackLocation && (
                                  <span className="text-[8px] font-bold px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-0.5">
                                    <span>📍 {doc.rackLocation}</span>
                                  </span>
                                )}
                                {doc.bagImageUrl && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedPhysicalDoc(doc);
                                    }}
                                    className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Click to view Bag Container Photo"
                                  >
                                    <Camera className="w-2.5 h-2.5 text-[#215893]" />
                                    <span>Bag Photo</span>
                                  </button>
                                )}
                                {doc.coverPageImageUrl && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedPhysicalDoc(doc);
                                    }}
                                    className="text-[8px] font-black uppercase px-1.5 py-0.2 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Click to view First Cover / Challan Photo"
                                  >
                                    <Eye className="w-2.5 h-2.5 text-blue-600" />
                                    <span>Cover Photo</span>
                                  </button>
                                )}
                                {doc.physicalStatus && (
                                  <span className={cn(
                                    "text-[8px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded border",
                                    doc.physicalStatus === 'Ready to Return' ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse" :
                                    doc.physicalStatus === 'Returned' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                                    "bg-slate-50 text-slate-600 border-slate-200"
                                  )}>
                                    {doc.physicalStatus}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      {/* Client Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 font-bold text-slate-700">
                          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {doc.clientName}
                        </div>
                      </td>
                      {/* Category */}
                      <td className="px-4 py-3">
                        <span className={cn(
                          "px-2.5 py-0.5 rounded-sm text-[9px] font-black uppercase tracking-widest border",
                          categoryColors[doc.category]
                        )}>
                          {doc.category}
                        </span>
                      </td>
                      {/* Logistics */}
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1">
                            <UserCheck className="w-3 h-3 text-slate-400" />
                            <span className="font-semibold text-slate-600">Rcvd: {doc.receivedByName}</span>
                          </div>
                          {doc.givenBy && (
                            <div className="text-[10px] text-slate-500 font-bold">
                              Given by: <span className="text-[#215893]">{doc.givenBy}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2.5">
                            <span className={cn(
                              "text-[9px] font-black uppercase px-2 py-0.5 rounded-full border whitespace-nowrap",
                              doc.purpose === 'Ready to Work'
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-50 text-slate-500 border-slate-200"
                            )}>
                              {doc.purpose === 'Ready to Work' ? 'Ready To Work' : 'For Shelf'}
                            </span>
                            {doc.deadline && (
                              <span className="text-[9px] text-slate-400 font-bold flex items-center gap-0.5 whitespace-nowrap">
                                <Calendar className="w-2.5 h-2.5" />
                                DL: {doc.deadline}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      {/* Linked Task */}
                      {activeSubTab !== 'completed' && (
                        <td className="px-4 py-3">
                          {linkedTask ? (
                            <div className="p-2 bg-slate-50 rounded-md border border-slate-100 space-y-1">
                              <p className="font-bold text-slate-800 text-[10px] truncate max-w-[150px]">{linkedTask.title}</p>
                              <div className="flex items-center gap-1.5">
                                <span className={cn(
                                  "text-[8px] font-black uppercase px-1.5 py-0.5 rounded",
                                  linkedTask.status === 'Completed' ? "bg-emerald-50 text-emerald-700" :
                                  linkedTask.status === 'In Progress' ? "bg-blue-50 text-blue-700" :
                                  "bg-slate-100 text-slate-600"
                                )}>
                                  {linkedTask.status}
                                </span>
                                <span className="text-[8px] text-slate-400 font-bold uppercase truncate max-w-[70px]" title={assignedStaffNames}>
                                  Assign: {assignedStaffNames || 'Unassigned'}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Unlinked</span>
                          )}
                        </td>
                      )}

                      {/* Returned To */}
                      {activeSubTab === 'completed' && (
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            placeholder="Who received from client side..."
                            value={doc.returnedTo || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDocuments(documents.map(d => d.id === doc.id ? { ...d, returnedTo: val } : d));
                            }}
                            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold w-full min-w-[200px]"
                          />
                        </td>
                      )}
                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {doc.type === 'Physical' && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setSelectedPhysicalDoc(doc); }}
                              title="Inspect Physical Bag & Custody Details"
                              className="p-2 hover:bg-amber-50 rounded-sm text-slate-400 hover:text-amber-600 transition-all cursor-pointer"
                            >
                              <Camera className="w-4 h-4" />
                            </button>
                          )}
                          {doc.type === 'Digital' && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleOpenFile(doc); }}
                              title="Open File in Native App"
                              className="p-2 hover:bg-slate-100 rounded-sm text-slate-400 hover:text-[#215893] transition-all"
                            >
                              <Monitor className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDelete(doc.id); }}
                              title="Delete Record"
                              className="p-2 hover:bg-rose-50 rounded-sm text-slate-300 hover:text-rose-600 transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create Document Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center items-start p-4">
          <div className="bg-white w-full max-w-5xl rounded-md shadow-2xl p-6 md:p-8 space-y-6 my-8 animate-in zoom-in duration-200 border border-slate-100">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <h3 className="font-black text-slate-900 uppercase text-xs tracking-widest flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-[#215893]" />
                Create Document Receipt Record
              </h3>
              <button onClick={() => setShowUploadModal(false)}>
                <X className="w-5 h-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Column 1: Document Details & Logistics */}
                <div className="space-y-5">
                  {/* Document Type Selector */}
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2 block">Document Storage Mode</label>
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => setNewDoc({ ...newDoc, type: 'Digital', name: '', filePath: '' })}
                        className={cn(
                          "p-3 rounded-md border flex flex-col items-center gap-1.5 transition-all text-xs font-bold",
                          newDoc.type === 'Digital' 
                            ? "bg-blue-50/50 border-blue-400 text-blue-700 shadow-sm" 
                            : "bg-slate-50/50 border-slate-200 text-slate-500 hover:bg-slate-50"
                        )}
                      >
                        <Monitor className="w-4 h-4" />
                        Digital Document
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewDoc({ ...newDoc, type: 'Physical', filePath: '', name: '' })}
                        className={cn(
                          "p-3 rounded-md border flex flex-col items-center gap-1.5 transition-all text-xs font-bold",
                          newDoc.type === 'Physical' 
                            ? "bg-amber-50/50 border-amber-400 text-amber-700 shadow-sm" 
                            : "bg-slate-50/50 border-slate-200 text-slate-500 hover:bg-slate-50"
                        )}
                      >
                        <Archive className="w-4 h-4" />
                        Physical Document
                      </button>
                    </div>
                  </div>

                  {/* Digital File Path Locater / Title */}
                  {newDoc.type === 'Digital' ? (
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Locate Digital Document File</label>
                      <div className="flex gap-2">
                        <input 
                          type="text"
                          readOnly
                          placeholder="Click 'Locate File' to select a document..."
                          value={newDoc.filePath}
                          className="flex-1 px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-md text-xs font-semibold text-slate-600 outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleLocateFile}
                          className="px-4 py-2.5 bg-[#215893] text-white rounded-md text-xs font-bold uppercase tracking-wider hover:bg-[#1a4675] shrink-0"
                        >
                          Locate File
                        </button>
                      </div>
                      {newDoc.name && (
                        <p className="text-[10px] text-slate-500 font-bold">
                          Extracted Name: <span className="text-[#215893]">{newDoc.name}</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Physical Document Title / Description</label>
                      <input 
                        type="text"
                        required
                        placeholder="e.g. Audited Profit & Loss Statement (Original Binder)"
                        value={newDoc.name}
                        onChange={(e) => setNewDoc({...newDoc, name: e.target.value})}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold"
                      />
                      <p className="text-[10px] text-amber-600 font-bold mt-1.5">
                        * Note: Physical documents cannot be uploaded. Store filing binder reference in notes.
                      </p>
                    </div>
                  )}

                  {/* Core Logistics Details */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Client Registry</label>
                      <select 
                        required
                        value={newDoc.clientId}
                        onChange={(e) => setNewDoc({...newDoc, clientId: e.target.value, linkedTaskId: ''})}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                      >
                        <option value="">Choose client...</option>
                        {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Given By (Client Side)</label>
                      <input 
                        type="text"
                        placeholder="e.g. Ramesh Kumar (Client rep)"
                        value={newDoc.givenBy}
                        onChange={(e) => setNewDoc({...newDoc, givenBy: e.target.value})}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Received By Staff</label>
                      <select 
                        required
                        value={newDoc.receivedById}
                        onChange={(e) => setNewDoc({...newDoc, receivedById: e.target.value})}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                      >
                        <option value="">Choose staff...</option>
                        {activeStaffList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Category</label>
                      <select 
                        value={newDoc.category}
                        onChange={(e) => setNewDoc({...newDoc, category: e.target.value as AppDocument['category']})}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                      >
                        <option value="GST">GST Filings</option>
                        <option value="Tax">Income Tax / TDS</option>
                        <option value="Tally Entry">Tally Accounts</option>
                        <option value="Firm Document">Firm Records</option>
                        <option value="Other">Other Docs</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Destination logistics</label>
                      <select 
                        value={newDoc.purpose}
                        onChange={(e) => setNewDoc({...newDoc, purpose: e.target.value as any})}
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                      >
                        <option value="Ready to Work">Ready to Work (Process Task)</option>
                        <option value="Shelf">For Shelf (Archive / File)</option>
                      </select>
                    </div>

                    {newDoc.purpose === 'Ready to Work' ? (
                      <div>
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Document Action Deadline</label>
                        <input 
                          type="date"
                          required
                          value={newDoc.deadline}
                          onChange={(e) => setNewDoc({...newDoc, deadline: e.target.value})}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                        />
                      </div>
                    ) : (
                      <div />
                    )}
                  </div>
                </div>

                {/* Column 2: Interconnection & Notes */}
                <div className="space-y-5 flex flex-col justify-between">
                  <div className="space-y-5">
                    {/* Task Interconnection / Linkage Section */}
                    {newDoc.clientId ? (
                      <div className="p-4 bg-slate-50 border border-slate-100 rounded-md space-y-4">
                        <div className="flex items-center gap-2 text-slate-700">
                          <LinkIcon className="w-4 h-4 text-[#215893]" />
                          <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Interconnect with Tasks</span>
                        </div>

                        <div>
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Task Link Option</label>
                          <select 
                            value={newDoc.taskLinking}
                            onChange={(e) => setNewDoc({...newDoc, taskLinking: e.target.value as any})}
                            className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                          >
                            <option value="none">No Task Link (Metadata Only)</option>
                            <option value="existing">Link to Existing Client Task</option>
                            <option value="create">Create and Link to New Task</option>
                          </select>
                        </div>

                        {newDoc.taskLinking === 'existing' && (
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Select Client Task</label>
                            {clientTasks.length === 0 ? (
                              <p className="text-[11px] text-rose-500 font-bold">No active tasks found for this client. Create a new task below.</p>
                            ) : (
                              <select 
                                required
                                value={newDoc.linkedTaskId}
                                onChange={(e) => setNewDoc({...newDoc, linkedTaskId: e.target.value})}
                                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                              >
                                <option value="">Choose task...</option>
                                {clientTasks.map(t => (
                                  <option key={t.id} value={t.id}>
                                    [{t.type}] {t.title} ({t.status})
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        )}

                        {newDoc.taskLinking === 'create' && (
                          <div className="space-y-3 border-t border-slate-200/60 pt-3">
                            <p className="text-[10px] font-black text-[#215893] uppercase tracking-wider">Configure New Linked Task</p>
                            
                            <div>
                              <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Task Title</label>
                              <input 
                                type="text"
                                required
                                placeholder="e.g. Audit GST Ledger Ledger Accounts"
                                value={newDoc.newTaskTitle}
                                onChange={(e) => setNewDoc({...newDoc, newTaskTitle: e.target.value})}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Task Type</label>
                                <select 
                                  value={newDoc.newTaskType}
                                  onChange={(e) => setNewDoc({...newDoc, newTaskType: e.target.value as any})}
                                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                                >
                                  <option value="GST">GST</option>
                                  <option value="Tax">Tax</option>
                                  <option value="Tally Entry">Tally Entry</option>
                                  <option value="Statutory">Statutory</option>
                                  <option value="Internal">Internal</option>
                                </select>
                              </div>

                              <div>
                                <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Assign Staff (Multiple)</label>
                                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-md">
                                  {activeStaffList.map(s => {
                                    const isSelected = (newDoc.newTaskAssignedStaffIds || []).includes(s.id);
                                    return (
                                      <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => {
                                          const currentIds = newDoc.newTaskAssignedStaffIds || [];
                                          const ids = isSelected
                                            ? currentIds.filter(id => id !== s.id)
                                            : [...currentIds, s.id];
                                          setNewDoc({ 
                                            ...newDoc, 
                                            newTaskAssignedStaffIds: ids,
                                            newTaskAssignedStaffId: ids[0] || '' 
                                          });
                                        }}
                                        className={cn(
                                          "flex items-center gap-1 px-2.5 py-1 rounded-sm text-[10px] font-semibold transition-all border",
                                          isSelected
                                            ? "bg-[#215893] text-white border-[#215893] shadow-xs"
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
                            </div>

                            <div>
                              <label className="text-[9px] font-black text-slate-400 uppercase tracking-wider mb-1 block">Task Due Date</label>
                              <input 
                                type="date"
                                required
                                value={newDoc.newTaskDueDate}
                                onChange={(e) => setNewDoc({...newDoc, newTaskDueDate: e.target.value})}
                                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold cursor-pointer"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 bg-slate-50 border border-slate-100 rounded-md flex items-center justify-center text-center py-8">
                        <p className="text-xs font-bold text-slate-400">Choose a client registry to enable Task Interconnection features</p>
                      </div>
                    )}
                  </div>

                  {/* Description / Notes */}
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1.5 block">Location description / Filing Notes</label>
                    <textarea 
                      rows={newDoc.taskLinking === 'create' ? 2 : 4}
                      placeholder={newDoc.type === 'Physical' ? 'Specify shelf number, folder description, color etc...' : 'Add any compliance details...'}
                      value={newDoc.notes}
                      onChange={(e) => setNewDoc({...newDoc, notes: e.target.value})}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] text-slate-800 font-semibold resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
                <button 
                  type="button" 
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2.5 rounded-md border border-slate-200 text-xs font-bold text-slate-500 hover:bg-slate-100 transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-6 py-2.5 bg-[#215893] hover:bg-[#1a4675] text-white rounded-md text-xs font-black uppercase tracking-wider transition-all shadow-md shadow-blue-100"
                >
                  Create Document Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Physical Bag & Document Custody Inspector Modal ── */}
      {selectedPhysicalDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-400 flex items-center justify-center">
                  <Package className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="font-black text-sm uppercase tracking-wide text-white">Physical Document Custody</h3>
                  <p className="text-[10px] text-slate-400">Bag container & top invoice verification</p>
                </div>
              </div>
              <button onClick={() => setSelectedPhysicalDoc(null)} className="text-slate-400 hover:text-white p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {/* Top Meta Details */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Client</span>
                    <span className="font-bold text-slate-800 text-sm">{selectedPhysicalDoc.clientName}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Token Code</span>
                    <span className="font-mono font-black text-xs text-[#215893] bg-[#215893]/10 px-2.5 py-0.5 rounded border border-[#215893]/20">
                      {selectedPhysicalDoc.bagTokenNumber || 'BAG-TOKEN'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/60 text-xs">
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Shelf / Rack Location</span>
                    <span className="font-black text-amber-700">📍 {selectedPhysicalDoc.rackLocation || 'Unassigned Shelf'}</span>
                  </div>
                  <div>
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Given By (Client Side)</span>
                    <span className="font-bold text-slate-700">{selectedPhysicalDoc.givenBy || 'Not specified'}</span>
                  </div>
                </div>
              </div>

              {/* Photos Comparison Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Bag Photo */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">1. Bag / Container Photo</span>
                    {selectedPhysicalDoc.bagImageUrl && (
                      <button
                        type="button"
                        onClick={() => setInspectPhoto({ url: selectedPhysicalDoc.bagImageUrl!, title: `${selectedPhysicalDoc.clientName} - Physical Bag Photo` })}
                        className="text-[9px] font-bold text-[#215893] hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Maximize2 className="w-2.5 h-2.5" />
                        <span>Enlarge</span>
                      </button>
                    )}
                  </div>
                  {selectedPhysicalDoc.bagImageUrl ? (
                    <div 
                      onClick={() => setInspectPhoto({ url: selectedPhysicalDoc.bagImageUrl!, title: `${selectedPhysicalDoc.clientName} - Physical Bag Photo` })}
                      className="h-44 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative group cursor-pointer"
                    >
                      <img src={selectedPhysicalDoc.bagImageUrl} alt="Bag" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="px-2.5 py-1 rounded bg-black/70 text-white text-[10px] font-bold">Click to Zoom</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-44 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-xs font-semibold p-4 text-center">
                      <Camera className="w-6 h-6 mb-1 text-slate-300" />
                      <span>No Bag Photo logged yet</span>
                    </div>
                  )}
                </div>

                {/* Cover Photo */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">2. First Cover / Challan Photo</span>
                    {selectedPhysicalDoc.coverPageImageUrl && (
                      <button
                        type="button"
                        onClick={() => setInspectPhoto({ url: selectedPhysicalDoc.coverPageImageUrl!, title: `${selectedPhysicalDoc.clientName} - First Cover / Bill` })}
                        className="text-[9px] font-bold text-[#215893] hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Maximize2 className="w-2.5 h-2.5" />
                        <span>Enlarge</span>
                      </button>
                    )}
                  </div>
                  {selectedPhysicalDoc.coverPageImageUrl ? (
                    <div 
                      onClick={() => setInspectPhoto({ url: selectedPhysicalDoc.coverPageImageUrl!, title: `${selectedPhysicalDoc.clientName} - First Cover / Bill` })}
                      className="h-44 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 relative group cursor-pointer"
                    >
                      <img src={selectedPhysicalDoc.coverPageImageUrl} alt="Cover" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="px-2.5 py-1 rounded bg-black/70 text-white text-[10px] font-bold">Click to Zoom</span>
                      </div>
                    </div>
                  ) : (
                    <div className="h-44 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-xs font-semibold p-4 text-center">
                      <Eye className="w-6 h-6 mb-1 text-slate-300" />
                      <span>No Cover Photo logged yet</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Physical Custody Status Switcher */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">Update Physical Custody Status</span>
                <div className="grid grid-cols-4 gap-2">
                  {(['In Office', 'With Accountant', 'Ready to Return', 'Returned'] as const).map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        const updated = { ...selectedPhysicalDoc, physicalStatus: st };
                        setSelectedPhysicalDoc(updated);
                        setDocuments(documents.map(d => d.id === selectedPhysicalDoc.id ? updated : d));
                      }}
                      className={cn(
                        "py-2 px-2 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all text-center cursor-pointer",
                        selectedPhysicalDoc.physicalStatus === st
                          ? "bg-[#215893] text-white border-[#215893] shadow-md shadow-blue-100"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              {selectedPhysicalDoc.bagNotes && (
                <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs text-amber-900 font-medium">
                  <span className="font-bold block text-[9px] uppercase tracking-wider text-amber-700 mb-0.5">Physical Filing Notes</span>
                  {selectedPhysicalDoc.bagNotes}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedPhysicalDoc(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Lightbox Photo Viewer ── */}
      {inspectPhoto && (
        <div 
          onClick={() => setInspectPhoto(null)}
          className="fixed inset-0 z-50 bg-black/90 flex flex-col p-4 sm:p-8 animate-in fade-in duration-150 cursor-pointer"
        >
          <div className="flex items-center justify-between text-white pb-3 max-w-4xl mx-auto w-full">
            <span className="text-sm font-bold truncate">{inspectPhoto.title}</span>
            <button className="p-1.5 rounded-full bg-slate-800 text-slate-300 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center overflow-hidden max-w-4xl mx-auto w-full">
            <img 
              src={inspectPhoto.url} 
              alt="Inspection" 
              className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* ── Mobile Runner Companion App Simulator Modal ── */}
      {showMobileRunnerView && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-y-auto animate-in fade-in duration-200">
          <div className="w-full max-w-md h-[94vh] max-h-[850px] bg-slate-900 rounded-3xl overflow-hidden border-4 border-slate-800 shadow-2xl flex flex-col relative">
            <MobileRunnerApp
              companies={companies || []}
              activeCompanyId={activeCompanyId || ''}
              onSwitchCompany={onSwitchCompany || (() => {})}
              clients={clients}
              documents={documents}
              setDocuments={setDocuments}
              tasks={tasks}
              staffList={staffList}
              currentUser={currentUser}
              onExit={() => setShowMobileRunnerView(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
