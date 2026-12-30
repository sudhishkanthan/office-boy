import React, { useEffect, useState } from 'react';
import { X, AlertCircle, Bell, MessageSquare, CheckCircle2 } from 'lucide-react';

interface NotificationData {
  id: string;
  title: string;
  description: string;
  taskId: string;
  type: 'overdue' | 'verification' | 'critical' | 'assignment' | 'mention' | 'finished';
}

const getWorkdeskAPI = () => {
  return (window as any).electronAPI?.workdesk;
};

export default function NotificationPopup() {
  const [data, setData] = useState<NotificationData | null>(null);

  useEffect(() => {
    document.body.style.background = 'transparent';
    document.documentElement.style.background = 'transparent';
    document.body.style.margin = '0';
    document.body.style.overflow = 'hidden';

    const api = getWorkdeskAPI();
    if (!api) return;

    return api.onNotificationData((next: NotificationData) => {
      setData(next);
    });
  }, []);

  const handleClose = (e: React.MouseEvent) => {
    e.stopPropagation();
    getWorkdeskAPI()?.closeNotification();
  };

  const handleClick = () => {
    if (data?.taskId) {
      getWorkdeskAPI()?.clickNotification(data.taskId);
    }
  };

  if (!data) return null;

  const typeIcons = {
    overdue: <AlertCircle className="w-5 h-5 text-rose-500" />,
    verification: <CheckCircle2 className="w-5 h-5 text-purple-500" />,
    critical: <AlertCircle className="w-5 h-5 text-red-500" />,
    assignment: <Bell className="w-5 h-5 text-blue-500" />,
    mention: <MessageSquare className="w-5 h-5 text-amber-500" />,
    finished: <CheckCircle2 className="w-5 h-5 text-emerald-500" />
  };

  return (
    <div 
      onClick={handleClick}
      className="w-full h-full select-none p-3.5 flex items-start gap-3 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl cursor-pointer hover:bg-slate-50 transition-all overflow-hidden relative"
    >
      <div className="p-2 bg-slate-100 rounded-xl shrink-0">
        {typeIcons[data.type] || <Bell className="w-5 h-5 text-slate-500" />}
      </div>
      
      <div className="flex-1 min-w-0 pr-4">
        <h4 className="text-xs font-bold text-slate-800 leading-snug truncate">{data.title}</h4>
        <p className="text-[11px] text-slate-500 leading-normal mt-1 line-clamp-2">{data.description}</p>
      </div>

      <button
        type="button"
        onClick={handleClose}
        className="absolute top-2.5 right-2.5 p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
        title="Dismiss"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
