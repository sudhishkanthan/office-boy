import React, { useEffect, useState, useRef } from 'react';
import {
  Home,
  ListTodo,
  MessageSquare,
  Settings,
  LogIn,
  LogOut,
  ExternalLink,
  X,
  Send,
  ChevronRight,
  ChevronDown,
  Clock,
  User,
  AlertCircle
} from 'lucide-react';
import { WorkdeskState, TaskStatus } from '../../types/task';
import { cn } from '../../lib/utils';
import { formatWorkdeskTime, isInappropriateContent } from '../../lib/workdesk';

type ActiveTab = 'home' | 'tasks' | 'chat' | 'settings';

const defaultState: WorkdeskState = {
  userId: null,
  userName: '',
  isLoggedIn: false,
  isPunchedIn: false,
  isPunchedOut: false,
  tasks: []
};

const TICKET_FLOW = ['Open', 'In Progress', 'Blocked', 'Resolved'] as const;

// App colors: light backgrounds, matched status borders and texts
const statusColors: Record<string, string> = {
  Open: 'bg-amber-100 text-amber-800 border border-amber-200',
  'In Progress': 'bg-blue-100 text-blue-800 border border-blue-200',
  Blocked: 'bg-red-100 text-red-800 border border-red-200',
  Resolved: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  Pending: 'bg-slate-100 text-slate-700 border border-slate-200',
  Review: 'bg-purple-100 text-purple-800 border border-purple-200',
  Completed: 'bg-emerald-100 text-emerald-800 border border-emerald-200'
};

const priorityDot: Record<string, string> = {
  Low: 'bg-slate-400',
  Medium: 'bg-amber-400',
  High: 'bg-orange-500',
  Critical: 'bg-red-500'
};

// Safe helper to access Electron APIs in the floating window context
const getWorkdeskAPI = () => {
  return (window as any).electronAPI?.workdesk;
};

export default function FloatingWorkDesk() {
  const [state, setState] = useState<WorkdeskState>(defaultState);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [selectedChatTaskId, setSelectedChatTaskId] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Widget settings states
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('widget-sound') !== 'false';
  });
  const [alwaysOnTop, setAlwaysOnTopState] = useState<boolean>(() => {
    return localStorage.getItem('widget-always-on-top') !== 'false';
  });
  const [dismissDuration, setDismissDuration] = useState<number>(() => {
    return parseInt(localStorage.getItem('widget-dismiss-duration') || '5', 10);
  });

  // Shift elapsed timer state
  const [elapsedTime, setElapsedTime] = useState<string>('00:00:00');

  const isDark = false;

  useEffect(() => {
    localStorage.setItem('widget-sound', soundEnabled ? 'true' : 'false');
  }, [soundEnabled]);

  useEffect(() => {
    localStorage.setItem('widget-always-on-top', alwaysOnTop ? 'true' : 'false');
    getWorkdeskAPI()?.setAlwaysOnTop?.(alwaysOnTop);
  }, [alwaysOnTop]);

  useEffect(() => {
    localStorage.setItem('widget-dismiss-duration', dismissDuration.toString());
  }, [dismissDuration]);

  // Live ticking shift timer
  useEffect(() => {
    if (!state.isPunchedIn && !state.isPunchedOut) {
      setElapsedTime('00:00:00');
      return;
    }

    const calculateElapsed = () => {
      try {
        if (!state.checkInTime) return '00:00:00';
        const checkIn = new Date(state.checkInTime);
        const end = state.isPunchedOut && state.checkOutTime ? new Date(state.checkOutTime) : new Date();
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

    if (state.isPunchedIn && !state.isPunchedOut) {
      const interval = setInterval(() => {
        setElapsedTime(calculateElapsed());
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [state.isPunchedIn, state.isPunchedOut, state.checkInTime, state.checkOutTime]);

  // Sync state from Electron main process
  useEffect(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';

    const api = getWorkdeskAPI();
    if (!api) return;
    return api.onStateUpdate((next: WorkdeskState) => {
      setState(next);
      if (next.tasks.length > 0) {
        setSelectedChatTaskId(prev => {
          if (prev && next.tasks.some(t => t.id === prev)) return prev;
          return next.tasks[0].id;
        });
      }
    });
  }, []);

  // Auto-scroll chat to bottom when chat updates or tab changes
  useEffect(() => {
    if (activeTab === 'chat') {
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 50);
    }
  }, [activeTab, selectedChatTaskId, state.tasks]);

  const handlePunch = (action: 'in' | 'out') => {
    getWorkdeskAPI()?.punchAction(action);
  };

  const handleClose = () => {
    getWorkdeskAPI()?.hideWidget();
  };

  const handleOpenApp = () => {
    getWorkdeskAPI()?.openMainApp();
  };

  const handleOpenTask = (taskId: string) => {
    getWorkdeskAPI()?.openTaskInApp(taskId);
  };

  const handleCycleTicket = (taskId: string, ticketId: string, currentStatus: string) => {
    const idx = TICKET_FLOW.indexOf(currentStatus as typeof TICKET_FLOW[number]);
    const nextStatus = TICKET_FLOW[(idx + 1) % TICKET_FLOW.length];
    getWorkdeskAPI()?.updateTicket({ taskId, ticketId, status: nextStatus });
  };

  const handleSendChat = () => {
    if (!chatDraft.trim() || !selectedChatTaskId) return;
    if (isInappropriateContent(chatDraft.trim())) {
      alert("Warning: Your message contains inappropriate content (e.g. company secrets, GSTIN, sexual or abusive talks) and has been banned and reported to the administrator.");
    }
    getWorkdeskAPI()?.sendChat({ taskId: selectedChatTaskId, text: chatDraft.trim() });
    setChatDraft('');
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

  const getGreeting = () => {
    const hrs = new Date().getHours();
    if (hrs < 12) return 'Good Morning';
    if (hrs < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const activeTaskForChat = state.tasks.find(t => t.id === selectedChatTaskId) || state.tasks[0] || null;
  const totalOpenTickets = state.tasks.reduce((sum, t) => sum + t.openTickets, 0);

  const completedTasksCount = state.tasks.filter(t => t.status === 'Completed').length;
  const totalTasksCount = state.tasks.length;
  const progressPercent = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  return (
    <div className={cn(
      "floating-desk w-full h-full select-none p-0 flex flex-row rounded-xl border overflow-hidden shadow-2xl transition-colors duration-300",
      isDark ? "bg-[#0f111a] border-slate-800 text-slate-100 shadow-[0_8px_32px_rgba(0,0,0,0.6)]" : "bg-[#ebebf0] border-slate-300 text-slate-800"
    )}>
      {/* 1. Sidebar Navigation (Application Brand Blue Gradient) */}
      <div className={cn(
        "w-[76px] shrink-0 border-r flex flex-col justify-between items-center py-5 text-white transition-all duration-300",
        isDark 
          ? "bg-gradient-to-b from-[#112a47] to-[#0a1b30] border-slate-800/80" 
          : "bg-gradient-to-b from-[#215893] to-[#153660] border-[#153660]"
      )}>
        <div className="flex flex-col items-center w-full gap-6">
          {/* Logo Brand */}
          <div className="flex flex-col items-center">
            <img 
              src="./NPS.png" 
              alt="NPS" 
              className="w-10 h-10 object-contain p-0.5 rounded-lg bg-white/10" 
              style={{ imageRendering: '-webkit-optimize-contrast' as any }}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            {/* Fallback initials if image fails */}
            <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center font-extrabold text-white text-[10px] shadow-sm">
              OBSS
            </div>
          </div>

          {/* Navigation Items */}
          <nav className="flex flex-col items-center gap-4 w-full px-2">
            {[
              { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
              { id: 'tasks', label: 'Tasks', icon: <ListTodo className="w-5 h-5" />, badge: state.tasks.length },
              { id: 'chat', label: 'Chat', icon: <MessageSquare className="w-5 h-5" /> },
              { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as ActiveTab)}
                className={cn(
                  'relative w-12 py-2.5 rounded-xl flex flex-col items-center justify-center transition-all duration-200 cursor-pointer',
                  activeTab === item.id 
                    ? 'bg-white/20 text-white shadow border border-white/20'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                )}
              >
                {item.icon}
                <span className="text-[8px] font-bold mt-1 tracking-wider uppercase leading-none">{item.label}</span>
                {!!item.badge && item.badge > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-3.5 h-3.5 px-0.5 flex items-center justify-center rounded-full bg-amber-500 text-slate-950 text-[7px] font-black leading-none border border-[#153660]">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Attendance Punch Indicator */}
        <div className="flex flex-col items-center">
          <div 
            title={state.isPunchedOut ? 'Punched Out' : state.isPunchedIn ? 'On Duty' : 'Off Duty'}
            className={cn(
              'w-3.5 h-3.5 rounded-full border shadow-md animate-pulse',
              isDark ? 'border-slate-950/40' : 'border-slate-950',
              state.isPunchedOut 
                ? 'bg-slate-400' 
                : state.isPunchedIn 
                  ? 'bg-emerald-400 shadow-emerald-400/50' 
                  : 'bg-amber-400 shadow-amber-400/50'
            )}
          />
        </div>
      </div>

      {/* 2. Main Content Area */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0 transition-colors duration-300",
        isDark ? "bg-[#121622]" : "bg-[#f8fafc]"
      )}>
        {/* Header Panel */}
        <div 
          className={cn(
            "px-4 py-3 border-b flex items-center justify-between shrink-0 cursor-move select-none",
            isDark ? "bg-[#181d2c] border-slate-800/80" : "bg-white border-slate-200"
          )}
          style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        >
          <div>
            <p className={cn("text-xs font-extrabold tracking-wide uppercase", isDark ? "text-slate-200" : "text-slate-800")}>Office Boy</p>
            <p className={cn("text-[10px] truncate max-w-[200px]", isDark ? "text-slate-400" : "text-slate-500")}>
              {state.userName || 'Guest User'}
            </p>
          </div>
          <div 
            className="flex items-center gap-1.5"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <button
              type="button"
              onClick={handleOpenApp}
              className={cn(
                "p-1.5 rounded-lg transition-colors cursor-pointer",
                isDark ? "text-slate-400 hover:text-slate-200 hover:bg-slate-800" : "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
              )}
              title="Open full application"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              className={cn(
                "p-1.5 rounded-lg transition-colors cursor-pointer",
                isDark ? "text-slate-400 hover:text-red-400 hover:bg-red-950/30" : "text-slate-500 hover:text-red-600 hover:bg-red-50"
              )}
              title="Close popup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body Panel (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-4 min-h-0">
          {activeTab === 'home' && (
            <div className="grid grid-cols-2 gap-4 h-full animate-fade-in">
              {/* Left Column: Live Shift Stats & Punch Card */}
              <div className="flex flex-col gap-3 justify-between h-full">
                
                {/* Live Clock Card */}
                <div className={cn(
                  "p-3.5 rounded-xl border flex flex-col justify-between shadow-sm relative overflow-hidden",
                  isDark ? "bg-[#181d2c] border-slate-800/80 text-white" : "bg-white border-slate-200 text-slate-800"
                )}>
                  <div>
                    <span className={cn("text-[9px] font-bold uppercase tracking-widest block", isDark ? "text-slate-400" : "text-slate-500")}>
                      {getGreeting()}, {state.userName.split(' ')[0] || 'Partner'}
                    </span>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-2xl font-black tracking-tight font-mono select-all">
                        {elapsedTime}
                      </span>
                      {state.isPunchedIn && !state.isPunchedOut && (
                        <span className="flex h-2 w-2 relative">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                      )}
                    </div>
                    <span className={cn("text-[9px] font-semibold mt-1 block", isDark ? "text-slate-400" : "text-slate-500")}>
                      {state.isPunchedIn && !state.isPunchedOut
                        ? `Punched in at ${formatWorkdeskTime(state.checkInTime)}`
                        : state.isPunchedOut
                          ? `Shift ended at ${formatWorkdeskTime(state.checkOutTime)}`
                          : 'Not clocked in today'}
                    </span>
                  </div>

                  {/* Punch Button Controller */}
                  <div className="mt-3 flex gap-2">
                    {!state.isPunchedIn && !state.isPunchedOut ? (
                      <button
                        type="button"
                        onClick={() => handlePunch('in')}
                        className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold tracking-wide shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" /> Punch In
                      </button>
                    ) : state.isPunchedIn && !state.isPunchedOut ? (
                      <button
                        type="button"
                        onClick={() => handlePunch('out')}
                        className="flex-1 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold tracking-wide shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Punch Out
                      </button>
                    ) : (
                      <div className={cn(
                        "flex-1 py-2 rounded-lg text-[10px] text-center font-bold border border-dashed",
                        isDark ? "bg-slate-800/40 border-slate-700 text-slate-500" : "bg-slate-50 border-slate-200 text-slate-400"
                      )}>
                        Shift Closed
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress Card */}
                <div className={cn(
                  "p-3.5 rounded-xl border flex flex-col justify-between shadow-sm",
                  isDark ? "bg-[#181d2c] border-slate-800/80 text-white" : "bg-white border-slate-200 text-slate-800"
                )}>
                  <div>
                    <div className="flex justify-between items-center">
                      <span className={cn("text-[9px] font-bold uppercase tracking-widest", isDark ? "text-slate-400" : "text-slate-500")}>
                        Daily Task Progress
                      </span>
                      <span className={cn("text-xs font-black", isDark ? "text-blue-400" : "text-[#215893]")}>
                        {progressPercent}%
                      </span>
                    </div>
                    {/* Glowing progress line */}
                    <div className={cn(
                      "w-full h-2 rounded-full mt-2.5 overflow-hidden",
                      isDark ? "bg-slate-800" : "bg-slate-100"
                    )}>
                      <div 
                        className={cn(
                          "h-full rounded-full transition-all duration-550 shadow-sm",
                          progressPercent === 100 
                            ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                            : "bg-gradient-to-r from-blue-500 to-indigo-400"
                        )}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center mt-2.5">
                    <span className={cn("text-[9px] font-medium", isDark ? "text-slate-400" : "text-slate-500")}>
                      {completedTasksCount} of {totalTasksCount} tasks complete
                    </span>
                    {progressPercent === 100 && totalTasksCount > 0 && (
                      <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded font-black uppercase">
                        All Clear
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Console Panels & Quick Actions */}
              <div className="flex flex-col gap-3 justify-between h-full">
                
                {/* Stats cards in grid */}
                <div className="grid grid-cols-2 gap-2 flex-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('tasks')}
                    className={cn(
                      "rounded-xl border p-3 hover:scale-[1.02] transition-all text-left flex flex-col justify-between cursor-pointer shadow-sm group",
                      isDark ? "bg-[#181d2c] border-slate-800 text-slate-200 hover:bg-[#20273b] hover:border-slate-700" : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300"
                    )}
                  >
                    <ListTodo className={cn("w-4 h-4 transition-colors", isDark ? "text-blue-400 group-hover:text-blue-300" : "text-[#215893]")} />
                    <div>
                      <span className={cn("block text-xl font-black leading-none", isDark ? "text-white" : "text-slate-800")}>{state.tasks.length}</span>
                      <span className={cn("block text-[8px] uppercase tracking-wider font-bold mt-1", isDark ? "text-slate-400" : "text-slate-500")}>Active Tasks</span>
                    </div>
                  </button>

                  <div className={cn(
                    "rounded-xl border p-3 flex flex-col justify-between shadow-sm",
                    isDark ? "bg-[#181d2c] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"
                  )}>
                    <AlertCircle className="w-4 h-4 text-rose-500" />
                    <div>
                      <span className={cn("block text-xl font-black leading-none", isDark ? "text-white" : "text-slate-800")}>{totalOpenTickets}</span>
                      <span className={cn("block text-[8px] uppercase tracking-wider font-bold mt-1", isDark ? "text-slate-400" : "text-slate-500")}>Open Tickets</span>
                    </div>
                  </div>
                </div>

                {/* Quick Console Control Panel */}
                <div className={cn(
                  "p-3 rounded-xl border flex flex-col gap-2 shadow-sm shrink-0",
                  isDark ? "bg-[#181d2c] border-slate-800/80 text-white" : "bg-white border-slate-200 text-slate-800"
                )}>
                  <span className={cn("text-[8px] font-bold uppercase tracking-widest block mb-1", isDark ? "text-slate-400" : "text-slate-500")}>
                    Console Actions
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleOpenApp}
                      className={cn(
                        "py-1.5 rounded-lg text-[10px] font-bold text-center border cursor-pointer transition-colors shadow-sm",
                        isDark 
                          ? "bg-[#1e2538] border-slate-700 hover:bg-slate-800 text-slate-200" 
                          : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700"
                      )}
                    >
                      Open Full App
                    </button>
                    <button
                      type="button"
                      onClick={playTestBeep}
                      className={cn(
                        "py-1.5 rounded-lg text-[10px] font-bold text-center border cursor-pointer transition-colors shadow-sm",
                        isDark 
                          ? "bg-[#1e2538] border-slate-700 hover:bg-slate-800 text-slate-200" 
                          : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700"
                      )}
                    >
                      Test Audio Beep
                    </button>
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'tasks' && (
            <div className="flex gap-4 h-full min-h-[250px] animate-fade-in">
              {/* Left Column: Task list (scrollable) */}
              <div className="w-[45%] flex flex-col gap-2 overflow-y-auto pr-1">
                <div className={cn("flex justify-between items-center pb-1 sticky top-0 z-10 shrink-0", isDark ? "bg-[#121622]" : "bg-[#f8fafc]")}>
                  <span className={cn("text-[9px] font-bold uppercase tracking-wider", isDark ? "text-slate-400" : "text-slate-500")}>Active Tasks</span>
                  <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-semibold", isDark ? "bg-slate-800 text-slate-300" : "bg-slate-200 text-slate-700")}>{state.tasks.length}</span>
                </div>

                {state.tasks.length === 0 ? (
                  <div className={cn("text-center py-8 px-3 rounded-xl border shadow-sm", isDark ? "bg-[#181d2c] border-slate-800/80" : "bg-white border-slate-200")}>
                    <ListTodo className="w-6 h-6 text-slate-405 mx-auto mb-1.5" />
                    <p className={cn("text-[10px] font-bold", isDark ? "text-slate-300" : "text-slate-600")}>No active tasks</p>
                  </div>
                ) : (
                  state.tasks.map((task) => {
                    const isSelected = (expandedTaskId === task.id) || (!expandedTaskId && state.tasks[0]?.id === task.id);
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => setExpandedTaskId(task.id)}
                        className={cn(
                          "w-full text-left px-3 py-2.5 rounded-xl border transition-all flex items-start justify-between gap-2 cursor-pointer shadow-sm",
                          isSelected
                            ? isDark 
                              ? "border-blue-500 bg-blue-950/20 ring-1 ring-blue-900/30 text-white" 
                              : "border-[#215893] bg-blue-50/50 ring-1 ring-blue-50 text-slate-900"
                            : isDark
                              ? "border-slate-800/80 bg-[#181d2c] hover:border-slate-700 text-slate-300"
                              : "border-slate-200 bg-white hover:border-slate-300 text-slate-800"
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <p className={cn("text-[11px] font-bold truncate leading-tight", isDark ? "text-slate-200" : "text-slate-800")}>{task.title}</p>
                          <p className={cn("text-[9px] truncate mt-0.5", isDark ? "text-slate-400" : "text-slate-500")}>{task.clientName}</p>
                        </div>
                        <span className={cn('text-[8px] font-bold px-1.5 py-0.5 rounded-full shrink-0 uppercase leading-none', statusColors[task.status] || statusColors.Pending)}>
                          {task.status}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Column: Selected Task Details */}
              <div className={cn(
                "flex-1 border rounded-xl p-3 flex flex-col justify-between min-w-0 shadow-sm h-full",
                isDark ? "bg-[#181d2c] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"
              )}>
                {(() => {
                  const selectedTask = state.tasks.find(t => t.id === expandedTaskId) || state.tasks[0] || null;
                  if (!selectedTask) {
                    return (
                      <div className="flex flex-col items-center justify-center h-full text-slate-400 py-12">
                        <ListTodo className="w-8 h-8 mb-2" />
                        <p className="text-xs">No task selected</p>
                      </div>
                    );
                  }

                  return (
                    <div className="flex flex-col h-full justify-between min-h-0">
                      <div className="space-y-3 min-h-0 overflow-y-auto pr-0.5">
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <h3 className={cn("text-xs font-bold leading-tight truncate", isDark ? "text-slate-200" : "text-slate-800")}>{selectedTask.title}</h3>
                            <p className={cn("text-[9px] mt-0.5 truncate", isDark ? "text-slate-400" : "text-slate-500")}>{selectedTask.clientName}</p>
                          </div>
                          <span className={cn('text-[8px] font-bold px-2 py-0.5 rounded-full uppercase leading-none shrink-0', statusColors[selectedTask.status] || statusColors.Pending)}>
                            {selectedTask.status}
                          </span>
                        </div>

                        {/* Sub tasks list */}
                        <div>
                          <p className={cn("text-[8px] font-bold uppercase tracking-wider mb-1 flex items-center gap-1", isDark ? "text-slate-400" : "text-slate-500")}>
                            <ListTodo className={cn("w-3 h-3", isDark ? "text-blue-400" : "text-[#215893]")} /> Sub-Tasks
                          </p>
                          {selectedTask.subTasks.length === 0 ? (
                            <p className={cn("text-[10px] italic", isDark ? "text-slate-500" : "text-slate-400")}>No sub-tasks linked.</p>
                          ) : (
                            <div className="max-h-[90px] overflow-y-auto pr-1 space-y-1">
                              {selectedTask.subTasks.map((st) => (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => handleCycleTicket(selectedTask.id, st.id, st.status)}
                                  className={cn(
                                    "w-full flex items-center gap-2 text-left px-2 py-1 rounded transition-colors border cursor-pointer shadow-sm",
                                    isDark 
                                      ? "bg-slate-850/40 hover:bg-slate-800 border-slate-700/60 text-slate-300" 
                                      : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700"
                                  )}
                                  title="Click to cycle status"
                                >
                                  <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', priorityDot[st.priority] || priorityDot.Medium)} />
                                  <span className="flex-1 text-[10px] truncate font-medium">{st.title}</span>
                                  <span className={cn('text-[8px] px-1 py-0.5 rounded font-bold uppercase shrink-0', statusColors[st.status])}>
                                    {st.status}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className={cn("flex gap-2 pt-2 border-t mt-2 shrink-0", isDark ? "border-slate-800" : "border-slate-200")}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedChatTaskId(selectedTask.id);
                            setActiveTab('chat');
                          }}
                          className={cn(
                            "flex-1 py-1.5 rounded-lg border text-[10px] font-bold text-center transition-colors cursor-pointer",
                            isDark 
                              ? "bg-blue-950/20 hover:bg-blue-900/20 border-blue-900/50 text-blue-400" 
                              : "bg-blue-50 hover:bg-blue-100/80 border-blue-200 text-[#215893]"
                          )}
                        >
                          Open Chat
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenTask(selectedTask.id)}
                          className={cn(
                            "flex-1 py-1.5 rounded-lg border text-[10px] font-bold text-center transition-colors cursor-pointer",
                            isDark 
                              ? "bg-[#1e2538] border-slate-700 hover:bg-slate-800 text-slate-300" 
                              : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700"
                          )}
                        >
                          Edit in Console
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="flex gap-4 h-full min-h-[250px] animate-fade-in">
              {/* Left Column: Selector & Details */}
              <div className="w-[35%] flex flex-col gap-2.5 justify-between h-full">
                <div className="space-y-1.5 shrink-0">
                  <span className={cn("text-[9px] font-bold uppercase tracking-wider block", isDark ? "text-slate-400" : "text-slate-500")}>Active Task Chat</span>
                  <select
                    value={selectedChatTaskId || ''}
                    onChange={(e) => setSelectedChatTaskId(e.target.value)}
                    className={cn(
                      "w-full text-xs px-2.5 py-2 rounded-xl border outline-none",
                      isDark 
                        ? "bg-[#181d2c] border-slate-800 text-slate-200 focus:border-blue-550" 
                        : "bg-white border-slate-200 text-slate-800 focus:border-[#215893]"
                    )}
                  >
                    {state.tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                    {state.tasks.length === 0 && (
                      <option value="">No active tasks</option>
                    )}
                  </select>
                </div>

                {activeTaskForChat && (
                  <div className={cn(
                    "border rounded-xl p-3 space-y-2 flex-1 flex flex-col justify-center shadow-sm min-h-0",
                    isDark ? "bg-[#181d2c] border-slate-800 text-slate-205" : "bg-white border-slate-200 text-slate-800"
                  )}>
                    <span className={cn("text-[8px] font-bold uppercase tracking-widest block shrink-0", isDark ? "text-slate-400" : "text-slate-500")}>Task Info</span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold block truncate">{activeTaskForChat.title}</span>
                      <span className={cn("text-[9px] block truncate mt-0.5", isDark ? "text-slate-400" : "text-slate-500")}>{activeTaskForChat.clientName}</span>
                    </div>
                    <div className={cn("pt-1.5 border-t mt-1 shrink-0 flex items-center justify-between", isDark ? "border-slate-800" : "border-slate-100")}>
                      <span className="text-[8px] text-slate-400 uppercase font-mono">Status</span>
                      <span className={cn('text-[8px] px-1.5 py-0.5 rounded-full font-bold uppercase shrink-0 leading-none', statusColors[activeTaskForChat.status])}>
                        {activeTaskForChat.status}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Chat messages & input */}
              <div className={cn(
                "flex-1 flex flex-col border rounded-xl overflow-hidden min-w-0 h-[240px] shadow-sm",
                isDark ? "bg-[#181d2c] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"
              )}>
                {/* Messages log */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0 select-text">
                  {!activeTaskForChat ? (
                    <div className="text-center py-12 text-slate-400 text-[11px] italic">
                      Please assign a task to enable team messaging.
                    </div>
                  ) : activeTaskForChat.allChat.length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-[11px] italic">
                      No chats recorded. Send a message to start.
                    </div>
                  ) : (
                    activeTaskForChat.allChat.map((msg) => {
                      const isMe = msg.senderId === state.userId;
                      return (
                        <div
                          key={msg.id}
                          className={cn(
                            'flex flex-col max-w-[85%] rounded-xl px-2.5 py-1.5 border shadow-sm',
                            isMe 
                              ? isDark 
                                ? 'ml-auto bg-blue-950/20 text-slate-200 border-blue-900/30 rounded-tr-none' 
                                : 'ml-auto bg-blue-50 text-slate-800 border-blue-100 rounded-tr-none'
                              : isDark
                                ? 'bg-slate-800/40 text-slate-300 border-slate-700/60 rounded-tl-none'
                                : 'bg-slate-50 text-slate-800 border-slate-100 rounded-tl-none'
                          )}
                        >
                          <span className={cn("text-[8px] font-extrabold mb-0.5 leading-none", isDark ? "text-blue-400" : "text-[#215893]")}>{msg.senderName}</span>
                          <span className="text-[11px] leading-normal">
                            {msg.flagged ? (
                              state.userRole === 'Admin' ? (
                                <span className="text-red-500 italic font-medium">
                                  ⚠️ [BANNED] <span className="line-through opacity-75">{msg.text}</span>
                                </span>
                              ) : (
                                <span className="text-slate-400 italic">
                                  ⚠️ [Banned: Message blocked due to policy violation]
                                </span>
                              )
                            ) : (
                              msg.text
                            )}
                          </span>
                          <span className="text-[7px] text-slate-400 text-right mt-0.5 font-mono leading-none">
                            {formatWorkdeskTime(msg.timestamp)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Input bar */}
                <div className={cn(
                  "shrink-0 p-2 border-t flex gap-1.5 items-center",
                  isDark ? "border-slate-800 bg-[#1e2538]/50" : "border-slate-200 bg-slate-50/50"
                )}>
                  <input
                    type="text"
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSendChat();
                    }}
                    disabled={!selectedChatTaskId}
                    placeholder={selectedChatTaskId ? "Write a message..." : "No active task..."}
                    className={cn(
                      "flex-1 text-xs px-2.5 py-1.5 rounded-lg border outline-none disabled:opacity-40 disabled:cursor-not-allowed",
                      isDark 
                        ? "bg-[#181d2c] border-slate-800 text-slate-200 focus:border-blue-500" 
                        : "bg-white border-slate-200 text-slate-800 focus:border-[#215893]"
                    )}
                  />
                  <button
                    type="button"
                    disabled={!chatDraft.trim() || !selectedChatTaskId}
                    onClick={handleSendChat}
                    className={cn(
                      "p-1.5 rounded-lg text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm",
                      isDark 
                        ? "bg-gradient-to-b from-blue-600 to-blue-800" 
                        : "bg-gradient-to-b from-[#215893] to-[#153660]"
                    )}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="flex gap-4 h-full min-h-[230px] animate-fade-in">
              {/* Left Column: Profile Card */}
              <div className={cn(
                "w-[35%] flex flex-col justify-between border rounded-xl p-3 text-center shadow-sm h-full",
                isDark ? "bg-[#181d2c] border-slate-800" : "bg-white border-slate-200"
              )}>
                <div className="flex flex-col items-center gap-2.5 my-auto">
                  <div className={cn(
                    "w-14 h-14 rounded-full border flex items-center justify-center text-white font-black text-lg shadow-md",
                    isDark 
                      ? "bg-gradient-to-tr from-[#1b4370] to-[#0e2440] border-slate-700" 
                      : "bg-gradient-to-tr from-[#215893] to-[#1a4675] border-[#215893]/10"
                  )}>
                    {state.userName ? state.userName.split(' ').map(n => n[0]).join('').toUpperCase() : 'OB'}
                  </div>
                  <div className="min-w-0 w-full">
                    <h3 className={cn("text-xs font-black leading-tight truncate", isDark ? "text-slate-200" : "text-slate-800")}>
                      {state.userName || 'OBSS Partner'}
                    </h3>
                    <p className={cn("text-[9px] truncate mt-0.5 font-mono", isDark ? "text-slate-400" : "text-slate-500")}>
                      {state.userId || 'No session user ID'}
                    </p>
                  </div>
                  {/* Status Badge */}
                  {state.isPunchedIn && !state.isPunchedOut ? (
                    <span className="px-2 py-0.5 rounded-full text-[8px] font-bold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 uppercase tracking-wider animate-pulse">
                      On Duty
                    </span>
                  ) : state.isPunchedOut ? (
                    <span className="px-2 py-0.5 rounded-full text-[8px] font-bold bg-slate-500/10 border border-slate-500/20 text-slate-400 uppercase tracking-wider">
                      Shift Ended
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[8px] font-bold bg-amber-500/10 border border-amber-500/20 text-amber-400 uppercase tracking-wider">
                      Off Duty
                    </span>
                  )}
                </div>
                <div className={cn(
                  "text-[8px] font-mono pt-2 border-t shrink-0",
                  isDark ? "border-slate-800 text-slate-500" : "border-slate-100 text-slate-400"
                )}>
                  Desktop Client v1.2.0
                </div>
              </div>

              {/* Right Column: Preferences Settings Pane */}
              <div className="flex-1 flex flex-col justify-between h-full min-w-0">
                {/* Scrollable setting rows */}
                <div className="space-y-2.5 overflow-y-auto pr-0.5 max-h-[190px]">
                  
                  {/* Theme Selector Removed */}

                  {/* 2. Sound Toggle Setting */}
                  <div className={cn(
                    "flex items-center justify-between p-2.5 rounded-xl border shadow-sm",
                    isDark ? "bg-[#181d2c] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"
                  )}>
                    <div className="flex flex-col text-left">
                      <span className="text-[11px] font-bold">Notification Audio Beep</span>
                      <span className={cn("text-[9px]", isDark ? "text-slate-400" : "text-slate-500")}>Sound beep on alerts & tasks</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSoundEnabled(prev => !prev)}
                      className={cn(
                        "w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none",
                        soundEnabled ? "bg-blue-600" : "bg-slate-300"
                      )}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-full bg-white transition-transform shadow-sm",
                        soundEnabled ? "translate-x-4" : "translate-x-0"
                      )} />
                    </button>
                  </div>

                  {/* 3. Always On Top Setting */}
                  <div className={cn(
                    "flex items-center justify-between p-2.5 rounded-xl border shadow-sm",
                    isDark ? "bg-[#181d2c] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"
                  )}>
                    <div className="flex flex-col text-left">
                      <span className="text-[11px] font-bold">Always On Top</span>
                      <span className={cn("text-[9px]", isDark ? "text-slate-400" : "text-slate-500")}>Float widget above other apps</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAlwaysOnTopState(prev => !prev)}
                      className={cn(
                        "w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer focus:outline-none",
                        alwaysOnTop ? "bg-blue-600" : "bg-slate-300"
                      )}
                    >
                      <div className={cn(
                        "w-4 h-4 rounded-full bg-white transition-transform shadow-sm",
                        alwaysOnTop ? "translate-x-4" : "translate-x-0"
                      )} />
                    </button>
                  </div>

                  {/* 4. Notification Dismiss Duration */}
                  <div className={cn(
                    "p-2.5 rounded-xl border shadow-sm text-left space-y-1.5",
                    isDark ? "bg-[#181d2c] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800"
                  )}>
                    <div className="flex justify-between items-center">
                      <div className="flex flex-col">
                        <span className="text-[11px] font-bold">Notification Auto-Dismiss</span>
                        <span className={cn("text-[9px]", isDark ? "text-slate-400" : "text-slate-500")}>Time before notification closes</span>
                      </div>
                      <span className={cn("text-[10px] font-extrabold font-mono px-2 py-0.5 rounded", isDark ? "bg-slate-800 text-blue-400" : "bg-slate-100 text-[#215893]")}>
                        {dismissDuration}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={15}
                      step={1}
                      value={dismissDuration}
                      onChange={(e) => setDismissDuration(parseInt(e.target.value, 10))}
                      className="w-full h-1 bg-slate-300 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
                    />
                  </div>

                </div>

                {/* Footer buttons row */}
                <div className="flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 shrink-0 mt-2">
                  <button
                    type="button"
                    onClick={() => getWorkdeskAPI()?.openDevTools?.()}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg border text-[10px] font-bold text-center cursor-pointer transition-colors shadow-sm",
                      isDark 
                        ? "bg-[#1e2538] border-slate-700 hover:bg-slate-800 text-slate-300" 
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700"
                    )}
                  >
                    Inspect DevTools
                  </button>
                  <button
                    type="button"
                    onClick={() => getWorkdeskAPI()?.quitApp()}
                    className="flex-1 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-extrabold text-center transition-colors shadow-md cursor-pointer"
                  >
                    Quit Client
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
