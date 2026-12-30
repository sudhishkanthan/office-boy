import { 
  Home, Users, ClipboardCheck, 
  CreditCard, FileText, Settings,
  Menu, X, Bell, LogOut, User, CalendarCheck, ClipboardList, Banknote, RotateCcw, FolderOpen, GitBranch,
  Cloud, CloudOff, RefreshCw
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { User as UserType } from '../../types/task';
import { SyncStatus } from '../../lib/cloudflareD1';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  user: UserType | null;
  onLogout: () => void;
  appVersion?: string;
  syncStatus?: SyncStatus;
  syncQueueSize?: number;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  isOpen,
  setIsOpen,
  user,
  onLogout,
  appVersion,
  syncStatus = 'online',
  syncQueueSize = 0
}: SidebarProps) {
  const rawMenuItems = [
    { id: 'dashboard', label: 'Home', icon: Home, customIcon: './new_icons/Home.png' },
    { id: 'tasks', label: 'Tasks', icon: ClipboardCheck, customIcon: './new_icons/Task.png' },
    { id: 'clients', label: 'Clients', icon: Users, customIcon: './new_icons/Client.png' },
    { id: 'billing', label: 'Billing', icon: CreditCard, customIcon: './new_icons/Bills.png' },
    { id: 'documents', label: 'Documents', icon: FolderOpen, customIcon: './new_icons/documents.png' },
    { id: 'team', label: 'Administration', icon: ClipboardList, customIcon: './new_icons/Staffs.png' },
    { id: 'settings', label: 'Settings', icon: Settings, customIcon: './new_icons/Settings.png' },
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

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 w-[100px] bg-[#215893] border-r-[6.06px] border-[#ffd133] text-white z-50 transition-transform duration-300 transform lg:translate-x-0 lg:static lg:inset-auto flex flex-col",
        isOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          {/* Brand */}
          <div className="h-16 border-b-2 border-white/10 flex items-center justify-center shrink-0">
            <div className="w-9 h-9 flex items-center justify-center shrink-0">
              <img src="./logo.png" alt="RMK SRS" className="w-full h-full object-contain" />
            </div>
          </div>

          <nav className="flex-1 p-1.5 pt-4 flex flex-col justify-start space-y-3.5 overflow-y-auto no-scrollbar">
            {menuItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsOpen(false);
                }}
                className={cn(
                  "w-full flex flex-col items-center justify-center gap-2 py-2 px-1 rounded-xl font-bold transition-all group relative",
                  activeTab === item.id 
                    ? "text-white" 
                    : "text-white/70 hover:text-white"
                )}
              >
                {item.customIcon ? (
                  <div 
                    className={cn(
                      "w-5 h-5 transition-colors flex-shrink-0",
                      activeTab === item.id ? "bg-[#ffd133]" : "bg-white/70 group-hover:bg-[#ffd133]"
                    )} 
                    style={{
                      maskImage: `url(${item.customIcon})`,
                      WebkitMaskImage: `url(${item.customIcon})`,
                      maskSize: 'contain',
                      WebkitMaskSize: 'contain',
                      maskPosition: 'center',
                      WebkitMaskPosition: 'center',
                      maskRepeat: 'no-repeat',
                      WebkitMaskRepeat: 'no-repeat',
                    }}
                  />
                ) : (
                  <item.icon 
                    strokeWidth={1.75}
                    className={cn(
                      "w-5 h-5 transition-colors flex-shrink-0",
                      activeTab === item.id ? "text-[#ffd133]" : "text-white/70 group-hover:text-[#ffd133]"
                    )} 
                  />
                )}
                <span className="text-center text-[9px] leading-tight mt-1">{item.label}</span>
              </button>
            ))}
          </nav>

          {/* Compact Footer: Sync Status & App Version */}
          <div className="py-3 border-t border-white/10 shrink-0 flex items-center justify-center gap-2 select-none">
            {/* Sync Status Badge */}
            {syncStatus === 'online' && (
              <div 
                className="text-emerald-300 hover:text-white transition-colors cursor-pointer flex items-center"
                title="Synced to cloud database"
              >
                <Cloud className="w-3.5 h-3.5 text-emerald-300 drop-shadow-[0_0_4px_rgba(52,211,153,0.4)]" />
              </div>
            )}
            {syncStatus === 'syncing' && (
              <div 
                className="text-blue-300 flex items-center"
                title="Syncing modifications to cloud..."
              >
                <RefreshCw className="w-3.5 h-3.5 text-blue-300 animate-spin" />
              </div>
            )}
            {syncStatus === 'offline' && (
              <div 
                onClick={() => {
                  if (syncQueueSize > 0) {
                    alert(`Sync Queue Details:\n\nThere are ${syncQueueSize} pending changes cached locally.\nThese changes will automatically synchronize to the Cloudflare D1 database once internet connectivity is restored.`);
                  }
                }}
                className={cn(
                  "transition-colors cursor-pointer flex items-center gap-1",
                  syncQueueSize > 0 ? "text-amber-300 hover:text-amber-250" : "text-white/40 hover:text-white/60"
                )}
                title={syncQueueSize > 0 ? `${syncQueueSize} unsynced changes cached locally. Click for details.` : "Running offline mode"}
              >
                <CloudOff className={cn("w-3.5 h-3.5", syncQueueSize > 0 ? "text-amber-300 drop-shadow-[0_0_4px_rgba(245,158,11,0.4)]" : "text-white/40")} />
                {syncQueueSize > 0 && (
                  <span className="text-[8px] font-bold leading-none">{syncQueueSize}</span>
                )}
              </div>
            )}

            {appVersion && (
              <span className="text-[9px] font-bold text-white/40 tracking-wider">v{appVersion}</span>
            )}
          </div>

        </div>
      </aside>
    </>
  );
}
