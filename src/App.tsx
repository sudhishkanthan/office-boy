import { createCompanyReader, collections, mayOpen, scoped, replaceScoped } from './lib/companySync';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Menu, Bell, Search, User as UserIcon, Lock, Package, LogOut, Settings, ChevronDown, X, Minus, Square, Calendar, ChevronLeft, ChevronRight, ArrowRight, Check, RefreshCw, Database, Smartphone, KeyRound } from 'lucide-react';
import Sidebar from './components/layout/Sidebar';
import Dashboard from './components/Dashboard';
import SettingsPage from './components/SettingsPage';
import Clients from './components/Clients';
import TaskTracker from './components/TaskTracker';
import Billing from './components/Billing';
import Team from './components/Team';
import Documents from './components/Documents';
import CompanyManagement from './components/CompanyManagement';
import TaskDetail from './components/TaskDetail';
import WorkflowBuilder from './components/WorkflowBuilder';
import { validateWorkflowTransition } from './lib/workflow';
import { SplashScreen } from './components/SplashScreen';
import { cn } from './lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import GoogleSignInModal from './components/ui/GoogleSignInModal';
import DesktopPairingModal from './components/ui/DesktopPairingModal';
import ActivationScreen from './components/ui/ActivationScreen';
import {
  app as firebaseApp, auth, googleProvider, isInitialized, getFirebaseConfig
} from './lib/firebase';
import {
  onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, GoogleAuthProvider
} from 'firebase/auth';
import {
  isSupabaseInitialized,
  saveDoc,
  deleteDoc,
  fetchDoc,
  fetchDocs,
  mergeAndSaveDoc,
  supabase,
  addSyncListener,
  setSupabaseAuthHeaders,
  SyncStatus
} from './lib/supabase';
import { prepareSnapshot, requireSynced, syncRevision, saveD1Config } from './lib/cloudflareD1';
import { generateDummyTestingData, DEMO_COMPANIES } from './mockData';
import { CommandPalette } from './components/ui/CommandPalette';
import FirebaseConfigModal from './components/ui/FirebaseConfigModal';
import PinUnlockScreen from './components/ui/PinUnlockScreen';
import CreatePinModal from './components/ui/CreatePinModal';
import WelcomeOnboarding from './components/ui/WelcomeOnboarding';
import WelcomeCarousel from './components/ui/WelcomeCarousel';
import UpdateNotification from './components/UpdateNotification';
import MayooriChat from './components/MayooriChat';
import CreateCompanyOnboardingModal from './components/ui/CreateCompanyOnboardingModal';
import ComplianceCalendar from './components/ComplianceCalendar';
import BranchPartnerManagement from './components/BranchPartnerManagement';
import DocumentDesigner from './components/DocumentDesigner';
import MobileRunnerApp from './mobile/MobileRunnerApp';
import MobileLoginScreen from './mobile/MobileLoginScreen';
import { Capacitor } from '@capacitor/core';
import { getValidGoogleToken } from './lib/googleDrive';

import SubscriptionPortal from './components/ui/SubscriptionPortal';
import SuperAdminPortal from './components/ui/SuperAdminPortal';
import { authService } from './services/licensing/authService';
import { adminService } from './services/licensing/adminService';
import { licenseService } from './services/licensing/licenseService';
import { paymentService } from './services/licensing/paymentService';
import { UserSubscriptionInfo } from './services/licensing/types';
import { ShieldAlert } from 'lucide-react';

const getDeviceId = () => {
  let id = localStorage.getItem('ob_device_id');
  if (!id) {
    id = `dev-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    localStorage.setItem('ob_device_id', id);
  }
  return id;
};
const deviceId = getDeviceId();

declare global {
  interface Window {
    electronAPI?: {
      minimize: () => void;
      maximize: () => void;
      close: () => void;
      selectFile: () => Promise<string | null>;
      openFile: (payload: { filePath: string; googleDriveFileId?: string; googleAccessToken?: string } | string) => Promise<{ success: boolean; error?: string }>;
      loadAppData: () => Promise<{ success: boolean; data?: any; error?: string }>;
      saveAppData: (data: any) => Promise<{ success: boolean; error?: string }>;
      loadCredentials: () => Promise<{ success: boolean; data?: any; error?: string }>;
      saveCredentials: (data: any) => Promise<{ success: boolean; error?: string }>;
      startGoogleSignIn: (config: any) => Promise<{ email: string; name: string; photoURL?: string; googleAccessToken?: string }>;
      syncToGoogleDrive: (payload: { docId: string; filePath: string; fileName: string; assignedEmails: string[]; googleAccessToken?: string; folderPath?: string[] }) => Promise<{ success: boolean; fileId?: string; webViewLink?: string; error?: string }>;
      createGoogleDriveFolder: (payload: { folderPath: string[]; googleAccessToken?: string }) => Promise<{ success: boolean; folderId?: string; error?: string }>;
      openGoogleDriveSyncFolder: () => Promise<{ success: boolean; error?: string }>;
      openWindow: (route: string, options?: { width?: number; height?: number; title?: string }) => void;
      workdesk?: {
        showFloating: () => void;
        hideFloating: () => void;
        syncState: (state: import('./types/task').WorkdeskState) => void;
        setLayout: (layout: import('./types/task').WorkdeskLayout) => void;
        onPunchAction: (callback: (action: 'in' | 'out') => void) => () => void;
        onOpenTask: (callback: (taskId: string) => void) => () => void;
        onTrayPunch: (callback: (action: 'in' | 'out') => void) => () => void;
        onUpdateTask: (callback: (payload: { taskId: string; status: import('./types/task').TaskStatus }) => void) => () => void;
        onUpdateTicket: (callback: (payload: { taskId: string; ticketId: string; status: string }) => void) => () => void;
        onSendChat: (callback: (payload: { taskId: string; text: string }) => void) => () => void;
        openMainApp: () => void;
        triggerNotification?: (data: any) => void;
        setAlwaysOnTop?: (alwaysOnTop: boolean) => void;
        openDevTools?: () => void;
      };
      updater?: {
        checkForUpdates: () => Promise<{ isDev?: boolean; success?: boolean; updateInfo?: any; error?: string; message?: string }>;
        installUpdate: () => Promise<void>;
        getAppVersion: () => Promise<string>;
        onChecking: (cb: () => void) => () => void;
        onUpdateAvailable: (cb: (info: { version: string; releaseDate?: string; releaseNotes?: string }) => void) => () => void;
        onUpdateNotAvailable: (cb: (info: { version: string }) => void) => () => void;
        onDownloadProgress: (cb: (progress: { percent: number; transferred: number; total: number; bytesPerSecond: number }) => void) => () => void;
        onUpdateDownloaded: (cb: (info: { version: string; releaseDate?: string; releaseNotes?: string }) => void) => () => void;
        onError: (cb: (err: { message: string }) => void) => () => void;
      };
    };
  }
}
import {
  mockUsers, mockStaff, mockClients, mockTasks,
  mockInvoices, mockTransactions, mockAttendance, mockDailyReports,
  mockDocuments
} from './mockData';
import { User, UserRole, Client, Task, Invoice, Transaction, Company, AppDocument, Staff, DailyReport, Attendance, TimesheetEntry, Workflow, PayrollRecord } from './types/task';
import { buildWorkdeskState, getTodayAttendance, getTodayDateString, isInappropriateContent } from './lib/workdesk';

const ANIME_AVATARS = [
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Manager',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Analyst',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Developer',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Assistant',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Director',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Consultant',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Secretary',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Designer'
];

const getProfilePhoto = (u: any) => {
  if (u.photoURL) {
    if (typeof u.photoURL === 'string' && u.photoURL.includes('lorelei')) {
      return u.photoURL.replace('lorelei', 'avataaars');
    }
    return u.photoURL;
  }
  const username = u.username || u.name || 'avatar';
  const charSum = username.split('').reduce((sum: number, char: string) => sum + char.charCodeAt(0), 0);
  const seed = ANIME_AVATARS[charSum % ANIME_AVATARS.length];
  return seed;
};

const DEFAULT_STAFF_PERMISSIONS = {
  dashboard: true,
  tasks: true,
  calendar: true,
  clients: false,
  billing: false,
  documents: true,
  team: true
};

const ensurePermissions = (list: Staff[]): Staff[] => {
  return list.map(s => ({
    ...s,
    permissions: s.permissions || { ...DEFAULT_STAFF_PERMISSIONS }
  }));
};

const playNotificationSound = () => {
  if (localStorage.getItem('widget-sound') === 'false') return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1); // A5
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {
    console.error(e);
  }
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [billingSubTab, setBillingSubTab] = useState<'invoices' | 'ledger'>('invoices');
  const [designerConfig, setDesignerConfig] = useState<{
    isOpen: boolean;
    mode: 'invoice' | 'payslip';
    invoiceId?: string;
    staffId?: string;
  }>({
    isOpen: false,
    mode: 'invoice'
  });

  // Load and sync credentials from Electron shared store on startup
  useEffect(() => {
    // Apply theme mode on startup
    const savedTheme = localStorage.getItem('theme-mode');
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    if (!isSupabaseInitialized()) {
      console.warn("[Database Status] Cloudflare D1 database is NOT initialized. The app is running in offline mode.");
    } else {
      console.log("[Database Status] Cloudflare D1 database client initialized. Ready for sync.");
    }
    const syncSharedCredentials = async () => {
      if (window.electronAPI?.loadCredentials) {
        try {
          const res = await window.electronAPI.loadCredentials();
          const currentFb = localStorage.getItem('firebase-config');
          const currentD1 = localStorage.getItem('cloudflare-d1-config');

          if (res && res.success && res.data) {
            const { firebaseConfig, d1Config, supabaseConfig } = res.data;
            const targetD1 = d1Config || supabaseConfig;
            if (firebaseConfig) {
              const fbStr = JSON.stringify(firebaseConfig);
              if (currentFb !== fbStr) {
                localStorage.setItem('firebase-config', fbStr);
              }
            }
            if (targetD1) {
              const d1Str = JSON.stringify(targetD1);
              if (currentD1 !== d1Str) {
                localStorage.setItem('cloudflare-d1-config', d1Str);
              }
            }
          } else if (res && res.success && !res.data) {
            // Shared store is empty, but we have credentials locally. Migrate them.
            if (currentFb && currentD1 && window.electronAPI.saveCredentials) {
              try {
                console.log("Migrating existing local Cloudflare D1 credentials to shared credentials.json store...");
                await window.electronAPI.saveCredentials({
                  firebaseConfig: JSON.parse(currentFb),
                  d1Config: JSON.parse(currentD1)
                });
              } catch (e) {}
            }
          }
        } catch (e) {
          console.error("Error syncing shared credentials:", e);
        }
      }
    };
    syncSharedCredentials();
  }, []);

  useEffect(() => {
    const fetchVersion = async () => {
      const api = (window as any).electronAPI?.updater;
      if (api?.getAppVersion) {
        try {
          const ver = await api.getAppVersion();
          setAppVersion(ver);
        } catch (e) {
          console.error("Error fetching app version:", e);
        }
      }
    };
    fetchVersion();
  }, []);

  // Navigation filter queries
  const [clientFilterQuery, setClientFilterQuery] = useState('');
  const [billingFilterQuery, setBillingFilterQuery] = useState('');
  const [ledgerFilterQuery, setLedgerFilterQuery] = useState('');
  const [teamFilterQuery, setTeamFilterQuery] = useState('');

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [layoutMode, setLayoutModeState] = useState<'classic' | 'modern'>(() => {
    return (localStorage.getItem('app-layout-mode') as 'classic' | 'modern') || 'classic';
  });

  const setLayoutMode = (mode: 'classic' | 'modern') => {
    setLayoutModeState(mode);
    localStorage.setItem('app-layout-mode', mode);
  };
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Dynamically inject user headers for Supabase RLS database policies
  useEffect(() => {
    if (user) {
      setSupabaseAuthHeaders(user.id, user.role, user.companyId || null, user.email || null);
    } else {
      setSupabaseAuthHeaders(null, null, null, null);
    }
  }, [user]);

  const saveSessionToSharedStore = async (userId: string | null, userObj: any | null, pin: string | null) => {
    if (window.electronAPI?.loadCredentials && window.electronAPI?.saveCredentials) {
      try {
        const res = await window.electronAPI.loadCredentials();
        const currentData = (res && res.success && res.data) ? res.data : {};
        if (userId === null) {
          delete currentData.session;
        } else {
          currentData.session = {
            rememberedUserId: userId,
            rememberedUser: userObj,
            rememberedUserPin: pin
          };
        }
        await window.electronAPI.saveCredentials(currentData);
        console.log("Session saved to credentials.json successfully.");
      } catch (e) {
        console.error("Error saving session to shared store:", e);
      }
    }
  };

  useEffect(() => {
    if (user) {
      const hasSeen = localStorage.getItem('has-seen-onboarding');
      if (hasSeen !== 'true') {
        setShowOnboarding(true);
      }
    } else {
      setShowOnboarding(false);
    }
  }, [user]);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [appVersion, setAppVersion] = useState('');

  // Local Disk Database states
  const [dataLoaded, setDataLoaded] = useState(false);
  const [dbLoaded, setDbLoaded] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<'connected' | 'disconnected' | 'connecting' | 'error'>('connecting');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('online');
  const [syncQueueSize, setSyncQueueSize] = useState(0);
  const [allCompanies, setCompaniesState] = useState<Company[]>([]);
  const companies = React.useMemo(() => user
    ? allCompanies.filter(company => mayOpen(user, company))
    : allCompanies, [allCompanies, user]);

  // Notification and Calendar UI state
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarDrawerTab, setCalendarDrawerTab] = useState<'tasks' | 'compliance'>('tasks');
  const [currentCalDate, setCurrentCalDate] = useState<Date>(new Date());
  const [selectedCalDay, setSelectedCalDay] = useState<string>(new Date().toISOString().split('T')[0]);
  const [autoOpenDocTaskId, setAutoOpenDocTaskId] = useState<string | null>(null);
  const [autoOpenDocClientId, setAutoOpenDocClientId] = useState<string | null>(null);
  const [activeCompanyId, setActiveCompanyId] = useState<string>('');
  const [allStaffList, setStaffListState] = useState<Staff[]>([]);
  const [allAttendance, setAttendanceState] = useState<Attendance[]>([]);
  const [allReports, setReportsState] = useState<DailyReport[]>([]);
  const [allTimesheets, setTimesheetsState] = useState<TimesheetEntry[]>([]);
  const [allPayroll, setPayrollState] = useState<PayrollRecord[]>([]);
  const selectedCompany = companies.find(c => c.id === activeCompanyId) ||
    DEMO_COMPANIES.find(c => c.id === activeCompanyId && user?.companyId === c.id);
  const allowed = mayOpen(user, selectedCompany);
  const scopeId = allowed ? activeCompanyId : '';
  const readCompany = React.useMemo(() => createCompanyReader(), [user?.id]);
  const staffList = React.useMemo(() => !user ? allStaffList : scoped(allStaffList, scopeId), [allStaffList, scopeId, user]);
  const attendance = React.useMemo(() => scoped(allAttendance, scopeId), [allAttendance, scopeId, user]);
  const reports = React.useMemo(() => scoped(allReports, scopeId), [allReports, scopeId, user]);
  const timesheets = React.useMemo(() => scoped(allTimesheets, scopeId), [allTimesheets, scopeId, user]);
  const payroll = React.useMemo(() => scoped(allPayroll, scopeId), [allPayroll, scopeId, user]);
  const [firebaseConfigOpen, setFirebaseConfigOpen] = useState(false);

  // Profile settings dropdown & modal states
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [showProfileSettingsModal, setShowProfileSettingsModal] = useState(false);
  const [profileSettingsData, setProfileSettingsData] = useState({ name: '', password: '', photoURL: '' });

  // Google sign in & Mobile OTP Pairing states
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [showDesktopPairingModal, setShowDesktopPairingModal] = useState(false);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<{ email: string; name: string } | null>(null);
  const [showActivationScreen, setShowActivationScreen] = useState(false);
  const [usedKeys, setUsedKeys] = useState<string[]>([]);
  const [subscriptionInfo, setSubscriptionInfo] = useState<UserSubscriptionInfo | null>(null);
  const [showSuperAdminPortal, setShowSuperAdminPortal] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // PIN lock and custom login tab states
  const [pinUser, setPinUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('remembered-user');
    if (savedUser) {
      try {
        return JSON.parse(savedUser);
      } catch (e) {
        return null;
      }
    }
    return null;
  });
  const [showEnterPinScreen, setShowEnterPinScreen] = useState(() => {
    const isPopout = window.location.hash.startsWith('#floating-');
    if (isPopout) return false;
    return !!localStorage.getItem('remembered-user-id') && !!localStorage.getItem('remembered-user-pin');
  });
  const [showCreatePinScreen, setShowCreatePinScreen] = useState(false);
  const isFirstAuthCheck = useRef(true);

  const [companyData, setCompanyData] = useState<Record<string, {
    clients: Client[];
    tasks: Task[];
    invoices: Invoice[];
    transactions: Transaction[];
    documents: AppDocument[];
    workflows?: Workflow[];
  }>>({});

  // Dynamic getters for current active company's data
  const activeData = (allowed && companyData[activeCompanyId]) || {
    clients: [],
    tasks: [],
    invoices: [],
    transactions: [],
    documents: [],
    workflows: []
  };

  const clients = activeData.clients;
  const tasks = activeData.tasks;
  const invoices = activeData.invoices;
  const transactions = activeData.transactions;
  const documents = activeData.documents;
  const workflows = activeData.workflows || [];

  const syncToFirestore = async <T extends { id: string }>(
    colName: string,
    currentList: T[],
    nextList: T[],
    companyId: string
  ) => {
    if (!allowed || companyId !== scopeId || !isSupabaseInitialized() || !companyId || !dbLoaded || companyId.includes('demo') || companyId.includes('guest')) return;

    // Find new/updated items
    for (const item of nextList) {
      const currentItem = currentList.find(c => c.id === item.id);
      if (!currentItem || JSON.stringify(currentItem) !== JSON.stringify(item)) {
        try {
          await saveDoc(colName, item.id, {
            ...item,
            companyId
          }, companyId);
        } catch (e) {
          console.error(`Error saving ${colName} document to Supabase:`, e);
        }
      }
    }

    // Find deleted items
    for (const item of currentList) {
      if (!nextList.some(n => n.id === item.id)) {
        try {
          await deleteDoc(colName, item.id, companyId);
        } catch (e) {
          console.error(`Error deleting ${colName} document from Supabase:`, e);
        }
      }
    }
  };

  // Refs to prevent stale closures in async setters
  const companyDataRef = useRef(companyData);
  const companiesRef = useRef(companies);
  const staffListRef = useRef(staffList);
  const attendanceRef = useRef(attendance);
  const reportsRef = useRef(reports);
  const timesheetsRef = useRef(timesheets);
  const payrollRef = useRef(payroll);

  useEffect(() => {
    companyDataRef.current = companyData;
    companiesRef.current = companies;
    staffListRef.current = staffList;
    attendanceRef.current = attendance;
    reportsRef.current = reports;
    timesheetsRef.current = timesheets;
    payrollRef.current = payroll;
  }, [companyData, companies, staffList, attendance, reports, timesheets, payroll]);

  // Custom setters to write updates to Firestore in real-time
  const setClients = (update: React.SetStateAction<Client[]>) => {
    if (!allowed) return;
    const targetCompId = activeCompanyId || user?.companyId || '';
    const current = (companyDataRef.current[targetCompId] || { clients: [] }).clients || [];
    const nextClients = typeof update === 'function' ? (update as Function)(current) : update;
    if (targetCompId) {
      setCompanyData(prev => ({
        ...prev,
        [targetCompId]: { ...(prev[targetCompId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [] }), clients: nextClients }
      }));
    }
    syncToFirestore('clients', current, nextClients, targetCompId);

    // Proactively create client folder in Google Drive
    const newClients = nextClients.filter(nc => !current.some(c => c.id === nc.id));
    if (newClients.length > 0) {
      newClients.forEach(async (newClient) => {
        try {
          const googleAccessToken = await getValidGoogleToken();
          if (googleAccessToken && window.electronAPI?.createGoogleDriveFolder) {
            window.electronAPI.createGoogleDriveFolder({
              folderPath: ['Clients', newClient.name],
              googleAccessToken
            }).catch(err => console.error('Failed to proactively create Google Drive folder for client:', err));
          }
        } catch (e) {
          console.error('Error getting Google Token for client folder creation:', e);
        }
      });
    }
  };

  const setTasks = (update: React.SetStateAction<Task[]>) => {
    if (!allowed) return;
    const targetCompId = activeCompanyId || user?.companyId || '';
    const current = (companyDataRef.current[targetCompId] || { tasks: [] }).tasks || [];
    const nextTasks = typeof update === 'function' ? (update as Function)(current) : update;
    if (targetCompId) {
      setCompanyData(prev => ({
        ...prev,
        [targetCompId]: { ...(prev[targetCompId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [] }), tasks: nextTasks }
      }));
    }
    syncToFirestore('tasks', current, nextTasks, targetCompId);

    // Proactively create task folder hierarchy in Google Drive
    const newTasks = nextTasks.filter(nt => !current.some(t => t.id === nt.id));
    if (newTasks.length > 0) {
      const clientsList = companyDataRef.current[targetCompId]?.clients || [];
      newTasks.forEach(async (task) => {
        try {
          const client = clientsList.find(c => c.id === task.clientId);
          const clientName = client ? client.name : 'General';
          const taskYear = task.dueDate ? (task.dueDate.split('-')[0] || new Date().getFullYear().toString()) : new Date().getFullYear().toString();
          const googleAccessToken = await getValidGoogleToken();
          if (googleAccessToken && window.electronAPI?.createGoogleDriveFolder) {
            window.electronAPI.createGoogleDriveFolder({
              folderPath: ['Clients', clientName, task.type || 'Other', taskYear],
              googleAccessToken
            }).catch(err => console.error('Failed to proactively create Google Drive folder for task:', err));
          }
        } catch (e) {
          console.error('Error getting Google Token for task folder creation:', e);
        }
      });
    }
  };

  const setInvoices = (update: React.SetStateAction<Invoice[]>) => {
    if (!allowed) return;
    const targetCompId = activeCompanyId || user?.companyId || '';
    const current = (companyDataRef.current[targetCompId] || { invoices: [] }).invoices || [];
    const nextInvoices = typeof update === 'function' ? (update as Function)(current) : update;
    if (targetCompId) {
      setCompanyData(prev => ({
        ...prev,
        [targetCompId]: { ...(prev[targetCompId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [] }), invoices: nextInvoices }
      }));
    }
    syncToFirestore('invoices', current, nextInvoices, targetCompId);
  };

  const setTransactions = (update: React.SetStateAction<Transaction[]>) => {
    if (!allowed) return;
    const targetCompId = activeCompanyId || user?.companyId || '';
    const current = (companyDataRef.current[targetCompId] || { transactions: [] }).transactions || [];
    const nextTransactions = typeof update === 'function' ? (update as Function)(current) : update;
    if (targetCompId) {
      setCompanyData(prev => ({
        ...prev,
        [targetCompId]: { ...(prev[targetCompId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [] }), transactions: nextTransactions }
      }));
    }
    syncToFirestore('transactions', current, nextTransactions, targetCompId);
  };

  const setDocuments = (update: React.SetStateAction<AppDocument[]>) => {
    if (!allowed) return;
    const targetCompId = activeCompanyId || user?.companyId || companiesRef.current[0]?.id || 'my-company';
    const current = (companyDataRef.current[targetCompId] || { documents: [] }).documents || [];
    const nextDocuments = typeof update === 'function' ? (update as Function)(current) : update;
    if (targetCompId) {
      setCompanyData(prev => ({
        ...prev,
        [targetCompId]: { ...(prev[targetCompId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [], workflows: [] }), documents: nextDocuments }
      }));
    }
    syncToFirestore('documents', current, nextDocuments, targetCompId);
  };

  const setWorkflows = (update: React.SetStateAction<Workflow[]>) => {
    if (!allowed) return;
    const targetCompId = activeCompanyId || user?.companyId || '';
    const current = (companyDataRef.current[targetCompId] || { workflows: [] }).workflows || [];
    const nextWorkflows = typeof update === 'function' ? (update as Function)(current) : update;
    if (targetCompId) {
      setCompanyData(prev => ({
        ...prev,
        [targetCompId]: { ...(prev[targetCompId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [], workflows: [] }), workflows: nextWorkflows }
      }));
    }
    syncToFirestore('workflows', current, nextWorkflows, targetCompId);
  };

  const setCompanies = (update: React.SetStateAction<Company[]>) => {
    const current = companiesRef.current;
    const nextCompanies = typeof update === 'function' ? (update as Function)(current) : update;
    setCompaniesState(prev => [...prev.filter(c => !current.some(item => item.id === c.id) &&
      !nextCompanies.some((item: Company) => item.id === c.id)), ...nextCompanies]);

    if (isSupabaseInitialized() && dbLoaded) {
      (async () => {
        for (const item of nextCompanies) {
          const currentItem = current.find(c => c.id === item.id);
          if (!currentItem || JSON.stringify(currentItem) !== JSON.stringify(item)) {
            try {
              await mergeAndSaveDoc("companies", item.id, item);
            } catch (e) {
              console.error("Error saving company document to Supabase:", e);
            }
          }
        }
        for (const item of current) {
          if (!nextCompanies.some(n => n.id === item.id)) {
            try {
              await deleteDoc("companies", item.id);
            } catch (e) {
              console.error("Error deleting company document from Supabase:", e);
            }
          }
        }
      })();
    }
  };

  const setStaffList = (update: React.SetStateAction<Staff[]>) => {
    if (user && !allowed) return;
    const current = staffListRef.current;
    const nextList = typeof update === 'function' ? (update as Function)(current) : update;
    setStaffListState(prev => !user ? nextList : replaceScoped(prev, scopeId, nextList));

    if (isSupabaseInitialized() && dbLoaded) {
      (async () => {
        for (const item of nextList) {
          const currentItem = current.find(c => c.id === item.id);
          if (!currentItem || JSON.stringify(currentItem) !== JSON.stringify(item)) {
            const compId = item.companyId || activeCompanyId || user?.companyId || '';
            try {
              await mergeAndSaveDoc("staff", item.id, {
                ...item,
                companyId: compId
              }, compId);
            } catch (e) {
              console.error("Error saving staff document to Supabase:", e);
            }
          }
        }
        for (const item of current) {
          if (!nextList.some(n => n.id === item.id)) {
            try {
              await deleteDoc("staff", item.id, item.companyId || activeCompanyId);
            } catch (e) {
              console.error("Error deleting staff document from Supabase:", e);
            }
          }
        }
      })();
    }
  };

  const setAttendance = (update: React.SetStateAction<Attendance[]>) => {
    const current = attendanceRef.current;
    const nextList = typeof update === 'function' ? (update as Function)(current) : update;
    setAttendanceState(prev => replaceScoped(prev, scopeId, nextList));
    syncToFirestore('attendance', current, nextList, activeCompanyId || user?.companyId || '');
  };

  const setPayroll = (update: React.SetStateAction<PayrollRecord[]>) => {
    const current = payrollRef.current;
    const nextList = typeof update === 'function' ? (update as Function)(current) : update;
    setPayrollState(prev => replaceScoped(prev, scopeId, nextList));
    syncToFirestore('payroll', current, nextList, activeCompanyId || user?.companyId || '');
  };

  const handleWorkdeskPunch = (action: 'in' | 'out') => {
    if (!user) return;
    const today = getTodayDateString();
    const existing = getTodayAttendance(attendanceRef.current, user.id);
    const compId = activeCompanyId || user.companyId || '';

    if (action === 'in') {
      if (existing && !existing.checkOutTime) return;
      const newEntry: Attendance = {
        id: existing?.id || `att-${Date.now()}`,
        staffId: user.id,
        date: today,
        status: 'Present',
        checkInTime: new Date().toISOString(),
        checkOutTime: undefined,
        companyId: compId
      };
      if (existing) {
        setAttendance(attendanceRef.current.map(a => (a.id === existing.id ? newEntry : a)));
      } else {
        setAttendance([...attendanceRef.current, newEntry]);
      }
      return;
    }

    if (!existing || existing.checkOutTime) return;
    const checkOutDate = new Date();
    const updated: Attendance = {
      ...existing,
      checkOutTime: checkOutDate.toISOString(),
      companyId: compId
    };
    setAttendance(attendanceRef.current.map(a => (a.id === existing.id ? updated : a)));

    // Automatically set/update timesheet entries
    const checkIn = new Date(existing.checkInTime || checkOutDate);
    let elapsedHours = Number(((checkOutDate.getTime() - checkIn.getTime()) / (1000 * 60 * 60)).toFixed(2));
    if (elapsedHours < 0.1) {
      elapsedHours = 0.1; // Enforce minimum of 0.1h so it's captured in history
    }
    const todayStr = today;

    // Find only the auto-generated timesheet for today to avoid overwriting manual logs
    const existingTimesheet = timesheetsRef.current.find(t =>
      t.staffId === user.id &&
      t.date === todayStr &&
      (t.description === 'Auto-punch attendance logged on system launch.' ||
        t.description === 'Punch-out attendance duration calculated automatically.')
    );

    if (existingTimesheet) {
      const updatedTimesheet: TimesheetEntry = {
        ...existingTimesheet,
        hours: elapsedHours,
        description: 'Punch-out attendance duration calculated automatically.',
        status: 'Approved',
        approvedBy: 'System',
        companyId: compId
      };
      setTimesheets(timesheetsRef.current.map(t => t.id === existingTimesheet.id ? updatedTimesheet : t));
    } else {
      const tsId = `ts-${Date.now()}`;
      const newTimesheet: TimesheetEntry = {
        id: tsId,
        staffId: user.id,
        staffName: user.name,
        date: todayStr,
        hours: elapsedHours,
        description: 'Punch-out attendance duration calculated automatically.',
        status: 'Approved',
        approvedBy: 'System',
        companyId: compId
      };
      setTimesheets([newTimesheet, ...timesheetsRef.current]);
    }
  };

  const setReports = (update: React.SetStateAction<DailyReport[]>) => {
    const current = reportsRef.current;
    const nextList = typeof update === 'function' ? (update as Function)(current) : update;
    setReportsState(prev => replaceScoped(prev, scopeId, nextList));
    syncToFirestore('reports', current, nextList, activeCompanyId || user?.companyId || '');
  };

  const setTimesheets = (update: React.SetStateAction<TimesheetEntry[]>) => {
    const current = timesheetsRef.current;
    const nextList = typeof update === 'function' ? (update as Function)(current) : update;
    setTimesheetsState(prev => replaceScoped(prev, scopeId, nextList));
    syncToFirestore('timesheets', current, nextList, activeCompanyId || user?.companyId || '');
  };

  const [clearedNotificationIds, setClearedNotificationIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('cleared-notifications');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleClearNotification = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextCleared = [...clearedNotificationIds, id];
    setClearedNotificationIds(nextCleared);
    localStorage.setItem('cleared-notifications', JSON.stringify(nextCleared));
  };

  const handleClearAllNotifications = () => {
    const nextCleared = [...clearedNotificationIds, ...notifications.map(n => n.id)];
    setClearedNotificationIds(nextCleared);
    localStorage.setItem('cleared-notifications', JSON.stringify(nextCleared));
  };

  // Dynamic Notifications based on data and active user
  const notifications = React.useMemo(() => {
    if (!user) return [];
    const items: Array<{
      id: string;
      title: string;
      description: string;
      type: 'overdue' | 'verification' | 'critical' | 'assignment' | 'mention' | 'finished';
      taskId: string;
      timestamp: string;
    }> = [];

    const todayStr = new Date().toISOString().split('T')[0];

    // Get all tasks across all companies
    Object.keys(companyData).forEach(companyId => {
      const data = companyData[companyId];
      if (!data) return;
      const { tasks: companyTasks } = data;
      companyTasks.forEach(task => {
        const isAssigned = user.role === 'Admin' ||
          task.assignedStaffId === user.id ||
          task.assignedStaffIds?.includes(user.id) ||
          task.tickets?.some(t => t.assignedTo === user.id);

        // 1. Overdue Tasks: not completed, and due date has passed
        if (task.status !== 'Completed' && task.dueDate < todayStr && isAssigned) {
          items.push({
            id: `overdue-${task.id}`,
            title: 'Task Overdue',
            description: `"${task.title}" was due on ${task.dueDate}`,
            type: 'overdue',
            taskId: task.id,
            timestamp: task.dueDate
          });
        }

        // 2. Awaiting Verification: status completed, verification status not completed, and assigned to current user as checker (or current user is Admin)
        const needsVerification = task.status === 'Completed' && task.verificationStatus !== 'Completed';
        const isChecker = user.role === 'Admin' || task.verificationCheckerId === user.id;
        if (needsVerification && isChecker) {
          items.push({
            id: `verify-${task.id}`,
            title: 'Awaiting Verification',
            description: `"${task.title}" completed, needs checker verification`,
            type: 'verification',
            taskId: task.id,
            timestamp: todayStr
          });
        }

        // 3. Critical Tickets: active task with high/critical open tickets
        if (task.status !== 'Completed' && isAssigned && task.tickets) {
          const criticalTickets = task.tickets.filter(ticket =>
            (ticket.priority === 'Critical' || ticket.priority === 'High') &&
            ticket.status !== 'Resolved' && ticket.status !== 'Blocked'
          );
          criticalTickets.forEach(ticket => {
            items.push({
              id: `ticket-${ticket.id}`,
              title: `${ticket.priority} Ticket Alert`,
              description: `"${ticket.title}" in task "${task.title}"`,
              type: 'critical',
              taskId: task.id,
              timestamp: ticket.createdAt.split('T')[0] || todayStr
            });
          });
        }

        // 4. Assignments: Alert when staff is assigned to an active task or a sub-ticket
        if (task.status !== 'Completed') {
          const isStaffAssigned = task.assignedStaffId === user.id || task.assignedStaffIds?.includes(user.id);
          if (isStaffAssigned) {
            items.push({
              id: `assign-task-${task.id}`,
              title: 'Task Assigned',
              description: `You are assigned to task "${task.title}"`,
              type: 'assignment',
              taskId: task.id,
              timestamp: todayStr
            });
          }

          if (task.tickets) {
            const myTickets = task.tickets.filter(t => t.assignedTo === user.id && t.status !== 'Resolved' && t.status !== 'Blocked');
            myTickets.forEach(ticket => {
              items.push({
                id: `assign-ticket-${ticket.id}`,
                title: 'Sub-Ticket Assigned',
                description: `Assigned: "${ticket.title}" in task "${task.title}"`,
                type: 'assignment',
                taskId: task.id,
                timestamp: ticket.createdAt.split('T')[0] || todayStr
              });
            });
          }
        }

        // 5. Chat Mentions: Alert when staff is mentioned in comments/chats
        if (task.chat && task.chat.length > 0) {
          task.chat.forEach(msg => {
            if (msg.senderId !== user.id) {
              const nameLower = user.name.toLowerCase();
              const usernameLower = user.username ? user.username.toLowerCase() : '';
              const textLower = msg.text.toLowerCase();

              const hasMention = textLower.includes(`@${nameLower}`) ||
                textLower.includes(nameLower) ||
                (usernameLower && textLower.includes(`@${usernameLower}`));

              if (hasMention) {
                items.push({
                  id: `mention-${task.id}-${msg.id}`,
                  title: 'Mentioned in Chat',
                  description: `${msg.senderName}: "${msg.text.length > 30 ? msg.text.substring(0, 30) + '...' : msg.text}"`,
                  type: 'mention',
                  taskId: task.id,
                  timestamp: msg.timestamp.split('T')[0] || todayStr
                });
              }
            }
          });
        }

        // 6. Admin Task Completed: Alert admin when staff has finished a task
        if (user.role === 'Admin' && task.status === 'Completed') {
          items.push({
            id: `finished-${task.id}`,
            title: 'Task Finished',
            description: `"${task.title}" was completed by staff`,
            type: 'finished',
            taskId: task.id,
            timestamp: todayStr
          });
        }

        // 7. Banned/Flagged Chat Messages: Alert admin when any message is flagged/banned
        if (user.role === 'Admin' && task.chat && task.chat.length > 0) {
          task.chat.forEach(msg => {
            if (msg.flagged) {
              items.push({
                id: `flagged-${task.id}-${msg.id}`,
                title: 'Banned Chat Alert',
                description: `Banned message from ${msg.senderName} in "${task.title}": ${msg.flagReason || 'Inappropriate content'}`,
                type: 'critical',
                taskId: task.id,
                timestamp: msg.timestamp.split('T')[0] || todayStr
              });
            }
          });
        }
      });
    });

    return items.filter(item => !clearedNotificationIds.includes(item.id));
  }, [companyData, user, clearedNotificationIds]);

  const handleNotificationClick = (taskId: string, notificationId: string) => {
    // Clear this specific notification
    const nextCleared = [...clearedNotificationIds, notificationId];
    setClearedNotificationIds(nextCleared);
    localStorage.setItem('cleared-notifications', JSON.stringify(nextCleared));

    // Locate which company this task belongs to, and switch if necessary
    let foundCompanyId = activeCompanyId;
    for (const companyId of Object.keys(companyData)) {
      const data = companyData[companyId];
      if (data && data.tasks.some(t => t.id === taskId)) {
        foundCompanyId = companyId;
        break;
      }
    }

    if (foundCompanyId !== activeCompanyId) {
      handleSwitchCompany(foundCompanyId);
    }

    setActiveTab('tasks');
    setSelectedTaskId(taskId);
    setIsNotificationsOpen(false);
  };

  // Calendar monthly grid calculation
  const calendarDays = React.useMemo(() => {
    const year = currentCalDate.getFullYear();
    const month = currentCalDate.getMonth();

    // Days in current month
    const totalDays = new Date(year, month + 1, 0).getDate();
    // Start weekday of first day
    const firstDayIndex = new Date(year, month, 1).getDay();

    // Days in previous month
    const prevMonthTotalDays = new Date(year, month, 0).getDate();

    const days: Array<{
      dateStr: string;
      dayNum: number;
      isCurrentMonth: boolean;
      isToday: boolean;
    }> = [];

    const todayStr = new Date().toISOString().split('T')[0];

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = prevMonthTotalDays - i;
      const m = month === 0 ? 11 : month - 1;
      const y = month === 0 ? year - 1 : year;
      const mStr = String(m + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      days.push({
        dateStr: `${y}-${mStr}-${dStr}`,
        dayNum: d,
        isCurrentMonth: false,
        isToday: `${y}-${mStr}-${dStr}` === todayStr
      });
    }

    // Current month days
    for (let d = 1; d <= totalDays; d++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      days.push({
        dateStr: `${year}-${mStr}-${dStr}`,
        dayNum: d,
        isCurrentMonth: true,
        isToday: `${year}-${mStr}-${dStr}` === todayStr
      });
    }

    // Trailing days from next month
    const totalCellsNeeded = 42;
    const nextDaysCount = totalCellsNeeded - days.length;
    for (let d = 1; d <= nextDaysCount; d++) {
      const m = month === 11 ? 0 : month + 1;
      const y = month === 11 ? year + 1 : year;
      const mStr = String(m + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      days.push({
        dateStr: `${y}-${mStr}-${dStr}`,
        dayNum: d,
        isCurrentMonth: false,
        isToday: `${y}-${mStr}-${dStr}` === todayStr
      });
    }

    return days;
  }, [currentCalDate]);

  const getTasksForDay = (dateStr: string) => {
    const visibleTasks = !user || user.role === 'Admin'
      ? tasks
      : tasks.filter(t =>
        t.assignedStaffId === user.id ||
        t.assignedStaffIds?.includes(user.id) ||
        t.verificationCheckerId === user.id ||
        t.tickets?.some(ticket => ticket.assignedTo === user.id)
      );
    return visibleTasks.filter(t => t.dueDate === dateStr);
  };

  const selectedDayTasks = getTasksForDay(selectedCalDay);

  const formattedSelectedDate = React.useMemo(() => {
    try {
      const [y, m, d] = selectedCalDay.split('-');
      const date = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
      return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return selectedCalDay;
    }
  }, [selectedCalDay]);

  // Load data from disk & localStorage on mount
  useEffect(() => {
    const loadData = async () => {
      let loadedData: any = null;

      // Pre-configure Supabase headers if there is a cached user session to ensure startup fetches pass RLS
      try {
        const rememberedUserRaw = localStorage.getItem('remembered-user');
        if (rememberedUserRaw) {
          const parsed = JSON.parse(rememberedUserRaw);
          if (parsed && parsed.id && parsed.role) {
            setSupabaseAuthHeaders(parsed.id, parsed.role, parsed.companyId || null, parsed.email || null);
          }
        }
      } catch (e) {
        console.error("Failed to pre-configure Supabase headers on startup:", e);
      }

      // 1. Try to load credentials & database from Electron
      if (window.electronAPI) {
        try {
          const credsRes = await window.electronAPI.loadCredentials();
          if (credsRes && credsRes.success && credsRes.data) {
            const d1 = credsRes.data.d1Config || credsRes.data.cloudflareD1Config;
            if (d1 && ((d1.accountId && d1.databaseId && d1.apiToken) || d1.workerUrl)) {
              saveD1Config(d1);
            }
          }
        } catch (credsErr) {
          console.error("Error loading credentials from Electron:", credsErr);
        }

        try {
          const res = await window.electronAPI.loadAppData();
          if (res && res.success && res.data) {
            loadedData = res.data;
            console.log("Successfully loaded database from Electron storage");
          }
        } catch (err) {
          console.error("Error loading app data from Electron:", err);
        }
      }

      // 2. Try to load from LocalStorage fallback
      if (!loadedData) {
        try {
          const localRaw = localStorage.getItem('office-boy-data');
          if (localRaw) {
            loadedData = JSON.parse(localRaw);
            console.log("Successfully loaded database from LocalStorage fallback");
          }
        } catch (err) {
          console.error("Error loading app data from LocalStorage:", err);
        }
      }

      // 3. Populate database states
      if (loadedData) {
        if (loadedData.companies && loadedData.companies.length > 0) {
          setCompaniesState(loadedData.companies);
        } else {
          setCompaniesState([]);
        }

        if (loadedData.activeCompanyId) {
          setActiveCompanyId(loadedData.activeCompanyId);
        } else {
          setActiveCompanyId(loadedData.companies?.[0]?.id || '');
        }

        if (loadedData.companyData) {
          setCompanyData(loadedData.companyData);
        } else {
          setCompanyData({});
        }

        // Bind old untagged records only if the local file has one possible owner.
        if (loadedData.companies?.length === 1) {
          for (const field of ['staffList','attendance','reports','timesheets','payroll']) {
            loadedData[field] = loadedData[field]?.map((row: any) =>
              row.companyId ? row : { ...row, companyId: loadedData.companies[0].id });
          }
        }
        if (loadedData.staffList && loadedData.staffList.length > 0) {
          setStaffListState(ensurePermissions(loadedData.staffList));
        } else {
          setStaffListState(isInitialized ? [] : ensurePermissions(mockStaff));
        }

        if (loadedData.attendance) setAttendanceState(loadedData.attendance);
        if (loadedData.reports) setReportsState(loadedData.reports);
        if (loadedData.usedKeys) setUsedKeys(loadedData.usedKeys);
        if (loadedData.timesheets) {
          setTimesheetsState(loadedData.timesheets);
        } else {
          setTimesheetsState([]);
        }
        if (loadedData.payroll) {
          setPayrollState(loadedData.payroll);
        } else {
          setPayrollState([]);
        }
      } else {
        // Initialize clean state without hardcoded default company
        setCompaniesState([]);
        setActiveCompanyId('');
        setCompanyData({});
        setStaffListState(ensurePermissions(mockStaff));
        setAttendanceState([]);
        setReportsState([]);
        setTimesheetsState([]);
        setPayrollState([]);
        setUsedKeys([]);
      }

      // 4. Fetch latest online data from Supabase if initialized to ensure up-to-date session/PIN checks
      if (isSupabaseInitialized()) {
        try {
          const [dbCompanies, dbStaff] = await Promise.all([
            fetchDocs('companies'),
            fetchDocs('staff')
          ]);
          if (dbCompanies && dbCompanies.length > 0) {
            setCompaniesState(dbCompanies);
            setActiveCompanyId(prev => prev || dbCompanies[0].id);
            if (loadedData) {
              loadedData.companies = dbCompanies;
              if (!loadedData.activeCompanyId) loadedData.activeCompanyId = dbCompanies[0].id;
            } else {
              loadedData = { companies: dbCompanies, activeCompanyId: dbCompanies[0].id };
            }
          }
          if (dbStaff && dbStaff.length > 0) {
            const combined = [...dbStaff, ...(loadedData?.staffList || []).filter((local: Staff) =>
              !dbStaff.some(remote => remote.id === local.id && remote.companyId === local.companyId))];
            setStaffListState(ensurePermissions(combined));
            if (loadedData) {
              loadedData.staffList = combined;
            } else {
              loadedData = { ...loadedData, staffList: dbStaff };
            }
          }
        } catch (err: any) {
          console.error("Error fetching online data on mount:", err);
          setDbError(err.message || String(err));
          // Offline support: proceed with local cached database
          setDbLoaded(true);
        }
      }

      // Sync session from shared credentials first to ensure "no logout even in update"
      if (window.electronAPI?.loadCredentials) {
        try {
          const res = await window.electronAPI.loadCredentials();
          if (res && res.success && res.data && res.data.session) {
            const { rememberedUserId, rememberedUser, rememberedUserPin } = res.data.session;
            if (rememberedUserId) {
              localStorage.setItem('remembered-user-id', rememberedUserId);
            }
            if (rememberedUser) {
              localStorage.setItem('remembered-user', typeof rememberedUser === 'string' ? rememberedUser : JSON.stringify(rememberedUser));
            }
            if (rememberedUserPin) {
              localStorage.setItem('remembered-user-pin', rememberedUserPin);
            }
          }
        } catch (sessionErr) {
          console.error("Error loading session from shared store:", sessionErr);
        }
      }

      // Auto-login check if rememberMe was set
      try {
        const rememberedUserId = localStorage.getItem('remembered-user-id');
        const rememberedUserRaw = localStorage.getItem('remembered-user');
        if (rememberedUserId) {
          let foundUser = null;
          if (rememberedUserRaw) {
            try {
              foundUser = JSON.parse(rememberedUserRaw);
            } catch (e) {
              console.error("Error parsing remembered-user:", e);
            }
          }

          // Fallback if remembered-user parse failed or is empty
          if (!foundUser || foundUser.id !== rememberedUserId) {
            const currentStaffList = loadedData?.staffList || mockStaff;
            const savedAdminRaw = localStorage.getItem('admin-user-profile');
            let customMockUsers = [...mockUsers];
            if (savedAdminRaw) {
              try {
                const savedAdmin = JSON.parse(savedAdminRaw);
                customMockUsers = customMockUsers.map(u => u.id === savedAdmin.id ? savedAdmin : u);
              } catch (e) {
                console.error("Error parsing saved admin profile:", e);
              }
            }
            const allUsers = [...customMockUsers, ...currentStaffList];
            foundUser = allUsers.find(u => u.id === rememberedUserId);

            if (!foundUser && rememberedUserId.startsWith('admin-')) {
              const email = rememberedUserId.substring(6);
              const activeCompanies = loadedData?.companies || [
                { id: 'my-company', name: 'My Company', gstNumber: '', createdAt: '20/05/2026' }
              ];
              const matchingCompany = activeCompanies.find(
                (c: any) => c.ownerEmail?.toLowerCase() === email.toLowerCase()
              );
              if (matchingCompany) {
                foundUser = {
                  id: rememberedUserId,
                  name: email.split('@')[0],
                  username: email,
                  role: 'Admin',
                  email: email,
                  isSuperAdmin: true
                };
              }
            }
          }

          if (foundUser) {
            if (foundUser.companyId) {
              setActiveCompanyId(foundUser.companyId);
            } else if (foundUser.role === 'Staff') {
              const currentStaffList = loadedData?.staffList || mockStaff;
              const staffObj = currentStaffList.find(s => s.id === foundUser.id);
              if (staffObj?.companyId) {
                setActiveCompanyId(staffObj.companyId);
                foundUser.companyId = staffObj.companyId;
              }
            } else if (foundUser.role === 'Admin') {
              const activeCompanies = loadedData?.companies || [];
              const matchingCompany = activeCompanies.find(
                (c: any) => c.ownerEmail?.toLowerCase() === foundUser.email?.toLowerCase()
              );
              if (matchingCompany) {
                setActiveCompanyId(matchingCompany.id);
                foundUser.companyId = matchingCompany.id;
              }
            }

            localStorage.setItem('remembered-user', JSON.stringify(foundUser));

            let dbPin = '';
            if (foundUser.role === 'Staff') {
              const currentStaffList = loadedData?.staffList || mockStaff;
              const staffObj = currentStaffList.find(s => s.id === foundUser.id);
              dbPin = staffObj?.pin || '';
            } else {
              const activeCompanies = loadedData?.companies || [];
              const matchingCompany = activeCompanies.find(
                (c: any) => c.ownerEmail?.toLowerCase() === foundUser.email?.toLowerCase()
              );
              dbPin = matchingCompany?.adminPin || '';
            }

            if (dbPin) {
              localStorage.setItem('remembered-user-pin', dbPin);
            }

            const isPopout = window.location.hash.startsWith('#floating-');
            if (isPopout) {
              setUser(foundUser);
            } else {
              const localPin = dbPin || localStorage.getItem('remembered-user-pin');
              if (localPin) {
                setPinUser(foundUser);
                setShowEnterPinScreen(true);
              } else {
                setUser(foundUser);
                setShowCreatePinScreen(true);
              }
            }
          }
        }
      } catch (err) {
        console.error("Auto login error:", err);
      }

      setDataLoaded(true);
      if (!isSupabaseInitialized()) {
        setDbLoaded(true);
      }
    };

    loadData();
  }, []);

  // Subscribe to offline sync queue state changes
  useEffect(() => {
    if (!isSupabaseInitialized()) return;

    const unsubscribe = addSyncListener((status, pendingCount) => {
      setSyncStatus(status);
      setSyncQueueSize(pendingCount);

      // Reactively map syncStatus to realtimeStatus for backward compatibility
      if (status === 'online') {
        setRealtimeStatus('connected');
        setDbError(null);
      } else if (status === 'syncing') {
        setRealtimeStatus('connecting');
      } else if (status === 'offline') {
        setRealtimeStatus('disconnected');
        if (pendingCount > 0) {
          setDbError(`Offline: ${pendingCount} pending local changes cached`);
        } else {
          setDbError(null);
        }
      }
    });

    return unsubscribe;
  }, []);

  // Firebase Auth State Observer
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Only run handleGoogleUserSelect if there is no active session yet
        // to avoid race conditions or session resets on startup
        if (!user && !showEnterPinScreen) {
          const email = firebaseUser.email;
          const name = firebaseUser.displayName || email?.split('@')[0] || 'Google User';
          const photoURL = firebaseUser.photoURL || undefined;
          if (email) {
            await handleGoogleUserSelect({ email, name, photoURL });
          }
        }
      }
    });
    return () => unsubscribe();
  }, [companies, staffList, usedKeys, user, showEnterPinScreen]);

  const refreshId = useRef(0);
  const refreshCompany = async (force = false) => {
    if (!allowed) return false;
    const request = ++refreshId.current;
    const revision = syncRevision();
    const results = await readCompany(activeCompanyId, force);
    // An edit or acknowledgement during the read makes this snapshot stale.
    if (request !== refreshId.current || revision !== syncRevision()) return false;
    const [clients, tasks, invoices, transactions, documents, workflows, staff,
      attendance, reports, timesheets, payroll] = results.map((rows, index) =>
        prepareSnapshot(activeCompanyId, collections[index], rows));
    setCompanyData(prev => {
      const old = prev[activeCompanyId];
      return { ...prev, [activeCompanyId]: {
        clients: clients(old?.clients), tasks: tasks(old?.tasks), invoices: invoices(old?.invoices),
        transactions: transactions(old?.transactions), documents: documents(old?.documents),
        workflows: workflows(old?.workflows)
      }};
    });
    setStaffListState(prev => replaceScoped(prev, activeCompanyId, ensurePermissions(staff(scoped(prev, activeCompanyId)))));
    setAttendanceState(prev => replaceScoped(prev, activeCompanyId, attendance(scoped(prev, activeCompanyId))));
    setReportsState(prev => replaceScoped(prev, activeCompanyId, reports(scoped(prev, activeCompanyId))));
    setTimesheetsState(prev => replaceScoped(prev, activeCompanyId, timesheets(scoped(prev, activeCompanyId))));
    setPayrollState(prev => replaceScoped(prev, activeCompanyId, payroll(scoped(prev, activeCompanyId))));
    return true;
  };

  useEffect(() => {
    if (!activeCompanyId || !user) return;
    let running = false;
    let disposed = false;
    const loadCompanyData = async () => {
      if (running || !allowed) return;
      running = true;
      try {
        if (isSupabaseInitialized()) {
          if (!await refreshCompany() || disposed) return;
          setRealtimeStatus('connected');
          setDbError(null);
        } else {
          setRealtimeStatus('disconnected');
        }
        setDbLoaded(true);
      } catch (err: any) {
        console.error("Error loading company data from Cloudflare D1:", err);
        setDbError(err.message || String(err));
        setRealtimeStatus('error');
        setDbLoaded(true);
      }
      finally { running = false; }
    };

    loadCompanyData();
    const pollTimer = setInterval(loadCompanyData, 15000);
    return () => {
      disposed = true;
      refreshId.current++;
      clearInterval(pollTimer);
    };
  }, [activeCompanyId, user, allowed]);

  // Automated Hourly Local Disk Backup (Every 60 minutes)
  useEffect(() => {
    const backupToLocalDisk = async () => {
      try {
        const payload = {
          companies: allCompanies,
          activeCompanyId,
          companyData,
          staffList: allStaffList,
          attendance: allAttendance,
          reports: allReports,
          timesheets: allTimesheets,
          payroll: allPayroll,
          usedKeys: []
        };
        localStorage.setItem('office-boy-data', JSON.stringify(payload));
        if (window.electronAPI?.saveAppData) {
          await window.electronAPI.saveAppData(payload);
          console.log("[Hourly Backup] Automated 1-hour local disk backup saved.");
        }
      } catch (e) {
        console.error("Hourly backup error:", e);
      }
    };

    // Run backup every 60 minutes (3,600,000 ms)
    const hourlyBackupTimer = setInterval(backupToLocalDisk, 60 * 60 * 1000);
    return () => clearInterval(hourlyBackupTimer);
  }, [companies, activeCompanyId, companyData, staffList, attendance, reports, timesheets, payroll]);

  // Sync Companies list from Cloudflare D1
  useEffect(() => {
    const targetEmail = user?.email || pendingGoogleUser?.email;
    if (!targetEmail) return;

    const email = targetEmail.toLowerCase();

    let cancelled = false;
    const loadCompanies = async () => {
      if (!isSupabaseInitialized()) return;
      try {
        const rows = await fetchDocs('companies');
        if (cancelled) return;
        const compsList = rows as Company[];

        const allowedComps = compsList.filter(c => user ? mayOpen(user,c) :
          c.ownerEmail?.toLowerCase() === email ||
          c.invitedEmails?.map(e => e.toLowerCase()).includes(email)
        );

        if (allowedComps.length > 0) {
          setCompaniesState(prev => [...prev.filter(c => !allowedComps.some(a => a.id === c.id)), ...allowedComps]);
          setActiveCompanyId(prev => {
            const role = user?.role || 'Staff';
            if (role === 'Staff') {
              const uCompId = user?.companyId || allowedComps.find(c => c.invitedEmails?.map(e => e.toLowerCase()).includes(email))?.id || '';
              return uCompId || prev;
            }
            if (!prev || !allowedComps.some(c => c.id === prev)) {
              return allowedComps[0].id;
            }
            return prev;
          });
        }
      } catch (err) {
        console.error("Error loading companies list from Cloudflare D1:", err);
      }
    };

    loadCompanies();
    return () => { cancelled = true; };
  }, [user, pendingGoogleUser]);

  // Listen to the active user's staff record if they are staff to handle real-time deactivation/deletion
  useEffect(() => {
    if (!supabase || !user || user.role !== 'Staff') return;

    const checkActiveStaff = async () => {
      try {
        const staffData = await fetchDoc('staff', user.id) as Staff | null;
        if (!staffData) {
          alert("Your account access has been revoked.");
          handleLogout();
        } else if (staffData.isArchived) {
          alert("Your account has been deactivated/archived by the administrator.");
          handleLogout();
        }
      } catch (err) {
        console.error("Error checking active staff record:", err);
      }
    };
    checkActiveStaff();

    const channel = supabase
      .channel(`active-staff-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'office_boy_data',
          filter: 'collection=eq.staff'
        },
        (payload) => {
          const { eventType, new: newRow, old: oldRow } = payload;
          if (eventType === 'DELETE' && oldRow.id === user.id) {
            alert("Your account access has been revoked.");
            handleLogout();
          } else if ((eventType === 'INSERT' || eventType === 'UPDATE') && newRow.id === user.id) {
            const data = newRow.data as Staff;
            if (data.isArchived) {
              alert("Your account has been deactivated/archived by the administrator.");
              handleLogout();
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, supabase]);

  // Save to disk & localStorage reactive useEffect (only trigger after database loaded)
  useEffect(() => {
    if (!dataLoaded) return;

    const dataToSave = {
      companies: allCompanies,
      activeCompanyId,
      companyData,
      staffList: allStaffList,
      attendance: allAttendance,
      reports: allReports,
      timesheets: allTimesheets,
      payroll: allPayroll,
      usedKeys
    };

    // Save to localStorage
    try {
      localStorage.setItem('office-boy-data', JSON.stringify(dataToSave));
    } catch (err) {
      console.error("Failed to save to localStorage:", err);
    }

    // Save to Electron if available
    if (window.electronAPI) {
      window.electronAPI.saveAppData(dataToSave).catch(err => {
        console.error("Failed to save app data to Electron:", err);
      });
    }
  }, [companies, activeCompanyId, companyData, staffList, attendance, reports, timesheets, payroll, usedKeys, dataLoaded]);

  // Floating work desk: show when logged in, sync task/attendance state to tray & floating windows
  useEffect(() => {
    const workdesk = window.electronAPI?.workdesk;
    if (!workdesk) return;

    if (user && dataLoaded) {
      workdesk.showFloating();
    } else {
      workdesk.hideFloating();
    }
  }, [user, dataLoaded]);

  useEffect(() => {
    const workdesk = window.electronAPI?.workdesk;
    if (!workdesk || !user || !dataLoaded) return;

    const state = buildWorkdeskState(user, attendance, tasks, clients);
    workdesk.syncState(state);
  }, [user, attendance, tasks, clients, dataLoaded, activeCompanyId, companyData]);

  const prevNotificationIds = useRef<Set<string>>(new Set());
  const isFirstNotificationsLoad = useRef(true);

  useEffect(() => {
    if (!user || !dataLoaded) {
      isFirstNotificationsLoad.current = true;
      prevNotificationIds.current = new Set();
      return;
    }

    const currentIds = new Set(notifications.map(n => n.id));

    if (isFirstNotificationsLoad.current) {
      prevNotificationIds.current = currentIds;
      isFirstNotificationsLoad.current = false;
      return;
    }

    let hasNewNotification = false;
    for (const id of currentIds) {
      if (!prevNotificationIds.current.has(id)) {
        hasNewNotification = true;
        break;
      }
    }

    if (hasNewNotification) {
      const newNotif = notifications.find(n => !prevNotificationIds.current.has(n.id));
      if (newNotif) {
        const durationSec = parseInt(localStorage.getItem('widget-dismiss-duration') || '5', 10);
        window.electronAPI?.workdesk?.triggerNotification?.({
          id: newNotif.id,
          title: newNotif.title,
          description: newNotif.description,
          taskId: newNotif.taskId,
          type: newNotif.type,
          duration: durationSec * 1000
        });
        playNotificationSound();
      }
    }

    prevNotificationIds.current = currentIds;
  }, [notifications, user, dataLoaded]);

  useEffect(() => {
    const workdesk = window.electronAPI?.workdesk;
    if (!workdesk) return;

    const unsubPunch = workdesk.onPunchAction((action) => handleWorkdeskPunch(action));
    const unsubTray = workdesk.onTrayPunch((action) => handleWorkdeskPunch(action));
    const unsubOpenTask = workdesk.onOpenTask((taskId) => {
      setActiveTab('tasks');
      setSelectedTaskId(taskId);
      workdesk.openMainApp();
    });

    const unsubUpdateTask = workdesk.onUpdateTask?.(({ taskId, status }) => {
      setTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status } : t)));
    });

    const unsubUpdateTicket = workdesk.onUpdateTicket?.(({ taskId, ticketId, status }) => {
      setTasks(prev => prev.map(t => {
        if (t.id !== taskId) return t;
        const tickets = (t.tickets || []).map(ticket =>
          ticket.id === ticketId ? { ...ticket, status: status as typeof ticket.status } : ticket
        );
        const resolved = tickets.filter(tk => tk.status === 'Resolved').length;
        const progress = tickets.length ? Math.round((resolved / tickets.length) * 100) : t.progress;
        return { ...t, tickets, progress };
      }));
    });

    const unsubSendChat = workdesk.onSendChat?.(({ taskId, text }) => {
      if (!user) return;
      setTasks(prev => prev.map(t => {
        if (t.id !== taskId) return t;

        let senderName = user.name;
        if (user.role === 'Admin') {
          senderName = `${user.name} (Admin)`;
        } else {
          const isChecker = t.verificationCheckerId === user.id;
          senderName = `${user.name} (${isChecker ? 'Checker' : 'Staff'})`;
        }

        const isFlagged = isInappropriateContent(text);

        const msg = {
          id: `chat-${Date.now()}`,
          senderId: user.id,
          senderName,
          text,
          timestamp: new Date().toISOString(),
          recipientIds: ['all'],
          flagged: isFlagged,
          flagReason: isFlagged ? 'Inappropriate content (Banned)' : undefined
        };
        return { ...t, chat: [...(t.chat || []), msg] };
      }));
    });

    return () => {
      unsubPunch();
      unsubTray();
      unsubOpenTask();
      unsubUpdateTask?.();
      unsubUpdateTicket?.();
      unsubSendChat?.();
    };
  }, [user, attendance]);

  // Real-time Single Device Session Enforcement
  useEffect(() => {
    if (!supabase || !user) return;

    const checkSession = async () => {
      try {
        const data = await fetchDoc('sessions', user.id);
        // Bypass single-device session logout check for testing
        /*
        if (data && data.isLoggedIn && data.activeDeviceId !== deviceId) {
          alert("You have been logged out because this account is now logged in on another device.");
          handleLogout();
        }
        */
      } catch (err) {
        console.error("Error checking session:", err);
      }
    };
    checkSession();

    const channel = supabase
      .channel(`user-session-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'office_boy_data',
          filter: 'collection=eq.sessions'
        },
        (payload) => {
          const { eventType, new: newRow } = payload;
          if ((eventType === 'INSERT' || eventType === 'UPDATE') && newRow.id === user.id) {
            const data = newRow.data;
            // Bypass single-device session logout check for testing
            /*
            if (data && data.isLoggedIn && data.activeDeviceId !== deviceId) {
              alert("You have been logged out because this account is now logged in on another device.");
              handleLogout();
            }
            */
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, supabase]);

  // Automatic punch-in and timesheet registration for staff on system startup
  useEffect(() => {
    if (!allowed || !user || user.role !== 'Staff' || !dataLoaded) return;

    const todayStr = getTodayDateString();
    const hasPunchedToday = attendanceRef.current.some(a => a.staffId === user.id && a.date === todayStr);

    if (!hasPunchedToday) {
      const compId = activeCompanyId || user.companyId || '';
      // 1. Auto-punch in
      const attId = `att-${Date.now()}`;
      const newEntry: Attendance = {
        id: attId,
        staffId: user.id,
        date: todayStr,
        status: 'Present',
        checkInTime: new Date().toISOString(),
        checkOutTime: undefined,
        companyId: compId
      };
      setAttendance(prev => [...prev, newEntry]);

      // 2. Auto-generate timesheet entry for today and update to admin
      const tsId = `ts-${Date.now()}`;
      const newTimesheet: TimesheetEntry = {
        id: tsId,
        staffId: user.id,
        staffName: user.name,
        date: todayStr,
        hours: 0,
        description: 'Auto-punch attendance logged on system launch.',
        status: 'Approved',
        companyId: compId
      };
      setTimesheets(prev => [newTimesheet, ...prev]);

      console.log(`Auto-attendance and timesheet created for staff member: ${user.name}`);
    }
  }, [user, dataLoaded, allowed]);

  const handleSwitchCompany = (newCompanyId: string) => {
    if (!mayOpen(user, companies.find(c => c.id === newCompanyId))) return;
    refreshId.current++;
    setActiveCompanyId(newCompanyId);
    setActiveTab('dashboard');
    setSelectedTaskId(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const savedAdminRaw = localStorage.getItem('admin-user-profile');
    let customMockUsers = [...mockUsers];
    if (savedAdminRaw) {
      try {
        const savedAdmin = JSON.parse(savedAdminRaw);
        customMockUsers = customMockUsers.map(u => u.id === savedAdmin.id ? savedAdmin : u);
      } catch (e) {
        console.error("Error parsing saved admin profile:", e);
      }
    }
    const allUsers = [...customMockUsers, ...staffList];
    const foundUser = allUsers.find(u => u.username === username && u.password === password);

    if (foundUser) {
      if (isSupabaseInitialized()) {
        try {
          setSupabaseAuthHeaders(foundUser.id, foundUser.role, foundUser.companyId || null, foundUser.email || null);
          const sessionData = await fetchDoc('sessions', foundUser.id);
          if (sessionData) {
            // Bypass single-device session check for testing
            /*
            if (sessionData.isLoggedIn && sessionData.activeDeviceId !== deviceId) {
              setError("This account is currently logged in on another device. Please log out from that device first.");
              return;
            }
            */
          }
          await saveDoc('sessions', foundUser.id, {
            userId: foundUser.id,
            email: foundUser.email || foundUser.username,
            activeDeviceId: deviceId,
            isLoggedIn: true,
            lastActiveAt: new Date().toISOString()
          });
        } catch (err) {
          console.error("Error setting session during password login:", err);
        }
      }

      // Resolve company ID and activeCompanyId based on role to bootstrap data sync
      if (foundUser.companyId) {
        setActiveCompanyId(foundUser.companyId);
      } else if (foundUser.role === 'Staff') {
        const staffObj = staffList.find(s => s.id === foundUser.id);
        if (staffObj?.companyId) {
          setActiveCompanyId(staffObj.companyId);
          foundUser.companyId = staffObj.companyId;
        }
      } else if (foundUser.role === 'Admin') {
        const matchingCompany = companies.find(
          c => c.ownerEmail?.toLowerCase() === foundUser.email?.toLowerCase() ||
            c.ownerEmail?.toLowerCase() === foundUser.username?.toLowerCase()
        );
        if (matchingCompany) {
          setActiveCompanyId(matchingCompany.id);
          foundUser.companyId = matchingCompany.id;
        }
      }

      setUser(foundUser);
      setError('');
      if (rememberMe) {
        localStorage.setItem('remembered-user-id', foundUser.id);
      } else {
        localStorage.removeItem('remembered-user-id');
      }
    } else {
      setError('Invalid username or password');
    }
  };

  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncDatabase = async () => {
    if (!isSupabaseInitialized() || !activeCompanyId || !user) return;
    setIsSyncing(true);
    try {
      // 1. Flush any pending offline queue items to Cloudflare D1
      await requireSynced();

      if (!await refreshCompany(true)) throw new Error('Data changed during refresh. Retry sync.');

      alert("Cloudflare D1 Database sync complete. Local pending queue successfully flushed.");
    } catch (err: any) {
      console.error("Sync error:", err);
      setDbError(err.message || String(err));
      alert("Manual sync failed: " + (err.message || String(err)));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleMigrateLocalDataToD1 = async () => {
    if (!isSupabaseInitialized()) {
      alert("Cloudflare D1 is not initialized. Please configure your Cloudflare D1 Database credentials first.");
      return;
    }

    const confirmMigrate = window.confirm(
      "MIGRATE LOCAL DISK & SUPABASE DATA TO CLOUDFLARE D1:\n\n" +
      "This will scan your local disk store (office-boy-data.json and browser memory) and push all companies, clients, tasks, invoices, transactions, documents, and staff records into your Cloudflare D1 database.\n\n" +
      "Would you like to proceed with the migration?"
    );
    if (!confirmMigrate) return;

    setIsSyncing(true);
    let totalItemsMigrated = 0;

    try {
      // 1. Fetch local app data (from IPC electron or localStorage)
      let localData: any = null;
      if (window.electronAPI?.loadAppData) {
        const res = await window.electronAPI.loadAppData();
        if (res && res.success && res.data) {
          localData = res.data;
        }
      }

      if (!localData) {
        try {
          const raw = localStorage.getItem('office-boy-data');
          if (raw) localData = JSON.parse(raw);
        } catch (e) {}
      }

      if (!localData) {
        localData = {
          companies: companies,
          companyData: companyData,
          staffList: staffList,
          attendance: attendance,
          reports: reports,
          timesheets: timesheets
        };
      }

      // Only migrate a whole local file if every source company belongs to this admin.
      const permitted = new Set(companies.map(company => company.id));
      const sourceIds = [
        ...(localData.companies || []).map((company: Company) => company.id),
        ...Object.keys(localData.companyData || {}),
        ...['staffList','attendance','reports','timesheets'].flatMap(field =>
          (localData[field] || []).map((row: any) => row.companyId))
      ];
      if (user?.role !== 'Admin' || sourceIds.some(id => !id || !permitted.has(id))) {
        throw new Error('Some local records have an unknown or inaccessible company. No migration started.');
      }

      // 2. Migrate Companies
      if (Array.isArray(localData.companies)) {
        for (const comp of localData.companies) {
          if (comp.id) {
            await saveDoc('companies', comp.id, comp, comp.id);
            totalItemsMigrated++;
          }
        }
      }

      // 3. Migrate Company Data (clients, tasks, invoices, transactions, documents)
      if (localData.companyData && typeof localData.companyData === 'object') {
        for (const [cId, dataObj] of Object.entries<any>(localData.companyData)) {
          if (!dataObj) continue;

          if (Array.isArray(dataObj.clients)) {
            for (const client of dataObj.clients) {
              if (client.id) {
                await saveDoc('clients', client.id, client, cId);
                totalItemsMigrated++;
              }
            }
          }

          if (Array.isArray(dataObj.tasks)) {
            for (const task of dataObj.tasks) {
              if (task.id) {
                await saveDoc('tasks', task.id, task, cId);
                totalItemsMigrated++;
              }
            }
          }

          if (Array.isArray(dataObj.invoices)) {
            for (const inv of dataObj.invoices) {
              if (inv.id) {
                await saveDoc('invoices', inv.id, inv, cId);
                totalItemsMigrated++;
              }
            }
          }

          if (Array.isArray(dataObj.transactions)) {
            for (const tx of dataObj.transactions) {
              if (tx.id) {
                await saveDoc('transactions', tx.id, tx, cId);
                totalItemsMigrated++;
              }
            }
          }

          if (Array.isArray(dataObj.documents)) {
            for (const doc of dataObj.documents) {
              if (doc.id) {
                await saveDoc('documents', doc.id, doc, cId);
                totalItemsMigrated++;
              }
            }
          }
        }
      }

      // 4. Migrate Staff List
      if (Array.isArray(localData.staffList)) {
        for (const staff of localData.staffList) {
          if (staff.id) {
            await saveDoc('staff', staff.id, staff, staff.companyId || null);
            totalItemsMigrated++;
          }
        }
      }

      // 5. Migrate Attendance
      if (Array.isArray(localData.attendance)) {
        for (const att of localData.attendance) {
          if (att.id) {
            await saveDoc('attendance', att.id, att, att.companyId || null);
            totalItemsMigrated++;
          }
        }
      }

      // 6. Migrate Reports & Timesheets
      if (Array.isArray(localData.reports)) {
        for (const r of localData.reports) {
          if (r.id) {
            await saveDoc('reports', r.id, r, r.companyId || null);
            totalItemsMigrated++;
          }
        }
      }

      if (Array.isArray(localData.timesheets)) {
        for (const ts of localData.timesheets) {
          if (ts.id) {
            await saveDoc('timesheets', ts.id, ts, ts.companyId || null);
            totalItemsMigrated++;
          }
        }
      }

      // 7. Flush queue to execute all inserts on Cloudflare D1
      await requireSynced();

      alert(
        `CLOUDFLARE D1 MIGRATION COMPLETE!\n\n` +
        `Successfully uploaded ${totalItemsMigrated} records (Companies, Tasks, Clients, Invoices, Transactions, Documents, Staff) to Cloudflare D1.\n\n` +
        `All your local disk and Supabase workspace data is now safely backed up to Cloudflare D1.`
      );
    } catch (err: any) {
      console.error("Migration error:", err);
      alert("Migration failed: " + (err.message || String(err)));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImportDummyData = async () => {
    if (activeCompanyId && !allowed) return;
    let targetCompanyId = activeCompanyId;
    if (!targetCompanyId) {
      if (companies.length > 0) {
        targetCompanyId = companies[0].id;
        setActiveCompanyId(targetCompanyId);
      } else {
        const newCompId = 'company_' + Date.now();
        const demoCompany: Company = {
          id: newCompId,
          name: 'Demo Practice Firm',
          gstNumber: '33AAACA1234B1Z9',
          hasGst: true,
          createdAt: new Date().toLocaleDateString('en-GB')
        };
        demoCompany.ownerEmail = user?.email;
        setCompaniesState(prev => [...prev, demoCompany]);
        targetCompanyId = newCompId;
        setActiveCompanyId(newCompId);
      }
    }

    try {
      setIsSyncing(true);
      const dummy = generateDummyTestingData(targetCompanyId);

      // Merge into current React state
      setCompanyData(prev => {
        const cur = prev[targetCompanyId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [] };
        return {
          ...prev,
          [targetCompanyId]: {
            clients: [...cur.clients, ...dummy.clients],
            tasks: [...cur.tasks, ...dummy.tasks],
            invoices: [...cur.invoices, ...dummy.invoices],
            transactions: [...cur.transactions, ...dummy.transactions],
            documents: [...(cur.documents || []), ...dummy.documents]
          }
        };
      });

      setStaffListState(prev => [...prev, ...dummy.staffList.map(row => ({ ...row, companyId: targetCompanyId }))]);
      setAttendanceState(prev => [...prev, ...dummy.attendance.map(row => ({ ...row, companyId: targetCompanyId }))]);
      setReportsState(prev => [...prev, ...dummy.reports.map(row => ({ ...row, companyId: targetCompanyId }))]);
      setTimesheetsState(prev => [...prev, ...dummy.timesheets.map(row => ({ ...row, companyId: targetCompanyId }))]);
      setPayrollState(prev => [...prev, ...dummy.payroll.map(row => ({ ...row, companyId: targetCompanyId }))]);

      // Persist immediately to local storage backup
      try {
        const localRaw = localStorage.getItem('office-boy-data');
        const localParsed = localRaw ? JSON.parse(localRaw) : {};
        const curData = companyData[targetCompanyId] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [] };
        const updatedCompanyData = {
          ...companyData,
          [targetCompanyId]: {
            clients: [...curData.clients, ...dummy.clients],
            tasks: [...curData.tasks, ...dummy.tasks],
            invoices: [...curData.invoices, ...dummy.invoices],
            transactions: [...curData.transactions, ...dummy.transactions],
            documents: [...(curData.documents || []), ...dummy.documents]
          }
        };
        const updatedStaffList = [...allStaffList, ...dummy.staffList.map(row => ({ ...row, companyId: targetCompanyId }))];
        const updatedAttendance = [...allAttendance, ...dummy.attendance.map(row => ({ ...row, companyId: targetCompanyId }))];
        const updatedReports = [...allReports, ...dummy.reports.map(row => ({ ...row, companyId: targetCompanyId }))];
        const updatedTimesheets = [...allTimesheets, ...dummy.timesheets.map(row => ({ ...row, companyId: targetCompanyId }))];
        const updatedPayroll = [...allPayroll, ...dummy.payroll.map(row => ({ ...row, companyId: targetCompanyId }))];

        const payload = {
          ...localParsed,
          companyData: updatedCompanyData,
          staffList: updatedStaffList,
          attendance: updatedAttendance,
          reports: updatedReports,
          timesheets: updatedTimesheets,
          payroll: updatedPayroll
        };

        localStorage.setItem('office-boy-data', JSON.stringify(payload));
        if (window.electronAPI?.saveAppData) {
          await window.electronAPI.saveAppData(payload);
        }
      } catch (e) {
        console.error("Local storage save error during dummy import:", e);
      }

      // Save to Cloudflare D1 if online/initialized
      if (isSupabaseInitialized()) {
        for (const c of dummy.clients) await saveDoc('clients', c.id, c, targetCompanyId);
        for (const t of dummy.tasks) await saveDoc('tasks', t.id, t, targetCompanyId);
        for (const i of dummy.invoices) await saveDoc('invoices', i.id, i, targetCompanyId);
        for (const tx of dummy.transactions) await saveDoc('transactions', tx.id, tx, targetCompanyId);
        for (const d of dummy.documents) await saveDoc('documents', d.id, d, targetCompanyId);
        for (const s of dummy.staffList) await saveDoc('staff', s.id, s, targetCompanyId);
        for (const a of dummy.attendance) await saveDoc('attendance', a.id, a, targetCompanyId);
        for (const r of dummy.reports) await saveDoc('reports', r.id, r, targetCompanyId);
        for (const ts of dummy.timesheets) await saveDoc('timesheets', ts.id, ts, targetCompanyId);
        for (const p of dummy.payroll) await saveDoc('payroll', p.id, p, targetCompanyId);
        await requireSynced();
      }

      alert("SUCCESS! Complete sample testing & demo data (Clients, Mandates, GST Invoices, Ledger, Documents, Staff, Attendance, Timesheets & Payroll) imported successfully into your active workspace.");
    } catch (err: any) {
      console.error("Error importing dummy data:", err);
      alert("Failed to import dummy data: " + (err.message || String(err)));
    } finally {
      setIsSyncing(false);
    }
  };

  const checkLicenseStatus = async (userObj: User) => {
    if (!userObj) return false;
    const emailVal = userObj.email || userObj.username || userObj.id || userObj.name;
    if (!emailVal) return false;
    
    const isGuestOrDemo = 
      emailVal.toLowerCase().includes('guest') || 
      emailVal.toLowerCase().includes('demo') || 
      emailVal.toLowerCase().includes('reviewer') ||
      emailVal.toLowerCase().includes('playstore') ||
      emailVal.toLowerCase().includes('test');

    if (isGuestOrDemo || authService.isSuperAdmin(userObj)) {
      setSubscriptionInfo({
        uid: userObj.id,
        email: emailVal.toLowerCase(),
        name: userObj.name,
        role: isGuestOrDemo ? 'User' : 'SuperAdmin',
        licenseStatus: 'Active',
        planId: 'demo',
        licenseKey: 'DEMO-FREE-REVIEWER-LICENSE',
        registrationDate: new Date().toISOString()
      });
      return true;
    }

    try {
      const info = await adminService.registerUserOnLogin(
        userObj.id,
        emailVal,
        userObj.name,
        userObj.photoURL || undefined
      );

      const localStatus = localStorage.getItem(`license_status_${userObj.id}`);
      if (localStatus === 'Active') {
        info.licenseStatus = 'Active';
      }

      setSubscriptionInfo(info);
      return info.licenseStatus === 'Active';
    } catch (e) {
      console.error("Failed to check license status:", e);
      const localStatus = (localStorage.getItem(`license_status_${userObj.id}`) as any) || 'Unlicensed';
      const planId = (localStorage.getItem(`license_plan_${userObj.id}`) as any) || undefined;
      const licenseKey = (localStorage.getItem(`license_key_${userObj.id}`) as any) || undefined;
      const expiryDate = (localStorage.getItem(`license_expiry_${userObj.id}`) as any) || undefined;

      const fallbackInfo: UserSubscriptionInfo = {
        uid: userObj.id,
        email: emailVal.toLowerCase(),
        name: userObj.name,
        role: 'User',
        licenseStatus: localStatus,
        planId,
        licenseKey,
        expiryDate,
        registrationDate: new Date().toISOString()
      };
      setSubscriptionInfo(fallbackInfo);
      return localStatus === 'Active';
    }
  };

  useEffect(() => {
    if (user) {
      checkLicenseStatus(user);
    } else {
      setSubscriptionInfo(null);
    }
  }, [user]);

  const handleLogout = async () => {
    const loggedInUser = user;
    window.electronAPI?.workdesk?.hideFloating();
    setUser(null);
    setUsername('');
    setPassword('');
    localStorage.removeItem('remembered-user-id');
    localStorage.removeItem('remembered-user-pin');
    localStorage.removeItem('remembered-user');
    saveSessionToSharedStore(null, null, null);

    if (isSupabaseInitialized() && loggedInUser) {
      try {
        await mergeAndSaveDoc('sessions', loggedInUser.id, {
          isLoggedIn: false,
          activeDeviceId: null,
          lastActiveAt: new Date().toISOString()
        });
      } catch (e) {
        console.error("Error clearing session on logout:", e);
      }
    }

    if (auth) {
      try {
        await signOut(auth);
      } catch (e) {
        console.error("Firebase Signout Error:", e);
      }
    }
  };

  const handleGoogleSignInClick = async () => {
    const config = getFirebaseConfig();

    if (window.electronAPI && window.electronAPI.startGoogleSignIn && config) {
      try {
        setError('');
        const userProfile = await window.electronAPI.startGoogleSignIn(config);
        if (userProfile && userProfile.email) {
          await handleGoogleUserSelect(userProfile);
        }
      } catch (err: any) {
        console.error("External Browser Google Sign-in error:", err);
        setError(err.message || "Failed to authenticate via system browser.");
      }
    } else if (Capacitor.isNativePlatform()) {
      // Mobile native app (Android): NEVER redirect to external Chrome browser!
      // Provide clean, instant in-app Google account chooser & sign-in
      setError('');
      setShowGoogleModal(true);
    } else if (isInitialized && auth) {
      try {
        setError('');
        const result = await signInWithPopup(auth, googleProvider);
        const credential = GoogleAuthProvider.credentialFromResult(result);
        const token = credential?.accessToken;
        if (token) {
          localStorage.setItem('google-access-token', token);
          localStorage.setItem('google-token-timestamp', Date.now().toString());
        }
        if (result && result.user && result.user.email) {
          await handleGoogleUserSelect({
            email: result.user.email,
            name: result.user.displayName || result.user.email.split('@')[0],
            photoURL: result.user.photoURL || undefined,
            googleAccessToken: token || undefined
          });
          return;
        }
      } catch (err: any) {
        console.error("Firebase Google Sign-in popup error:", err);
        setShowGoogleModal(true);
      }
    } else {
      // Firebase is not initialized, show custom demo selector modal
      setShowGoogleModal(true);
    }
  };

  const performLocalOfflineAuth = async (profile: { email: string; name: string; photoURL?: string; company?: Company }) => {
    const isGuestUser = 
      profile.email.toLowerCase().includes('guest') || 
      profile.email.toLowerCase().includes('reviewer') || 
      profile.email.toLowerCase().includes('demo') || 
      profile.email.toLowerCase().includes('playstore') || 
      profile.email.toLowerCase().includes('test');

    const loginEmail = profile.email.toLowerCase();
    const owns = (company?: Company) => company?.ownerEmail?.toLowerCase() === loginEmail;
    let company = isGuestUser ? DEMO_COMPANIES[0] : (owns(profile.company) ? profile.company : companies.find(owns));
    const knownStaff = allStaffList.some(member => member.email?.toLowerCase() === loginEmail && member.companyId);
    const invited = companies.some(c => c.invitedEmails?.some(e => e.toLowerCase() === loginEmail));
    if (!company && !isGuestUser && !knownStaff && !invited) {
      const autoCompany: Company = {
        id: 'company_' + Date.now(),
        name: profile.name ? `${profile.name}'s Firm` : 'Office Boy Firm',
        createdAt: new Date().toLocaleDateString('en-GB'),
        ownerEmail: profile.email,
        invitedEmails: []
      };
      company = autoCompany;
      setCompaniesState(prev => [...prev, autoCompany]);
    }
    if (company) {
      const loggedInUser: User = {
        id: isGuestUser ? 'admin-guest.reviewer@officeboy.nexus' : `admin-${profile.email}`,
        name: isGuestUser ? 'Google Play Reviewer' : profile.name,
        username: profile.email,
        role: isGuestUser ? 'Staff' : 'Admin',
        email: profile.email,
        isSuperAdmin: !isGuestUser,
        companyId: company.id
      };

      setActiveCompanyId(company.id);

      const localPin = localStorage.getItem('remembered-user-pin') || '';
      localStorage.setItem('remembered-user', JSON.stringify(loggedInUser));
      localStorage.setItem('remembered-user-id', loggedInUser.id);
      saveSessionToSharedStore(loggedInUser.id, loggedInUser, localPin || null);

      if (isFirstAuthCheck.current && localPin && !isGuestUser) {
        setPinUser(loggedInUser);
        setShowEnterPinScreen(true);
        isFirstAuthCheck.current = false;
        return;
      }
      isFirstAuthCheck.current = false;

      if (isGuestUser) {
        const dummy1 = generateDummyTestingData(DEMO_COMPANIES[0].id);
        const dummy2 = generateDummyTestingData(DEMO_COMPANIES[1].id);
        setCompanyData(prev => ({
          ...prev,
          [DEMO_COMPANIES[0].id]: dummy1,
          [DEMO_COMPANIES[1].id]: dummy2
        }));
        setUser(loggedInUser);
        return;
      }

      setUser(loggedInUser);
      if (!localPin && !isGuestUser) {
        setShowCreatePinScreen(true);
      }
      return;
    }

    const staffCompany = companies.find(c => c.invitedEmails?.some(e => e.toLowerCase() === profile.email.toLowerCase()));
    const pendingStaff = allStaffList.find(s => s.companyId && s.email?.toLowerCase() === profile.email.toLowerCase());

    if (staffCompany || pendingStaff) {
      let finalStaff: Staff;

      if (pendingStaff) {
        if (pendingStaff.isArchived) {
          setError("Your account has been deactivated/archived by the administrator. Cannot log in.");
          return;
        }
        setStaffList(prev => prev.map(s =>
          s.id === pendingStaff.id
            ? { ...s, name: s.name, isPendingInvitation: false }
            : s
        ));

        finalStaff = {
          ...pendingStaff,
          name: pendingStaff.name,
          isPendingInvitation: false
        };
      } else {
        const staffId = `s-${Date.now()}`;
        const newStaffMember: Staff = {
          id: staffId,
          name: profile.name,
          username: profile.email,
          role: 'Staff',
          email: profile.email,
          specialization: 'Generalist',
          companyId: staffCompany?.id || activeCompanyId,
          permissions: { ...DEFAULT_STAFF_PERMISSIONS }
        };

        setStaffList(prev => [...prev, newStaffMember]);
        finalStaff = newStaffMember;
      }

      const activeCompId = finalStaff.companyId || staffCompany?.id;
      if (!activeCompId) return;

      const loggedInUser: User = {
        id: finalStaff.id,
        name: finalStaff.name,
        username: profile.email,
        role: 'Staff',
        email: profile.email,
        permissions: finalStaff.permissions || { ...DEFAULT_STAFF_PERMISSIONS },
        salary: finalStaff.salary,
        companyId: activeCompId
      };

      setActiveCompanyId(activeCompId);

      const localPin = finalStaff.pin || localStorage.getItem('remembered-user-pin') || '';
      if (localPin) {
        localStorage.setItem('remembered-user-pin', localPin);
      }
      localStorage.setItem('remembered-user', JSON.stringify(loggedInUser));
      localStorage.setItem('remembered-user-id', loggedInUser.id);
      saveSessionToSharedStore(loggedInUser.id, loggedInUser, localPin || null);

      if (isFirstAuthCheck.current && localPin) {
        setPinUser(loggedInUser);
        setShowEnterPinScreen(true);
        isFirstAuthCheck.current = false;
        return;
      }
      isFirstAuthCheck.current = false;

      setUser(loggedInUser);
      if (!localPin) {
        setShowCreatePinScreen(true);
      }
      return;
    }

    // Log in offline new Admin and redirect to licensing/subscription selection page
    const newAdminUser: User = {
      id: `admin-${profile.email}`,
      name: profile.name,
      username: profile.email,
      role: 'Admin',
      email: profile.email,
      isSuperAdmin: authService.isSuperAdmin(profile.email)
    };

    localStorage.setItem('remembered-user', JSON.stringify(newAdminUser));
    localStorage.setItem('remembered-user-id', newAdminUser.id);
    saveSessionToSharedStore(newAdminUser.id, newAdminUser, null);

    isFirstAuthCheck.current = false;
    setUser(newAdminUser);
    await checkLicenseStatus(newAdminUser);
    return;
  };

  const handleGoogleUserSelect = async (profile: { email: string; name: string; photoURL?: string; googleAccessToken?: string; company?: Company }) => {
    setShowGoogleModal(false);
    setError('');

    if (profile.company) {
      const incomingComp = profile.company;
      setCompaniesState(prev => {
        if (prev.some(c => c.id === incomingComp.id)) {
          return prev.map(c => c.id === incomingComp.id ? incomingComp : c);
        }
        return [incomingComp, ...prev];
      });
      setActiveCompanyId(incomingComp.id);
    }

    if (profile.googleAccessToken) {
      localStorage.setItem('google-access-token', profile.googleAccessToken);
      localStorage.setItem('google-token-timestamp', Date.now().toString());
    }

    const email = profile.email.toLowerCase();

    const verifyAndWriteSession = async (userObj: User) => {
      if (!isSupabaseInitialized()) return true;
      try {
        setSupabaseAuthHeaders(userObj.id, userObj.role, userObj.companyId || null, userObj.email || null);
        const sessionData = await fetchDoc('sessions', userObj.id);
        await saveDoc('sessions', userObj.id, {
          userId: userObj.id,
          email: userObj.email || userObj.username,
          activeDeviceId: deviceId,
          isLoggedIn: true,
          lastActiveAt: new Date().toISOString()
        });
        return true;
      } catch (e) {
        console.error("Session verification error:", e);
        return true;
      }
    };

    if (isSupabaseInitialized()) {
      try {
        const email = profile.email.toLowerCase();
        // Set temporary email header to allow RLS discovery check
        setSupabaseAuthHeaders(null, null, null, email);

        // 1. Fetch companies to check for Admin ownership or invite
        const companyRows = await fetchDocs('companies');
        let company = companyRows.find((c: any) => c.ownerEmail?.toLowerCase() === email) as Company | undefined;
        if (!company && profile.company?.ownerEmail?.toLowerCase() === email) company = profile.company;

        if (company) {
          const loggedInUser: User = {
            id: `admin-${profile.email}`,
            name: profile.name,
            username: profile.email,
            role: 'Admin',
            email: profile.email,
            isSuperAdmin: true,
            photoURL: profile.photoURL || undefined,
            companyId: company.id
          };

          const allowed = await verifyAndWriteSession(loggedInUser);
          if (!allowed) return;

          setActiveCompanyId(company.id);

          const fbPin = (company as any).adminPin || '';
          if (fbPin) {
            localStorage.setItem('remembered-user-pin', fbPin);
          }

          localStorage.setItem('remembered-user', JSON.stringify(loggedInUser));
          localStorage.setItem('remembered-user-id', loggedInUser.id);
          saveSessionToSharedStore(loggedInUser.id, loggedInUser, fbPin || localStorage.getItem('remembered-user-pin') || null);

          if (isFirstAuthCheck.current && (fbPin || localStorage.getItem('remembered-user-pin'))) {
            setPinUser(loggedInUser);
            setShowEnterPinScreen(true);
            isFirstAuthCheck.current = false;
            return;
          }
          isFirstAuthCheck.current = false;

          const isGuestUser = email.includes('guest') || email.includes('reviewer') || email.includes('demo');
          if (isGuestUser) {
            setCompanyData(prev => {
              const cur = prev[company.id] || { clients: [], tasks: [], invoices: [], transactions: [], documents: [] };
              if (!cur.documents || cur.documents.length === 0) {
                const dummy = generateDummyTestingData(company.id);
                return {
                  ...prev,
                  [company.id]: {
                    clients: dummy.clients,
                    tasks: dummy.tasks,
                    invoices: dummy.invoices,
                    transactions: dummy.transactions,
                    documents: dummy.documents
                  }
                };
              }
              return prev;
            });
          }

          setUser(loggedInUser);
          if (!fbPin && !localStorage.getItem('remembered-user-pin') && !isGuestUser) {
            setShowCreatePinScreen(true);
          }
          return;
        }

        // 2. Check if they are registered staff in Supabase
        const staffRows = await fetchDocs('staff');
        const staffData = staffRows.find((s: any) => s.email?.toLowerCase() === email) as Staff | undefined;

        if (staffData) {
          if (staffData.isArchived) {
            setError("Your account has been deactivated/archived by the administrator. Cannot log in.");
            if (auth) {
              try {
                await signOut(auth);
              } catch (e) {
                console.error(e);
              }
            }
            return;
          }

          await saveDoc('staff', staffData.id, {
            ...staffData,
            name: staffData.name,
            photoURL: profile.photoURL || staffData.photoURL || undefined,
            isPendingInvitation: false
          }, staffData.companyId);

          const loggedInUser: User = {
            id: staffData.id,
            name: staffData.name,
            username: profile.email,
            role: 'Staff',
            email: profile.email,
            permissions: staffData.permissions || { ...DEFAULT_STAFF_PERMISSIONS },
            salary: staffData.salary,
            photoURL: profile.photoURL || staffData.photoURL || undefined,
            isArchived: false,
            companyId: staffData.companyId || 'my-company'
          };

          const allowed = await verifyAndWriteSession(loggedInUser);
          if (!allowed) return;

          setActiveCompanyId(staffData.companyId || 'my-company');

          const fbPin = staffData.pin || '';
          if (fbPin) {
            localStorage.setItem('remembered-user-pin', fbPin);
          }

          localStorage.setItem('remembered-user', JSON.stringify(loggedInUser));
          localStorage.setItem('remembered-user-id', loggedInUser.id);
          saveSessionToSharedStore(loggedInUser.id, loggedInUser, fbPin || localStorage.getItem('remembered-user-pin') || null);

          if (isFirstAuthCheck.current && (fbPin || localStorage.getItem('remembered-user-pin'))) {
            setPinUser(loggedInUser);
            setShowEnterPinScreen(true);
            isFirstAuthCheck.current = false;
            return;
          }
          isFirstAuthCheck.current = false;

          setUser(loggedInUser);
          if (!fbPin && !localStorage.getItem('remembered-user-pin')) {
            setShowCreatePinScreen(true);
          }
          return;
        }

        // 3. Check if they are in the invited list of any company
        const inviteCompany = companyRows.find((c: any) =>
          c.invitedEmails?.some((e: string) => e.toLowerCase() === email)
        ) as Company | undefined;

        if (inviteCompany) {
          const staffId = `s-${Date.now()}`;
          const newStaffMember: Staff = {
            id: staffId,
            name: profile.name,
            username: profile.email,
            role: 'Staff',
            email: profile.email,
            specialization: 'Generalist',
            companyId: inviteCompany.id,
            permissions: { ...DEFAULT_STAFF_PERMISSIONS },
            photoURL: profile.photoURL || undefined
          };

          await saveDoc('staff', staffId, newStaffMember, inviteCompany.id);

          const loggedInUser: User = {
            id: staffId,
            name: profile.name,
            username: profile.email,
            role: 'Staff',
            email: profile.email,
            permissions: { ...DEFAULT_STAFF_PERMISSIONS },
            photoURL: profile.photoURL || undefined,
            companyId: inviteCompany.id
          };

          const allowed = await verifyAndWriteSession(loggedInUser);
          if (!allowed) return;

          setActiveCompanyId(inviteCompany.id);

          localStorage.setItem('remembered-user', JSON.stringify(loggedInUser));
          localStorage.setItem('remembered-user-id', loggedInUser.id);
          saveSessionToSharedStore(loggedInUser.id, loggedInUser, null);

          isFirstAuthCheck.current = false;
          setUser(loggedInUser);
          setShowCreatePinScreen(true);
          return;
        }

        // 4. Log in as a new Admin and link company workspace
        const fallbackComp = companies.find(c => c.ownerEmail?.toLowerCase() === email);
        if (!fallbackComp) setActiveCompanyId('');
        const newAdminUser: User = {
          id: `admin-${profile.email}`,
          name: profile.name,
          username: profile.email,
          role: 'Admin',
          email: profile.email,
          isSuperAdmin: authService.isSuperAdmin(profile.email),
          companyId: fallbackComp ? fallbackComp.id : undefined
        };

        if (fallbackComp) {
          setActiveCompanyId(fallbackComp.id);
          setCompaniesState(prev => prev.some(c => c.id === fallbackComp.id) ? prev : [fallbackComp, ...prev]);
        }

        const allowed = await verifyAndWriteSession(newAdminUser);
        if (!allowed) return;

        localStorage.setItem('remembered-user', JSON.stringify(newAdminUser));
        localStorage.setItem('remembered-user-id', newAdminUser.id);
        saveSessionToSharedStore(newAdminUser.id, newAdminUser, null);

        isFirstAuthCheck.current = false;
        setUser(newAdminUser);
        
        await checkLicenseStatus(newAdminUser);
        return;
      } catch (err: any) {
        console.warn("Supabase query error during login, falling back to local offline authentication:", err);
        await performLocalOfflineAuth(profile);
      }
    } else {
      await performLocalOfflineAuth(profile);
    }
  };

  useEffect(() => {
    if (isInitialized && auth) {
      getRedirectResult(auth).then(async (result) => {
        if (result && result.user && result.user.email) {
          const credential = GoogleAuthProvider.credentialFromResult(result);
          const token = credential?.accessToken;
          if (token) {
            localStorage.setItem('google-access-token', token);
            localStorage.setItem('google-token-timestamp', Date.now().toString());
          }
          await handleGoogleUserSelect({
            email: result.user.email,
            name: result.user.displayName || result.user.email.split('@')[0],
            photoURL: result.user.photoURL || undefined,
            googleAccessToken: token || undefined
          });
        }
      }).catch(err => {
        console.error("Firebase getRedirectResult error:", err);
      });
    }
  }, [isInitialized]);

  const handleActivateCompany = async ({ companyName, keyUsed }: { companyName: string; keyUsed: string }) => {
    if (!pendingGoogleUser) return;

    // Register Key Used
    const updatedUsedKeys = [...usedKeys, keyUsed];
    setUsedKeys(updatedUsedKeys);

    // Create New Company
    const companyId = `comp-${Date.now()}`;
    const newCompany: Company = {
      id: companyId,
      name: companyName,
      createdAt: new Date().toLocaleDateString('en-GB'),
      ownerEmail: pendingGoogleUser.email,
      activationKey: keyUsed,
      invitedEmails: []
    };

    if (isSupabaseInitialized()) {
      try {
        setCompaniesState(prev => [...prev, newCompany]);
        await saveDoc('companies', companyId, newCompany);
        await saveDoc('keys', keyUsed, { usedBy: pendingGoogleUser.email, usedAt: new Date().toISOString() });
      } catch (e) {
        console.error("Error activating company in Supabase:", e);
      }
    } else {
      setCompanies(prev => [...prev, newCompany]);
      setCompanyData(prev => ({
        ...prev,
        [companyId]: { clients: [], tasks: [], invoices: [], transactions: [], documents: [] }
      }));
    }

    // Log in the Super Admin
    const loggedInUser: User = {
      id: `admin-${pendingGoogleUser.email}`,
      name: pendingGoogleUser.name,
      username: pendingGoogleUser.email,
      role: 'Admin',
      email: pendingGoogleUser.email,
      isSuperAdmin: true,
      companyId: companyId
    };

    setActiveCompanyId(companyId);

    // Save profile locally
    localStorage.setItem('remembered-user', JSON.stringify(loggedInUser));
    localStorage.setItem('remembered-user-id', loggedInUser.id);

    isFirstAuthCheck.current = false;
    setUser(loggedInUser);

    // Trigger Create PIN since it's a new Super Admin account
    setShowCreatePinScreen(true);

    // Clear state
    setPendingGoogleUser(null);
    setShowActivationScreen(false);
  };

  const handleJoinCompany = async (companyId: string) => {
    if (!pendingGoogleUser) return;

    let targetCompany = companies.find(c => c.id === companyId);

    if (!targetCompany && companyId === 'my-company') {
      const defaultCompany: Company = {
        id: 'my-company',
        name: 'Office Boy Test Company',
        createdAt: new Date().toLocaleDateString('en-GB'),
        ownerEmail: 'admin@officeboy.com',
        invitedEmails: [pendingGoogleUser.email.toLowerCase()]
      };
      targetCompany = defaultCompany;
      if (isSupabaseInitialized()) {
        try {
          await saveDoc('companies', 'my-company', defaultCompany);
        } catch (e) {
          console.error("Error creating default company in Supabase:", e);
        }
      } else {
        setCompanies(prev => [...prev, defaultCompany]);
      }
    }

    const staffId = `s-${Date.now()}`;
    const newStaffMember: Staff = {
      id: staffId,
      name: pendingGoogleUser.name,
      username: pendingGoogleUser.email,
      role: 'Staff',
      email: pendingGoogleUser.email,
      specialization: 'Generalist',
      companyId: companyId,
      permissions: { ...DEFAULT_STAFF_PERMISSIONS }
    };

    if (isSupabaseInitialized()) {
      try {
        await saveDoc('staff', staffId, newStaffMember, companyId);
        if (targetCompany) {
          const updatedInvited = (targetCompany.invitedEmails || []).filter(e => e.toLowerCase() !== pendingGoogleUser.email.toLowerCase());
          await saveDoc('companies', companyId, { ...targetCompany, invitedEmails: updatedInvited });
        }
      } catch (e) {
        console.error("Error saving joined staff to Supabase:", e);
      }
    } else {
      setStaffList(prev => [...prev, newStaffMember]);
      if (targetCompany) {
        setCompanies(prev => prev.map(c => c.id === companyId ? {
          ...c,
          invitedEmails: (c.invitedEmails || []).filter(e => e.toLowerCase() !== pendingGoogleUser.email.toLowerCase())
        } : c));
      }
    }

    const loggedInUser: User = {
      id: staffId,
      name: pendingGoogleUser.name,
      username: pendingGoogleUser.email,
      role: 'Staff',
      email: pendingGoogleUser.email,
      permissions: { ...DEFAULT_STAFF_PERMISSIONS },
      companyId: companyId
    };

    setActiveCompanyId(companyId);
    localStorage.setItem('remembered-user', JSON.stringify(loggedInUser));
    localStorage.setItem('remembered-user-id', loggedInUser.id);

    isFirstAuthCheck.current = false;
    setUser(loggedInUser);
    setShowEnterPinScreen(false);
    setShowCreatePinScreen(false);

    setPendingGoogleUser(null);
    setShowActivationScreen(false);
  };

  const handleQuickSwitchUser = (selectedUser: User) => {
    setUser(selectedUser);
    if (selectedUser.companyId) {
      setActiveCompanyId(selectedUser.companyId);
    }
    localStorage.setItem('remembered-user-id', selectedUser.id);
  };

  const handleUpdateProfile = (name: string, psw: string, photoURL?: string) => {
    if (!user) return;

    if (user.role === 'Admin') {
      const updatedAdmin = { ...user, name, password: psw, photoURL };
      setUser(updatedAdmin);
      localStorage.setItem('admin-user-profile', JSON.stringify(updatedAdmin));
    } else {
      setStaffList(prev => prev.map(s => {
        if (s.id === user.id) {
          return { ...s, name, password: psw, photoURL };
        }
        return s;
      }));
      setUser(prev => prev ? { ...prev, name, password: psw, photoURL } : null);
    }

    setShowProfileSettingsModal(false);
  };

  const handleResetEverything = () => {
    setCompanyData({});
    setAttendance([]);
    setReports([]);
    setTimesheets([]);
    setCompanies([]);
    setActiveCompanyId('');
    setStaffList(ensurePermissions(mockStaff));
    setActiveTab('dashboard');
    setSelectedTaskId(null);
  };

  const handleOnboardingCompanyCreated = (newCompany: Company) => {
    if (!newCompany.ownerEmail && user?.email) newCompany = { ...newCompany, ownerEmail: user.email };
    setCompaniesState(prev => [...prev, newCompany]);
    setActiveCompanyId(newCompany.id);
    setCompanyData(prev => ({
      ...prev,
      [newCompany.id]: { clients: [], tasks: [], invoices: [], transactions: [], documents: [], workflows: [] }
    }));
    if (user) {
      const updatedUser = { ...user, companyId: newCompany.id };
      setUser(updatedUser);
      localStorage.setItem('remembered-user', JSON.stringify(updatedUser));
    }
    if (isSupabaseInitialized()) {
      saveDoc('companies', newCompany.id, newCompany).catch(err => console.error("Error saving new company:", err));
    }
  };

  const handleDeleteProfile = async () => {
    if (!user || !allowed) return;

    const confirmDelete = window.confirm(
      "WARNING: This will permanently delete your account, company, and all associated workspace data (tasks, clients, invoices, staff) from the database. This action CANNOT be undone.\n\nAre you sure you want to proceed?"
    );
    if (!confirmDelete) return;

    setIsSyncing(true);
    try {
      if (isSupabaseInitialized()) {
        if (user.role === 'Admin') {
          if (activeCompanyId) {
            // Delete all company data from office_boy_data
            const { error: dataError } = await supabase
              .from('office_boy_data')
              .delete()
              .eq('company_id', activeCompanyId);

            if (dataError) console.error("Error deleting company data:", dataError);

            // Delete the company record itself
            await deleteDoc('companies', activeCompanyId);
          }
        } else if (user.role === 'Staff') {
          // Delete staff member record
          await deleteDoc('staff', user.id, user.companyId);

          // Remove them from company's invited list if present
          if (activeCompanyId) {
            const companyRows = await fetchDocs('companies');
            const targetCompany = companyRows.find((c: any) => c.id === activeCompanyId);
            if (targetCompany && targetCompany.invitedEmails) {
              const updatedInvited = (targetCompany.invitedEmails || []).filter(
                (e: string) => e.toLowerCase() !== user.email?.toLowerCase()
              );
              await saveDoc('companies', activeCompanyId, {
                ...targetCompany,
                invitedEmails: updatedInvited
              });
            }
          }
        }

        // Delete session record
        await deleteDoc('sessions', user.id);
      }

      // Clear all local storage & session info
      localStorage.removeItem('remembered-user-id');
      localStorage.removeItem('remembered-user-pin');
      localStorage.removeItem('remembered-user');
      localStorage.removeItem('google-access-token');
      localStorage.removeItem('google-token-timestamp');
      localStorage.removeItem('google-auth-email');
      localStorage.removeItem('google-auth-name');
      localStorage.removeItem('office-boy-data');
      localStorage.removeItem('admin-user-profile');

      // If electron, reset the local app data
      if (window.electronAPI) {
        await window.electronAPI.saveAppData({
          companies: [],
          activeCompanyId: '',
          companyData: {},
          staffList: [],
          attendance: [],
          reports: [],
          timesheets: [],
          usedKeys: []
        });
      }

      alert("Your profile and database workspace have been successfully deleted. The app will now reload.");
      window.location.reload();
    } catch (e: any) {
      console.error("Error deleting profile:", e);
      alert("Failed to delete profile: " + (e.message || String(e)));
    } finally {
      setIsSyncing(false);
    }
  };

  // Keep the logged-in user state in sync with staffList changes (role, permissions, etc.)
  useEffect(() => {
    if (user && user.role !== 'Admin') {
      const updatedSelf = staffList.find(s => s.id === user.id);
      if (updatedSelf) {
        if (
          updatedSelf.role !== user.role ||
          JSON.stringify(updatedSelf.permissions) !== JSON.stringify(user.permissions) ||
          updatedSelf.name !== user.name
        ) {
          setUser(updatedSelf);
        }
      }
    }
  }, [staffList, user]);

  // If activeTab is disabled by updated permissions, redirect to a permitted tab
  useEffect(() => {
    if (user && user.role !== 'Admin') {
      const permissions = user.permissions || DEFAULT_STAFF_PERMISSIONS;
      const checkTab = activeTab === 'billing-ledger' ? 'billing' : activeTab;
      if (checkTab in permissions && !permissions[checkTab as keyof typeof permissions]) {
        if (permissions.tasks) {
          setActiveTab('tasks');
        } else if (permissions.dashboard) {
          setActiveTab('dashboard');
        } else {
          const allowedTab = Object.keys(permissions).find(key => permissions[key as keyof typeof permissions]);
          if (allowedTab) {
            setActiveTab(allowedTab);
          }
        }
      }
    }
  }, [user, activeTab]);

  const handleSelectTab = (tabId: string) => {
    // Reset specific search filter unless jumping from a quick link
    if (tabId !== 'clients') setClientFilterQuery('');
    if (tabId !== 'billing' && tabId !== 'billing-ledger') setBillingFilterQuery('');
    if (tabId !== 'ledger' && tabId !== 'billing-ledger') setLedgerFilterQuery('');
    if (tabId !== 'team') setTeamFilterQuery('');

    // Check user permissions
    if (user && user.role?.toLowerCase() !== 'admin') {
      if (tabId === 'company-management') {
        setActiveTab('tasks');
        setSelectedTaskId(null);
        return;
      }
      const permissions = user.permissions || DEFAULT_STAFF_PERMISSIONS;
      const checkTab = tabId === 'billing-ledger' ? 'billing' : tabId;
      if (checkTab in permissions) {
        if (!permissions[checkTab as keyof typeof permissions]) {
          // Lacks permission, fallback to tasks
          setActiveTab('tasks');
          setSelectedTaskId(null);
          return;
        }
      }
    }

    if (tabId === 'billing-ledger') {
      setActiveTab('billing');
      setBillingSubTab('ledger');
    } else if (tabId === 'billing') {
      setActiveTab('billing');
      setBillingSubTab('invoices');
    } else {
      setActiveTab(tabId);
    }
    setSelectedTaskId(null);
  };

  if (showSplash || !dataLoaded) {
    return <SplashScreen isDataLoaded={dataLoaded} onComplete={() => setShowSplash(false)} />;
  }

  const isPopout = window.location.hash.startsWith('#floating-');

  if (!isPopout && showActivationScreen && pendingGoogleUser) {
    return (
      <ActivationScreen
        email={pendingGoogleUser.email}
        companies={companies}
        onActivate={handleActivateCompany}
        onJoin={handleJoinCompany}
        onCancel={() => {
          setPendingGoogleUser(null);
          setShowActivationScreen(false);
        }}
      />
    );
  }

  // Unified Split-Pane Auth Screen (Login + PIN)
  if (!isPopout && (!user || (showEnterPinScreen && pinUser))) {
    const isPinMode = !!(showEnterPinScreen && pinUser);

    // Dedicated Scaled-Up Mobile Login & Pairing Screen for Android / Mobile Runner
    if (Capacitor.isNativePlatform() || window.location.hash === '#runner') {
      return (
        <MobileLoginScreen
          onSelectUser={handleGoogleUserSelect}
          companies={companies}
          staffList={staffList}
          pinUser={pinUser}
          showEnterPinScreen={showEnterPinScreen}
          onUnlockPin={() => {
            setUser(pinUser);
            if (pinUser?.companyId) {
              setActiveCompanyId(pinUser.companyId);
            }
            setShowEnterPinScreen(false);
            setPinUser(null);
          }}
          onSwitchAccount={handleLogout}
          appVersion={appVersion}
          onOpenDatabaseConfig={() => setFirebaseConfigOpen(true)}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#ebebf0] flex items-center justify-center p-6 text-slate-850 font-sans overflow-hidden relative select-none">
        {/* Dynamic Abstract Background Elements */}
        {/* Grid Overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(#215893_1px,transparent_1px)] [background-size:24px_24px] opacity-5 pointer-events-none" />

        {/* Radial Ambient Glow Blobs */}
        <div className="absolute top-[-10%] right-[-10%] w-[380px] h-[380px] rounded-full bg-[#ffd133]/15 blur-[100px] pointer-events-none animate-pulse" style={{ animationDuration: '8s' }} />
        <div className="absolute bottom-[-10%] left-[-10%] w-[380px] h-[380px] rounded-full bg-[#215893]/10 blur-[100px] pointer-events-none animate-pulse" style={{ animationDuration: '10s', animationDelay: '2s' }} />

        {/* Full-screen splash background */}
        <img
          src="./login_splash1.png"
          alt=""
          className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
        />

        {/* Login card positioned on the right */}
        <div className="relative z-10 mx-auto sm:ml-auto sm:mr-[5%] w-full max-w-[380px] p-6 sm:p-8 bg-white/95 backdrop-blur-xl border border-white/60 rounded-[28px] shadow-2xl flex flex-col justify-between hover:border-white/80 transition-all duration-300 animate-in fade-in zoom-in-95 duration-500" style={{ minHeight: '380px' }}>

          <div>
            {/* Brand header strip */}
            <div className="flex items-center gap-3 mb-6">
              <div className="relative w-12 h-12 shrink-0">
                <div className="absolute inset-0 bg-gradient-to-tr from-[#215893] to-[#ffd133] rounded-xl rotate-6 opacity-20 animate-pulse" />
                <div className="relative w-12 h-12 bg-gradient-to-tr from-[#215893] to-[#1a4b80] border border-white/20 rounded-xl flex items-center justify-center shadow-md">
                  <img src="./logo.png" alt="Office Boy" className="w-7 h-7 object-contain filter brightness-0 invert" />
                </div>
              </div>
              <div>
                <h2 className="text-sm font-black text-[#215893] tracking-tight leading-none">Office Boy</h2>
                <p className="text-[9px] font-bold text-slate-455 uppercase tracking-widest mt-1">
                  {isPinMode ? 'Security Lock' : 'Administration Console'}
                  {!isPinMode && appVersion && ` · v${appVersion}`}
                </p>
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                {isInitialized ? (
                  <div className="text-[8px] uppercase tracking-wider font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-250/60 px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    Cloud
                  </div>
                ) : (
                  <div className="text-[8px] uppercase tracking-wider font-extrabold text-amber-700 bg-amber-50 border border-amber-250/60 px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                    Demo
                  </div>
                )}
                {import.meta.env.DEV && (
                  <button
                    type="button"
                    onClick={() => setFirebaseConfigOpen(true)}
                    className="p-1 rounded-lg bg-white/60 hover:bg-white text-slate-400 hover:text-[#215893] transition-all cursor-pointer shadow-sm border border-slate-200/50"
                    title="Database Settings"
                  >
                    <Settings className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Divider */}
            <div className="border-t border-slate-200/50 mb-6" />
          </div>

          {/* ─── CONDITIONAL CONTENT ─── */}
          {isPinMode && pinUser ? (
            /* PIN UNLOCK PANEL */
            <PinUnlockScreen
              user={pinUser}
              onUnlock={() => {
                setUser(pinUser);
                if (pinUser.companyId) {
                  setActiveCompanyId(pinUser.companyId);
                }
                setShowEnterPinScreen(false);
                setPinUser(null);
              }}
              onSwitchAccount={handleLogout}
            />
          ) : (
            /* GOOGLE SIGN-IN PANEL */
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
              <div className="text-center space-y-2">
                <h3 className="text-lg font-black text-slate-800 tracking-tight">System Sign In</h3>
                <p className="text-[10px] text-slate-455 leading-relaxed font-semibold">
                  Access your organization's console.
                </p>
              </div>

              <button
                type="button"
                id="otp-pair-btn"
                onClick={() => setShowGoogleModal(true)}
                className="w-full py-3.5 bg-[#215893] hover:bg-[#1a4675] rounded-2xl text-xs font-black text-white uppercase tracking-wider transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2.5 shadow-lg shadow-[#215893]/20 group cursor-pointer border-none"
              >
                <div className="bg-white/15 p-1 rounded-lg shrink-0 group-hover:scale-110 transition-transform text-[#ffd133]">
                  <KeyRound className="w-4 h-4" />
                </div>
                <span>Connect via Desktop OTP</span>
              </button>

              <button
                type="button"
                id="google-sign-in-btn"
                onClick={handleGoogleSignInClick}
                className="w-full py-3 bg-white hover:bg-slate-50 border border-slate-200/80 rounded-2xl text-[11px] font-bold text-slate-700 uppercase tracking-wider transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2.5 shadow-xs group cursor-pointer"
              >
                <div className="bg-white p-1 rounded-lg shrink-0 group-hover:scale-110 transition-transform">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                </div>
                <span>Or Sign In with Google</span>
              </button>

              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-3 text-xs font-semibold text-center flex flex-col items-center justify-center gap-2 animate-pulse">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-rose-500 rounded-full shrink-0" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFirebaseConfigOpen(true)}
                    className="text-[10px] text-[#215893] underline font-bold hover:text-indigo-800 transition-colors cursor-pointer"
                  >
                    Configure Database Connection
                  </button>
                </div>
              )}

              <div className="pt-2 text-center flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFirebaseConfigOpen(true)}
                  className="text-[10px] text-slate-500 hover:text-[#215893] font-bold tracking-wider flex items-center gap-1.5 py-1 px-3 bg-slate-100/80 hover:bg-slate-200/80 rounded-lg transition-all cursor-pointer"
                >
                  <Database className="w-3 h-3 text-[#215893]" />
                  <span>Configure Database Credentials</span>
                </button>
                <p className="text-[8px] text-slate-400 font-bold leading-relaxed uppercase tracking-wider">
                  Authorized access only. Session decryption active.
                </p>
              </div>
            </div>
          )}
        </div>

        <GoogleSignInModal
          isOpen={showGoogleModal}
          onClose={() => setShowGoogleModal(false)}
          onSelectUser={handleGoogleUserSelect}
          existingUsers={staffList.map(s => ({ email: s.email, name: s.name, role: s.role }))}
          companies={companies}
        />
        <FirebaseConfigModal
          isOpen={firebaseConfigOpen}
          onClose={() => setFirebaseConfigOpen(false)}
          currentConfig={getFirebaseConfig()}
        />
      </div>
    );
  }

  // Licensing & Subscription Checks
  const isSuperAdminUser = user ? authService.isSuperAdmin(user) : false;
  const isGuestOrDemoUser = user ? (
    (user.email || user.username || '').toLowerCase().includes('guest') ||
    (user.email || user.username || '').toLowerCase().includes('demo') ||
    (user.email || user.username || '').toLowerCase().includes('reviewer') ||
    (user.email || user.username || '').toLowerCase().includes('playstore') ||
    (user.email || user.username || '').toLowerCase().includes('test')
  ) : false;
  const isUserLicensed = isGuestOrDemoUser || subscriptionInfo?.licenseStatus === 'Active' || (user ? localStorage.getItem(`license_status_${user.id}`) === 'Active' : false);

  // 3. Subscription selection and dynamic UPI payment page (for unlicensed normal users)
  if (!isPopout && user && !isSuperAdminUser && !isUserLicensed) {
    return (
      <SubscriptionPortal
        email={user.email || user.username}
        uid={user.id}
        name={user.name}
        onActivated={(key) => {
          checkLicenseStatus(user);
        }}
        onLogout={handleLogout}
      />
    );
  }

  // 4. Super Admin Portal View Overlay (Only for developer Whitelisted accounts)
  if (!isPopout && user && isSuperAdminUser && showSuperAdminPortal) {
    return (
      <SuperAdminPortal
        adminEmail={user.email || user.username}
        onClose={() => setShowSuperAdminPortal(false)}
      />
    );
  }

  // 5. Setup workspace company path (Only for licensed users without registered companies)
  const hasNoCompany = companies.length === 0 && !activeCompanyId;
  if (!isPopout && user && hasNoCompany) {
    return (
      <ActivationScreen
        email={user.email || user.username}
        companies={companies}
        onActivate={handleActivateCompany}
        onJoin={handleJoinCompany}
        onCancel={handleLogout}
      />
    );
  }

  // 6. Full-Window Visual Document Designer Studio (Universal Invoice & Payslip Designer)
  if (!isPopout && user && designerConfig.isOpen) {
    return (
      <div className="fixed inset-0 z-50 bg-white overflow-hidden flex flex-col w-screen h-screen">
        <DocumentDesigner
          initialMode={designerConfig.mode}
          invoices={invoices}
          setInvoices={setInvoices}
          clients={clients}
          setClients={setClients}
          staffList={staffList}
          payroll={payroll}
          setPayroll={setPayroll}
          companies={companies}
          setCompanies={setCompanies}
          activeCompanyId={activeCompanyId}
          userRole={user.role}
          initialInvoiceId={designerConfig.invoiceId}
          initialStaffId={designerConfig.staffId}
          onClose={() => setDesignerConfig(prev => ({ ...prev, isOpen: false }))}
        />
      </div>
    );
  }

  const renderContent = () => {
    if (activeTab === 'tasks' && selectedTaskId) {
      return (
        <TaskDetail
          taskId={selectedTaskId}
          tasks={tasks}
          setTasks={setTasks}
          clients={clients}
          staffList={staffList}
          userRole={user.role}
          currentUser={user}
          documents={documents}
          companies={companies}
          workflows={workflows}
          onNavigateToClient={(name) => {
            setClientFilterQuery(name);
            setActiveTab('clients');
            setSelectedTaskId(null);
          }}
          onNavigateToBilling={(name) => {
            setBillingFilterQuery(name);
            handleSelectTab('billing');
          }}
          onNavigateToLedger={(name) => {
            setLedgerFilterQuery(name);
            handleSelectTab('billing-ledger');
          }}
          onNavigateToTeam={(name) => {
            setTeamFilterQuery(name);
            setActiveTab('team');
            setSelectedTaskId(null);
          }}
          onNavigateToUploadDoc={(taskId, clientId) => {
            setAutoOpenDocTaskId(taskId);
            setAutoOpenDocClientId(clientId);
            setActiveTab('documents');
            setSelectedTaskId(null);
          }}
          onClose={() => setSelectedTaskId(null)}
        />
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return <Dashboard
          onNewTaskClick={() => handleSelectTab('tasks')}
          onViewTasksClick={() => handleSelectTab('tasks')}
          onViewBillingClick={() => handleSelectTab('billing')}
          onViewComplianceClick={() => handleSelectTab('calendar')}
          onPunchClick={handleWorkdeskPunch}
          onManageStaffClick={() => handleSelectTab('team')}
          tasks={tasks}
          clients={clients}
          invoices={invoices}
          transactions={transactions}
          attendance={attendance}
          staffList={staffList}
          reports={reports}
          currentUser={user}
          documents={documents}
        />;
      case 'clients':
        return <Clients
          clients={clients}
          setClients={setClients}
          userRole={user.role}
          tasks={tasks}
          documents={documents}
          staffList={staffList}
          filterQuery={clientFilterQuery}
          currentUser={user}
        />;
      case 'tasks':
        return <TaskTracker
          tasks={tasks}
          setTasks={setTasks}
          clients={clients}
          userRole={user.role}
          currentUser={user}
          onTaskClick={(taskId) => setSelectedTaskId(taskId)}
          documents={documents}
          staffList={staffList}
          workflows={workflows}
          setWorkflows={setWorkflows}
        />;
      case 'billing':
        return <Billing
          invoices={invoices}
          setInvoices={setInvoices}
          clients={clients}
          setClients={setClients}
          userRole={user.role}
          filterQuery={billingFilterQuery}
          transactions={transactions}
          setTransactions={setTransactions}
          ledgerFilterQuery={ledgerFilterQuery}
          initialView={billingSubTab}
          companies={companies}
          activeCompanyId={activeCompanyId}
        />;
      case 'documents':
        return <Documents
          clients={clients}
          userRole={user.role}
          documents={documents}
          setDocuments={setDocuments}
          tasks={tasks}
          setTasks={setTasks}
          staffList={staffList}
          companies={companies}
          activeCompanyId={activeCompanyId}
          onSwitchCompany={handleSwitchCompany}
          initialTaskId={autoOpenDocTaskId}
          initialClientId={autoOpenDocClientId}
          onClearInitialParams={() => {
            setAutoOpenDocTaskId(null);
            setAutoOpenDocClientId(null);
          }}
          currentUser={user}
          onOpenPairingModal={() => setShowDesktopPairingModal(true)}
        />;
      case 'team':
        return <Team
          userRole={user.role}
          staffList={staffList}
          setStaffList={setStaffList}
          tasks={tasks}
          documents={documents}
          clients={clients}
          attendance={attendance}
          setAttendance={setAttendance}
          currentUser={user}
          reports={reports}
          setReports={setReports}
          timesheets={timesheets}
          setTimesheets={setTimesheets}
          companies={companies}
          setCompanies={setCompanies}
          activeCompanyId={activeCompanyId}
          payroll={payroll}
          setPayroll={setPayroll}
          transactions={transactions}
          setTransactions={setTransactions}
        />;
      case 'company-management':
        return <CompanyManagement
          companies={companies}
          setCompanies={setCompanies}
          activeCompanyId={activeCompanyId}
          setActiveCompanyId={setActiveCompanyId}
          onSwitchCompany={handleSwitchCompany}
          userRole={user.role}
          currentUserEmail={user.email || user.username}
        />;
      case 'calendar':
        return <ComplianceCalendar
          tasks={tasks}
          clients={clients}
          activeCompanyId={activeCompanyId}
          companyName={activeCompany?.name || 'RMK SRS & ASSOCIATES'}
        />;
      case 'branch-partners':
        return <BranchPartnerManagement
          companies={companies}
          activeCompanyId={activeCompanyId}
          invoices={invoices}
          transactions={transactions}
          staffList={staffList}
          userRole={user.role}
        />;
      case 'settings':
        return <SettingsPage
          currentUser={user}
          staffList={staffList}
          setStaffList={setStaffList}
          companies={companies}
          setCompanies={setCompanies}
          activeCompanyId={activeCompanyId}
          onResetEverything={handleResetEverything}
          onDeleteProfile={handleDeleteProfile}
          layoutMode={layoutMode}
          setLayoutMode={setLayoutMode}
          onClearClients={() => setClients([])}
          onClearTasks={() => setTasks([])}
          onClearInvoices={() => setInvoices([])}
          onClearTransactions={() => setTransactions([])}
          onOpenSuperAdmin={() => setShowSuperAdminPortal(true)}
          onImportDummyData={handleImportDummyData}
          onLaunchDesigner={(mode) => setDesignerConfig({ isOpen: true, mode: mode || 'invoice' })}
        />;
      default:
        return <Dashboard
          onNewTaskClick={() => handleSelectTab('tasks')}
          onViewTasksClick={() => handleSelectTab('tasks')}
          onViewBillingClick={() => handleSelectTab('billing')}
          onPunchClick={handleWorkdeskPunch}
          onManageStaffClick={() => handleSelectTab('team')}
          onViewComplianceClick={() => {
            setCalendarDrawerTab('compliance');
            setIsCalendarOpen(true);
            setIsNotificationsOpen(false);
          }}
          tasks={tasks}
          clients={clients}
          invoices={invoices}
          transactions={transactions}
          attendance={attendance}
          staffList={staffList}
          reports={reports}
          currentUser={user}
          documents={documents}
        />;
    }
  };

  const activeCompany = allowed ? selectedCompany : undefined;

  const searchResults = (() => {
    if (!globalSearchQuery.trim()) return null;
    const q = globalSearchQuery.toLowerCase();

    const showClients = !user || user.role === 'Admin' || user.permissions?.clients;
    const showBilling = !user || user.role === 'Admin' || user.permissions?.billing;

    const visibleTasks = !user || user.role === 'Admin'
      ? tasks
      : tasks.filter(t =>
        t.assignedStaffId === user.id ||
        t.assignedStaffIds?.includes(user.id) ||
        t.verificationCheckerId === user.id ||
        t.tickets?.some(ticket => ticket.assignedTo === user.id)
      );

    const matchedClients = showClients
      ? clients.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.gstNumber && c.gstNumber.toLowerCase().includes(q))
      ).slice(0, 3)
      : [];

    const matchedTasks = visibleTasks.filter(t =>
      t.title.toLowerCase().includes(q) ||
      t.type.toLowerCase().includes(q)
    ).slice(0, 3);

    const matchedInvoices = showBilling
      ? invoices.filter(i =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        i.amount.toString().includes(q)
      ).slice(0, 3)
      : [];

    return {
      clients: matchedClients,
      tasks: matchedTasks,
      invoices: matchedInvoices,
      hasResults: matchedClients.length > 0 || matchedTasks.length > 0 || matchedInvoices.length > 0
    };
  })();

  const renderPoppedOutContent = () => {
    const hash = window.location.hash;
    if (!hash.startsWith('#floating-')) return null;

    const [routePart, queryPart] = hash.split('?');
    const route = routePart.substring(1);
    const params = new URLSearchParams(queryPart || '');

    if (!user) {
      return (
        <div className="min-h-screen bg-[#ebebf0] flex items-center justify-center text-slate-900 font-sans">
          <div className="flex flex-col items-center space-y-4">
            <div className="w-12 h-12 border-4 border-[#215893] border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Verifying Authentication...</p>
          </div>
        </div>
      );
    }



    if (route === 'floating-table') {
      const type = params.get('type');
      if (!type) return <div className="p-4 text-xs font-bold text-slate-500">Missing type parameter</div>;

      let title = 'Table Viewer';
      let component = null;

      switch (type) {
        case 'ledger':
          title = 'Ledger Transactions Table';
          component = <Billing
            invoices={invoices}
            setInvoices={setInvoices}
            clients={clients}
            setClients={setClients}
            userRole={user.role}
            filterQuery={billingFilterQuery}
            transactions={transactions}
            setTransactions={setTransactions}
            ledgerFilterQuery={ledgerFilterQuery}
            initialView="ledger"
            companies={companies}
            activeCompanyId={activeCompanyId}
          />;
          break;
        case 'timesheets':
          title = 'Timesheets Log';
          component = <Team
            userRole={user.role}
            staffList={staffList}
            setStaffList={setStaffList}
            tasks={tasks}
            documents={documents}
            clients={clients}
            attendance={attendance}
            setAttendance={setAttendance}
            currentUser={user}
            reports={reports}
            setReports={setReports}
            timesheets={timesheets}
            setTimesheets={setTimesheets}
            companies={companies}
            setCompanies={setCompanies}
            activeCompanyId={activeCompanyId}
            payroll={payroll}
            setPayroll={setPayroll}
            transactions={transactions}
            setTransactions={setTransactions}
            forceTab="timesheets"
          />;
          break;
        case 'payroll':
          title = 'Payroll Manager';
          component = <Team
            userRole={user.role}
            staffList={staffList}
            setStaffList={setStaffList}
            tasks={tasks}
            documents={documents}
            clients={clients}
            attendance={attendance}
            setAttendance={setAttendance}
            currentUser={user}
            reports={reports}
            setReports={setReports}
            timesheets={timesheets}
            setTimesheets={setTimesheets}
            companies={companies}
            setCompanies={setCompanies}
            activeCompanyId={activeCompanyId}
            payroll={payroll}
            setPayroll={setPayroll}
            transactions={transactions}
            setTransactions={setTransactions}
            forceTab="payroll"
          />;
          break;
        case 'attendance':
          title = 'Attendance Log';
          component = <Team
            userRole={user.role}
            staffList={staffList}
            setStaffList={setStaffList}
            tasks={tasks}
            documents={documents}
            clients={clients}
            attendance={attendance}
            setAttendance={setAttendance}
            currentUser={user}
            reports={reports}
            setReports={setReports}
            timesheets={timesheets}
            setTimesheets={setTimesheets}
            companies={companies}
            setCompanies={setCompanies}
            activeCompanyId={activeCompanyId}
            payroll={payroll}
            setPayroll={setPayroll}
            transactions={transactions}
            setTransactions={setTransactions}
            forceTab="attendance"
          />;
          break;
        case 'roster':
          title = 'Staff Roster';
          component = <Team
            userRole={user.role}
            staffList={staffList}
            setStaffList={setStaffList}
            tasks={tasks}
            documents={documents}
            clients={clients}
            attendance={attendance}
            setAttendance={setAttendance}
            currentUser={user}
            reports={reports}
            setReports={setReports}
            timesheets={timesheets}
            setTimesheets={setTimesheets}
            companies={companies}
            setCompanies={setCompanies}
            activeCompanyId={activeCompanyId}
            payroll={payroll}
            setPayroll={setPayroll}
            transactions={transactions}
            setTransactions={setTransactions}
            forceTab="roster"
          />;
          break;
        case 'dashboard':
          title = 'Staff Operations Dashboard';
          component = <Team
            userRole={user.role}
            staffList={staffList}
            setStaffList={setStaffList}
            tasks={tasks}
            documents={documents}
            clients={clients}
            attendance={attendance}
            setAttendance={setAttendance}
            currentUser={user}
            reports={reports}
            setReports={setReports}
            timesheets={timesheets}
            setTimesheets={setTimesheets}
            companies={companies}
            setCompanies={setCompanies}
            activeCompanyId={activeCompanyId}
            payroll={payroll}
            setPayroll={setPayroll}
            transactions={transactions}
            setTransactions={setTransactions}
            forceTab="dashboard"
          />;
          break;
        case 'clients':
          title = 'Clients Directory';
          component = <Clients
            clients={clients}
            setClients={setClients}
            userRole={user.role}
            tasks={tasks}
            documents={documents}
            staffList={staffList}
            filterQuery={clientFilterQuery}
            currentUser={user}
          />;
          break;
        case 'documents':
          title = 'Documents Vault';
          component = <Documents
            clients={clients}
            userRole={user.role}
            documents={documents}
            setDocuments={setDocuments}
            tasks={tasks}
            setTasks={setTasks}
            staffList={staffList}
            companies={companies}
            activeCompanyId={activeCompanyId}
            onSwitchCompany={handleSwitchCompany}
            initialTaskId={autoOpenDocTaskId}
            initialClientId={autoOpenDocClientId}
            onClearInitialParams={() => {
              setAutoOpenDocTaskId(null);
              setAutoOpenDocClientId(null);
            }}
            currentUser={user}
            onOpenPairingModal={() => setShowDesktopPairingModal(true)}
          />;
          break;
        case 'invoices':
          title = 'Invoices Registry';
          component = <Billing
            invoices={invoices}
            setInvoices={setInvoices}
            clients={clients}
            setClients={setClients}
            userRole={user.role}
            filterQuery={billingFilterQuery}
            transactions={transactions}
            setTransactions={setTransactions}
            ledgerFilterQuery={ledgerFilterQuery}
            initialView="invoices"
            companies={companies}
            activeCompanyId={activeCompanyId}
          />;
          break;
        case 'client-statements':
          title = 'Client Statements Ledger';
          component = <Billing
            invoices={invoices}
            setInvoices={setInvoices}
            clients={clients}
            setClients={setClients}
            userRole={user.role}
            filterQuery={billingFilterQuery}
            transactions={transactions}
            setTransactions={setTransactions}
            ledgerFilterQuery={ledgerFilterQuery}
            initialView="clients"
            companies={companies}
            activeCompanyId={activeCompanyId}
          />;
          break;
        case 'tasks':
          title = 'Tasks Tracker';
          component = <TaskTracker
            tasks={tasks}
            setTasks={setTasks}
            clients={clients}
            userRole={user.role}
            currentUser={user}
            onTaskClick={(taskId) => setSelectedTaskId(taskId)}
            documents={documents}
            staffList={staffList}
            workflows={workflows}
            setWorkflows={setWorkflows}
          />;
          break;
        default:
          return <div className="p-4 text-xs font-bold text-slate-500">Unknown table type: {type}</div>;
      }

      return (
        <div className="w-full h-full min-h-screen bg-[#ebebf0] text-slate-800 flex flex-col p-5 overflow-auto select-none">
          <div className="flex items-center justify-between pb-3 border-b border-slate-350 shrink-0 mb-4 cursor-move select-none" style={{ WebkitAppRegion: 'drag' } as any}>
            <h2 className="text-sm font-extrabold text-[#215893] uppercase tracking-wider" style={{ WebkitAppRegion: 'no-drag' } as any}>{title}</h2>
            <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' } as any}>
              <button
                onClick={() => window.electronAPI?.minimize()}
                className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded transition-all"
                title="Minimize"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => window.electronAPI?.maximize()}
                className="p-1 text-slate-500 hover:text-slate-800 hover:bg-slate-200 rounded transition-all"
                title="Maximize"
              >
                <Square className="w-3 h-3" />
              </button>
              <button
                onClick={() => window.electronAPI?.close()}
                className="p-1 text-slate-500 hover:bg-rose-600 hover:text-white rounded transition-all"
                title="Exit"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="flex-1 flex flex-col min-h-0 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl p-6">
            {component}
          </div>
        </div>
      );
    }

    return null;
  };

  const poppedOutContent = renderPoppedOutContent();
  if (poppedOutContent) {
    return poppedOutContent;
  }

  // If running natively on Android via Capacitor or if explicitly navigated to #runner
  if (Capacitor.isNativePlatform() || window.location.hash === '#runner') {
    const isGuestOrReviewer = isGuestOrDemoUser || (user?.email && (
      user.email.toLowerCase().includes('guest') ||
      user.email.toLowerCase().includes('reviewer') ||
      user.email.toLowerCase().includes('demo') ||
      user.email.toLowerCase().includes('playstore') ||
      user.email.toLowerCase().includes('test')
    )) || activeCompanyId === 'comp-demo-guest' || activeCompanyId === 'comp-demo-apex';

    const runnerCompanies = isGuestOrReviewer ? DEMO_COMPANIES : (companies.length > 0 ? companies : DEMO_COMPANIES);
    const runnerActiveCompanyId = isGuestOrReviewer 
      ? (activeCompanyId && DEMO_COMPANIES.some(c => c.id === activeCompanyId) ? activeCompanyId : DEMO_COMPANIES[0].id)
      : (activeCompanyId || companies[0]?.id || 'my-company');

    // Ensure dummy company data is always available in guest mode
    const runnerActiveData = isGuestOrReviewer
      ? (companyData[runnerActiveCompanyId]?.documents?.length
          ? companyData[runnerActiveCompanyId]
          : generateDummyTestingData(runnerActiveCompanyId))
      : activeData;

    return (
      <MobileRunnerApp
        companies={runnerCompanies}
        activeCompanyId={runnerActiveCompanyId}
        onSwitchCompany={(compId) => {
          if (isGuestOrReviewer) {
            if (!companyData[compId] || !companyData[compId].documents || companyData[compId].documents.length === 0) {
              const d = generateDummyTestingData(compId);
              setCompanyData(p => ({ ...p, [compId]: d }));
            }
            setActiveCompanyId(compId);
          } else {
            handleSwitchCompany(compId);
          }
        }}
        clients={runnerActiveData.clients}
        documents={runnerActiveData.documents}
        setDocuments={(updater) => {
          if (isGuestOrReviewer) {
            setCompanyData(prev => {
              const cur = prev[runnerActiveCompanyId] || generateDummyTestingData(runnerActiveCompanyId);
              const nextDocs = typeof updater === 'function' ? updater(cur.documents) : updater;
              return {
                ...prev,
                [runnerActiveCompanyId]: {
                  ...cur,
                  documents: nextDocs
                }
              };
            });
          } else {
            setDocuments(updater);
          }
        }}
        tasks={runnerActiveData.tasks}
        staffList={staffList}
        currentUser={user}
        onLogout={handleLogout}
        onExit={!Capacitor.isNativePlatform() ? () => { window.location.hash = ''; } : undefined}
        appVersion={appVersion}
      />
    );
  }

  return (
    <div className={cn("bg-[#ebebf0] overflow-hidden font-sans", layoutMode === 'modern' ? "flex flex-col h-screen" : "flex h-screen")}>
      {layoutMode === 'classic' ? (
        <Sidebar
          activeTab={activeTab}
          setActiveTab={handleSelectTab}
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          user={user}
          onLogout={handleLogout}
          appVersion={appVersion}
          syncStatus={syncStatus}
          syncQueueSize={syncQueueSize}
        />) : (
        /* Modern Top Navigation Bar */
        <header
          className="h-16 bg-[#215893] border-b-2 border-[#ffd133] flex items-center justify-between px-8 shrink-0 sticky top-0 z-30 select-none shadow-md text-white"
          style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        >
          {/* Left Section: Brand Logo & Title & Company Selector */}
          <div className="flex items-center gap-4 shrink-0" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-white/10 border border-white/20 rounded-xl flex items-center justify-center shadow-md">
                <img src="./logo.png" alt="Logo" className="w-5 h-5 object-contain filter brightness-0 invert" />
              </div>
              <span className="font-display font-black text-base text-white tracking-tight">Office Boy</span>
            </div>

            <div className="h-5 w-[1px] bg-white/20" />

            {/* Company Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsCompanyDropdownOpen(!isCompanyDropdownOpen)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-white/10 transition-all font-display font-bold text-sm text-[#ffd133]"
              >
                <span>{activeCompany?.name}</span>
                <ChevronDown className={cn("w-3.5 h-3.5 transition-transform duration-200 text-white", isCompanyDropdownOpen ? "rotate-180" : "")} />
              </button>

              {isCompanyDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsCompanyDropdownOpen(false)} />
                  <div className="absolute left-0 mt-2 w-56 bg-white border border-slate-100 rounded-xl shadow-xl z-50 p-2 py-3 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150 text-slate-900">
                    <div className="px-3 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-1">
                      My Company
                    </div>
                    {companies.map((company) => {
                      const isActive = company.id === activeCompanyId;
                      return (
                        <button
                          key={company.id}
                          onClick={() => {
                            handleSwitchCompany(company.id);
                            setIsCompanyDropdownOpen(false);
                          }}
                          className={cn(
                            "w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-sm font-semibold transition-all hover:bg-slate-55",
                            isActive ? "text-[#215893] bg-[#215893]/5 font-bold" : "text-slate-600"
                          )}
                        >
                          <span>{company.name}</span>
                          {isActive && <div className="w-1.5 h-1.5 rounded-full bg-[#215893]" />}
                        </button>
                      );
                    })}

                    <div className="border-t border-slate-100 my-1 pt-1" />
                    {user?.role?.toLowerCase() === 'admin' && (
                      <button
                        onClick={() => {
                          handleSelectTab('company-management');
                          setIsCompanyDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left text-sm font-semibold text-slate-655 hover:bg-slate-55 transition-all"
                      >
                        <Settings className="w-4 h-4 text-slate-450" />
                        <span>Manage Companies</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Center Section: Pill-shaped Navigation Tab Switcher */}
          <div className="flex-1 max-w-xl mx-4 flex justify-center" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            <div className="bg-white/10 p-1 rounded-full flex items-center gap-0.5 overflow-x-auto no-scrollbar max-w-full border border-white/5">
              {(() => {
                const rawMenuItems = [
                  { id: 'dashboard', label: 'Home' },
                  { id: 'tasks', label: 'Tasks' },
                  { id: 'clients', label: 'Clients' },
                  { id: 'billing', label: 'Billing' },
                  { id: 'documents', label: 'Documents' },
                  { id: 'team', label: 'Administration' },
                ];

                const menuItems = rawMenuItems.filter(item => {
                  if (!user) return false;
                  if (user.role === 'Admin') return true;
                  const permissions = user.permissions || {
                    dashboard: true,
                    tasks: true,
                    clients: false,
                    billing: false,
                    documents: true,
                    team: true
                  };
                  return permissions[item.id as keyof typeof permissions] !== false;
                });

                return menuItems.map(item => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectTab(item.id)}
                      className={cn(
                        "px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer",
                        isActive
                          ? "bg-[#ffd133] text-slate-900 shadow-sm"
                          : "text-white/80 hover:text-[#ffd133] hover:bg-white/10"
                      )}
                    >
                      {item.label}
                    </button>
                  );
                });
              })()}
            </div>
          </div>

          {/* Right Section: Sync Status, Global Search, Calendar, Bell, Settings, Profile dropdown, Window Controls */}
          <div className="flex items-center gap-4 shrink-0" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>

            {/* Sync live status dot & Force Sync button */}
            {isSupabaseInitialized() && (
              <div className="flex items-center gap-1.5 select-none">
                <div
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider border cursor-pointer transition-all duration-300",
                    realtimeStatus === 'connected' && "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
                    realtimeStatus === 'connecting' && "bg-amber-500/10 text-amber-300 border-amber-500/20 animate-pulse",
                    (realtimeStatus === 'disconnected' || realtimeStatus === 'error') && "bg-rose-500/10 text-rose-300 border-rose-500/20"
                  )}
                  onClick={() => {
                    if (syncQueueSize > 0) {
                      alert(`Local Sync Queue Details:\n\nThere are ${syncQueueSize} pending changes cached locally.\nThese changes will automatically synchronize to the Cloudflare D1 database once internet connectivity is restored.`);
                    } else if (dbError) {
                      alert(`Database Sync Details:\n\nStatus: ${realtimeStatus}\nError: ${dbError}`);
                    }
                  }}
                  title={
                    syncQueueSize > 0
                      ? `${syncQueueSize} unsynced changes cached locally.`
                      : (dbError ? `Sync Error: ${dbError}` : `Sync Status: ${realtimeStatus}`)
                  }
                >
                  <span className={cn(
                    "w-1.5 h-1.5 rounded-full shrink-0",
                    realtimeStatus === 'connected' && "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]",
                    realtimeStatus === 'connecting' && "bg-amber-400",
                    (realtimeStatus === 'disconnected' || realtimeStatus === 'error') && "bg-rose-400 shadow-[0_0_8px_rgba(248,113,113,0.5)]"
                  )} />
                  <span className="hidden lg:inline text-[9px]">
                    {realtimeStatus === 'connected' && 'Live'}
                    {realtimeStatus === 'connecting' && 'Connecting'}
                    {(realtimeStatus === 'disconnected' || realtimeStatus === 'error') && (
                      syncQueueSize > 0 ? `${syncQueueSize} Pending` : 'Offline'
                    )}
                  </span>
                </div>

                <button
                  onClick={handleSyncDatabase}
                  disabled={isSyncing}
                  className="p-1.5 text-[#ffd133] hover:bg-white/10 rounded-full transition-all relative active:scale-95"
                  title="Force Sync Database"
                >
                  <RefreshCw className={cn("w-3.5 h-3.5", isSyncing && "animate-spin")} />
                </button>
              </div>
            )}

            {/* Collapsible search field in header */}
            {isSearchOpen ? (
              <div className="relative flex items-center bg-white/10 border border-white/20 rounded-full px-2.5 py-1 animate-in fade-in zoom-in-95 duration-150">
                <Search className="w-3.5 h-3.5 text-[#ffd133] mr-1.5" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search..."
                  value={globalSearchQuery}
                  onChange={(e) => setGlobalSearchQuery(e.target.value)}
                  onBlur={() => { if (!globalSearchQuery) setIsSearchOpen(false); }}
                  className="bg-transparent text-white text-xs outline-none w-36 placeholder:text-white/40 font-semibold"
                />
                {globalSearchQuery && (
                  <button
                    onClick={() => setGlobalSearchQuery('')}
                    className="p-0.5 hover:bg-white/10 rounded-md text-white/60 hover:text-white transition-all ml-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}

                {globalSearchQuery && searchResults && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setGlobalSearchQuery('')} />
                    <div className="absolute right-0 mt-8 w-80 bg-white border border-slate-100 rounded-xl shadow-xl z-50 p-2 py-3 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150 max-h-96 overflow-y-auto text-slate-900">
                      {!searchResults.hasResults ? (
                        <div className="px-3 py-4 text-center text-xs font-semibold text-slate-400">
                          No results found for "{globalSearchQuery}"
                        </div>
                      ) : (
                        <>
                          {searchResults.clients.length > 0 && (
                            <div className="space-y-1">
                              <div className="px-3 pb-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                                Clients
                              </div>
                              {searchResults.clients.map(c => (
                                <button
                                  key={c.id}
                                  onClick={() => {
                                    handleSelectTab('clients');
                                    setGlobalSearchQuery('');
                                    setIsSearchOpen(false);
                                  }}
                                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-50 text-left text-xs text-slate-700 transition-all"
                                >
                                  <div className="font-semibold">{c.name}</div>
                                  <div className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">{c.type}</div>
                                </button>
                              ))}
                            </div>
                          )}
                          {searchResults.tasks.length > 0 && (
                            <div className="space-y-1">
                              <div className="px-3 pb-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                                Tasks
                              </div>
                              {searchResults.tasks.map(t => (
                                <button
                                  key={t.id}
                                  onClick={() => {
                                    setActiveTab('tasks');
                                    setSelectedTaskId(t.id);
                                    setGlobalSearchQuery('');
                                    setIsSearchOpen(false);
                                  }}
                                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-50 text-left text-xs text-slate-700 transition-all"
                                >
                                  <div className="font-semibold truncate max-w-[140px]">{t.title}</div>
                                  <div className="text-[10px] text-slate-400 font-bold">{t.status}</div>
                                </button>
                              ))}
                            </div>
                          )}
                          {searchResults.invoices.length > 0 && (
                            <div className="space-y-1">
                              <div className="px-3 pb-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                                Invoices
                              </div>
                              {searchResults.invoices.map(i => (
                                <button
                                  key={i.id}
                                  onClick={() => {
                                    handleSelectTab('billing');
                                    setGlobalSearchQuery('');
                                    setIsSearchOpen(false);
                                  }}
                                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-55 text-left text-xs text-slate-700 transition-all"
                                >
                                  <div className="font-semibold">{i.invoiceNumber}</div>
                                  <div className="text-[10px] text-slate-400 font-bold">₹{i.amount}</div>
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                onClick={() => setIsSearchOpen(true)}
                className="p-2 text-[#ffd133] hover:bg-white/10 rounded-full transition-all relative active:scale-95"
                title="Search"
              >
                <Search className="w-4.5 h-4.5" />
              </button>
            )}

            {/* Calendar */}
            <button
              onClick={() => {
                setIsCalendarOpen(!isCalendarOpen);
                setIsNotificationsOpen(false);
              }}
              className={cn(
                "p-2 text-[#ffd133] hover:bg-white/10 rounded-full transition-all relative active:scale-95",
                isCalendarOpen ? "bg-white/20 text-[#ffd133] ring-1 ring-white/10" : ""
              )}
              title="Calendar Tasks View"
            >
              <Calendar className="w-4.5 h-4.5" />
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setIsNotificationsOpen(!isNotificationsOpen);
                  setIsCalendarOpen(false);
                }}
                className={cn(
                  "p-2 text-[#ffd133] hover:bg-white/10 rounded-full transition-all relative active:scale-95",
                  isNotificationsOpen ? "bg-white/20 text-[#ffd133] ring-1 ring-white/10" : ""
                )}
                title="Notifications"
              >
                <Bell className="w-4.5 h-4.5" />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 w-3.5 h-3.5 bg-rose-500 text-[8px] font-extrabold text-white rounded-full flex items-center justify-center animate-in zoom-in-50 duration-200">
                    {notifications.length}
                  </span>
                )}
              </button>
            </div>

            {/* Mobile Runner App Pairing Button */}
            <button
              onClick={() => setShowDesktopPairingModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-[#ffd133] border border-white/15 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-xs"
              title="Pair Mobile Runner App with 60-Second Dynamic OTP"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden xl:inline">Mobile Pair</span>
            </button>

            {/* Quick settings shortcut button */}
            <button
              onClick={() => {
                handleSelectTab('settings');
                setIsNotificationsOpen(false);
                setIsCalendarOpen(false);
              }}
              className={cn(
                "p-2 text-[#ffd133] hover:bg-white/10 rounded-full transition-all relative active:scale-95",
                activeTab === 'settings' ? "bg-white/20 text-[#ffd133] ring-1 ring-white/10" : ""
              )}
              title="System Settings"
            >
              <Settings className="w-4.5 h-4.5" />
            </button>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="flex items-center gap-2 hover:bg-white/10 p-1.5 rounded-xl transition-all cursor-pointer select-none text-left"
              >
                <div className="w-8 h-8 rounded-lg overflow-hidden bg-white/10 flex items-center justify-center border border-white/10 shadow-inner">
                  <img src={getProfilePhoto(user)} alt={user.name} className="w-full h-full object-cover" />
                </div>
                <ChevronDown className={cn("w-3 h-3 text-[#ffd133] transition-transform duration-200", isProfileDropdownOpen ? "rotate-180" : "")} />
              </button>

              {isProfileDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsProfileDropdownOpen(false)} />
                  <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-100 rounded-xl shadow-xl z-50 p-2 py-3 space-y-2 animate-in fade-in slide-in-from-top-2 duration-150 text-slate-900">
                    <div className="px-3 pb-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 leading-tight">{user.name}</p>
                      <p className="text-[10px] font-semibold text-slate-400 uppercase mt-0.5 tracking-wider">{user.role}</p>
                      <p className="text-[9px] font-mono text-slate-400 mt-1 select-all">{user.email || user.username}</p>
                    </div>

                    <div className="space-y-0.5">
                      <button
                        onClick={() => {
                          setProfileSettingsData({ name: user.name, password: user.password || '', photoURL: user.photoURL || '' });
                          setShowProfileSettingsModal(true);
                          setIsProfileDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all"
                      >
                        <Settings className="w-4 h-4 text-slate-400" />
                        <span>Profile Settings</span>
                      </button>

                      {isSuperAdminUser && (
                        <button
                          onClick={() => {
                            setShowSuperAdminPortal(true);
                            setIsProfileDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-bold text-[#215893] hover:bg-blue-50 transition-all"
                        >
                          <ShieldAlert className="w-4 h-4 text-[#215893]" />
                          <span>Super Admin</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          handleLogout();
                          setIsProfileDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-bold text-rose-600 hover:bg-rose-50 transition-all"
                      >
                        <LogOut className="w-4 h-4 text-rose-400" />
                        <span>Log Out</span>
                      </button>
                    </div>

                    <div className="border-t border-slate-100 pt-2 px-3 pb-1">
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Quick Switch Profile</p>
                    </div>

                    <div className="max-h-48 overflow-y-auto px-1 space-y-0.5">
                      {(() => {
                        const savedAdminRaw = localStorage.getItem('admin-user-profile');
                        let customMockUsers = [...mockUsers];
                        if (savedAdminRaw) {
                          try {
                            const savedAdmin = JSON.parse(savedAdminRaw);
                            customMockUsers = customMockUsers.map(u => u.id === savedAdmin.id ? savedAdmin : u);
                          } catch (e) {
                            console.error("Error parsing saved admin profile:", e);
                          }
                        }
                        const switchableUsers = [...customMockUsers, ...staffList];
                        return switchableUsers.map((u) => {
                          const isCurrent = u.id === user.id;
                          return (
                            <button
                              key={u.id}
                              onClick={() => {
                                handleQuickSwitchUser(u);
                                setIsProfileDropdownOpen(false);
                              }}
                              className={cn(
                                "w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left text-xs transition-all hover:bg-[#215893]/5",
                                isCurrent ? "bg-[#215893]/5 text-[#215893] font-bold" : "text-slate-600 font-semibold"
                              )}
                            >
                              <div className="w-6 h-6 rounded-md overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
                                <img src={getProfilePhoto(u)} alt={u.name} className="w-full h-full object-cover" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="truncate leading-tight">{u.name}</p>
                                <p className="text-[8px] text-slate-400 font-medium uppercase tracking-wider leading-none mt-0.5">{u.role}</p>
                              </div>
                              {isCurrent && <Check className="w-3.5 h-3.5 text-[#215893] stroke-[3px] flex-shrink-0" />}
                            </button>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Window Controls (Electron Only) */}
            {window.electronAPI && (
              <div className="flex items-center gap-1 border-l border-white/20 pl-2">
                <button
                  onClick={() => window.electronAPI?.minimize()}
                  className="p-1 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-all"
                  title="Minimize"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => window.electronAPI?.maximize()}
                  className="p-1 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-all"
                  title="Maximize"
                >
                  <Square className="w-3 h-3" />
                </button>
                <button
                  onClick={() => window.electronAPI?.close()}
                  className="p-1 text-white/70 hover:bg-rose-600 hover:text-white rounded-lg transition-all"
                  title="Exit"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </header>
      )}

      <div className={cn("flex flex-col min-w-0 overflow-hidden", layoutMode === 'classic' ? "flex-1" : "flex-1 h-[calc(100vh-64px)]")}>
        {/* Top Header */}
        {layoutMode === 'classic' && (
          <header
            className="h-16 bg-[#ebebf0] border-b-2 border-[#215893] flex items-center justify-between px-8 shrink-0 sticky top-0 z-30 select-none"
            style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
          >
            <div className="flex items-center gap-4" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 -ml-2 text-slate-500 hover:bg-slate-200/50 rounded-lg lg:hidden"
              >
                <Menu className="w-6 h-6" />
              </button>

              {/* Company Dropdown Selection */}
              <div className="relative">
                <button
                  onClick={() => setIsCompanyDropdownOpen(!isCompanyDropdownOpen)}
                  className="h-10 flex items-center gap-1.5 px-3 rounded-xl hover:bg-slate-200/50 transition-all font-display font-bold text-lg text-[#215893]"
                >
                  <span>{activeCompany?.name}</span>
                  <ChevronDown className={cn("w-4 h-4 transition-transform duration-200", isCompanyDropdownOpen ? "rotate-180" : "")} />
                </button>

                {isCompanyDropdownOpen && (
                  <>
                    {/* Dropdown overlay/backdrop */}
                    <div className="fixed inset-0 z-40" onClick={() => setIsCompanyDropdownOpen(false)} />

                    <div className="absolute left-0 mt-2 w-56 bg-white border border-slate-100 rounded-xl shadow-xl z-50 p-2 py-3 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150">
                      <div className="px-3 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50 mb-1">
                        My Company
                      </div>

                      {companies.map((company) => {
                        const isActive = company.id === activeCompanyId;
                        return (
                          <button
                            key={company.id}
                            onClick={() => {
                              handleSwitchCompany(company.id);
                              setIsCompanyDropdownOpen(false);
                            }}
                            className={cn(
                              "w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-sm font-semibold transition-all hover:bg-slate-50",
                              isActive ? "text-[#215893] bg-[#215893]/5 font-bold" : "text-slate-600"
                            )}
                          >
                            <span>{company.name}</span>
                            {isActive && <div className="w-1.5 h-1.5 rounded-full bg-[#215893]" />}
                          </button>
                        );
                      })}

                      <div className="border-t border-slate-100 my-1 pt-1" />

                      {user?.role?.toLowerCase() === 'admin' && (
                        <>
                          <div className="border-t border-slate-100 my-1 pt-1" />
                          <button
                            onClick={() => {
                              handleSelectTab('company-management');
                              setIsCompanyDropdownOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-all"
                          >
                            <Settings className="w-4 h-4 text-slate-400" />
                            <span>Manage Companies</span>
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Database Status Indicator & Sync Button */}
              <div className="flex items-center gap-2 select-none" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
                {/* Status Dot / Pill */}
                <div
                  className={cn(
                    "h-7 flex items-center gap-1.5 px-2.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border transition-all duration-300 cursor-pointer",
                    realtimeStatus === 'connected' && "bg-emerald-50 text-emerald-700 border-emerald-100",
                    realtimeStatus === 'connecting' && "bg-amber-50 text-amber-700 border-amber-100 animate-pulse",
                    (realtimeStatus === 'disconnected' || realtimeStatus === 'error' || !isSupabaseInitialized()) && "bg-rose-50 text-rose-700 border-rose-100"
                  )}
                  onClick={() => {
                    setFirebaseConfigOpen(true);
                  }}
                  title={
                    syncQueueSize > 0
                      ? `${syncQueueSize} unsynced changes cached locally.`
                      : (dbError ? `Sync Error: ${dbError}. Click to configure D1 database.` : (realtimeStatus === 'connected' ? 'Connected to Cloudflare D1 database.' : 'Database offline. Click to configure credentials.'))
                  }
                >
                  <span className={cn(
                    "w-1.5 h-1.5 rounded-full shrink-0",
                    realtimeStatus === 'connected' && "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]",
                    realtimeStatus === 'connecting' && "bg-amber-500",
                    (realtimeStatus === 'disconnected' || realtimeStatus === 'error' || !isSupabaseInitialized()) && "bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
                  )} />
                  <span className="hidden sm:inline text-[9px]">
                    {realtimeStatus === 'connected' && 'Live'}
                    {realtimeStatus === 'connecting' && 'Connecting'}
                    {(realtimeStatus === 'disconnected' || realtimeStatus === 'error' || !isSupabaseInitialized()) && (
                      syncQueueSize > 0 ? `${syncQueueSize} Pending` : 'Offline'
                    )}
                  </span>
                </div>

                <button
                  onClick={handleSyncDatabase}
                  disabled={isSyncing}
                  className={cn(
                    "w-9 h-9 flex items-center justify-center text-slate-500 hover:text-[#215893] hover:bg-slate-200/50 rounded-xl transition-all relative active:scale-95 border border-transparent",
                    isSyncing && "text-[#215893] bg-[#215893]/5 border-slate-100"
                  )}
                  title="Force Sync Database"
                >
                  <RefreshCw className={cn("w-4 h-4", isSyncing && "animate-spin")} />
                </button>
              </div>
            </div>

            {/* Global Search Bar */}
            <div className="hidden md:block relative w-80 lg:w-96" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
              <div className="relative flex items-center group">
                <Search className="absolute left-3.5 w-4 h-4 text-slate-400 group-focus-within:text-[#215893] transition-colors" />
                <input
                  type="text"
                  placeholder="Search clients, tasks, invoices..."
                  value={globalSearchQuery}
                  onChange={(e) => setGlobalSearchQuery(e.target.value)}
                  className="w-full h-10 pl-10 pr-8 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold placeholder:text-slate-300 text-slate-900"
                />
                {globalSearchQuery && (
                  <button
                    onClick={() => setGlobalSearchQuery('')}
                    className="absolute right-3 p-0.5 hover:bg-slate-100 rounded-md text-slate-400 hover:text-slate-600 transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {globalSearchQuery && searchResults && (
                <>
                  {/* Backdrop to close search dropdown */}
                  <div className="fixed inset-0 z-40" onClick={() => setGlobalSearchQuery('')} />

                  <div className="absolute left-0 right-0 mt-2 bg-white border border-slate-100 rounded-xl shadow-xl z-50 p-2 py-3 space-y-3 animate-in fade-in slide-in-from-top-2 duration-150 max-h-96 overflow-y-auto">
                    {!searchResults.hasResults ? (
                      <div className="px-3 py-4 text-center text-xs font-semibold text-slate-400">
                        No results found for "{globalSearchQuery}"
                      </div>
                    ) : (
                      <>
                        {searchResults.clients.length > 0 && (
                          <div className="space-y-1">
                            <div className="px-3 pb-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                              Clients
                            </div>
                            {searchResults.clients.map(c => (
                              <button
                                key={c.id}
                                onClick={() => {
                                  handleSelectTab('clients');
                                  setGlobalSearchQuery('');
                                }}
                                className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-50 text-left text-xs text-slate-700 transition-all"
                              >
                                <div className="font-semibold">{c.name}</div>
                                <div className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">{c.type}</div>
                              </button>
                            ))}
                          </div>
                        )}

                        {searchResults.tasks.length > 0 && (
                          <div className="space-y-1">
                            <div className="px-3 pb-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                              Tasks
                            </div>
                            {searchResults.tasks.map(t => (
                              <button
                                key={t.id}
                                onClick={() => {
                                  setActiveTab('tasks');
                                  setSelectedTaskId(t.id);
                                  setGlobalSearchQuery('');
                                }}
                                className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-50 text-left text-xs text-slate-700 transition-all"
                              >
                                <div className="font-semibold truncate max-w-[200px]">{t.title}</div>
                                <div className="text-[10px] text-slate-400 font-bold">{t.status}</div>
                              </button>
                            ))}
                          </div>
                        )}

                        {searchResults.invoices.length > 0 && (
                          <div className="space-y-1">
                            <div className="px-3 pb-1 text-[9px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                              Invoices
                            </div>
                            {searchResults.invoices.map(i => (
                              <button
                                key={i.id}
                                onClick={() => {
                                  handleSelectTab('billing');
                                  setGlobalSearchQuery('');
                                }}
                                className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-slate-50 text-left text-xs text-slate-700 transition-all"
                              >
                                <div className="font-semibold">{i.invoiceNumber}</div>
                                <div className="text-[10px] text-slate-400 font-bold">₹{i.amount}</div>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-3.5" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
              {/* Calendar & Notifications Controls */}
              <div className="flex items-center gap-1.5">
                {/* Calendar Button */}
                <button
                  onClick={() => {
                    setIsCalendarOpen(!isCalendarOpen);
                    setIsNotificationsOpen(false);
                  }}
                  className={cn(
                    "w-9 h-9 flex items-center justify-center text-slate-500 hover:text-[#215893] hover:bg-slate-200/50 rounded-xl transition-all relative active:scale-95",
                    isCalendarOpen ? "text-[#215893] bg-[#215893]/5" : ""
                  )}
                  title="Calendar Tasks View"
                >
                  <Calendar className="w-4.5 h-4.5" />
                </button>

                {/* Notifications Button */}
                <div className="relative">
                  <button
                    onClick={() => {
                      setIsNotificationsOpen(!isNotificationsOpen);
                      setIsCalendarOpen(false);
                    }}
                    className={cn(
                      "w-9 h-9 flex items-center justify-center text-slate-500 hover:text-[#215893] hover:bg-slate-200/50 rounded-xl transition-all relative active:scale-95",
                      isNotificationsOpen ? "text-[#215893] bg-[#215893]/5" : ""
                    )}
                    title="Notifications"
                  >
                    <Bell className="w-4.5 h-4.5" />
                    {notifications.length > 0 && (
                      <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-rose-500 text-[9px] font-extrabold text-white rounded-full flex items-center justify-center animate-in zoom-in-50 duration-200">
                        {notifications.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Divider */}
              <div className="w-[1px] h-6 bg-slate-300/80 shrink-0 self-center" />

              {/* Interactive Profile Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                  className="h-10 flex items-center gap-2.5 hover:bg-slate-200/50 px-2.5 rounded-xl transition-all cursor-pointer select-none text-left"
                >
                  <div className="text-right hidden sm:block">
                    <p className="text-[11px] font-bold text-slate-900 font-display leading-tight">{user.name}</p>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      <div className="w-1 h-1 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                      <p className="text-[8px] font-extrabold text-[#215893] uppercase tracking-wider leading-none truncate max-w-[80px]">{user.role}</p>
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center border border-slate-200/60 shadow-sm shrink-0">
                    <img src={getProfilePhoto(user)} alt={user.name} className="w-full h-full object-cover" />
                  </div>
                  <ChevronDown className={cn("w-3.5 h-3.5 text-slate-400 transition-transform duration-200", isProfileDropdownOpen ? "rotate-180" : "")} />
                </button>

                {isProfileDropdownOpen && (
                  <>
                    {/* Backdrop */}
                    <div className="fixed inset-0 z-40" onClick={() => setIsProfileDropdownOpen(false)} />

                    {/* Dropdown Container */}
                    <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-100 rounded-xl shadow-xl z-50 p-2 py-3 space-y-2 animate-in fade-in slide-in-from-top-2 duration-150">
                      {/* User info */}
                      <div className="px-3 pb-2 border-b border-slate-100">
                        <p className="text-xs font-bold text-slate-900 leading-tight">{user.name}</p>
                        <p className="text-[10px] font-semibold text-slate-400 uppercase mt-0.5 tracking-wider">{user.role}</p>
                      </div>

                      {/* Menu items */}
                      <div className="space-y-0.5">
                        <button
                          onClick={() => {
                            setProfileSettingsData({ name: user.name, password: user.password || '', photoURL: user.photoURL || '' });
                            setShowProfileSettingsModal(true);
                            setIsProfileDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all"
                        >
                          <Settings className="w-4 h-4 text-slate-400" />
                          <span>Profile Settings</span>
                        </button>

                        <button
                          onClick={() => {
                            handleLogout();
                            setIsProfileDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-bold text-rose-600 hover:bg-rose-50 transition-all"
                        >
                          <LogOut className="w-4 h-4 text-rose-400" />
                          <span>Log Out</span>
                        </button>
                      </div>

                      {/* Quick Switch Title */}
                      <div className="border-t border-slate-100 pt-2 px-3 pb-1">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Quick Switch Profile</p>
                      </div>

                      {/* Users list for quick switch */}
                      <div className="max-h-48 overflow-y-auto px-1 space-y-0.5">
                        {(() => {
                          const savedAdminRaw = localStorage.getItem('admin-user-profile');
                          let customMockUsers = [...mockUsers];
                          if (savedAdminRaw) {
                            try {
                              const savedAdmin = JSON.parse(savedAdminRaw);
                              customMockUsers = customMockUsers.map(u => u.id === savedAdmin.id ? savedAdmin : u);
                            } catch (e) {
                              console.error("Error parsing saved admin profile:", e);
                            }
                          }
                          const switchableUsers = [...customMockUsers, ...staffList];
                          return switchableUsers.map((u) => {
                            const isCurrent = u.id === user.id;
                            return (
                              <button
                                key={u.id}
                                onClick={() => {
                                  handleQuickSwitchUser(u);
                                  setIsProfileDropdownOpen(false);
                                }}
                                className={cn(
                                  "w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-left text-xs transition-all hover:bg-slate-50",
                                  isCurrent ? "bg-[#215893]/5 text-[#215893] font-bold" : "text-slate-600 font-semibold"
                                )}
                              >
                                <div className="w-6 h-6 rounded-md overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-200">
                                  <img src={getProfilePhoto(u)} alt={u.name} className="w-full h-full object-cover" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="truncate leading-tight">{u.name}</p>
                                  <p className="text-[8px] text-slate-400 font-medium uppercase tracking-wider leading-none mt-0.5">{u.role}</p>
                                </div>
                                {isCurrent && <Check className="w-3.5 h-3.5 text-[#215893] stroke-[3px] flex-shrink-0" />}
                              </button>
                            );
                          });
                        })()}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Window Controls (Electron Only) */}
              {window.electronAPI && (
                <>
                  <div className="w-[1px] h-6 bg-slate-300/80 shrink-0 self-center" />
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => window.electronAPI?.minimize()}
                      className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 rounded-lg transition-all"
                      title="Minimize"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => window.electronAPI?.maximize()}
                      className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 rounded-lg transition-all"
                      title="Maximize"
                    >
                      <Square className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => window.electronAPI?.close()}
                      className="w-8 h-8 flex items-center justify-center text-slate-400 hover:bg-rose-600 hover:text-white rounded-lg transition-all"
                      title="Exit"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </header>
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto outline-none bg-[#ebebf0]">
          <div className="p-10 max-w-[1400px] mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab + (selectedTaskId ? `-${selectedTaskId}` : '')}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                {renderContent()}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Calendar Drawer Overlay */}
      {isCalendarOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          {/* Clickable backdrop */}
          <div className="fixed inset-0" onClick={() => setIsCalendarOpen(false)} />

          {/* Drawer container: slides in from right */}
          <div className={cn(
            "bg-white border-l border-slate-100 w-full h-full relative z-10 flex flex-col shadow-2xl animate-slide-in-right transition-all duration-300",
            calendarDrawerTab === 'compliance' ? "max-w-[720px]" : "max-w-[460px]"
          )}>
            {/* Header */}
            <div className="p-4 border-b border-slate-100 flex flex-col gap-3 bg-white shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-950 font-display">
                    {calendarDrawerTab === 'compliance'
                      ? "Tax Compliance & Penalties"
                      : currentCalDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </h3>
                  <p className="text-[9px] font-extrabold text-[#215893] uppercase tracking-widest mt-0.5">
                    {calendarDrawerTab === 'compliance'
                      ? "Statutory Deadlines & Penalty Calculator"
                      : "Tasks Schedule Board"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {calendarDrawerTab === 'tasks' && (
                    <>
                      <button
                        onClick={() => {
                          setCurrentCalDate(new Date(currentCalDate.getFullYear(), currentCalDate.getMonth() - 1, 1));
                        }}
                        className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all active:scale-90"
                        title="Previous Month"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setCurrentCalDate(new Date());
                        }}
                        className="px-2 py-1 text-[9px] font-bold text-[#215893] bg-[#215893]/5 hover:bg-[#215893]/10 rounded-lg transition-all uppercase tracking-wider active:scale-95"
                      >
                        Today
                      </button>
                      <button
                        onClick={() => {
                          setCurrentCalDate(new Date(currentCalDate.getFullYear(), currentCalDate.getMonth() + 1, 1));
                        }}
                        className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-all active:scale-90"
                        title="Next Month"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <div className="w-px h-5 bg-slate-200 mx-1" />
                    </>
                  )}
                  <button
                    onClick={() => setIsCalendarOpen(false)}
                    className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 transition-all"
                    title="Close Calendar"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              {/* Sub-tab toggle */}
              <div className="flex items-center p-1 bg-slate-100 rounded-xl">
                <button
                  onClick={() => setCalendarDrawerTab('tasks')}
                  className={cn(
                    "flex-1 py-1.5 text-xs font-bold rounded-lg transition-all text-center",
                    calendarDrawerTab === 'tasks'
                      ? "bg-white text-[#215893] shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  Tasks Schedule
                </button>
                <button
                  onClick={() => setCalendarDrawerTab('compliance')}
                  className={cn(
                    "flex-1 py-1.5 text-xs font-bold rounded-lg transition-all text-center flex items-center justify-center gap-1.5",
                    calendarDrawerTab === 'compliance'
                      ? "bg-white text-[#215893] shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  <Calendar className="w-3.5 h-3.5 text-[#215893]" />
                  Tax & Penalties
                </button>
              </div>
            </div>

            {/* Content: Switch between Task Schedule Grid and ComplianceCalendar */}
            {calendarDrawerTab === 'compliance' ? (
              <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
                <ComplianceCalendar
                  tasks={tasks}
                  clients={clients}
                  activeCompanyId={activeCompanyId}
                  companyName={activeCompany?.name || 'RMK SRS & ASSOCIATES'}
                />
              </div>
            ) : (
            <div className="flex-1 overflow-y-auto scrollbar-thin">
              {/* Calendar Grid Section */}
              <div className="px-5 pt-4 shrink-0">
                {/* Day names */}
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-2">
                  <span>Sun</span>
                  <span>Mon</span>
                  <span>Tue</span>
                  <span>Wed</span>
                  <span>Thu</span>
                  <span>Fri</span>
                  <span>Sat</span>
                </div>

                {/* Days grid */}
                <div className="grid grid-cols-7 gap-1">
                  {calendarDays.map((day, idx) => {
                    const dayTasks = getTasksForDay(day.dateStr);
                    const isSelected = selectedCalDay === day.dateStr;

                    return (
                      <button
                        key={day.dateStr + '-' + idx}
                        onClick={() => setSelectedCalDay(day.dateStr)}
                        className={cn(
                          "flex flex-col items-center justify-between p-1 h-16 rounded-xl transition-all relative border outline-none active:scale-95 overflow-hidden",
                          day.isCurrentMonth
                            ? "text-slate-700 bg-white hover:bg-slate-50/50 border-slate-100 hover:border-slate-200"
                            : "text-slate-300 bg-slate-50/30 border-transparent",
                          isSelected
                            ? "border-[#215893] bg-[#215893]/5 font-bold text-[#215893] ring-1 ring-[#215893]/20"
                            : "",
                          day.isToday && !isSelected
                            ? "ring-2 ring-indigo-500/10 text-indigo-600 font-bold border-indigo-200"
                            : ""
                        )}
                      >
                        <span className={cn(
                          "text-[10px] leading-none rounded-md w-4 h-4 flex items-center justify-center shrink-0 font-bold",
                          day.isToday && "bg-indigo-50 text-indigo-600 font-bold"
                        )}>
                          {day.dayNum}
                        </span>

                        {/* Event tag below the date */}
                        <div className="w-full flex justify-center overflow-hidden leading-none select-none">
                          {(() => {
                            if (!day.dayNum) return null;
                            const monthNum = currentCalDate.getMonth();

                            // Check for statutory deadlines first
                            const deadlines: string[] = [];
                            if (day.dayNum === 7) deadlines.push('TDS');
                            if (day.dayNum === 11) deadlines.push('GSTR-1');
                            if (day.dayNum === 20) deadlines.push('GSTR-3B');
                            const quarterlyMonthsList = [4, 6, 9, 0];
                            if (day.dayNum === 31 && quarterlyMonthsList.includes(monthNum)) {
                              deadlines.push('TDS Qtr');
                            }

                            if (deadlines.length > 0) {
                              return (
                                <span className="text-[7px] font-black bg-rose-50 text-rose-600 px-0.5 py-0.5 rounded border border-rose-100 scale-90 origin-center truncate max-w-full leading-none">
                                  {deadlines[0]}
                                </span>
                              );
                            }

                            // If no statutory deadlines, render active task count
                            if (dayTasks.length > 0) {
                              return (
                                <span className="text-[7px] font-black bg-blue-50 text-blue-600 px-0.5 py-0.5 rounded border border-blue-100 scale-90 origin-center truncate max-w-full leading-none">
                                  {dayTasks.length} {dayTasks.length === 1 ? 'Task' : 'Tasks'}
                                </span>
                              );
                            }

                            return null;
                          })()}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Day Tasks Section */}
              <div className="border-t border-slate-100 bg-slate-50/50 mt-4 p-5 flex flex-col shrink-0 pb-10">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 shrink-0">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Day Schedule
                    </h4>
                    <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                      {formattedSelectedDate}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold bg-[#215893]/10 text-[#215893] px-2 py-0.5 rounded-full">
                    {selectedDayTasks.length} {selectedDayTasks.length === 1 ? 'Task' : 'Tasks'}
                  </span>
                </div>

                {/* Tasks List */}
                {selectedDayTasks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center p-6 text-slate-400">
                    <div className="w-10 h-10 rounded-full bg-white border border-slate-100 flex items-center justify-center mb-2 shadow-inner">
                      <Calendar className="w-5 h-5 text-slate-300" />
                    </div>
                    <p className="text-xs font-semibold text-slate-500">No tasks due on this day</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Enjoy your schedule!</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 mt-2">
                    {selectedDayTasks.map(t => {
                      const clientName = clients.find(c => c.id === t.clientId)?.name || 'Unknown Client';
                      return (
                        <button
                          key={t.id}
                          onClick={() => {
                            handleSelectTab('tasks');
                            setSelectedTaskId(t.id);
                            setIsCalendarOpen(false);
                          }}
                          className="w-full text-left p-3 bg-white border border-slate-100 hover:border-[#215893]/35 rounded-xl shadow-sm hover:shadow transition-all active:scale-98 group flex flex-col gap-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={cn(
                              "text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded",
                              t.type === 'GST' ? 'bg-blue-50 text-blue-600' :
                                t.type === 'Tax' ? 'bg-amber-50 text-amber-600' :
                                  t.type === 'Statutory' ? 'bg-indigo-50 text-indigo-600' : 'bg-slate-50 text-slate-600'
                            )}>
                              {t.type}
                            </span>
                            <span className={cn(
                              "text-[8px] font-bold px-1.5 py-0.5 rounded",
                              t.priority === 'Critical' ? 'bg-rose-50 text-rose-600 font-bold' :
                                t.priority === 'High' ? 'bg-orange-50 text-orange-600' :
                                  t.priority === 'Medium' ? 'bg-amber-50 text-amber-600' : 'bg-slate-50 text-slate-500'
                            )}>
                              {t.priority}
                            </span>
                          </div>

                          <div>
                            <h4 className="text-[11px] font-bold text-slate-800 group-hover:text-[#215893] transition-colors line-clamp-1 leading-snug">
                              {t.title}
                            </h4>
                            <p className="text-[9px] text-slate-400 font-semibold mt-0.5">
                              Client: {clientName}
                            </p>
                          </div>

                          <div className="flex items-center justify-between border-t border-slate-50 pt-1.5 mt-0.5">
                            <span className="text-[8px] text-slate-400 font-bold uppercase tracking-widest">
                              Status: {t.status}
                            </span>
                            <span className="text-[8px] text-[#215893] font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                              View Details <ArrowRight className="w-2.5 h-2.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            )}
          </div>
        </div>
      )}

      {/* Notification Drawer Overlay */}
      {isNotificationsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          {/* Clickable backdrop */}
          <div className="fixed inset-0" onClick={() => setIsNotificationsOpen(false)} />

          {/* Drawer container: slides in from right */}
          <div className="bg-white border-l border-slate-100 w-full max-w-[440px] h-full relative z-10 flex flex-col shadow-2xl animate-slide-in-right">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-slate-950 font-display">
                  Notifications
                </h3>
                <p className="text-[9px] font-extrabold text-[#215893] uppercase tracking-widest mt-0.5">
                  Recent Alerts & Actions
                </p>
              </div>
              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <>
                    <button
                      onClick={handleClearAllNotifications}
                      className="text-[10px] font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50 px-2.5 py-1.5 rounded-lg transition-all cursor-pointer"
                    >
                      Clear All
                    </button>
                    <span className="px-2 py-0.5 bg-rose-50 text-rose-600 rounded-full text-[9px] font-bold uppercase tracking-wider font-sans">
                      {notifications.length}
                    </span>
                  </>
                )}
                <div className="w-px h-5 bg-slate-200 mx-1" />
                <button
                  onClick={() => setIsNotificationsOpen(false)}
                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 transition-all cursor-pointer"
                  title="Close Notifications"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>

            {/* Content area: Scrollable notifications list */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/30">
              {notifications.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
                  <div className="w-10 h-10 rounded-full bg-white border border-slate-100 flex items-center justify-center mb-2 shadow-inner">
                    <Bell className="w-5 h-5 text-slate-300" />
                  </div>
                  <p className="text-xs font-semibold text-slate-500">No notifications at this time</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">You're all caught up!</p>
                </div>
              ) : (
                notifications.map(item => (
                  <div
                    key={item.id}
                    className="w-full relative p-4 bg-white border border-slate-100 hover:border-[#215893]/35 rounded-xl shadow-sm hover:shadow transition-all group flex gap-3 text-xs leading-normal items-start"
                  >
                    <div
                      onClick={() => handleNotificationClick(item.taskId, item.id)}
                      className="flex-1 flex gap-3 items-start cursor-pointer"
                    >
                      <span className={cn(
                        "w-2 h-2 rounded-full mt-1.5 shrink-0",
                        item.type === 'overdue' ? 'bg-rose-500' :
                          item.type === 'verification' ? 'bg-blue-500' :
                            item.type === 'assignment' ? 'bg-violet-500' :
                              item.type === 'mention' ? 'bg-indigo-500 animate-pulse' :
                                item.type === 'finished' ? 'bg-emerald-500' :
                                  'bg-amber-500 animate-pulse'
                      )} />
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-extrabold text-slate-800 group-hover:text-[#215893] transition-colors">{item.title}</p>
                          <span className={cn(
                            "text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded shrink-0 font-sans",
                            item.type === 'overdue' ? 'bg-rose-50 text-rose-600' :
                              item.type === 'verification' ? 'bg-blue-50 text-blue-600' :
                                item.type === 'assignment' ? 'bg-violet-50 text-violet-600' :
                                  item.type === 'mention' ? 'bg-indigo-50 text-indigo-600' :
                                    item.type === 'finished' ? 'bg-emerald-50 text-emerald-600' :
                                      'bg-amber-50 text-amber-600'
                          )}>
                            {item.type}
                          </span>
                        </div>
                        <p className="text-slate-500 font-semibold leading-tight text-[11px]">{item.description}</p>

                        <div className="flex items-center justify-between border-t border-slate-50 pt-2 mt-1.5">
                          <span className="text-[8px] text-slate-300 font-bold uppercase tracking-widest font-mono">{item.timestamp}</span>
                          <span className="text-[8px] text-[#215893] font-bold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                            View Task <ArrowRight className="w-2.5 h-2.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                    {/* Individual Clear Button */}
                    <button
                      onClick={(e) => handleClearNotification(item.id, e)}
                      className="p-1 hover:bg-slate-100 rounded-lg text-slate-300 hover:text-rose-600 transition-all ml-1 shrink-0 active:scale-90 cursor-pointer"
                      title="Clear Notification"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Profile Settings Modal */}
      {showProfileSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm animate-fade-in p-4">
          <div className="fixed inset-0" onClick={() => setShowProfileSettingsModal(false)} />

          <div className="relative bg-white rounded-xl shadow-2xl border border-slate-100 p-6 w-full max-w-md space-y-5 animate-in zoom-in-95 duration-200 z-10">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-950 font-display">Profile Settings</h3>
                <p className="text-[9px] font-extrabold text-[#215893] uppercase tracking-widest mt-0.5">Update personal details</p>
              </div>
              <button
                onClick={() => setShowProfileSettingsModal(false)}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 transition-all"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdateProfile(profileSettingsData.name, profileSettingsData.password, profileSettingsData.photoURL);
              }}
              className="space-y-4"
            >
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5 ml-1">Display Name</label>
                  <input
                    type="text"
                    value={profileSettingsData.name}
                    onChange={(e) => setProfileSettingsData(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-[#215893]/10 focus:border-[#215893] focus:bg-white outline-none transition-all text-xs font-semibold text-slate-900"
                    placeholder="Enter display name"
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2 ml-1">Select Anime Avatar</label>
                  <div className="grid grid-cols-4 gap-2 mb-2 bg-slate-50 p-2 rounded-xl border border-slate-150">
                    {ANIME_AVATARS.map((avatar, idx) => {
                      const isSelected = profileSettingsData.photoURL === avatar;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setProfileSettingsData(prev => ({ ...prev, photoURL: avatar }))}
                          className={cn(
                            "relative aspect-square rounded-lg overflow-hidden border-2 bg-white transition-all p-0.5",
                            isSelected ? "border-[#ffd133] ring-2 ring-[#ffd133]/20 bg-amber-50/10" : "border-slate-200 hover:border-slate-350"
                          )}
                        >
                          <img src={avatar} alt={`Avatar ${idx + 1}`} className="w-full h-full object-contain" />
                          {isSelected && (
                            <div className="absolute top-0.5 right-0.5 w-3.5 h-3.5 bg-[#ffd133] text-[#215893] rounded-full flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 stroke-[3px]" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5 ml-1">Password</label>
                  <input
                    type="password"
                    value={profileSettingsData.password}
                    onChange={(e) => setProfileSettingsData(prev => ({ ...prev, password: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-4 focus:ring-[#215893]/10 focus:border-[#215893] focus:bg-white outline-none transition-all text-xs font-semibold text-slate-900"
                    placeholder="Enter new password"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfileSettingsModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200/80 text-slate-600 rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#215893] text-white rounded-xl text-xs font-bold shadow-lg shadow-[#215893]/15 hover:bg-[#1a4b80] transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <GoogleSignInModal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
        onSelectUser={handleGoogleUserSelect}
        existingUsers={staffList.map(s => ({ email: s.email, name: s.name, role: s.role }))}
        companies={companies}
      />

      <DesktopPairingModal
        isOpen={showDesktopPairingModal}
        onClose={() => setShowDesktopPairingModal(false)}
        currentUserEmail={user?.email || activeCompany?.ownerEmail || user?.username}
        currentUserName={user?.name}
        currentUserRole={user?.role}
        activeCompanyId={activeCompanyId}
        activeCompanyName={activeCompany?.name}
        activeCompany={activeCompany}
      />

      <FirebaseConfigModal
        isOpen={firebaseConfigOpen}
        onClose={() => setFirebaseConfigOpen(false)}
        currentConfig={getFirebaseConfig()}
        onMigrateData={handleMigrateLocalDataToD1}
      />

      {showCreatePinScreen && user && (
        <CreatePinModal
          user={user}
          onSave={async (pin) => {
            localStorage.setItem('remembered-user-pin', pin);
            localStorage.setItem('remembered-user', JSON.stringify(user));
            localStorage.setItem('remembered-user-id', user.id);
            saveSessionToSharedStore(user.id, user, pin);

            // Sync local React state to avoid overwrites on state updates
            if (user.role === 'Admin' && activeCompanyId) {
              setCompaniesState(prev => prev.map(c => c.id === activeCompanyId ? { ...c, adminPin: pin } : c));
            } else if (user.role === 'Staff') {
              setStaffListState(prev => prev.map(s => s.id === user.id ? { ...s, pin: pin } : s));
            }

            if (isSupabaseInitialized()) {
              try {
                if (user.role === 'Admin' && activeCompanyId) {
                  await mergeAndSaveDoc('companies', activeCompanyId, { adminPin: pin });
                } else if (user.role === 'Staff') {
                  await mergeAndSaveDoc('staff', user.id, { pin: pin }, user.companyId);
                }
              } catch (e) {
                console.error("Error saving PIN to Supabase:", e);
              }
            }
            setShowCreatePinScreen(false);
          }}
        />
      )}

      {showOnboarding && user && (
        <WelcomeOnboarding
          user={user}
          onClose={() => {
            localStorage.setItem('has-seen-onboarding', 'true');
            setShowOnboarding(false);
          }}
        />
      )}

      {/* Global auto-update notification banner */}
      <UpdateNotification />

      {/* Global Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        clients={clients}
        tasks={tasks}
        invoices={invoices}
        staffList={staffList}
        onSelectTab={(tab) => handleSelectTab(tab as any)}
        onSelectTask={(taskId) => {
          setActiveTab('tasks');
          setSelectedTaskId(taskId);
        }}
        onSelectClient={() => handleSelectTab('clients')}
      />

      {/* Floating Mascot AI Chatbot Mayoori */}
      {/* Floating Mascot AI Chatbot Mayoori */}
      {!showSplash && (() => {
        const customKey = (localStorage.getItem('user-gemini-key') || '').trim();
        const companyKey = (activeCompany?.geminiApiKey || '').trim();
        const envKey = (process.env.GEMINI_API_KEY || '').trim();
        const hasGeminiKey = (customKey && customKey !== 'MY_GEMINI_API_KEY') || 
                              (companyKey && companyKey !== 'MY_GEMINI_API_KEY') || 
                              (envKey && envKey !== 'MY_GEMINI_API_KEY');
        if (!hasGeminiKey) return null;
        return (
          <MayooriChat
            tasks={tasks}
            staffList={staffList}
            clients={clients}
            workflows={workflows}
            attendance={attendance}
            setTasks={setTasks}
            companyGeminiApiKey={activeCompany?.geminiApiKey || ''}
          />
        );
      })()}
      {/* Mandatory Onboarding Modal for First Company Creation */}
      <CreateCompanyOnboardingModal
        isOpen={!showSplash && !!user && companies.length === 0 && !Capacitor.isNativePlatform()}
        userEmail={user?.email || ''}
        onCompanyCreated={handleOnboardingCompanyCreated}
      />
    </div>
  );
}
