import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, LineChart, Line
} from 'recharts';
import { 
  Users, FileText, CheckCircle, Clock, AlertCircle, 
  TrendingUp, Download, Plus, Wallet, LogIn, LogOut, ArrowRight,
  ChevronLeft, ChevronRight, X, Network, BarChart2, Activity, Newspaper, ExternalLink, RefreshCw
} from 'lucide-react';
import { cn, exportToCSV } from '../lib/utils';
import { Task, Client, Invoice, Transaction, Attendance, Staff, DailyReport, User, AppDocument } from '../types/task';
import { useExcelTableFilter, ExcelTableHeader } from '../hooks/useExcelTableFilter';
import { fetchLatestIndustryNews, NewsArticle } from '../services/newsService';
import { IndustryNewsModal } from './ui/IndustryNewsModal';

interface DashboardProps {
  onNewTaskClick?: () => void;
  onViewTasksClick?: () => void;
  onViewBillingClick?: () => void;
  onViewComplianceClick?: () => void;
  onPunchClick?: (action: 'in' | 'out') => void;
  onManageStaffClick?: () => void;
  tasks: Task[];
  clients: Client[];
  invoices: Invoice[];
  transactions: Transaction[];
  attendance: Attendance[];
  staffList: Staff[];
  reports: DailyReport[];
  currentUser?: User | null;
  documents?: AppDocument[];
}

export default function Dashboard({ 
  onNewTaskClick, 
  onViewTasksClick, 
  onViewBillingClick, 
  onViewComplianceClick,
  onPunchClick,
  onManageStaffClick,
  tasks, 
  clients, 
  invoices, 
  transactions, 
  attendance, 
  staffList, 
  reports,
  currentUser,
  documents = []
}: DashboardProps) {
  const handleDownloadReport = () => {
    alert('Generating Operational Report... Ready for printing.');
    setTimeout(() => window.print(), 500);
  };

  const userTasks = !currentUser || currentUser.role === 'Admin' 
    ? tasks 
    : tasks.filter(t => 
        t.assignedStaffId === currentUser.id || 
        t.assignedStaffIds?.includes(currentUser.id) || 
        t.verificationCheckerId === currentUser.id ||
        t.tickets?.some(ticket => ticket.assignedTo === currentUser.id)
      );

  const userDocuments = !currentUser || currentUser.role === 'Admin'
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

  const showBilling = !currentUser || currentUser.role === 'Admin' || currentUser.permissions?.billing;

  const netCash = transactions.filter(t => t.type === 'Credit').reduce((a, b) => a + b.amount, 0) - 
                transactions.filter(t => t.type === 'Debit').reduce((a, b) => a + b.amount, 0);

  // Today's Date String
  const todayDateStr = new Date().toISOString().split('T')[0];

  // User Today's Attendance
  const userTodayAttendance = attendance.find(
    a => a.staffId === currentUser?.id && a.date === todayDateStr
  );
  const isPunchedIn = !!userTodayAttendance && userTodayAttendance.status === 'Present' && !userTodayAttendance.checkOutTime;
  const isPunchedOut = !!userTodayAttendance && !!userTodayAttendance.checkOutTime;

  // Shift Timer Ticking
  const [elapsedTime, setElapsedTime] = useState('00:00:00');
  
  // Revenue & Expense Flow Chart Type ('bar' | 'line' | 'area')
  const [cashFlowChartType, setCashFlowChartType] = useState<'bar' | 'line' | 'area'>('bar');
  
  // Announcements & News board states
  const [newsIndex, setNewsIndex] = useState(0);
  const [activeBoardTab, setActiveBoardTab] = useState<'news' | 'announcements'>('news');
  const [showAddAnnouncement, setShowAddAnnouncement] = useState(false);
  const [newAnnouncementText, setNewAnnouncementText] = useState('');
  const [announcements, setAnnouncements] = useState<Array<{ id: string; text: string; author: string; date: string }>>(() => {
    try {
      const saved = localStorage.getItem('obss-announcements');
      return saved ? JSON.parse(saved) : [
        { id: 'ann-1', text: 'All statutory audit (MCA/Tax audit) templates for FY 2025-26 have been successfully generated and published under workflows. Make sure to apply UDIN for all finalized audit mandates.', author: 'System Admin', date: new Date().toISOString().split('T')[0] },
        { id: 'ann-2', text: 'Weekly client reconciliation review scheduled for Friday at 4 PM in the huddle room.', author: 'Team Lead', date: new Date().toISOString().split('T')[0] }
      ];
    } catch (e) {
      return [];
    }
  });

  const saveAnnouncements = (list: Array<{ id: string; text: string; author: string; date: string }>) => {
    setAnnouncements(list);
    localStorage.setItem('obss-announcements', JSON.stringify(list));
  };

  const [liveNews, setLiveNews] = useState<NewsArticle[]>([]);
  const [isNewsLoading, setIsNewsLoading] = useState<boolean>(false);
  const [showNewsModal, setShowNewsModal] = useState<boolean>(false);

  const loadIndustryNews = async () => {
    setIsNewsLoading(true);
    try {
      const data = await fetchLatestIndustryNews();
      setLiveNews(data);
    } catch (e) {
      console.error("News load error:", e);
    } finally {
      setIsNewsLoading(false);
    }
  };

  useEffect(() => {
    loadIndustryNews();
  }, []);

  // Auto-rotate live industry news every 6 seconds
  useEffect(() => {
    if (activeBoardTab !== 'news' || liveNews.length === 0) return;
    const interval = setInterval(() => {
      setNewsIndex(prev => (prev + 1) % liveNews.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [activeBoardTab, liveNews.length]);

  useEffect(() => {
    if (!isPunchedIn || !userTodayAttendance?.checkInTime) {
      setElapsedTime('00:00:00');
      return;
    }

    const calculateElapsed = () => {
      try {
        const checkIn = new Date(userTodayAttendance.checkInTime!);
        const end = isPunchedOut && userTodayAttendance.checkOutTime ? new Date(userTodayAttendance.checkOutTime) : new Date();
        const diffMs = end.getTime() - checkIn.getTime();
        if (diffMs <= 0) return '00:00:00';
        const diffSecs = Math.floor(diffMs / 1000);
        const hours = Math.floor(diffSecs / 3600);
        const mins = Math.floor((diffSecs % 3600) / 60);
        const secs = diffSecs % 60;
        const pad = (n: number) => n.toString().padStart(2, '0');
        return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
      } catch (err) {
        console.error(err);
        return '00:00:00';
      }
    };

    setElapsedTime(calculateElapsed());

    const interval = setInterval(() => {
      setElapsedTime(calculateElapsed());
    }, 1000);

    return () => clearInterval(interval);
  }, [isPunchedIn, isPunchedOut, userTodayAttendance?.checkInTime, userTodayAttendance?.checkOutTime]);

  const pipelineConfigs = useMemo(() => [
    {
      key: 'client',
      label: 'Client / Organization',
      getValue: (t: Task) => {
        const client = clients.find(c => c.id === t.clientId);
        return client ? client.name : 'Unknown';
      }
    },
    {
      key: 'title',
      label: 'Task Mandate',
      getValue: (t: Task) => t.title
    },
    {
      key: 'status',
      label: 'Current Status',
      getValue: (t: Task) => t.status
    },
    {
      key: 'dueDate',
      label: 'Target Date',
      getValue: (t: Task) => t.dueDate
    }
  ], [clients]);

  const {
    filteredData: excelFilteredPipelineTasks,
    getFilterProps: getPipelineFilterProps,
    clearFilters: clearPipelineFilters,
    activeFilters: activePipelineFilters
  } = useExcelTableFilter(userTasks, pipelineConfigs);

  const getGreeting = () => {
    const hrs = new Date().getHours();
    if (hrs < 12) return 'Good Morning';
    if (hrs < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  // Recharts: Task distribution by status
  const statusCounts = {
    Pending: userTasks.filter(t => t.status === 'Pending').length,
    'In Progress': userTasks.filter(t => t.status === 'In Progress').length,
    Review: userTasks.filter(t => t.status === 'Review').length,
    Completed: tasks.filter(t => t.status === 'Completed' && (currentUser?.role === 'Admin' || t.assignedStaffId === currentUser?.id)).length,
  };
  const taskStatusData = Object.entries(statusCounts).map(([key, val]) => ({
    name: key,
    Tasks: val
  }));

  // Recharts: Cash flow timeline (past 6 transactions)
  const cashFlowData = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-6)
    .map(t => ({
      name: t.date.split('-').slice(1).reverse().join('/'), // MM/DD
      Income: t.type === 'Credit' ? t.amount : 0,
      Expense: t.type === 'Debit' ? t.amount : 0,
    }));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      
      {/* 1. Hero Welcomer & Live Attendance Cards (Split Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Welcome card */}
        <div className="lg:col-span-2 relative overflow-hidden rounded-md bg-gradient-to-br from-[#215893] to-[#153660] p-6 text-white shadow-xl shadow-blue-100 flex flex-col justify-between">
          <div className="relative z-10 space-y-2">
            <span className="text-[10px] font-bold tracking-widest text-[#ffd133] uppercase">Office Boy</span>
            <h2 className="text-2xl font-black font-display tracking-tight leading-tight">
              {getGreeting()}, {currentUser?.name || 'Partner'}!
            </h2>
            <p className="text-xs text-white/80 max-w-lg leading-relaxed">
              Welcome back to your workspace. You have <span className="font-extrabold text-[#ffd133]">{userTasks.filter(t => t.status !== 'Completed').length} active engagements</span> and <span className="font-extrabold text-[#ffd133]">{userDocuments.filter(d => d.status === 'Pending Review').length} documents</span> awaiting review today.
            </p>
          </div>
          <div className="flex gap-3 mt-6 relative z-10">
            <button 
              onClick={onNewTaskClick}
              className="flex items-center gap-1.5 px-4.5 py-2 bg-[#ffd133] hover:bg-[#e6bd2e] text-slate-900 rounded-md text-[10px] font-black uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[3px]" /> New Task
            </button>
            <button 
              onClick={onManageStaffClick}
              className="flex items-center gap-1.5 px-4.5 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-md text-[10px] font-bold uppercase tracking-wider transition-all active:scale-95 cursor-pointer"
            >
              <Users className="w-4 h-4" /> Manage Staff
            </button>
            {onViewComplianceClick && (
              <button 
                onClick={onViewComplianceClick}
                className="flex items-center gap-1.5 px-4.5 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-[#ffd133] rounded-md text-[10px] font-bold uppercase tracking-wider transition-all active:scale-95 cursor-pointer"
              >
                <Clock className="w-4 h-4" /> Tax Calendar & Penalties
              </button>
            )}
          </div>

          {/* Mascot Image */}
          <img 
            src="./moscat.png" 
            alt="Office Boy Mascot" 
            className="absolute -right-3 -bottom-10 w-44 h-44 object-contain pointer-events-none z-0 transition-all duration-500 hover:scale-105 mix-blend-soft-light opacity-[0.59]" 
          />

          {/* Decorative shapes */}
          <div className="absolute -right-16 -bottom-16 w-44 h-44 rounded-full bg-white/5 blur-2xl pointer-events-none" />
          <div className="absolute right-12 top-4 w-28 h-28 rounded-full bg-white/5 blur-xl pointer-events-none" />
        </div>

        {currentUser?.role === 'Admin' ? (
          /* Live Team Presence Tracker Card */
          <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-all duration-300">
            <div className="text-left space-y-4 flex-1 relative z-10 bg-transparent">
              <div>
                <span className="text-[9px] font-bold text-[#215893] uppercase tracking-widest block">Team Presence Tracker</span>
                <h3 className="text-2xl font-black font-display text-slate-900 tracking-tight mt-1.5">
                  {attendance.filter(a => a.date === todayDateStr && !a.checkOutTime).length} Active Staff
                </h3>
                <p className="text-[10px] font-semibold text-slate-500 mt-0.5">
                  Today: {attendance.filter(a => a.date === todayDateStr).length} present of {staffList.filter(s => !s.isArchived).length} total roster
                </p>
              </div>

              {/* Punch-in lists */}
              <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                {attendance.filter(a => a.date === todayDateStr && !a.checkOutTime).length === 0 ? (
                  <p className="text-[10px] text-slate-450 italic py-2">No staff members currently punched in.</p>
                ) : (
                  attendance.filter(a => a.date === todayDateStr && !a.checkOutTime).map(att => {
                    const staff = staffList.find(s => s.id === att.staffId);
                    if (!staff) return null;
                    const checkInTimeStr = att.checkInTime 
                      ? new Date(att.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                      : '';
                    return (
                      <div key={att.id} className="flex items-center justify-between text-xs p-2 bg-slate-50 border border-slate-100 rounded-md hover:bg-white transition-all shadow-inner">
                        <div className="flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span className="font-bold text-slate-800">{staff.name}</span>
                        </div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase font-mono">IN: {checkInTimeStr}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between relative z-10 bg-transparent">
              <span className="text-[9px] font-bold text-slate-400 uppercase">Live Updates Active</span>
              <div className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#ffd133] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#ffd133]"></span>
              </div>
            </div>

            <img 
              src="./superhero_overlay.png" 
              alt="" 
              className="absolute right-0 bottom-0 w-24 h-24 object-contain pointer-events-none opacity-[0.08] mix-blend-multiply grayscale transition-all duration-500 group-hover:scale-110 group-hover:opacity-[0.12]" 
            />
          </div>
        ) : (
          /* Personal Shift Clock & Punch Card for Staff */
          <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-all duration-300">
            <div className="text-left relative z-10 bg-transparent">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">Duty Attendance</span>
              <div className="flex items-baseline gap-2.5 mt-2">
                <span className="text-3xl font-black font-mono tracking-tight text-slate-900 tabular-nums select-all">
                  {elapsedTime}
                </span>
                {isPunchedIn && (
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                )}
              </div>
              <p className="text-[10px] font-semibold text-slate-500 mt-1">
                {isPunchedIn
                  ? `Logged in at ${userTodayAttendance?.checkInTime ? new Date(userTodayAttendance.checkInTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}`
                  : isPunchedOut
                    ? `Shift ended at ${userTodayAttendance?.checkOutTime ? new Date(userTodayAttendance.checkOutTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : ''}`
                    : 'Not punched in today'}
              </p>
            </div>

            <div className="mt-4 flex gap-2 relative z-10 bg-transparent">
              {!isPunchedIn && !isPunchedOut ? (
                <button
                  onClick={() => onPunchClick?.('in')}
                  className="flex-1 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-550 text-white text-[10px] font-black uppercase tracking-wider shadow-md shadow-emerald-100 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <LogIn className="w-4 h-4" /> Punch In Shift
                </button>
              ) : isPunchedIn && !isPunchedOut ? (
                <button
                  onClick={() => onPunchClick?.('out')}
                  className="flex-1 py-2.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase tracking-wider shadow-md shadow-rose-100 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-4 h-4" /> Punch Out Shift
                </button>
              ) : (
                <div className="flex-1 py-2.5 rounded-md bg-slate-50 border border-dashed border-slate-200 text-slate-400 text-[10px] text-center font-bold">
                  Shift Successfully Completed
                </div>
              )}
            </div>

            <img 
              src="./superhero_overlay.png" 
              alt="" 
              className="absolute right-0 bottom-0 w-24 h-24 object-contain pointer-events-none opacity-[0.08] mix-blend-multiply grayscale transition-all duration-500 group-hover:scale-110 group-hover:opacity-[0.12]" 
            />
          </div>
        )}

      </div>

      {/* 2. Operations Metrics Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Active Pipelines" 
          value={userTasks.filter(t => t.status !== 'Completed').length} 
          trend="In Progress & Review"
          color="indigo"
          icon={Network}
        />
        <StatCard 
          title="Staff Present" 
          value={`${attendance.filter(a => a.date === todayDateStr).length}/${staffList.filter(s => !s.isArchived).length}`} 
          trend="Today's attendance"
          color="blue"
          icon={Users}
        />
        {/* Announcements & News Board Card (Spans 2 columns) */}
        <div className="col-span-1 sm:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[160px] text-left">
          {/* Header tabs row */}
          <div className="flex items-center justify-between px-5 py-2.5 bg-slate-50 border-b border-slate-200 shrink-0">
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setActiveBoardTab('news')}
                className={cn(
                  "text-[10px] font-black uppercase tracking-wider pb-1 border-b-2 transition-all flex items-center gap-1",
                  activeBoardTab === 'news'
                    ? "border-[#215893] text-[#215893]"
                    : "border-transparent text-slate-400 hover:text-slate-650"
                )}
              >
                Industry News
              </button>
              <button
                type="button"
                onClick={() => setActiveBoardTab('announcements')}
                className={cn(
                  "text-[10px] font-black uppercase tracking-wider pb-1 border-b-2 transition-all flex items-center gap-1",
                  activeBoardTab === 'announcements'
                    ? "border-[#215893] text-[#215893]"
                    : "border-transparent text-slate-400 hover:text-slate-650"
                )}
              >
                Announcements
              </button>
            </div>
            
            {activeBoardTab === 'news' && (
              <button
                type="button"
                onClick={() => setShowNewsModal(true)}
                className="px-2.5 py-1 bg-[#215893]/10 hover:bg-[#215893] text-[#215893] hover:text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer"
              >
                <Newspaper className="w-3 h-3" />
                <span>Daily Hub</span>
              </button>
            )}

            {activeBoardTab === 'announcements' && (currentUser?.role === 'Admin' || currentUser?.role === 'Team Lead') && (
              <button
                type="button"
                onClick={() => setShowAddAnnouncement(true)}
                className="px-2 py-1 bg-[#215893] text-white rounded text-[8px] font-extrabold uppercase tracking-wide hover:bg-slate-900 transition-colors"
              >
                + Post
              </button>
            )}
          </div>

          {/* Panel Contents */}
          <div className="flex-1 p-4 relative min-h-0">
            {activeBoardTab === 'news' ? (
              liveNews.length === 0 ? (
                <div className="flex items-center justify-center h-full text-slate-400 text-xs font-semibold">
                  <RefreshCw className="w-4 h-4 animate-spin mr-2 text-[#215893]" />
                  Fetching Daily Statutory News...
                </div>
              ) : (
                <div className="flex gap-4 items-center h-full">
                  {/* Clickable News Content Wrapper */}
                  <a 
                    href={liveNews[newsIndex]?.url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-1 gap-4 items-center h-full hover:bg-slate-50/70 p-2 -m-2 rounded-xl transition-all group cursor-pointer"
                  >
                    {/* News Image Thumbnail */}
                    <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-slate-200 shadow-md bg-slate-100 relative group-hover:scale-105 transition-transform duration-300">
                      <img
                        src={liveNews[newsIndex]?.image || 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400&q=80'}
                        alt="News thumbnail"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.src = 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=400&q=80';
                        }}
                      />
                      <span className="absolute bottom-1 right-1 bg-[#215893]/90 text-white text-[7px] font-black uppercase px-1 py-0.5 rounded shadow font-mono">
                        {liveNews[newsIndex]?.category || 'News'}
                      </span>
                    </div>
                    
                    {/* News Content */}
                    <div className="flex-1 min-w-0 pr-10 flex flex-col justify-center text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[8px] font-black uppercase tracking-widest bg-blue-50 text-[#215893] px-1.5 py-0.5 rounded border border-blue-100 font-mono">
                          {liveNews[newsIndex]?.source || 'Statutory Alert'}
                        </span>
                        <span className="text-[8px] text-slate-400 font-bold font-mono">
                          {liveNews[newsIndex]?.date}
                        </span>
                      </div>
                      <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide leading-snug line-clamp-2 group-hover:text-[#215893] transition-colors">
                        {liveNews[newsIndex]?.title}
                      </h4>
                      <p className="text-[10px] text-slate-500 font-semibold mt-0.5 leading-relaxed line-clamp-1">
                        {liveNews[newsIndex]?.summary}
                      </p>
                    </div>
                  </a>

                  {/* News controls */}
                  <div className="absolute right-4 bottom-3 flex items-center gap-1.5 z-20">
                    <button
                      type="button"
                      onClick={() => setNewsIndex(prev => (prev - 1 + liveNews.length) % liveNews.length)}
                      className="p-1 hover:bg-slate-100 rounded-md text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[9px] font-bold text-slate-400 font-mono">
                      {newsIndex + 1}/{liveNews.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNewsIndex(prev => (prev + 1) % liveNews.length)}
                      className="p-1 hover:bg-slate-100 rounded-md text-slate-400 hover:text-slate-700 transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            ) : (
              /* Announcements List */
              <div className="h-full flex flex-col min-h-0">
                {showAddAnnouncement ? (
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newAnnouncementText.trim()) return;
                      const newAnn = {
                        id: `ann-${Date.now()}`,
                        text: newAnnouncementText,
                        author: currentUser?.name || 'Unknown',
                        date: new Date().toISOString().split('T')[0]
                      };
                      saveAnnouncements([newAnn, ...announcements]);
                      setNewAnnouncementText('');
                      setShowAddAnnouncement(false);
                    }}
                    className="space-y-2.5 flex flex-col h-full justify-between"
                  >
                    <textarea
                      placeholder="Type announcement here..."
                      value={newAnnouncementText}
                      onChange={(e) => setNewAnnouncementText(e.target.value)}
                      className="w-full flex-1 p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold outline-none focus:border-[#215893] resize-none"
                      rows={2}
                    />
                    <div className="flex justify-end gap-1.5">
                      <button 
                        type="button" 
                        onClick={() => setShowAddAnnouncement(false)}
                        className="px-2.5 py-1 border border-slate-200 rounded text-[9px] font-bold text-slate-500 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button 
                        type="submit"
                        className="px-3 py-1 bg-[#215893] text-white rounded text-[9px] font-black uppercase tracking-wider"
                      >
                        Post
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[105px] scrollbar-thin">
                    {announcements.length === 0 ? (
                      <p className="text-[10px] italic text-slate-400 text-center py-4 font-semibold">No workspace announcements posted.</p>
                    ) : (
                      announcements.map(ann => (
                        <div key={ann.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 relative group/ann">
                          <p className="text-[10px] text-slate-700 font-semibold leading-relaxed">{ann.text}</p>
                          <div className="flex items-center justify-between mt-1 text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">
                            <span>Posted by: {ann.author}</span>
                            <span>{ann.date}</span>
                          </div>
                          {(currentUser?.role === 'Admin' || ann.author === currentUser?.name) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm("Delete this announcement?")) {
                                  saveAnnouncements(announcements.filter(a => a.id !== ann.id));
                                }
                              }}
                              className="absolute top-2 right-2 text-slate-300 hover:text-rose-500 opacity-0 group-hover/ann:opacity-100 transition-opacity"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. Analytical Recharts Visualizations (Split Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Task pipeline status breakdown chart */}
        <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex justify-between items-center text-left">
            <h3 className="font-bold text-slate-700 text-xs uppercase tracking-widest">Pipeline Status Breakdown</h3>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Assigned Tasks</span>
          </div>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={taskStatusData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'rgba(59, 130, 246, 0.04)' }} />
                <Bar dataKey="Tasks" fill="#215893" radius={[4, 4, 0, 0]} maxBarSize={45} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Transactions / Cash Flow Area/Bar/Line Chart */}
        <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-left">
            <h3 className="font-bold text-slate-700 text-xs uppercase tracking-widest">
              {showBilling ? "Revenue & Expense Flow" : "Recent Client Engagements"}
            </h3>
            
            {showBilling && (
              <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                <button
                  onClick={() => setCashFlowChartType('bar')}
                  className={cn(
                    "px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider transition-all",
                    cashFlowChartType === 'bar' ? "bg-white text-[#215893] shadow-sm font-black" : "text-slate-500 hover:text-slate-800"
                  )}
                  title="Bar Chart"
                >
                  Bar
                </button>
                <button
                  onClick={() => setCashFlowChartType('line')}
                  className={cn(
                    "px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider transition-all",
                    cashFlowChartType === 'line' ? "bg-white text-[#215893] shadow-sm font-black" : "text-slate-500 hover:text-slate-800"
                  )}
                  title="Line Chart"
                >
                  Line
                </button>
                <button
                  onClick={() => setCashFlowChartType('area')}
                  className={cn(
                    "px-2 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider transition-all",
                    cashFlowChartType === 'area' ? "bg-white text-[#215893] shadow-sm font-black" : "text-slate-500 hover:text-slate-800"
                  )}
                  title="Area Chart"
                >
                  Area
                </button>
              </div>
            )}
          </div>
          <div className="h-[200px] w-full">
            {showBilling ? (
              <ResponsiveContainer width="100%" height="100%">
                {cashFlowChartType === 'bar' ? (
                  <BarChart data={cashFlowData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="Income" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="Expense" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                ) : cashFlowChartType === 'line' ? (
                  <LineChart data={cashFlowData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="Income" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="Expense" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 4 }} />
                  </LineChart>
                ) : (
                  <AreaChart data={cashFlowData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="Income" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorIncome)" />
                    <Area type="monotone" dataKey="Expense" stroke="#ef4444" strokeWidth={2} fillOpacity={1} fill="url(#colorExpense)" />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col justify-center items-center h-full text-slate-400 text-xs space-y-2">
                <TrendingUp className="w-8 h-8 text-slate-300" />
                <p className="font-semibold">6 Client Accounts active this week.</p>
                <p className="text-[10px] text-slate-400">All task mandates are currently on track.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Active Pipelines table (expanded) */}
      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
        {/* Active Pipelines - full width */}
        <div className="bg-white rounded-md border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/20">
            <h3 className="font-bold text-slate-700 text-xs uppercase tracking-widest shrink-0">Active Task Pipelines</h3>
            <div className="flex items-center gap-4">
              {excelFilteredPipelineTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportToCSV(excelFilteredPipelineTasks, pipelineConfigs, 'active_task_pipelines')}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-md text-[10px] font-bold uppercase transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              )}
              <button onClick={onViewTasksClick} className="text-[10px] text-[#215893] font-black uppercase tracking-wider hover:underline underline-offset-4 decoration-2">Details View</button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-100 border-b border-slate-200 text-[9px] font-bold text-slate-700 uppercase tracking-widest">
                <tr className="divide-x divide-slate-200">
                  <ExcelTableHeader label="Client / Organization" columnKey="client" className="px-8 py-4" {...getPipelineFilterProps('client')} />
                  <ExcelTableHeader label="Task Mandate" columnKey="title" className="px-8 py-4" {...getPipelineFilterProps('title')} />
                  <ExcelTableHeader label="Current Status" columnKey="status" className="px-8 py-4" {...getPipelineFilterProps('status')} />
                  <ExcelTableHeader label="Target Date" columnKey="dueDate" className="px-8 py-4" {...getPipelineFilterProps('dueDate')} />
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-slate-200">
                {Object.keys(activePipelineFilters).length > 0 && (
                  <tr>
                    <td colSpan={4} className="px-8 py-2 bg-blue-50/30 text-left border-b border-slate-200">
                      <button
                        type="button"
                        onClick={clearPipelineFilters}
                        className="text-[#215893] hover:underline text-[10px] font-bold uppercase tracking-wider cursor-pointer font-extrabold"
                      >
                        Clear Active Pipeline Filters ({Object.keys(activePipelineFilters).length})
                      </button>
                    </td>
                  </tr>
                )}
                {excelFilteredPipelineTasks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-8 py-8 text-center text-slate-450 font-semibold">
                      No matching task pipelines found.
                    </td>
                  </tr>
                ) : (
                  excelFilteredPipelineTasks.map((task) => {
                    const client = clients.find(c => c.id === task.clientId);
                    return (
                      <tr key={task.id} className="hover:bg-indigo-50/10 transition-all cursor-default group divide-x divide-slate-200">
                        <td className="px-8 py-5">
                          <p className="font-bold text-slate-900 group-hover:text-[#215893] transition-colors">{client?.name}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase">{client?.type}</p>
                        </td>
                        <td className="px-8 py-5">
                          <p className="text-slate-600 font-medium">{task.title}</p>
                        </td>
                        <td className="px-8 py-5">
                          <span className={cn(
                            "px-2.5 py-1 rounded-md text-[9px] font-bold uppercase tracking-widest inline-flex items-center gap-1.5",
                            task.status === 'In Progress' && "bg-blue-50 text-blue-700 border border-blue-100",
                            task.status === 'Review' && "bg-amber-50 text-amber-700 border-amber-100",
                            task.status === 'Completed' && "bg-emerald-50 text-emerald-700 border-emerald-100",
                            task.status === 'Pending' && "bg-slate-100 text-slate-700 border-slate-200",
                          )}>
                            <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                            {task.status}
                          </span>
                        </td>
                        <td className="px-8 py-5 text-slate-400 text-xs font-bold tabular-nums">{task.dueDate}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Daily Industry News Hub Modal */}
      <IndustryNewsModal
        isOpen={showNewsModal}
        onClose={() => setShowNewsModal(false)}
        articles={liveNews}
        onRefresh={loadIndustryNews}
        isLoading={isNewsLoading}
      />
    </div>
  );
}

function StatCard({ title, value, trend, color, icon: Icon }: { title: string, value: string | number, trend: string, color: string, icon?: React.ComponentType<any> }) {
  const bgHeaderMap: Record<string, string> = {
    indigo: 'bg-[#215893]',
    blue: 'bg-blue-500',
    amber: 'bg-amber-500',
    emerald: 'bg-emerald-500'
  };

  const iconColorMap: Record<string, string> = {
    indigo: 'text-[#215893]',
    blue: 'text-blue-500',
    amber: 'text-amber-500',
    emerald: 'text-emerald-500'
  };

  return (
    <div className="bg-white rounded-md border border-slate-200 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all duration-300 text-left relative">
      <div className={cn("h-3 w-full shrink-0", bgHeaderMap[color] || bgHeaderMap.indigo)} />
      <div className="p-6 pt-4 flex-1 flex flex-col justify-between relative z-10 bg-transparent">
        <div className="flex items-center justify-end mb-4 h-6">
          {Icon && <Icon className={cn("w-5 h-5", iconColorMap[color] || 'text-slate-400')} />}
        </div>
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{title}</p>
          <div className="text-3xl font-black text-slate-900 font-display tracking-tight">{value}</div>
          <div className="mt-3 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{trend}</span>
          </div>
        </div>
      </div>
      <img 
        src="./superhero_overlay.png" 
        alt="" 
        className="absolute right-0 bottom-0 w-24 h-24 object-contain pointer-events-none opacity-[0.08] mix-blend-multiply grayscale transition-all duration-500 group-hover:scale-110 group-hover:opacity-[0.12]" 
      />
    </div>
  );
}
