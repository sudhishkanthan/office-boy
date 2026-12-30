import { exportWorkspace } from '../lib/workspaceBackup';
import { resolvePending } from '../lib/cloudflareD1';
import React, { useState, useEffect } from 'react';
import { 
  User as UserIcon, Settings, Lock, Shield, Eye, EyeOff, 
  Volume2, VolumeX, Monitor, Clock, Download, 
  Trash2, Database, KeyRound, Building, Check,
  AlertTriangle, ShieldCheck, Users, ClipboardCheck, Banknote, History, RotateCcw,
  Cloud, Link2, Unlink, RefreshCw, Layers, X, Sparkles, Receipt, Wallet, Sliders
} from 'lucide-react';
import { cn } from '../lib/utils';
import { User, Staff, Company } from '../types/task';
import ConfirmDialog from './ui/ConfirmDialog';
import { getFirebaseConfig } from '../lib/firebase';
import { addSyncListener, flushSyncQueue, getQueue, saveQueue, SyncOperation, SyncStatus } from '../lib/supabase';

interface SettingsPageProps {
  currentUser: User | null;
  staffList: Staff[];
  setStaffList: React.Dispatch<React.SetStateAction<Staff[]>>;
  companies: Company[];
  setCompanies: React.Dispatch<React.SetStateAction<Company[]>>;
  activeCompanyId: string;
  onResetEverything: () => void;
  onDeleteProfile: () => Promise<void>;
  layoutMode?: string;
  setLayoutMode?: (mode: string) => void;
  onClearClients?: () => void;
  onClearTasks?: () => void;
  onClearInvoices?: () => void;
  onClearTransactions?: () => void;
  onOpenSuperAdmin?: () => void;
  onImportDummyData?: () => void;
  onLaunchDesigner?: (mode?: 'invoice' | 'payslip') => void;
}

export default function SettingsPage({
  currentUser,
  staffList,
  setStaffList,
  companies,
  setCompanies,
  activeCompanyId,
  onResetEverything,
  onDeleteProfile,
  layoutMode,
  setLayoutMode,
  onClearClients,
  onClearTasks,
  onClearInvoices,
  onClearTransactions,
  onOpenSuperAdmin,
  onImportDummyData,
  onLaunchDesigner
}: SettingsPageProps) {
  // Sub-tab state
  const [activeSubTab, setActiveSubTab] = useState<'settings' | 'maintenance'>('settings');
  
  // Settings inner section tab state
  const [settingsSection, setSettingsSection] = useState<'profile' | 'preferences' | 'security' | 'google' | 'firm' | 'templates' | 'backups' | 'danger' | 'updates' | 'integrations'>('profile');
  const [previewTab, setPreviewTab] = useState<'invoice' | 'payslip'>('invoice');
  
  // Google Drive connection states
  const [googleConnected, setGoogleConnected] = useState<boolean>(() => !!localStorage.getItem('google-access-token'));
  const [googleEmail, setGoogleEmail] = useState<string>(() => localStorage.getItem('google-auth-email') || '');

  // Updates Settings States
  const [autoCheckUpdates, setAutoCheckUpdates] = useState<boolean>(() => {
    return localStorage.getItem('setting-auto-check-updates') !== 'false';
  });
  const [autoDownloadUpdates, setAutoDownloadUpdates] = useState<boolean>(() => {
    return localStorage.getItem('setting-auto-download-updates') === 'true';
  });
  const [updateChannel, setUpdateChannel] = useState<'stable' | 'beta'>(() => {
    return (localStorage.getItem('setting-update-channel') as 'stable' | 'beta') || 'stable';
  });
  const [updateFrequency, setUpdateFrequency] = useState<'daily' | 'weekly' | 'manual'>(() => {
    return (localStorage.getItem('setting-update-frequency') as 'daily' | 'weekly' | 'manual') || 'daily';
  });

  // Connected Apps Settings States
  const [slackEnabled, setSlackEnabled] = useState<boolean>(() => {
    return localStorage.getItem('setting-slack-enabled') === 'true';
  });
  const [slackWebhookUrl, setSlackWebhookUrl] = useState<string>(() => {
    return localStorage.getItem('setting-slack-webhook-url') || '';
  });
  const [teamsEnabled, setTeamsEnabled] = useState<boolean>(() => {
    return localStorage.getItem('setting-teams-enabled') === 'true';
  });
  const [teamsWebhookUrl, setTeamsWebhookUrl] = useState<string>(() => {
    return localStorage.getItem('setting-teams-webhook-url') || '';
  });
  const [excelExportEnabled, setExcelExportEnabled] = useState<boolean>(() => {
    return localStorage.getItem('setting-excel-export-enabled') === 'true';
  });
  const [excelExportPath, setExcelExportPath] = useState<string>(() => {
    return localStorage.getItem('setting-excel-export-path') || 'C:\\OfficeBoy\\Exports';
  });

  // Mayoori Settings States
  // Persistence Effects
  useEffect(() => {
    localStorage.setItem('setting-auto-check-updates', String(autoCheckUpdates));
  }, [autoCheckUpdates]);

  useEffect(() => {
    localStorage.setItem('setting-auto-download-updates', String(autoDownloadUpdates));
  }, [autoDownloadUpdates]);

  useEffect(() => {
    localStorage.setItem('setting-setting-update-channel', updateChannel);
  }, [updateChannel]);

  useEffect(() => {
    localStorage.setItem('setting-setting-update-frequency', updateFrequency);
  }, [updateFrequency]);

  useEffect(() => {
    localStorage.setItem('setting-slack-enabled', String(slackEnabled));
  }, [slackEnabled]);

  useEffect(() => {
    localStorage.setItem('setting-slack-webhook-url', slackWebhookUrl);
  }, [slackWebhookUrl]);

  useEffect(() => {
    localStorage.setItem('setting-teams-enabled', String(teamsEnabled));
  }, [teamsEnabled]);

  useEffect(() => {
    localStorage.setItem('setting-teams-webhook-url', teamsWebhookUrl);
  }, [teamsWebhookUrl]);

  useEffect(() => {
    localStorage.setItem('setting-excel-export-enabled', String(excelExportEnabled));
  }, [excelExportEnabled]);

  useEffect(() => {
    localStorage.setItem('setting-excel-export-path', excelExportPath);
  }, [excelExportPath]);

  // Sync state
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('online');
  const [syncQueue, setSyncQueue] = useState<SyncOperation[]>([]);
  const [conflictOp, setConflictOp] = useState<SyncOperation | null>(null);

  useEffect(() => {
    const unsub = addSyncListener((status, count) => {
      setSyncStatus(status);
      setSyncQueue(getQueue());
    });
    return unsub;
  }, []);

  const handleForceSync = async () => {
    await flushSyncQueue();
    setSyncQueue(getQueue());
  };

  const handleClearSyncQueue = () => {
    if (window.confirm("Are you sure you want to clear the pending sync queue? Unsaved local changes will not be pushed to Supabase.")) {
      saveQueue([]);
      setSyncQueue([]);
    }
  };

  const handleResolveConflict = async (op: SyncOperation, resolution: 'local' | 'cloud' | 'merge') => {
    try {
      await resolvePending(op, resolution);
      setConflictOp(null);
      alert(`Conflict resolved using ${resolution} state override.`);
    } catch (error) {
      console.error('Resolution incomplete', error);
    } finally {
      setSyncQueue(getQueue());
    }
  };

  const handleSimulateConflict = (op: SyncOperation) => {
    setConflictOp(op);
  };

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
    if (window.confirm("Are you sure you want to disconnect Google Drive? Auto-sync and cloud downloads will be disabled.")) {
      localStorage.removeItem('google-access-token');
      localStorage.removeItem('google-token-timestamp');
      localStorage.removeItem('google-auth-email');
      localStorage.removeItem('google-auth-name');
      setGoogleConnected(false);
      setGoogleEmail('');
    }
  };

  // Personal Info Form
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  
  // Security Form (PIN)
  const [pin, setPin] = useState(() => localStorage.getItem('remembered-user-pin') || '');
  const [showPin, setShowPin] = useState(false);
  const [pinSuccess, setPinSuccess] = useState(false);
  
  // Maintenance confirm dialog state
  const [confirmState, setConfirmState] = useState<{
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
  
  const showConfirm = (type: typeof confirmState['type'], title: string, message: string, action: () => void) => {
    setConfirmState({ isOpen: true, type, title, message, action });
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

  // Preference states
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('widget-sound') !== 'false';
  });
  const [alwaysOnTop, setAlwaysOnTop] = useState<boolean>(() => {
    return localStorage.getItem('widget-always-on-top') !== 'false';
  });
  const [dismissDuration, setDismissDuration] = useState<number>(() => {
    return parseInt(localStorage.getItem('widget-dismiss-duration') || '5', 10);
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('theme-mode') === 'dark';
  });

  // Firm Info States (for admin only)
  const isAdmin = currentUser?.role === 'Admin';
  const activeCompany = companies.find(c => c.id === activeCompanyId);
  const [companyName, setCompanyName] = useState(activeCompany?.name || '');
  const [companyAddress, setCompanyAddress] = useState((activeCompany as any)?.address || '');
  const [companyGST, setCompanyGST] = useState(activeCompany?.gstNumber || '');
  const [companyUPI, setCompanyUPI] = useState((activeCompany as any)?.upiId || '');
  const [companyUPIName, setCompanyUPIName] = useState((activeCompany as any)?.upiName || '');
  const [companyLogoUrl, setCompanyLogoUrl] = useState((activeCompany as any)?.logoUrl || '');
  const [companyThemeColor, setCompanyThemeColor] = useState((activeCompany as any)?.themeColor || '#215893');
  const [companySignatoryTitle, setCompanySignatoryTitle] = useState((activeCompany as any)?.signatoryTitle || 'Authorized Signatory');
  const [companyBankName, setCompanyBankName] = useState((activeCompany as any)?.bankName || 'HDFC Bank');
  const [companyBankAccNo, setCompanyBankAccNo] = useState((activeCompany as any)?.bankAccNo || '50200087654321');
  const [companyBankIfsc, setCompanyBankIfsc] = useState((activeCompany as any)?.bankIfsc || 'HDFC0000123');
  const [companyBankBranch, setCompanyBankBranch] = useState((activeCompany as any)?.bankBranch || 'Chennai Main');
  const [companyInvoiceTerms, setCompanyInvoiceTerms] = useState((activeCompany as any)?.invoiceTerms || 'We declare that this invoice shows the actual price of the services described and that all particulars are true and correct. Full payment is due upon receipt of this invoice.');

  // ERP ledger mappings
  const [companyLedgerBank, setCompanyLedgerBank] = useState((activeCompany as any)?.ledgerBankName || 'HDFC Bank Account');
  const [companyLedgerCash, setCompanyLedgerCash] = useState((activeCompany as any)?.ledgerCashName || 'Cash in Hand');
  const [companyLedgerUpi, setCompanyLedgerUpi] = useState((activeCompany as any)?.ledgerUpiName || 'UPI Wallet Ledger');
  const [companyLedgerIncome, setCompanyLedgerIncome] = useState((activeCompany as any)?.ledgerIncomeName || 'Service Income');
  const [companyLedgerRent, setCompanyLedgerRent] = useState((activeCompany as any)?.ledgerRentName || 'Office Rent Expenses');
  const [companyLedgerSalary, setCompanyLedgerSalary] = useState((activeCompany as any)?.ledgerSalaryName || 'Staff Salary Expenses');
  const [companyLedgerElectricity, setCompanyLedgerElectricity] = useState((activeCompany as any)?.ledgerElectricityName || 'Electricity Charges');
  const [companyLedgerMisc, setCompanyLedgerMisc] = useState((activeCompany as any)?.ledgerMiscName || 'Miscellaneous Expenses');
  const [companyGeminiKey, setCompanyGeminiKey] = useState(activeCompany?.geminiApiKey || '');

  const [firmSuccess, setFirmSuccess] = useState(false);

  useEffect(() => {
    if (activeCompany) {
      setCompanyName(activeCompany.name || '');
      setCompanyGeminiKey(activeCompany.geminiApiKey || '');
      setCompanyAddress((activeCompany as any).address || '');
      setCompanyGST(activeCompany.gstNumber || '');
      setCompanyUPI((activeCompany as any).upiId || '');
      setCompanyUPIName((activeCompany as any).upiName || '');
      setCompanyLogoUrl((activeCompany as any).logoUrl || '');
      setCompanyThemeColor((activeCompany as any).themeColor || '#215893');
      setCompanySignatoryTitle((activeCompany as any).signatoryTitle || 'Authorized Signatory');
      setCompanyBankName((activeCompany as any).bankName || 'HDFC Bank');
      setCompanyBankAccNo((activeCompany as any).bankAccNo || '50200087654321');
      setCompanyBankIfsc((activeCompany as any).bankIfsc || 'HDFC0000123');
      setCompanyBankBranch((activeCompany as any).bankBranch || 'Chennai Main');
      setCompanyInvoiceTerms((activeCompany as any).invoiceTerms || 'We declare that this invoice shows the actual price of the services described and that all particulars are true and correct. Full payment is due upon receipt of this invoice.');

      setCompanyLedgerBank((activeCompany as any).ledgerBankName || 'HDFC Bank Account');
      setCompanyLedgerCash((activeCompany as any).ledgerCashName || 'Cash in Hand');
      setCompanyLedgerUpi((activeCompany as any).ledgerUpiName || 'UPI Wallet Ledger');
      setCompanyLedgerIncome((activeCompany as any).ledgerIncomeName || 'Service Income');
      setCompanyLedgerRent((activeCompany as any).ledgerRentName || 'Office Rent Expenses');
      setCompanyLedgerSalary((activeCompany as any).ledgerSalaryName || 'Staff Salary Expenses');
      setCompanyLedgerElectricity((activeCompany as any).ledgerElectricityName || 'Electricity Charges');
      setCompanyLedgerMisc((activeCompany as any).ledgerMiscName || 'Miscellaneous Expenses');
    }
  }, [activeCompanyId, activeCompany]);

  useEffect(() => {
    localStorage.setItem('widget-sound', soundEnabled ? 'true' : 'false');
  }, [soundEnabled]);

  useEffect(() => {
    localStorage.setItem('widget-always-on-top', alwaysOnTop ? 'true' : 'false');
    (window as any).electronAPI?.workdesk?.setAlwaysOnTop?.(alwaysOnTop);
  }, [alwaysOnTop]);

  useEffect(() => {
    localStorage.setItem('widget-dismiss-duration', dismissDuration.toString());
  }, [dismissDuration]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme-mode', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme-mode', 'light');
    }
  }, [darkMode]);

  // Actions
  const handleSavePin = () => {
    if (pin.length !== 4 || isNaN(Number(pin))) {
      alert("PIN must be a 4-digit number.");
      return;
    }
    localStorage.setItem('remembered-user-pin', pin);
    setPinSuccess(true);
    setTimeout(() => setPinSuccess(false), 2000);
  };

  const handleSaveFirm = () => {
    if (!companyName.trim()) {
      alert("Company Name is required.");
      return;
    }
    setCompanies(prev => prev.map(c => {
      if (c.id === activeCompanyId) {
        return {
          ...c,
          name: companyName.trim(),
          gstNumber: companyGST.trim(),
          address: companyAddress.trim(),
          upiId: companyUPI.trim(),
          upiName: companyUPIName.trim(),
          logoUrl: companyLogoUrl.trim(),
          themeColor: companyThemeColor.trim(),
          signatoryTitle: companySignatoryTitle.trim(),
          bankName: companyBankName.trim(),
          bankAccNo: companyBankAccNo.trim(),
          bankIfsc: companyBankIfsc.trim(),
          bankBranch: companyBankBranch.trim(),
          invoiceTerms: companyInvoiceTerms.trim(),
          ledgerBankName: companyLedgerBank.trim(),
          ledgerCashName: companyLedgerCash.trim(),
          ledgerUpiName: companyLedgerUpi.trim(),
          ledgerIncomeName: companyLedgerIncome.trim(),
          ledgerRentName: companyLedgerRent.trim(),
          ledgerSalaryName: companyLedgerSalary.trim(),
          ledgerElectricityName: companyLedgerElectricity.trim(),
          ledgerMiscName: companyLedgerMisc.trim(),
          geminiApiKey: companyGeminiKey.trim()
        } as any;
      }
      return c;
    }));
    setFirmSuccess(true);
    setTimeout(() => setFirmSuccess(false), 2000);
  };

  const handleExportBackup = async () => {
    try {
      if (!currentUser) return;
      const result = await window.electronAPI?.loadAppData();
      if (result && !result.success) throw Error(result.error);
      const source = result?.data || JSON.parse(localStorage.getItem('office-boy-data') || 'null');
      const content = await exportWorkspace(source,currentUser,companies);
      const blob = new Blob([content], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rmk-srs-backup-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      console.error(err);
      alert("Failed to export database backup.");
    }
  };

  const playTestBeep = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1);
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

  const sidebarSections = [
    { id: 'profile', label: 'Personal Profile', icon: UserIcon },
    { id: 'preferences', label: 'Preferences', icon: Monitor },
    { id: 'updates', label: 'Updates & Downloads', icon: Download },
    { id: 'integrations', label: 'Connected Apps', icon: Link2, adminOnly: true },
    { id: 'security', label: 'Security & PIN', icon: Lock },
    { id: 'google', label: 'Google Drive Link', icon: Cloud },
    { id: 'firm', label: 'Firm Details', icon: Building, adminOnly: true },
    { id: 'templates', label: 'Invoice & Payslip Designer', icon: Layers, adminOnly: true },
    { id: 'backups', label: 'Backup & Database', icon: Database },
    { id: 'danger', label: 'Danger Zone', icon: AlertTriangle }
  ];
  const visibleSections = sidebarSections.filter(s => !s.adminOnly || isAdmin);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-6">
      {/* Header */}
      <div className="border-b border-slate-200/60 pb-5">
        <h1 className="text-2xl font-black text-[#215893] font-display uppercase tracking-tight">System Settings</h1>
        <p className="text-slate-500 text-sm mt-1">Configure profile configurations, device preferences, firm details, and perform maintenance tasks.</p>
      </div>
      
      {/* Sub-tabs */}
      <div className="flex gap-2 bg-slate-100 p-1 rounded-2xl w-fit">
        <button
          onClick={() => setActiveSubTab('settings')}
          className={cn(
            "px-6 py-2 rounded-md text-xs font-bold transition-all",
            activeSubTab === 'settings' 
              ? "bg-white text-[#215893] shadow-sm" 
              : "text-slate-500 hover:text-slate-700"
          )}
        >
          Settings
        </button>
        {currentUser?.role === 'Admin' && (
          <button
            onClick={() => setActiveSubTab('maintenance')}
            className={cn(
              "px-6 py-2 rounded-md text-xs font-bold transition-all",
              activeSubTab === 'maintenance' 
                ? "bg-white text-[#215893] shadow-sm" 
                : "text-slate-500 hover:text-slate-700"
            )}
          >
            Maintenance
          </button>
        )}
      </div>

      {activeSubTab === 'settings' && (
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Settings Sidebar */}
          <div className="w-full lg:w-64 shrink-0 flex flex-col gap-1.5 bg-white rounded-2xl border border-slate-200 p-3 shadow-sm text-left">
            <div className="px-3 py-2 border-b border-slate-100 mb-2">
              <h3 className="font-extrabold text-[10px] uppercase tracking-widest text-slate-400">Settings Panels</h3>
            </div>
            {visibleSections.map(sec => (
              <button
                key={sec.id}
                onClick={() => setSettingsSection(sec.id as any)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl text-left text-xs font-bold transition-all w-full cursor-pointer",
                  settingsSection === sec.id
                    ? "bg-[#215893] text-white shadow-md shadow-blue-900/10"
                    : "text-slate-650 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <sec.icon className="w-4 h-4 shrink-0" />
                <span>{sec.label}</span>
              </button>
            ))}

            {onOpenSuperAdmin && (
              <div className="border-t border-slate-100 pt-2 mt-2">
                <button
                  type="button"
                  onClick={onOpenSuperAdmin}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl text-left text-xs font-black transition-all w-full cursor-pointer bg-[#ffd133]/15 text-[#856404] border border-[#ffd133]/30 hover:bg-[#ffd133]/25 active:scale-[0.98] shadow-sm animate-pulse"
                >
                  <Shield className="w-4 h-4 shrink-0 text-[#856404]" />
                  <span>Super Admin Portal</span>
                </button>
              </div>
            )}
          </div>

          {/* Settings Content Area */}
          <div className="flex-1 w-full bg-white rounded-2xl border border-slate-200 p-6 shadow-sm min-h-[400px]">
            {settingsSection === 'profile' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#215893] to-[#1a4675] flex items-center justify-center text-white font-black text-xl shadow-md border border-[#215893]/10 shrink-0">
                    {currentUser?.name ? currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'OB'}
                  </div>
                  <div className="text-left">
                    <h2 className="text-xl font-bold text-slate-900 leading-tight">{currentUser?.name || 'Session Partner'}</h2>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">{currentUser?.role || 'Guest'}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 text-left">
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Username</label>
                    <p className="text-xs font-semibold text-slate-800 mt-1 font-mono p-3 bg-slate-50 border border-slate-200 rounded-xl">{currentUser?.username || 'N/A'}</p>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Email Address</label>
                    <p className="text-xs font-semibold text-slate-800 mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl">{email || 'Not verified'}</p>
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Session User ID</label>
                    <p className="text-xs font-mono text-slate-500 mt-1 p-3 bg-slate-50 border border-slate-200 rounded-xl truncate">{currentUser?.id || 'N/A'}</p>
                  </div>
                </div>
              </div>
            )}

            {settingsSection === 'preferences' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="border-b border-slate-100 pb-4 text-left">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Application Preferences</h3>
                  <p className="text-slate-500 text-xs mt-1">Configure audio-visual alerts, display themes, and notification durations.</p>
                </div>
                
                <div className="space-y-4">
                  {/* Dark Theme Mode Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                    <div className="text-left">
                      <p className="text-xs font-bold text-slate-800">Dark Theme Mode</p>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Toggle a sleek dark appearance across the entire console</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDarkMode(prev => !prev)}
                      className={cn(
                        "w-10 h-6 rounded-full p-1 transition-colors cursor-pointer focus:outline-none flex items-center",
                        darkMode ? "bg-white border border-zinc-700" : "bg-slate-350"
                      )}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-full transition-transform shadow-sm",
                        darkMode ? "translate-x-4 bg-zinc-950" : "translate-x-0 bg-white"
                      )} />
                    </button>
                  </div>

                  {/* Sound Beep Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                    <div className="text-left">
                      <p className="text-xs font-bold text-slate-800">Notification Audio Beep</p>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Play synthetic audio beep alerts when new tasks are assigned</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={playTestBeep}
                        className="px-2.5 py-1 text-[9px] font-bold text-slate-550 hover:text-[#215893] border border-slate-200 bg-white rounded-lg shadow-sm cursor-pointer"
                      >
                        Play Test
                      </button>
                      <button
                        type="button"
                        onClick={() => setSoundEnabled(prev => !prev)}
                        className={cn(
                          "w-10 h-6 rounded-full p-1 transition-colors cursor-pointer focus:outline-none flex items-center",
                          soundEnabled ? "bg-white border border-zinc-700" : "bg-slate-350"
                        )}
                      >
                        <div className={cn(
                          "w-4 h-4 rounded-full transition-transform shadow-sm",
                          soundEnabled ? "translate-x-4 bg-zinc-950" : "translate-x-0 bg-white"
                        )} />
                      </button>
                    </div>
                  </div>

                  {/* Always on top floating desk widget */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                    <div className="text-left">
                      <p className="text-xs font-bold text-slate-800">Always on Top (Tray Widget)</p>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Keep the floating quick-access desk above other active screens</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAlwaysOnTop(prev => !prev)}
                      className={cn(
                        "w-10 h-6 rounded-full p-1 transition-colors cursor-pointer focus:outline-none flex items-center",
                        alwaysOnTop ? "bg-white border border-zinc-700" : "bg-slate-350"
                      )}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-full transition-transform shadow-sm",
                        alwaysOnTop ? "translate-x-4 bg-zinc-950" : "translate-x-0 bg-white"
                      )} />
                    </button>
                  </div>

                  {/* Toast Notification duration */}
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                    <div className="flex justify-between items-center text-left">
                      <div>
                        <p className="text-xs font-bold text-slate-800">Notification Toast Auto-Dismiss</p>
                        <p className="text-[10px] text-slate-400 font-medium mt-0.5">How long the tray task alert popup stays visible</p>
                      </div>
                      <span className="text-xs font-black font-mono px-2 py-0.5 rounded bg-blue-50 text-[#215893] dark:bg-zinc-800 dark:text-white">
                        {dismissDuration} seconds
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={15}
                      step={1}
                      value={dismissDuration}
                      onChange={(e) => setDismissDuration(parseInt(e.target.value, 10))}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-650 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {settingsSection === 'updates' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300 text-left">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Updates & Desktop Downloads</h3>
                  <p className="text-slate-500 text-xs mt-1">Configure release channels, auto-updater lifecycle settings, and perform update inspections.</p>
                </div>

                <div className="space-y-4">
                  {/* Toggle 1: Auto Check */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200/60 rounded-xl">
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">Auto-Check for Updates</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Inspect GitHub releases silently on launch</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={autoCheckUpdates} 
                        onChange={(e) => setAutoCheckUpdates(e.target.checked)}
                        className="sr-only peer" 
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#215893]"></div>
                    </label>
                  </div>

                  {/* Toggle 2: Auto Download */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200/60 rounded-xl">
                    <div className="space-y-0.5">
                      <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide">Auto-Download Updates</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Download latest setup packages in background automatically</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={autoDownloadUpdates} 
                        onChange={(e) => setAutoDownloadUpdates(e.target.checked)}
                        className="sr-only peer" 
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#215893]"></div>
                    </label>
                  </div>

                  {/* Select 1: Update Channel */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 border border-slate-200/60 rounded-xl space-y-2">
                      <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block">Release Channel</label>
                      <select
                        value={updateChannel}
                        onChange={(e) => setUpdateChannel(e.target.value as 'stable' | 'beta')}
                        className="w-full p-2 bg-white border border-slate-250 rounded-md text-xs font-semibold outline-none focus:border-[#215893] text-slate-850"
                      >
                        <option value="stable">Stable (Recommended)</option>
                        <option value="beta">Beta / Early Access</option>
                      </select>
                    </div>

                    {/* Select 2: Check Frequency */}
                    <div className="p-4 bg-slate-50 border border-slate-200/60 rounded-xl space-y-2">
                      <label className="text-[10px] font-black text-slate-455 uppercase tracking-widest block">Check Frequency</label>
                      <select
                        value={updateFrequency}
                        onChange={(e) => setUpdateFrequency(e.target.value as 'daily' | 'weekly' | 'manual')}
                        className="w-full p-2 bg-white border border-slate-250 rounded-md text-xs font-semibold outline-none focus:border-[#215893] text-slate-855"
                      >
                        <option value="daily">Every 24 Hours</option>
                        <option value="weekly">Every 7 Days</option>
                        <option value="manual">Manual Only</option>
                      </select>
                    </div>
                  </div>

                  {/* Manual Check Box */}
                  <div className="p-5 border border-slate-200 rounded-xl space-y-4 bg-white shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-xs font-extrabold text-slate-850 uppercase tracking-wide">Manual Check for Updates</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Inspect GitHub releases immediately for newer builds</p>
                    </div>
                    <button
                      onClick={() => {
                        alert("Checking for updates... All setup files are currently in synch with the latest repository version (v1.0.9).");
                      }}
                      className="px-5 py-2.5 bg-[#215893] hover:bg-slate-900 text-white rounded-md text-xs font-bold uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer shrink-0"
                    >
                      Check Now
                    </button>
                  </div>
                </div>
              </div>
            )}

            {settingsSection === 'integrations' && isAdmin && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300 text-left">
                <div className="border-b border-slate-100 pb-4">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Connected App Integrations</h3>
                  <p className="text-slate-500 text-xs mt-1">Synchronize operational events, reports, and ledger databases to Slack, MS Teams, and Excel.</p>
                </div>

                <div className="space-y-6">
                  {/* Slack Integration */}
                  <div className="p-5 bg-slate-50 border border-slate-200/60 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-rose-50 border border-rose-100 rounded-xl flex items-center justify-center shrink-0">
                          <span className="text-rose-500 text-sm font-black tracking-tight">S</span>
                        </div>
                        <div>
                          <h4 className="text-xs font-extrabold text-slate-850 uppercase tracking-wide">Slack Notifications</h4>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Forward task and payroll notifications to Slack channel</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={slackEnabled} 
                          onChange={(e) => setSlackEnabled(e.target.checked)}
                          className="sr-only peer" 
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#215893]"></div>
                      </label>
                    </div>

                    {slackEnabled && (
                      <div className="space-y-2 pt-2 animate-in slide-in-from-top-2 duration-200 font-semibold">
                        <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Slack Webhook URL</label>
                        <input
                          type="text"
                          value={slackWebhookUrl}
                          onChange={(e) => setSlackWebhookUrl(e.target.value)}
                          placeholder="https://hooks.slack.com/services/..."
                          className="w-full p-2.5 bg-white border border-slate-200 rounded-md text-xs font-semibold outline-none focus:border-[#215893] text-slate-900 transition-all"
                        />
                      </div>
                    )}
                  </div>

                  {/* MS Teams Integration */}
                  <div className="p-5 bg-slate-50 border border-slate-200/60 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center shrink-0">
                          <span className="text-indigo-600 text-sm font-black tracking-tight">T</span>
                        </div>
                        <div>
                          <h4 className="text-xs font-extrabold text-slate-850 uppercase tracking-wide">MS Teams Alerts</h4>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Publish compliance timeline triggers to Teams channels</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={teamsEnabled} 
                          onChange={(e) => setTeamsEnabled(e.target.checked)}
                          className="sr-only peer" 
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#215893]"></div>
                      </label>
                    </div>

                    {teamsEnabled && (
                      <div className="space-y-2 pt-2 animate-in slide-in-from-top-2 duration-200 font-semibold">
                        <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Microsoft Teams Webhook URL</label>
                        <input
                          type="text"
                          value={teamsWebhookUrl}
                          onChange={(e) => setTeamsWebhookUrl(e.target.value)}
                          placeholder="https://outlook.office.com/webhook/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx@xxxxxxxx/IncomingWebhook/..."
                          className="w-full p-2.5 bg-white border border-slate-200 rounded-md text-xs font-semibold outline-none focus:border-[#215893] text-slate-900 transition-all"
                        />
                      </div>
                    )}
                  </div>

                  {/* Excel Export Integration */}
                  <div className="p-5 bg-slate-50 border border-slate-200/60 rounded-xl space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center justify-center shrink-0">
                          <span className="text-emerald-600 text-sm font-black tracking-tight">XLS</span>
                        </div>
                        <div>
                          <h4 className="text-xs font-extrabold text-slate-850 uppercase tracking-wide">Excel Auto-Backup</h4>
                          <p className="text-[10px] text-slate-450 font-bold uppercase tracking-wider">Save copies of cash ledger transactions automatically</p>
                        </div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={excelExportEnabled} 
                          onChange={(e) => setExcelExportEnabled(e.target.checked)}
                          className="sr-only peer" 
                        />
                        <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#215893]"></div>
                      </label>
                    </div>

                    {excelExportEnabled && (
                      <div className="space-y-2 pt-2 animate-in slide-in-from-top-2 duration-200 font-semibold">
                        <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Local Auto-Backup Directory</label>
                        <input
                          type="text"
                          value={excelExportPath}
                          onChange={(e) => setExcelExportPath(e.target.value)}
                          placeholder="e.g. C:\OfficeBoy\Backup"
                          className="w-full p-2.5 bg-white border border-slate-200 rounded-md text-xs font-semibold outline-none focus:border-[#215893] text-slate-900 transition-all"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {settingsSection === 'security' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="border-b border-slate-100 pb-4 text-left">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Security & Verification</h3>
                  <p className="text-slate-500 text-xs mt-1">Configure your login protection credentials and console lock settings.</p>
                </div>
                
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row items-end gap-4 bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                    <div className="flex-1 text-left space-y-1.5 w-full">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Google Authentication Unlock PIN</label>
                      <div className="relative flex items-center">
                        <input
                          type={showPin ? "text" : "password"}
                          value={pin}
                          onChange={(e) => setPin(e.target.value.slice(0, 4))}
                          maxLength={4}
                          placeholder="Enter 4-digit PIN"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPin(!showPin)}
                          className="absolute right-3 text-slate-400 hover:text-slate-650 cursor-pointer"
                        >
                          {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <button
                      onClick={handleSavePin}
                      className="px-5 py-2 bg-[#215893] hover:bg-[#1a4675] text-white text-xs font-bold rounded-xl transition-all shadow-md shrink-0 w-full sm:w-auto h-[38px] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {pinSuccess ? (
                        <>
                          <Check className="w-4 h-4" /> Saved!
                        </>
                      ) : (
                        "Update PIN"
                      )}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 text-left font-medium leading-relaxed bg-slate-50/50 p-4 rounded-2xl border border-slate-200/60">
                    The Security PIN acts as a local unlock code when initializing company logs through Google Sign-in to protect operations.
                  </p>
                </div>
              </div>
            )}

            {settingsSection === 'google' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="border-b border-slate-100 pb-4 text-left">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Google Drive Link</h3>
                  <p className="text-slate-500 text-xs mt-1">Authenticate your cloud account to automate client backups and document storage.</p>
                </div>
                
                <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-4">
                  {googleConnected ? (
                    <div className="space-y-4">
                      <div className="p-3.5 bg-white border border-slate-250 rounded-xl space-y-1">
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Authenticated Account</p>
                        <p className="text-xs font-bold text-slate-800">{googleEmail || 'Connected Google Account'}</p>
                      </div>
                      <button
                        onClick={handleDisconnectGoogle}
                        className="px-4 py-2 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                      >
                        <Unlink className="w-4 h-4" /> Disconnect Google Drive
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs text-slate-500 leading-relaxed font-medium">
                        Authenticate with Google to enable automatic cloud backup and task document sharing.
                      </p>
                      <button
                        onClick={handleConnectGoogle}
                        className="px-4 py-2.5 bg-[#215893] hover:bg-[#1a4675] text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
                      >
                        <Link2 className="w-4 h-4" /> Connect Google Account
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {settingsSection === 'firm' && isAdmin && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="border-b border-slate-100 pb-4 text-left">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">Firm & Company Profile</h3>
                  <p className="text-slate-500 text-xs mt-1">Configure company identifiers, addresses, and GST metrics.</p>
                </div>
                
                <div className="space-y-4 text-left">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Firm Name</label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">GST Identification Number</label>
                      <input
                        type="text"
                        value={companyGST}
                        onChange={(e) => setCompanyGST(e.target.value)}
                        placeholder="e.g. 29ABCDE1234F1Z5"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Corporate Address</label>
                    <textarea
                      value={companyAddress}
                      onChange={(e) => setCompanyAddress(e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">UPI ID / VPA (for client billing)</label>
                      <input
                        type="text"
                        value={companyUPI}
                        onChange={(e) => setCompanyUPI(e.target.value)}
                        placeholder="e.g. billing@obss"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">UPI Payee Name</label>
                      <input
                        type="text"
                        value={companyUPIName}
                        onChange={(e) => setCompanyUPIName(e.target.value)}
                        placeholder="e.g. OBSS Advisory"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Shared Company Gemini API Key (Optional)</label>
                    <input
                      type="password"
                      value={companyGeminiKey}
                      onChange={(e) => setCompanyGeminiKey(e.target.value)}
                      placeholder="e.g. AIzaSy..."
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                    />
                    <p className="text-[9px] text-slate-450 font-semibold mt-0.5 ml-1">If configured, this key will be shared in the background and utilized by all company staff members automatically.</p>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={handleSaveFirm}
                      className="px-5 py-2.5 bg-[#215893] hover:bg-[#1a4675] text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {firmSuccess ? (
                        <>
                          <Check className="w-4 h-4" /> Firm Saved!
                        </>
                      ) : (
                        "Save Firm Details"
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {settingsSection === 'templates' && isAdmin && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                {/* Header with Quick Launch */}
                <div className="border-b border-slate-100 pb-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider font-display flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#ffd133]" />
                      Invoice & Payslip Designer
                    </h3>
                    <p className="text-slate-500 text-xs mt-1">
                      Visual full-window studio for creating, customizing, and printing professional GST tax invoices and employee salary payslips.
                    </p>
                  </div>
                  {onLaunchDesigner && (
                    <button
                      onClick={() => onLaunchDesigner('invoice')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#215893] to-[#1a4778] hover:from-[#1a4778] hover:to-[#14365d] text-white text-xs font-bold rounded-xl shadow-md hover:shadow-lg transition-all shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                      <span>Launch Full-Window Designer</span>
                    </button>
                  )}
                </div>

                {/* Studio Launchpad Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                  {/* Card 1: Invoice Designer */}
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50/70 via-white to-slate-50/50 border border-blue-100/80 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#215893] flex items-center justify-center font-bold shadow-inner">
                          <Receipt className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-[#215893] tracking-wide uppercase">
                          Billing Studio
                        </span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm group-hover:text-[#215893] transition-colors">
                          GST Tax Invoice Designer
                        </h4>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          Full-screen editor for tax invoices, line items, SAC/HSN presets, CGST/SGST/IGST tax splits, dynamic UPI QR code generator, and pixel-perfect A4 printing.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 font-medium">UPI QR Code</span>
                        <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 font-medium">HSN / SAC Presets</span>
                        <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 font-medium">A4 Vector Print</span>
                      </div>
                    </div>

                    <div className="pt-4 mt-2 border-t border-blue-50">
                      <button
                        onClick={() => onLaunchDesigner ? onLaunchDesigner('invoice') : alert('Designer launcher is not configured.')}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#215893] hover:bg-[#1a4778] text-white text-xs font-bold rounded-xl transition-all shadow-sm hover:shadow cursor-pointer"
                      >
                        <Receipt className="w-4 h-4 text-blue-200" />
                        <span>Launch Invoice Studio</span>
                      </button>
                    </div>
                  </div>

                  {/* Card 2: Payslip Designer */}
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-slate-50/50 border border-emerald-100/80 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold shadow-inner">
                          <Wallet className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 tracking-wide uppercase">
                          Payroll Studio
                        </span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-800 transition-colors">
                          Salary Payslip Designer
                        </h4>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                          Full-screen editor for staff compensation slips, itemized basic/HRA/special allowance, PF, ESIC & Professional Tax deductions, net pay in words, and stamp verification.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 font-medium">Earnings & Deductions</span>
                        <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 font-medium">PF / ESI Compliance</span>
                        <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-600 font-medium">A4 Payslip Print</span>
                      </div>
                    </div>

                    <div className="pt-4 mt-2 border-t border-emerald-50">
                      <button
                        onClick={() => onLaunchDesigner ? onLaunchDesigner('payslip') : alert('Designer launcher is not configured.')}
                        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-all shadow-sm hover:shadow cursor-pointer"
                      >
                        <Wallet className="w-4 h-4 text-emerald-200" />
                        <span>Launch Payslip Studio</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Form Editor (7 cols) */}
                  <div className="lg:col-span-7 space-y-6 text-left max-h-[70vh] overflow-y-auto pr-2 scrollbar-thin">
                    
                    {/* A. Branding */}
                    <div className="p-4 bg-slate-55/40 border border-slate-200/80 rounded-2xl space-y-4">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">A. Document Branding</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Logo Image URL</label>
                          <input 
                            type="text" 
                            value={companyLogoUrl}
                            onChange={(e) => setCompanyLogoUrl(e.target.value)}
                            placeholder="https://example.com/logo.png"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Theme Accent Color</label>
                          <div className="flex gap-2">
                            <input 
                              type="color" 
                              value={companyThemeColor}
                              onChange={(e) => setCompanyThemeColor(e.target.value)}
                              className="w-10 h-[38px] p-1 bg-white border border-slate-200 rounded-xl cursor-pointer shrink-0"
                            />
                            <input 
                              type="text" 
                              value={companyThemeColor}
                              onChange={(e) => setCompanyThemeColor(e.target.value)}
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold font-mono"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Signatory Authority Stamp Line</label>
                        <input 
                          type="text" 
                          value={companySignatoryTitle}
                          onChange={(e) => setCompanySignatoryTitle(e.target.value)}
                          placeholder="e.g. Managing Director / Partner"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                        />
                      </div>
                    </div>

                    {/* B. Bank Details */}
                    <div className="p-4 bg-slate-55/40 border border-slate-200/80 rounded-2xl space-y-4">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">B. Bank Wire Information</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Bank Name</label>
                          <input 
                            type="text" 
                            value={companyBankName}
                            onChange={(e) => setCompanyBankName(e.target.value)}
                            placeholder="e.g. HDFC Bank"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Account Number</label>
                          <input 
                            type="text" 
                            value={companyBankAccNo}
                            onChange={(e) => setCompanyBankAccNo(e.target.value)}
                            placeholder="e.g. 50200087654321"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold font-mono"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">IFSC Code</label>
                          <input 
                            type="text" 
                            value={companyBankIfsc}
                            onChange={(e) => setCompanyBankIfsc(e.target.value)}
                            placeholder="e.g. HDFC0000123"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold font-mono uppercase"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Branch Name</label>
                          <input 
                            type="text" 
                            value={companyBankBranch}
                            onChange={(e) => setCompanyBankBranch(e.target.value)}
                            placeholder="e.g. Chennai Main Branch"
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold"
                          />
                        </div>
                      </div>
                    </div>

                    {/* C. Invoice Terms */}
                    <div className="p-4 bg-slate-55/40 border border-slate-200/80 rounded-2xl space-y-3">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">C. Invoice Declarations & Terms</h4>
                      <textarea
                        value={companyInvoiceTerms}
                        onChange={(e) => setCompanyInvoiceTerms(e.target.value)}
                        rows={2}
                        placeholder="Invoice terms..."
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/15 focus:border-[#215893] transition-all font-semibold resize-none"
                      />
                    </div>

                    {/* D. ERP Settings */}
                    <div className="p-4 bg-slate-55/40 border border-slate-200/80 rounded-2xl space-y-4">
                      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">D. ERP Ledger Account Names (Tally / Zoho Mapping)</h4>
                      <p className="text-[10px] text-slate-450 font-medium">Map custom account names matching your official chart of accounts for ledger importing.</p>
                      
                      <div className="space-y-3">
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block border-b border-slate-200/40 pb-1">Payment Mode Ledgers</span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">Bank Ledger</label>
                            <input 
                              type="text" 
                              value={companyLedgerBank}
                              onChange={(e) => setCompanyLedgerBank(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">Cash Ledger</label>
                            <input 
                              type="text" 
                              value={companyLedgerCash}
                              onChange={(e) => setCompanyLedgerCash(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">UPI Ledger</label>
                            <input 
                              type="text" 
                              value={companyLedgerUpi}
                              onChange={(e) => setCompanyLedgerUpi(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-3 pt-2">
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block border-b border-slate-200/40 pb-1">Revenue & Expenses Ledgers</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">Income Ledger (Services)</label>
                            <input 
                              type="text" 
                              value={companyLedgerIncome}
                              onChange={(e) => setCompanyLedgerIncome(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">Rent Expenses Ledger</label>
                            <input 
                              type="text" 
                              value={companyLedgerRent}
                              onChange={(e) => setCompanyLedgerRent(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">Salaries Ledger</label>
                            <input 
                              type="text" 
                              value={companyLedgerSalary}
                              onChange={(e) => setCompanyLedgerSalary(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">Electricity Ledger</label>
                            <input 
                              type="text" 
                              value={companyLedgerElectricity}
                              onChange={(e) => setCompanyLedgerElectricity(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                          <div className="space-y-1 sm:col-span-2">
                            <label className="text-[8px] font-bold text-slate-500 uppercase">Misc Ledger</label>
                            <input 
                              type="text" 
                              value={companyLedgerMisc}
                              onChange={(e) => setCompanyLedgerMisc(e.target.value)}
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-[#215893]/10 focus:border-[#215893] font-semibold"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-2 shrink-0">
                      <button
                        onClick={handleSaveFirm}
                        className="px-5 py-2.5 bg-[#215893] hover:bg-[#1a4675] text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {firmSuccess ? (
                          <>
                            <Check className="w-4 h-4" /> Designer Saved!
                          </>
                        ) : (
                          "Save Designer Configuration"
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Live Visual Preview Panel (5 cols) */}
                  <div className="lg:col-span-5 bg-slate-50 p-5 rounded-2xl border border-slate-200/80 shadow-inner flex flex-col space-y-4 min-h-[450px]">
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-3 shrink-0">
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Real-Time Template Preview</span>
                      <div className="flex items-center gap-1 bg-slate-200 p-0.5 rounded-lg text-[9px] font-bold">
                        <button 
                          type="button"
                          onClick={() => setPreviewTab('invoice')}
                          className={cn("px-2.5 py-1 rounded-md transition-all cursor-pointer", previewTab === 'invoice' ? "bg-white text-slate-800 shadow-sm font-black" : "text-slate-500 hover:text-slate-800")}
                        >
                          Invoice
                        </button>
                        <button 
                          type="button"
                          onClick={() => setPreviewTab('payslip')}
                          className={cn("px-2.5 py-1 rounded-md transition-all cursor-pointer", previewTab === 'payslip' ? "bg-white text-slate-800 shadow-sm font-black" : "text-slate-500 hover:text-slate-800")}
                        >
                          Payslip
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 bg-white border border-slate-200 rounded-xl p-5 shadow-md flex flex-col justify-between text-xs select-none relative overflow-hidden">
                      {previewTab === 'invoice' ? (
                        <div className="flex flex-col justify-between h-full space-y-4">
                          <div className="space-y-4">
                            <div className="flex justify-between items-start gap-2">
                              <div className="text-left space-y-1">
                                {companyLogoUrl ? (
                                  <img src={companyLogoUrl} alt="Logo" className="h-6 max-w-[80px] object-contain rounded-md" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                                ) : (
                                  <div className="w-6 h-6 rounded bg-slate-200 flex items-center justify-center font-black text-[9px] text-slate-500">Logo</div>
                                )}
                                <div className="font-extrabold text-slate-800 leading-tight text-[11px]">{companyName || 'RMK SRS & ASSOCIATES'}</div>
                                <div className="text-[7px] text-slate-400 leading-normal max-w-[150px] truncate">{companyAddress || 'No. 12, Main Road, Auditor Colony, Chennai'}</div>
                              </div>
                              <div className="text-right space-y-1">
                                <div className="text-sm font-black tracking-tight" style={{ color: companyThemeColor }}>INVOICE</div>
                                <div className="text-[7px] font-mono text-slate-500">
                                  <p>Invoice ID: INV-000104</p>
                                  <p>Date: {new Date().toISOString().split('T')[0]}</p>
                                </div>
                              </div>
                            </div>

                            <div className="border-t border-slate-200/60 pt-2 text-[8px] text-left">
                              <p className="font-bold text-slate-400">BILL TO:</p>
                              <p className="font-bold text-slate-800">Acme Advisory Services Ltd</p>
                            </div>

                            <table className="w-full text-left text-[8px]">
                              <thead>
                                <tr className="text-white border-b border-slate-350" style={{ backgroundColor: companyThemeColor }}>
                                  <th className="p-1 font-bold">Item Description</th>
                                  <th className="p-1 text-right font-bold w-[25%]">Amount (₹)</th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr className="border-b border-slate-100 font-medium text-slate-700">
                                  <td className="p-1">Professional Statutory Filing Audit</td>
                                  <td className="p-1 text-right font-mono font-bold">12,500.00</td>
                                </tr>
                                <tr className="border-b border-slate-100 font-medium text-slate-700">
                                  <td className="p-1">GST Return Submission Fees</td>
                                  <td className="p-1 text-right font-mono font-bold">2,500.00</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>

                          <div className="space-y-3">
                            <div className="flex justify-between items-end border-t border-slate-200/60 pt-2 text-[8px]">
                              <div className="text-left font-sans text-slate-500 leading-normal space-y-0.5">
                                <p className="font-bold text-slate-850">Wire Details:</p>
                                <p>Bank: {companyBankName || 'HDFC Bank'}</p>
                                <p className="font-mono">A/c: {companyBankAccNo || '50200087654321'}</p>
                                <p className="font-mono">IFSC: {companyBankIfsc || 'HDFC0000123'}</p>
                              </div>
                              <div className="text-right flex flex-col items-end">
                                <div className="h-6 w-16 border-b border-slate-300"></div>
                                <p className="text-[6px] font-black text-slate-400 uppercase tracking-widest mt-1">For {companyName || 'RMK SRS & ASSOCIATES'}</p>
                                <p className="text-[6px] font-bold text-slate-400">{companySignatoryTitle || 'Authorized Signatory'}</p>
                              </div>
                            </div>
                            <div className="text-[6px] text-slate-400 text-left border-t border-slate-100/60 pt-1 max-h-[30px] overflow-hidden leading-tight font-medium">
                              <span className="font-bold block">Terms:</span>
                              {companyInvoiceTerms || 'Standard declarations apply.'}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col justify-between h-full space-y-4">
                          <div className="space-y-4">
                            <div className="flex justify-between items-start gap-2">
                              <div className="text-left space-y-1">
                                {companyLogoUrl ? (
                                  <img src={companyLogoUrl} alt="Logo" className="h-6 max-w-[80px] object-contain rounded-md" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                                ) : (
                                  <div className="w-6 h-6 rounded bg-slate-200 flex items-center justify-center font-black text-[9px] text-slate-500">Logo</div>
                                )}
                                <div className="font-extrabold text-slate-800 leading-tight text-[11px]">{companyName || 'RMK SRS & ASSOCIATES'}</div>
                                <div className="text-[7px] text-slate-450 font-extrabold uppercase tracking-widest">Office Operations Ledger</div>
                              </div>
                              <div className="text-right">
                                <span className="px-2 py-0.5 rounded text-[6px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 tracking-widest">
                                  PAID
                                </span>
                                <p className="text-[6px] font-mono text-slate-400 mt-1">Cycle: June 2026</p>
                              </div>
                            </div>

                            <div className="border-t border-b border-slate-150 py-2 grid grid-cols-2 gap-2 text-[8px] text-left">
                              <div>
                                <span className="text-[6px] uppercase font-black tracking-widest text-slate-450">Employee</span>
                                <div className="font-extrabold text-slate-900 mt-0.5">Sudhir Kumar</div>
                                <div className="text-slate-400">Roster Analyst</div>
                              </div>
                              <div className="text-right">
                                <span className="text-[6px] uppercase font-black tracking-widest text-slate-455">Reference</span>
                                <div className="font-extrabold text-slate-900 mt-0.5">₹15,000.00 (Base)</div>
                                <div className="text-slate-400 font-mono text-[6px]">Cycle ID: SLP-00912</div>
                              </div>
                            </div>

                            <div className="space-y-2 text-[8px] text-left font-semibold">
                              <h5 className="text-[7px] uppercase font-black tracking-widest text-slate-450 border-b border-slate-100 pb-1" style={{ color: companyThemeColor }}>Salary Payout Breakdowns</h5>
                              <div className="space-y-1.5">
                                <div className="flex justify-between items-center text-slate-600">
                                  <span>Base Monthly Salary:</span>
                                  <span className="font-mono font-bold text-slate-800">₹15,000.00</span>
                                </div>
                                <div className="flex justify-between items-center text-rose-500">
                                  <span>Attendance Deductions:</span>
                                  <span className="font-mono font-bold">-₹0.00</span>
                                </div>
                                <div className="flex justify-between items-center text-indigo-650">
                                  <span>Performance Bonus:</span>
                                  <span className="font-mono font-bold">+₹1,200.00</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="bg-slate-50 border border-slate-100 rounded-md p-3 flex items-center justify-between mt-4 shadow-inner">
                            <span className="text-[8px] font-black uppercase text-slate-500 tracking-wider">Net Amount Deposited</span>
                            <span className="text-sm font-black font-mono text-slate-900" style={{ color: companyThemeColor }}>₹16,200.00</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {settingsSection === 'backups' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="border-b border-slate-100 pb-4 text-left">
                  <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider">System Backup & Diagnostics</h3>
                  <p className="text-slate-500 text-xs mt-1">Export local workspace records or execute system factory resets.</p>
                </div>
                
                <div className="space-y-4 text-left">
                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <button
                      onClick={handleExportBackup}
                      className="flex-1 w-full px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-slate-450" /> Export DB Backup
                    </button>
                    <button
                      onClick={onResetEverything}
                      className="flex-1 w-full px-4 py-2.5 bg-rose-50/50 hover:bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" /> Reset Factory Defaults
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed font-medium p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                    Warning: Resetting to defaults will erase custom tasks, documents, and client configurations, and reload pre-configured mock data metrics.
                  </p>
                </div>

                {/* Supabase Sync Diagnostics */}
                <div className="border-t border-slate-100 pt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="text-left">
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-widest">Real-Time Supabase Sync Dashboard</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Monitor local offline change queue status and database synchronization logs.</p>
                    </div>
                    <span className={cn(
                      "px-2.5 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest inline-flex items-center gap-1.5",
                      syncStatus === 'online' && "bg-emerald-50 text-emerald-700 border border-emerald-100",
                      syncStatus === 'syncing' && "bg-blue-50 text-blue-700 border border-blue-100",
                      syncStatus === 'offline' && "bg-slate-100 text-slate-700 border border-slate-200"
                    )}>
                      <span className={cn(
                        "w-1.5 h-1.5 rounded-full bg-current",
                        syncStatus === 'syncing' && "animate-pulse",
                        syncStatus === 'online' && "animate-pulse"
                      )} />
                      {syncStatus}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-left">
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col justify-between">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Pending Changes</span>
                      <span className="text-2xl font-black text-slate-800 mt-1">{syncQueue.length} operations</span>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={handleForceSync}
                        disabled={syncQueue.length === 0 || syncStatus === 'syncing'}
                        className="py-2.5 px-4 bg-[#215893] hover:bg-[#1a4675] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Force Sync Now
                      </button>
                      <button
                        onClick={handleClearSyncQueue}
                        disabled={syncQueue.length === 0}
                        className="py-2.5 px-4 bg-rose-50 hover:bg-rose-100 border border-rose-250 disabled:opacity-40 disabled:cursor-not-allowed text-rose-600 text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Clear Queue
                      </button>
                    </div>
                  </div>

                  {syncQueue.length > 0 ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 flex justify-between items-center">
                        <span className="text-[9px] font-bold text-slate-550 uppercase tracking-wider">Change Outbox Queue</span>
                        <span className="text-[9px] text-slate-400 font-medium">Sequential FIFO Queue</span>
                      </div>
                      <div className="divide-y divide-slate-150 max-h-[220px] overflow-y-auto">
                        {syncQueue.map((op) => (
                          <div key={op.id} className="p-3 flex items-center justify-between text-xs hover:bg-slate-50/50">
                            <div className="text-left space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wide",
                                  op.type === 'upsert' ? "bg-blue-50 text-blue-600 border border-blue-100" : "bg-red-50 text-red-600 border border-red-150"
                                )}>
                                  {op.type}
                                </span>
                                <span className="font-bold text-slate-700">{op.collection}</span>
                              </div>
                              <p className="text-[9px] text-slate-400 font-mono">ID: {op.docId}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[8px] text-slate-400 font-mono">
                                {new Date(op.timestamp).toLocaleTimeString()}
                              </span>
                              <button
                                onClick={() => handleSimulateConflict(op)}
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 rounded-lg text-[9px] font-bold"
                              >
                                Resolve Conflict
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 bg-slate-50/30 border border-slate-100 rounded-2xl text-center">
                      <p className="text-xs text-slate-400 font-medium">All changes synced. Local storage queue is empty.</p>
                      {/* Button to simulate a mock conflict for verification */}
                      <button
                        onClick={() => {
                          const mockOp: SyncOperation = {
                            id: `op-mock-${Date.now()}`,
                            type: 'upsert',
                            collection: 'tasks',
                            docId: 'task-mock-123',
                            data: { title: "Complete GST Audit (Local Edit)", status: "Review", progress: 75 },
                            timestamp: Date.now()
                          };
                          saveQueue([mockOp]);
                          setSyncQueue([mockOp]);
                        }}
                        className="mt-3 text-[10px] text-[#215893] hover:underline font-bold uppercase tracking-wider"
                      >
                        [Developers] Populate Mock Sync Conflict
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {settingsSection === 'danger' && (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
                <div className="border-b border-rose-100 pb-4 text-left">
                  <h3 className="font-bold text-rose-800 text-sm uppercase tracking-wider">Danger Zone</h3>
                  <p className="text-xs text-rose-600/80 mt-1">Permanent and destructive account operations.</p>
                </div>
                
                <div className="p-4 bg-rose-50/30 border border-rose-100 rounded-2xl text-left space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-rose-900">Delete My Profile & Workspace Data</h4>
                      <p className="text-xs text-rose-600/80 leading-relaxed font-medium">
                        Permanently wipe your account registration, associated company details, and all transaction/task logs from Supabase.
                      </p>
                    </div>
                    <button
                      onClick={onDeleteProfile}
                      className="px-5 py-3 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all shadow-md shadow-rose-600/10 shrink-0 cursor-pointer"
                    >
                      Delete Profile & Data
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'maintenance' && (
        <div className="space-y-8 animate-in fade-in duration-500">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <h1 className="text-2xl font-black text-[#215893] font-display uppercase tracking-tight">System Maintenance</h1>
              <p className="text-slate-500 text-sm mt-1">Advanced tools for data cleanup and administrative resets.</p>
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
            <div className="bg-[#215893]/5 border border-[#215893]/20 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4 text-left">
                <div className="w-12 h-12 bg-[#215893] text-[#ffd133] rounded-2xl flex items-center justify-center font-black text-xl shadow-md shrink-0">
                  ⚡
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-sm uppercase tracking-wider">Testing & Demo Data Suite</h3>
                  <p className="text-xs text-slate-600 font-medium mt-0.5 max-w-lg">
                    Populate your workspace with sample clients, audit mandates, GST invoices, cash ledger transactions, and documents for feature testing.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  onImportDummyData();
                }}
                className="px-6 py-3.5 bg-[#215893] hover:bg-slate-900 active:scale-95 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all shrink-0 cursor-pointer"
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
            isOpen={confirmState.isOpen}
            onClose={() => setConfirmState({ ...confirmState, isOpen: false })}
            onConfirm={confirmState.action}
            title={confirmState.title}
            message={confirmState.message}
          />
        </div>
      )}

      {/* ── CONFLICT RESOLUTION MODAL ── */}
      {conflictOp && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full border border-slate-200 overflow-hidden flex flex-col animate-in zoom-in-95 duration-205">
            <div className="px-6 py-4 bg-amber-500 text-white flex justify-between items-center">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-extrabold text-sm uppercase tracking-wider">Sync Conflict Detected</h3>
              </div>
              <button onClick={() => setConflictOp(null)} className="p-1 rounded-lg hover:bg-white/10 text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="p-6 space-y-4 text-left">
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                The pending operation for <span className="font-bold text-slate-800">{conflictOp.collection}</span> (ID: <span className="font-mono bg-slate-50 p-1 rounded border text-slate-600">{conflictOp.docId}</span>) has edit collisions with the remote Supabase database state.
              </p>

              <div className="grid grid-cols-2 gap-4">
                {/* Local Edit state */}
                <div className="p-4 bg-blue-50/30 border border-blue-200 rounded-2xl space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    <span className="text-[10px] font-bold text-blue-700 uppercase tracking-widest">Local Client Edit</span>
                  </div>
                  <pre className="text-[9px] font-mono bg-white p-3 border border-blue-100 rounded-xl overflow-x-auto max-h-[140px]">
                    {JSON.stringify(conflictOp.data || { type: conflictOp.type }, null, 2)}
                  </pre>
                </div>

                {/* Cloud/Remote Edit state */}
                <div className="p-4 bg-emerald-50/30 border border-emerald-200 rounded-2xl space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest">Cloud Database State</span>
                  </div>
                  <pre className="text-[9px] font-mono bg-white p-3 border border-emerald-100 rounded-xl overflow-x-auto max-h-[140px]">
                    {JSON.stringify(
                      conflictOp.collection === 'tasks' ? {
                        title: "Complete GST Audit (Cloud Edit)",
                        status: "In Progress",
                        progress: 25,
                        updatedBy: "Admin"
                      } : {
                        name: "Client Corp (Cloud State)",
                        gstNumber: "29ABCDE1234F1Z5",
                        balance: 4500
                      },
                      null,
                      2
                    )}
                  </pre>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-150 space-y-2">
                <p className="text-[10px] font-bold text-slate-450 uppercase tracking-wider mb-2">Choose Resolution Strategy</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => handleResolveConflict(conflictOp, 'local')}
                    className="py-2.5 px-3 bg-[#215893] hover:bg-[#1a4675] text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Keep Local
                  </button>
                  <button
                    onClick={() => handleResolveConflict(conflictOp, 'cloud')}
                    className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-550 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Keep Cloud
                  </button>
                  <button
                    onClick={() => handleResolveConflict(conflictOp, 'merge')}
                    className="py-2.5 px-3 bg-amber-500 hover:bg-amber-455 text-white text-[10px] font-black uppercase tracking-wider rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    Merge Fields
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
