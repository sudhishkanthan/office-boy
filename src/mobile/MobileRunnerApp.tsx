import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, Package, Clock, CheckCircle2, Search, Plus, 
  ArrowLeft, X, Building2, MapPin, UserCheck, 
  Calendar, RotateCcw, AlertTriangle, ShieldCheck, ChevronRight,
  Maximize2, Eye, RefreshCw, Send, Check, ChevronDown, LogOut,
  LayoutDashboard, FolderLock, Tag, Smartphone, Layers, CheckCircle,
  Wifi, WifiOff, UploadCloud, ChevronUp
} from 'lucide-react';
import { AppDocument, Client, Staff, User, Company, Task, PhysicalCustodyStatus } from '../types/task';
import { cn } from '../lib/utils';
import { flushSyncQueue, triggerFlush, addSyncListener, SyncStatus } from '../lib/cloudflareD1';

interface MobileRunnerAppProps {
  companies: Company[];
  activeCompanyId: string;
  onSwitchCompany: (companyId: string) => void;
  clients: Client[];
  documents: AppDocument[];
  setDocuments: React.Dispatch<React.SetStateAction<AppDocument[]>>;
  tasks?: Task[];
  staffList: Staff[];
  currentUser?: User | null;
  onLogout?: () => void;
  onExit?: () => void;
  appVersion?: string;
}

/**
 * High performance canvas-based image compressor.
 * Compresses phone camera photos (5-15MB) down to clean ~45-70KB JPEGs.
 * Prevents Cloudflare D1 HTTP payload rejects and localStorage quota crashes.
 */
export const compressImage = (file: File | Blob, maxWidth = 900, maxHeight = 900, quality = 0.72): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
};

export default function MobileRunnerApp({
  companies,
  activeCompanyId,
  onSwitchCompany,
  clients,
  documents,
  setDocuments,
  tasks = [],
  staffList,
  currentUser,
  onLogout,
  onExit,
  appVersion = '1.0.9'
}: MobileRunnerAppProps) {
  // Navigation Tabs: 'dashboard' | 'documents'
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'documents'>('dashboard');

  // Filter and Search in Documents screen
  const [activeCustodyFilter, setActiveCustodyFilter] = useState<'all' | 'in_office' | 'with_accountant' | 'ready_return' | 'returned'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Company Switcher Dropdown & User Modal
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Live Cloud Sync Status
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('online');
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [isManualSyncing, setIsManualSyncing] = useState(false);

  // Modals & Sheets
  const [showCaptureModal, setShowCaptureModal] = useState(false);
  const [returnDispatchDoc, setReturnDispatchDoc] = useState<AppDocument | null>(null);
  const [returnedToInput, setReturnedToInput] = useState('');
  const [returnProofPhoto, setReturnProofPhoto] = useState<string | null>(null);
  const [inspectPhoto, setInspectPhoto] = useState<{ url: string; title: string } | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);

  // New Bag Entry Form State
  const [newBagImage, setNewBagImage] = useState<string | null>(null);
  const [newCoverImage, setNewCoverImage] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState(clients[0]?.id || '');
  const [bagToken, setBagToken] = useState(`BAG-${Date.now().toString().slice(-4)}`);
  const [rackLocation, setRackLocation] = useState('Rack A - Shelf 1');
  const [givenBy, setGivenBy] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [category, setCategory] = useState<AppDocument['category']>('GST');
  const [purpose, setPurpose] = useState<'Ready to Work' | 'Shelf'>('Ready to Work');
  const [notes, setNotes] = useState('');

  // Hidden File Inputs for native mobile camera capture
  const bagCameraInputRef = useRef<HTMLInputElement>(null);
  const coverCameraInputRef = useRef<HTMLInputElement>(null);
  const returnProofInputRef = useRef<HTMLInputElement>(null);

  // Active Company
  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];

  // Subscribe to Cloudflare D1 real-time sync status
  useEffect(() => {
    const unsub = addSyncListener((status, count) => {
      setSyncStatus(status);
      setPendingQueueCount(count);
    });
    return unsub;
  }, []);

  // Update selected client if clients list changes
  useEffect(() => {
    if (!selectedClientId && clients.length > 0) {
      setSelectedClientId(clients[0].id);
    }
  }, [clients, selectedClientId]);

  // Persistent local cache recovery for mobile runner documents
  useEffect(() => {
    const cacheKey = `mobile-runner-cache-${activeCompanyId || 'default'}`;
    try {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cachedDocs: AppDocument[] = JSON.parse(cachedRaw);
        if (Array.isArray(cachedDocs) && cachedDocs.length > 0) {
          // If local state is missing some documents from cache, merge them
          setDocuments(prev => {
            const existingIds = new Set(prev.map(p => p.id));
            const missing = cachedDocs.filter(c => !existingIds.has(c.id));
            if (missing.length > 0) {
              return [...missing, ...prev];
            }
            return prev;
          });
        }
      }
    } catch (e) {
      console.warn("Could not read runner cache", e);
    }
  }, [activeCompanyId]);

  // Keep local backup cache updated whenever documents change
  useEffect(() => {
    const cacheKey = `mobile-runner-cache-${activeCompanyId || 'default'}`;
    try {
      if (documents.length > 0) {
        const physicalOnly = documents.filter(d => d.type === 'Physical');
        localStorage.setItem(cacheKey, JSON.stringify(physicalOnly));
      }
    } catch (e) {
      console.warn("Could not write runner cache", e);
    }
  }, [documents, activeCompanyId]);

  // Filter physical documents
  const physicalDocs = documents.filter(d => d.type === 'Physical');

  const inOfficeCount = physicalDocs.filter(d => !d.physicalStatus || d.physicalStatus === 'In Office').length;
  const withAccountantCount = physicalDocs.filter(d => d.physicalStatus === 'With Accountant').length;
  const readyReturnCount = physicalDocs.filter(d => d.physicalStatus === 'Ready to Return').length;
  const returnedCount = physicalDocs.filter(d => d.physicalStatus === 'Returned').length;
  const todayStr = new Date().toISOString().split('T')[0];
  const receivedTodayCount = physicalDocs.filter(d => d.addedDate === todayStr).length;

  const filteredDocs = physicalDocs.filter(doc => {
    const status = doc.physicalStatus || 'In Office';
    if (activeCustodyFilter === 'in_office' && status !== 'In Office') return false;
    if (activeCustodyFilter === 'with_accountant' && status !== 'With Accountant') return false;
    if (activeCustodyFilter === 'ready_return' && status !== 'Ready to Return') return false;
    if (activeCustodyFilter === 'returned' && status !== 'Returned') return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      doc.clientName.toLowerCase().includes(q) ||
      (doc.bagTokenNumber || '').toLowerCase().includes(q) ||
      (doc.rackLocation || '').toLowerCase().includes(q) ||
      (doc.name || '').toLowerCase().includes(q) ||
      (doc.givenBy || '').toLowerCase().includes(q)
    );
  });

  // Handle Photo Capture from File Input with automatic canvas compression
  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>, target: 'bag' | 'cover' | 'returnProof') => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressingPhoto(true);
    try {
      const compressed = await compressImage(file, 900, 900, 0.72);
      if (target === 'bag') setNewBagImage(compressed);
      if (target === 'cover') setNewCoverImage(compressed);
      if (target === 'returnProof') setReturnProofPhoto(compressed);
    } catch (err) {
      console.error("Image compression error:", err);
      // Fallback to raw reader if canvas fails
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        if (target === 'bag') setNewBagImage(result);
        if (target === 'cover') setNewCoverImage(result);
        if (target === 'returnProof') setReturnProofPhoto(result);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressingPhoto(false);
      // Reset input value so same photo can be picked again if needed
      e.target.value = '';
    }
  };

  // Submit New Bag & Physical Document
  const handleCreateBagEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientId) {
      alert("Please select a client.");
      return;
    }

    const matchedClient = clients.find(c => c.id === selectedClientId);
    const clientName = matchedClient?.name || 'Unknown Client';
    const effectiveCompanyId = activeCompanyId || (currentUser as any)?.companyId || companies[0]?.id || 'my-company';

    const newDocId = `doc-phys-${Date.now()}`;
    const newDoc: AppDocument = {
      id: newDocId,
      name: documentName.trim() || `${category} Books & Documents (${bagToken})`,
      category: category,
      type: 'Physical',
      clientId: selectedClientId,
      clientName: clientName,
      status: 'Pending Review',
      physicalStatus: 'In Office',
      bagTokenNumber: bagToken,
      rackLocation: rackLocation,
      bagImageUrl: newBagImage || 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=800&auto=format&fit=crop&q=80',
      coverPageImageUrl: newCoverImage || 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=800&auto=format&fit=crop&q=80',
      givenBy: givenBy.trim() || 'Client Representative',
      bagNotes: notes.trim() || `Inward bag logged via Mobile Runner app for ${purpose}.`,
      addedDate: new Date().toISOString().split('T')[0],
      size: 'Physical Bundle',
      uploadedBy: currentUser?.name || 'Runner',
      receivedById: currentUser?.id || 'runner',
      receivedByName: currentUser?.name || 'Runner',
      purpose: purpose,
      companyId: effectiveCompanyId
    };

    // Save to state and trigger sync
    setDocuments(prev => [newDoc, ...prev]);
    triggerFlush();

    // Reset Form
    setNewBagImage(null);
    setNewCoverImage(null);
    setDocumentName('');
    setGivenBy('');
    setNotes('');
    setBagToken(`BAG-${Date.now().toString().slice(-4)}`);
    setShowCaptureModal(false);
  };

  // Submit Client Handover / Return Dispatch
  const handleConfirmReturnDispatch = () => {
    if (!returnDispatchDoc) return;
    if (!returnedToInput.trim()) {
      alert("Please enter the name of the person receiving the documents.");
      return;
    }

    const updatedDoc: AppDocument = {
      ...returnDispatchDoc,
      physicalStatus: 'Returned',
      returnedTo: returnedToInput.trim(),
      returnedDate: new Date().toISOString().split('T')[0],
      returnedProofImageUrl: returnProofPhoto || returnDispatchDoc.returnedProofImageUrl
    };

    setDocuments(prev => prev.map(d => d.id === updatedDoc.id ? updatedDoc : d));
    triggerFlush();

    setReturnDispatchDoc(null);
    setReturnedToInput('');
    setReturnProofPhoto(null);
  };

  // Quick Custody Status Switcher
  const handleUpdateCustodyStatus = (docId: string, newStatus: PhysicalCustodyStatus) => {
    setDocuments(prev => prev.map(d => {
      if (d.id === docId) {
        return {
          ...d,
          physicalStatus: newStatus,
          returnedDate: newStatus === 'Returned' ? new Date().toISOString().split('T')[0] : d.returnedDate
        };
      }
      return d;
    }));
    triggerFlush();
  };

  // Manual Trigger Sync
  const handleManualSync = async () => {
    setIsManualSyncing(true);
    try {
      await flushSyncQueue();
    } catch (e) {
      console.error("Manual sync error:", e);
    } finally {
      setTimeout(() => setIsManualSyncing(false), 600);
    }
  };

  return (
    <div className="min-h-screen bg-[#ebebf0] text-slate-800 font-sans flex flex-col antialiased pb-36 overflow-y-auto" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
      {/* ─── SCALED-UP MOBILE HEADER BAR ─── */}
      <header className="min-h-[64px] bg-[#215893] border-b-2 border-[#ffd133] flex items-center justify-between px-3.5 py-2.5 shrink-0 sticky top-0 z-30 shadow-md text-white">
        {/* Left: Brand Icon & Company Selector */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 bg-white/10 border border-white/20 rounded-2xl flex items-center justify-center shadow-md shrink-0">
            <Smartphone className="w-5 h-5 text-[#ffd133]" />
          </div>

          {/* Company Selector Dropdown Button (Scaled Up) */}
          <div className="relative min-w-0">
            <button
              onClick={() => setIsCompanyDropdownOpen(!isCompanyDropdownOpen)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 transition-all text-left max-w-[190px] sm:max-w-[280px]"
            >
              <Building2 className="w-4 h-4 shrink-0 text-[#ffd133]" />
              <div className="min-w-0 flex flex-col">
                <span className="text-[10px] uppercase tracking-wider text-white/70 font-black leading-none">Firm</span>
                <span className="text-sm font-black text-white truncate leading-tight mt-0.5">
                  {activeCompany?.name || 'Select Company'}
                </span>
              </div>
              <ChevronDown className={cn("w-4 h-4 text-white/80 shrink-0 transition-transform duration-200 ml-1", isCompanyDropdownOpen ? "rotate-180" : "")} />
            </button>

            {isCompanyDropdownOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsCompanyDropdownOpen(false)} />
                <div className="absolute left-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-2 py-3 space-y-1 animate-in fade-in slide-in-from-top-2 duration-150 text-slate-900">
                  <div className="px-3 pb-2 text-xs font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 flex items-center justify-between">
                    <span>Select Firm</span>
                    <span className="text-[11px] text-[#215893] font-black">{companies.length} Firms</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1">
                    {companies.map((company) => {
                      const isActive = company.id === activeCompanyId;
                      return (
                        <button
                          key={company.id}
                          onClick={() => {
                            onSwitchCompany(company.id);
                            setIsCompanyDropdownOpen(false);
                          }}
                          className={cn(
                            "w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-sm font-semibold transition-all hover:bg-slate-50",
                            isActive ? "text-[#215893] bg-[#215893]/10 font-black" : "text-slate-700"
                          )}
                        >
                          <div className="truncate pr-2">
                            <p className="truncate text-sm font-bold">{company.name}</p>
                            {company.gstNumber && <p className="text-[11px] text-slate-400 truncate">{company.gstNumber}</p>}
                          </div>
                          {isActive && <CheckCircle className="w-5 h-5 text-[#215893] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Instant Sync Button & Profile */}
        <div className="flex items-center gap-2">
          {/* Live Sync Status & Tap-to-Sync Button */}
          <button
            onClick={handleManualSync}
            disabled={isManualSyncing}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all active:scale-95 text-xs font-black",
              syncStatus === 'syncing' || isManualSyncing
                ? "bg-blue-500/20 border-blue-400/40 text-blue-200"
                : syncStatus === 'online'
                ? "bg-emerald-500/20 border-emerald-400/30 text-emerald-200"
                : "bg-amber-500/20 border-amber-400/30 text-amber-200"
            )}
          >
            <RefreshCw className={cn(
              "w-4 h-4",
              (syncStatus === 'syncing' || isManualSyncing) && "animate-spin text-[#ffd133]"
            )} />
            <span className="hidden xs:inline">
              {syncStatus === 'syncing' || isManualSyncing
                ? "Syncing"
                : pendingQueueCount > 0
                ? `${pendingQueueCount} Queued`
                : "Synced"}
            </span>
          </button>

          {/* User Profile Pill */}
          <div className="relative">
            <button
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              className="flex items-center gap-1.5 p-1 pl-1.5 pr-1.5 rounded-xl bg-white/10 hover:bg-white/20 transition-all text-left"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#ffd133] to-amber-500 text-slate-900 flex items-center justify-center font-black text-sm shadow-sm">
                {currentUser?.name?.charAt(0) || 'R'}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-white/80" />
            </button>

            {isUserMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-60 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-2.5 text-slate-900 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="font-black text-sm text-slate-900 truncate">{currentUser?.name || 'Runner'}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{currentUser?.email || currentUser?.username}</p>
                    <span className="inline-block mt-1.5 text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-md bg-blue-50 text-[#215893] border border-blue-100">
                      {currentUser?.role || 'Staff'} Runner
                    </span>
                  </div>

                  <div className="pt-2 space-y-1">
                    {onExit && (
                      <button
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onExit();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all"
                      >
                        <ArrowLeft className="w-4 h-4 text-slate-400" />
                        <span>Exit Mobile Runner</span>
                      </button>
                    )}

                    {onLogout && (
                      <button
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-bold text-rose-600 hover:bg-rose-50 transition-all"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        <span>Log Out</span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ─── MAIN CONTENT AREA (SCALED UP FOR MOBILE) ─── */}
      <main className="flex-1 p-3.5 sm:p-5 max-w-4xl mx-auto w-full space-y-4">
        {currentScreen === 'dashboard' ? (
          /* ══════════════════════════════════════════════════════════════════════════ */
          /* SCREEN 1: RUNNER MOBILE-FIRST DASHBOARD (SCALED UP)                        */
          /* ══════════════════════════════════════════════════════════════════════════ */
          <div className="space-y-4 animate-in fade-in duration-200">
            {/* Greeting & Quick Inward Hero Banner */}
            <div className="bg-gradient-to-br from-[#215893] via-[#1c4d80] to-[#12365a] text-white p-4 sm:p-5 rounded-3xl shadow-sm border-b-4 border-[#ffd133] space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#ffd133] bg-white/10 px-2.5 py-1 rounded-md">
                    Physical Vault Runner
                  </span>
                  <h1 className="text-xl sm:text-2xl font-black font-display tracking-tight text-white mt-2 leading-tight">
                    Hello, {currentUser?.name || 'Runner'}
                  </h1>
                  <p className="text-xs text-white/80 mt-1 leading-snug">
                    Bags & records for <strong className="text-[#ffd133]">{activeCompany?.name}</strong>.
                  </p>
                </div>
              </div>

              {/* Scaled-up Hero Action Button */}
              <button
                onClick={() => setShowCaptureModal(true)}
                className="w-full py-3 px-4 bg-[#ffd133] hover:bg-[#ffc814] text-slate-950 font-black text-sm rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <Camera className="w-5 h-5 text-slate-950" />
                <span>+ Inward New Physical Bag</span>
              </button>
            </div>

            {/* Scaled-Up 2x2 Metric Cards (Big Numbers & Clear Labels) */}
            <div className="grid grid-cols-2 gap-3">
              {/* Card 1: In Office (On Shelf) */}
              <div 
                onClick={() => {
                  setActiveCustodyFilter('in_office');
                  setCurrentScreen('documents');
                }}
                className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between min-h-[105px]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">In Office</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-black text-slate-900 font-display mt-2">{inOfficeCount}</div>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">On shelves / racks</p>
              </div>

              {/* Card 2: With Accountant */}
              <div 
                onClick={() => {
                  setActiveCustodyFilter('with_accountant');
                  setCurrentScreen('documents');
                }}
                className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between min-h-[105px]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Under Work</span>
                  <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#215893] flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-black text-slate-900 font-display mt-2">{withAccountantCount}</div>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">With CA / Audit team</p>
              </div>

              {/* Card 3: Ready to Return */}
              <div 
                onClick={() => {
                  setActiveCustodyFilter('ready_return');
                  setCurrentScreen('documents');
                }}
                className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between min-h-[105px]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Ready Return</span>
                  <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                    <RotateCcw className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-black text-slate-900 font-display mt-2">{readyReturnCount}</div>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Awaiting client pickup</p>
              </div>

              {/* Card 4: Received Today */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col justify-between min-h-[105px]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">Today Intake</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl font-black text-slate-900 font-display mt-2">{receivedTodayCount}</div>
                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">Logged today</p>
              </div>
            </div>

            {/* Quick Handover Dispatch Banner */}
            {readyReturnCount > 0 && (
              <div className="bg-amber-500 text-slate-950 p-4 rounded-2xl shadow-sm flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black flex items-center gap-1.5">
                    <RotateCcw className="w-4 h-4" />
                    <span>{readyReturnCount} Bag(s) Ready to Handover</span>
                  </h3>
                  <p className="text-xs font-bold text-slate-900/80 mt-0.5">Audit complete. Ready for client delivery.</p>
                </div>
                <button
                  onClick={() => {
                    setActiveCustodyFilter('ready_return');
                    setCurrentScreen('documents');
                  }}
                  className="px-3.5 py-2 bg-slate-950 text-white text-xs font-black rounded-xl shrink-0 active:scale-95"
                >
                  Deliver
                </button>
              </div>
            )}

            {/* Recent Inward Intake List (Scaled-Up Mobile Cards) */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden space-y-0">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-black text-slate-900">Recent Inward Document Bags</h2>
                  <p className="text-xs text-slate-500">Quick view of latest tokens & shelf tags</p>
                </div>
                <button
                  onClick={() => setCurrentScreen('documents')}
                  className="text-xs font-bold text-[#215893] hover:underline flex items-center gap-1 py-1 px-2"
                >
                  <span>View All</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {physicalDocs.slice(0, 5).map((doc) => (
                  <div key={doc.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Photo Thumbnail */}
                      <div 
                        onClick={() => setInspectPhoto({ url: doc.bagImageUrl || '', title: `${doc.clientName} - Bag Photo` })}
                        className="w-13 h-13 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 cursor-pointer relative"
                      >
                        {doc.bagImageUrl ? (
                          <img src={doc.bagImageUrl} alt="Bag" className="w-full h-full object-cover" />
                        ) : (
                          <Package className="w-6 h-6 text-slate-400 m-auto mt-3" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-xs font-black bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md border border-indigo-100">
                            {doc.bagTokenNumber || 'BAG-0000'}
                          </span>
                          <span className="text-xs font-black text-slate-900 truncate">{doc.clientName}</span>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-1">{doc.name}</p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-emerald-600" />
                            {doc.rackLocation || 'Shelf Unassigned'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      <span className={cn(
                        "text-[10px] font-black px-2.5 py-1.5 rounded-xl uppercase tracking-wider block text-center",
                        (!doc.physicalStatus || doc.physicalStatus === 'In Office') && "bg-amber-100 text-amber-800",
                        doc.physicalStatus === 'With Accountant' && "bg-blue-100 text-blue-800",
                        doc.physicalStatus === 'Ready to Return' && "bg-purple-100 text-purple-800",
                        doc.physicalStatus === 'Returned' && "bg-slate-100 text-slate-600"
                      )}>
                        {doc.physicalStatus || 'In Office'}
                      </span>
                    </div>
                  </div>
                ))}

                {physicalDocs.length === 0 && (
                  <div className="p-8 text-center text-slate-400">
                    <Package className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-bold text-slate-600">No physical document bags logged yet.</p>
                    <button
                      onClick={() => setShowCaptureModal(true)}
                      className="mt-3 px-4 py-2 bg-[#215893] text-white text-xs font-bold rounded-xl active:scale-95"
                    >
                      + Log First Bag
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ══════════════════════════════════════════════════════════════════════════ */
          /* SCREEN 2: PHYSICAL DOCUMENTS VAULT (SCALED UP FOR MOBILE)                 */
          /* ══════════════════════════════════════════════════════════════════════════ */
          <div className="space-y-3.5 animate-in fade-in duration-200">
            {/* Search Input (Scaled Up - 48px Height) */}
            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search client, token (e.g. BAG-0042), or shelf..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#215893]/30"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Custody Filter Pills (Scaled Up) */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs no-scrollbar">
                {[
                  { id: 'all', label: 'All', count: physicalDocs.length },
                  { id: 'in_office', label: 'In Office', count: inOfficeCount },
                  { id: 'with_accountant', label: 'Under Work', count: withAccountantCount },
                  { id: 'ready_return', label: 'Ready Return', count: readyReturnCount },
                  { id: 'returned', label: 'Returned', count: returnedCount }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveCustodyFilter(tab.id as any)}
                    className={cn(
                      "px-3.5 py-2 rounded-xl font-bold whitespace-nowrap transition-all flex items-center gap-1.5 text-xs shrink-0 active:scale-95",
                      activeCustodyFilter === tab.id
                        ? "bg-[#215893] text-white shadow-sm"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    )}
                  >
                    <span>{tab.label}</span>
                    <span className={cn(
                      "text-[10px] px-2 py-0.5 rounded-full font-black",
                      activeCustodyFilter === tab.id ? "bg-[#ffd133] text-slate-900" : "bg-slate-200 text-slate-600"
                    )}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Documents List (Scaled Up Mobile Cards) */}
            <div className="space-y-3">
              {filteredDocs.map((doc) => {
                const status = doc.physicalStatus || 'In Office';
                return (
                  <div
                    key={doc.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 hover:border-slate-300 transition-all space-y-3"
                  >
                    {/* Header Row: Token, Category, Client, Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-black bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-md border border-indigo-100">
                            {doc.bagTokenNumber || 'BAG-0000'}
                          </span>
                          <span className="text-xs font-black text-[#215893] bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                            {doc.category || 'General'}
                          </span>
                          <span className="text-xs text-slate-400">Intake: {doc.addedDate}</span>
                        </div>
                        <h3 className="text-base font-black text-slate-900 mt-1.5 truncate">{doc.clientName}</h3>
                        <p className="text-xs text-slate-600 leading-snug mt-0.5">{doc.name}</p>
                      </div>

                      {/* Status Badge */}
                      <span className={cn(
                        "text-[10px] font-black px-2.5 py-1 rounded-xl uppercase tracking-wider shrink-0 mt-0.5",
                        status === 'In Office' && "bg-amber-100 text-amber-800",
                        status === 'With Accountant' && "bg-blue-100 text-blue-800",
                        status === 'Ready to Return' && "bg-purple-100 text-purple-800",
                        status === 'Returned' && "bg-slate-100 text-slate-600"
                      )}>
                        {status}
                      </span>
                    </div>

                    {/* Dual Camera Photo Slots */}
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      {/* Slot 1: Bag Photo */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">1. Bag Photo</span>
                        <div 
                          onClick={() => doc.bagImageUrl && setInspectPhoto({ url: doc.bagImageUrl, title: `${doc.clientName} - Physical Bag Photo` })}
                          className="h-28 bg-slate-100 rounded-xl border border-slate-200 overflow-hidden cursor-pointer relative flex items-center justify-center active:opacity-90"
                        >
                          {doc.bagImageUrl ? (
                            <>
                              <img src={doc.bagImageUrl} alt="Bag" className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/20 flex items-center justify-center text-white text-[11px] font-bold opacity-0 active:opacity-100 transition-opacity">
                                <Maximize2 className="w-4 h-4 mr-1" /> Tap to View
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 font-bold">No Photo</span>
                          )}
                        </div>
                      </div>

                      {/* Slot 2: Top Cover Photo */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">2. Cover / Challan</span>
                        <div 
                          onClick={() => doc.coverPageImageUrl && setInspectPhoto({ url: doc.coverPageImageUrl, title: `${doc.clientName} - Cover Page Photo` })}
                          className="h-28 bg-slate-100 rounded-xl border border-slate-200 overflow-hidden cursor-pointer relative flex items-center justify-center active:opacity-90"
                        >
                          {doc.coverPageImageUrl ? (
                            <>
                              <img src={doc.coverPageImageUrl} alt="Cover" className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-black/20 flex items-center justify-center text-white text-[11px] font-bold opacity-0 active:opacity-100 transition-opacity">
                                <Maximize2 className="w-4 h-4 mr-1" /> Tap to View
                              </div>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 font-bold">No Cover</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Metadata & Actions Row */}
                    <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className="font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/80 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{doc.rackLocation || 'Shelf Unassigned'}</span>
                        </span>
                        <span className="text-slate-600 font-medium text-xs">
                          By: <strong className="text-slate-800">{doc.givenBy || 'Client'}</strong>
                        </span>
                      </div>

                      {/* Action Controls (Scaled Up Touch Targets) */}
                      <div className="flex items-center gap-2 pt-1 sm:pt-0">
                        {status === 'Ready to Return' ? (
                          <button
                            onClick={() => setReturnDispatchDoc(doc)}
                            className="w-full sm:w-auto px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-sm active:scale-95"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Handover to Client</span>
                          </button>
                        ) : status === 'Returned' ? (
                          <div className="w-full sm:w-auto text-xs text-slate-500 font-bold bg-slate-100 px-3 py-2 rounded-xl text-center">
                            Returned to: {doc.returnedTo || 'Client'} ({doc.returnedDate})
                          </div>
                        ) : (
                          <div className="w-full flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-500 shrink-0">Custody:</span>
                            <select
                              value={status}
                              onChange={(e) => handleUpdateCustodyStatus(doc.id, e.target.value as PhysicalCustodyStatus)}
                              className="flex-1 py-2 px-3 text-xs font-black text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                            >
                              <option value="In Office">In Office (Shelf)</option>
                              <option value="With Accountant">With Accountant</option>
                              <option value="Ready to Return">Ready to Return</option>
                              <option value="Returned">Returned to Client</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredDocs.length === 0 && (
                <div className="bg-white p-8 text-center rounded-2xl border border-slate-200 shadow-sm text-slate-400">
                  <Package className="w-12 h-12 mx-auto mb-2 opacity-40 text-slate-400" />
                  <p className="text-sm font-bold text-slate-700">No physical document bags found.</p>
                  <p className="text-xs text-slate-400 mt-1">Try clearing your search query or log a new physical bag intake.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ─── STICKY BOTTOM NAVIGATION BAR (MOBILE FIRST & SCALED UP) ─── */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-xl z-40 px-3 pt-1.5 pb-2.5 flex items-center justify-around">
        {/* Tab 1: Dashboard */}
        <button
          onClick={() => setCurrentScreen('dashboard')}
          className={cn(
            "flex flex-col items-center justify-center py-1 px-3 rounded-2xl transition-all min-w-[68px] active:scale-95",
            currentScreen === 'dashboard'
              ? "text-[#215893] font-black"
              : "text-slate-500 hover:text-slate-900"
          )}
        >
          <div className={cn(
            "p-1.5 rounded-xl transition-all",
            currentScreen === 'dashboard' ? "bg-[#215893]/10" : "bg-transparent"
          )}>
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <span className="text-[11px] mt-0.5">Dashboard</span>
        </button>

        {/* Tab 2: Elevated Inward Action Button */}
        <button
          onClick={() => setShowCaptureModal(true)}
          className="flex flex-col items-center justify-center -mt-6 group active:scale-95"
        >
          <div className="w-14 h-14 bg-[#215893] text-white rounded-full shadow-2xl flex items-center justify-center border-4 border-white group-hover:bg-[#1a4b80] transition-transform">
            <Camera className="w-6 h-6 text-[#ffd133]" />
          </div>
          <span className="text-[11px] font-black text-[#215893] mt-1">+ Inward</span>
        </button>

        {/* Tab 3: Physical Documents Vault */}
        <button
          onClick={() => setCurrentScreen('documents')}
          className={cn(
            "flex flex-col items-center justify-center py-1 px-3 rounded-2xl transition-all min-w-[68px] relative active:scale-95",
            currentScreen === 'documents'
              ? "text-[#215893] font-black"
              : "text-slate-500 hover:text-slate-900"
          )}
        >
          <div className={cn(
            "p-1.5 rounded-xl transition-all relative",
            currentScreen === 'documents' ? "bg-[#215893]/10" : "bg-transparent"
          )}>
            <FolderLock className="w-5 h-5" />
            {physicalDocs.length > 0 && (
              <span className="absolute -top-1 -right-2 text-[9px] bg-[#ffd133] text-slate-950 font-black px-1.5 py-0.2 rounded-full shadow-xs">
                {physicalDocs.length}
              </span>
            )}
          </div>
          <span className="text-[11px] mt-0.5">Bags Vault</span>
        </button>
      </nav>

      {/* ══════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL 1: INWARD PHYSICAL BAG CAMERA LOGGER (MOBILE FULLSCREEN SHEET)       */}
      {/* ══════════════════════════════════════════════════════════════════════════ */}
      {showCaptureModal && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/70 backdrop-blur-sm justify-end sm:justify-center sm:p-4">
          <div className="bg-white w-full max-w-xl rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in slide-in-from-bottom duration-200">
            {/* Modal Header */}
            <div className="bg-[#215893] text-white px-4 py-3.5 border-b-2 border-[#ffd133] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Camera className="w-5 h-5 text-[#ffd133]" />
                <h2 className="font-display font-black text-base text-white">Inward Physical Document Bag</h2>
              </div>
              <button
                onClick={() => setShowCaptureModal(false)}
                className="text-white/80 hover:text-white p-1.5 rounded-xl hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Content */}
            <form onSubmit={handleCreateBagEntry} className="p-4 space-y-4 overflow-y-auto flex-1">
              {/* Compressing indicator alert */}
              {isCompressingPhoto && (
                <div className="p-2.5 bg-blue-50 text-[#215893] rounded-xl text-xs font-bold flex items-center gap-2 animate-pulse">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Optimizing and compressing photo for cloud sync...</span>
                </div>
              )}

              {/* Dual Photo Capture Slots */}
              <div className="grid grid-cols-2 gap-3">
                {/* Slot 1: Physical Bag Photo */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center justify-between">
                    <span>1. Bag Photo</span>
                    <span className="text-[10px] text-[#215893] font-bold">Required</span>
                  </label>
                  <div className="h-32 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl overflow-hidden flex flex-col items-center justify-center p-2 relative group active:border-[#215893]">
                    {newBagImage ? (
                      <>
                        <img src={newBagImage} alt="Bag" className="w-full h-full object-cover rounded-xl" />
                        <button
                          type="button"
                          onClick={() => bagCameraInputRef.current?.click()}
                          className="absolute inset-0 bg-black/40 text-white font-black text-xs flex items-center justify-center"
                        >
                          Retake Photo
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => bagCameraInputRef.current?.click()}
                        className="flex flex-col items-center gap-1.5 text-slate-500 hover:text-[#215893] transition-colors p-2"
                      >
                        <Camera className="w-7 h-7 text-[#215893]" />
                        <span className="text-xs font-black text-center text-slate-800">Tap to Snap Bag</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Slot 2: Top Cover / Invoice Photo */}
                <div className="space-y-1">
                  <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center justify-between">
                    <span>2. Challan / Cover</span>
                    <span className="text-[10px] text-slate-400 font-bold">Optional</span>
                  </label>
                  <div className="h-32 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl overflow-hidden flex flex-col items-center justify-center p-2 relative group active:border-[#215893]">
                    {newCoverImage ? (
                      <>
                        <img src={newCoverImage} alt="Cover" className="w-full h-full object-cover rounded-xl" />
                        <button
                          type="button"
                          onClick={() => coverCameraInputRef.current?.click()}
                          className="absolute inset-0 bg-black/40 text-white font-black text-xs flex items-center justify-center"
                        >
                          Retake Photo
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => coverCameraInputRef.current?.click()}
                        className="flex flex-col items-center gap-1.5 text-slate-500 hover:text-[#215893] transition-colors p-2"
                      >
                        <Camera className="w-7 h-7 text-[#215893]" />
                        <span className="text-xs font-black text-center text-slate-800">Tap to Snap Cover</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Client Selector (Scaled Up - 48px Height) */}
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700">Client / Company Name *</label>
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#215893]/30"
                >
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Bag Token & Shelf Location */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Bag Token</label>
                  <input
                    type="text"
                    value={bagToken}
                    onChange={(e) => setBagToken(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-black text-indigo-700 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Rack / Shelf</label>
                  <input
                    type="text"
                    value={rackLocation}
                    onChange={(e) => setRackLocation(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-emerald-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Quick Shelf Location Chips */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quick Shelf Shortcuts</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['Rack A - Shelf 1', 'Rack B - Shelf 2', 'Almirah 1 - Locker 4', 'Vault Archive'].map(tag => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setRackLocation(tag)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95",
                        rackLocation === tag ? "bg-emerald-600 text-white shadow-xs" : "bg-slate-100 text-slate-700"
                      )}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Given By & Category */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Handed By</label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh"
                    value={givenBy}
                    onChange={(e) => setGivenBy(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none"
                  >
                    <option value="GST">GST Invoices & Registers</option>
                    <option value="ITR">Income Tax Documents</option>
                    <option value="Audit">Statutory Audit Vouchers</option>
                    <option value="Company Law">ROC & Minutes Book</option>
                    <option value="Other">Bank / Cash Books</option>
                  </select>
                </div>
              </div>

              {/* Inward Notes */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Filing Notes</label>
                <textarea
                  rows={2}
                  placeholder="e.g. April-June vouchers, 2 spiral registers."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none"
                />
              </div>

              {/* Sticky Submit Button */}
              <div className="pt-3 flex items-center gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCaptureModal(false)}
                  className="w-1/3 py-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-black active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-2/3 py-3 bg-[#215893] hover:bg-[#1a4b80] text-white rounded-xl text-sm font-black shadow-md flex items-center justify-center gap-2 active:scale-95"
                >
                  <CheckCircle className="w-4 h-4 text-[#ffd133]" />
                  <span>Save & Sync Bag</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL 2: CLIENT RETURN / HANDOVER DISPATCH (SCALED UP FOR MOBILE)          */}
      {/* ══════════════════════════════════════════════════════════════════════════ */}
      {returnDispatchDoc && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/70 backdrop-blur-sm justify-end sm:justify-center sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] animate-in slide-in-from-bottom duration-200">
            <div className="bg-amber-600 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-amber-200" />
                <h2 className="font-display font-black text-sm text-white">Client Document Handover</h2>
              </div>
              <button
                onClick={() => setReturnDispatchDoc(null)}
                className="text-white/80 hover:text-white p-1.5 rounded-xl hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              {/* Bag Verification Reminder */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-start gap-3 text-amber-900 text-xs">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-black text-sm">Verify Bag Before Delivery</p>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Token: <strong className="font-mono bg-white px-1.5 py-0.5 rounded border border-amber-200">{returnDispatchDoc.bagTokenNumber}</strong> at <strong className="font-bold">{returnDispatchDoc.rackLocation}</strong>.
                  </p>
                </div>
              </div>

              {/* Original Bag Photo Preview */}
              {returnDispatchDoc.bagImageUrl && (
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Original Inward Bag</span>
                  <div className="h-36 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden">
                    <img src={returnDispatchDoc.bagImageUrl} alt="Original Bag" className="w-full h-full object-cover" />
                  </div>
                </div>
              )}

              {/* Receiver's Name */}
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700">Handed Over To (Receiver Name / Designation) *</label>
                <input
                  type="text"
                  placeholder="e.g. Mr. Anil Sharma (Client Director)"
                  value={returnedToInput}
                  onChange={(e) => setReturnedToInput(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-800 focus:outline-none"
                />
              </div>

              {/* Handover Proof Photo */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">Handover Proof Photo (Optional)</label>
                <div className="h-32 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl overflow-hidden flex flex-col items-center justify-center p-2 relative group">
                  {returnProofPhoto ? (
                    <>
                      <img src={returnProofPhoto} alt="Proof" className="w-full h-full object-cover rounded-xl" />
                      <button
                        type="button"
                        onClick={() => returnProofInputRef.current?.click()}
                        className="absolute inset-0 bg-black/40 text-white font-black text-xs flex items-center justify-center"
                      >
                        Retake Photo
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => returnProofInputRef.current?.click()}
                      className="flex flex-col items-center gap-1.5 text-slate-500 hover:text-amber-600 transition-colors p-2"
                    >
                      <Camera className="w-7 h-7 text-amber-600" />
                      <span className="text-xs font-black text-slate-800 text-center">Snap Receiver Photo</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 flex items-center gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReturnDispatchDoc(null)}
                  className="w-1/3 py-3 bg-slate-100 text-slate-700 rounded-xl text-xs font-black active:scale-95"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReturnDispatch}
                  className="w-2/3 py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-black shadow-md flex items-center justify-center gap-2 active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirm Delivery</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL 3: FULLSCREEN PHOTO LIGHTBOX                                         */}
      {/* ══════════════════════════════════════════════════════════════════════════ */}
      {inspectPhoto && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-md p-4">
          <div className="flex items-center justify-between text-white pb-3 border-b border-white/10 shrink-0">
            <h3 className="text-sm font-bold truncate max-w-[80vw]">{inspectPhoto.title}</h3>
            <button
              onClick={() => setInspectPhoto(null)}
              className="p-2 text-white hover:bg-white/20 rounded-xl transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-2 overflow-hidden">
            <img
              src={inspectPhoto.url}
              alt={inspectPhoto.title}
              className="max-h-full max-w-full object-contain rounded-2xl shadow-2xl"
            />
          </div>
        </div>
      )}

      {/* Hidden Native Camera Inputs with capture="environment" for immediate rear camera access */}
      <input
        type="file"
        ref={bagCameraInputRef}
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handlePhotoSelected(e, 'bag')}
      />
      <input
        type="file"
        ref={coverCameraInputRef}
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handlePhotoSelected(e, 'cover')}
      />
      <input
        type="file"
        ref={returnProofInputRef}
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handlePhotoSelected(e, 'returnProof')}
      />
    </div>
  );
}
