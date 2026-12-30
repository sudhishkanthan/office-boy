import { Attendance, Client, Task, User, WorkdeskState, WorkdeskTaskSummary } from '../types/task';

export function getTodayDateString(): string {
  return new Date().toISOString().split('T')[0];
}

export function getTodayAttendance(attendance: Attendance[], staffId: string): Attendance | undefined {
  const today = getTodayDateString();
  return attendance.find(a => a.staffId === staffId && a.date === today);
}

export function isPunchedIn(attendance: Attendance[], staffId: string): boolean {
  const entry = getTodayAttendance(attendance, staffId);
  return !!entry && entry.status === 'Present' && !entry.checkOutTime;
}

export function isPunchedOut(attendance: Attendance[], staffId: string): boolean {
  const entry = getTodayAttendance(attendance, staffId);
  return !!entry && !!entry.checkOutTime;
}

export function getAssignedTasks(tasks: Task[], user: User): Task[] {
  if (user.role === 'Admin') return tasks.filter(t => t.status !== 'Completed');
  return tasks.filter(task => {
    const isAssignedToSubTicket = task.tickets?.some(ticket => ticket.assignedTo === user.id);
    return (
      task.assignedStaffId === user.id ||
      task.assignedStaffIds?.includes(user.id) ||
      task.verificationCheckerId === user.id ||
      isAssignedToSubTicket
    );
  }).filter(t => t.status !== 'Completed');
}

export function buildWorkdeskState(
  user: User | null,
  attendance: Attendance[],
  tasks: Task[],
  clients: Client[]
): WorkdeskState {
  if (!user) {
    return {
      userId: null,
      userName: '',
      isLoggedIn: false,
      isPunchedIn: false,
      isPunchedOut: false,
      tasks: []
    };
  }

  const todayEntry = getTodayAttendance(attendance, user.id);
  const assigned = getAssignedTasks(tasks, user);
  const clientMap = new Map(clients.map(c => [c.id, c.name]));

  const summaries: WorkdeskTaskSummary[] = assigned.map(task => {
    const myTickets = (task.tickets || []).filter(
      t => !t.assignedTo || t.assignedTo === user.id || user.role === 'Admin'
    );
    const openTickets = myTickets.filter(t => t.status !== 'Resolved').length;

    // Filter chats visible to this user
    const visibleChats = (task.chat || []).filter(msg => {
      const isSelf = msg.senderId === user.id;
      const isAdmin = user.role === 'Admin';
      const isRecipient = msg.recipientIds && (msg.recipientIds.includes('all') || msg.recipientIds.includes(user.id));
      const isPublic = !msg.recipientIds;
      return isSelf || isAdmin || isRecipient || isPublic;
    });

    const allChat = [...visibleChats].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const recentChat = [...allChat]
      .reverse()
      .slice(0, 3)
      .map(m => ({ 
        senderName: m.senderName, 
        // Mask inappropriate content for non-admins in summary lists
        text: (m.flagged && user.role !== 'Admin')
          ? '⚠️ [Banned: Message blocked due to policy violation]' 
          : m.text, 
        timestamp: m.timestamp 
      }));

    return {
      id: task.id,
      title: task.title,
      status: task.status,
      dueDate: task.dueDate,
      clientName: clientMap.get(task.clientId) || 'Unknown Client',
      openTickets,
      recentChat,
      allChat: allChat.map(m => ({
        id: m.id,
        senderId: m.senderId,
        senderName: m.senderName,
        text: m.text,
        timestamp: m.timestamp,
        recipientIds: m.recipientIds,
        flagged: m.flagged,
        flagReason: m.flagReason
      })),
      subTasks: myTickets.map(t => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority
        }))
    };
  });

  return {
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    isLoggedIn: true,
    isPunchedIn: isPunchedIn(attendance, user.id),
    isPunchedOut: isPunchedOut(attendance, user.id),
    checkInTime: todayEntry?.checkInTime,
    checkOutTime: todayEntry?.checkOutTime,
    tasks: summaries
  };
}

export function formatWorkdeskTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

// Content moderation helper function
export function isInappropriateContent(text: string): boolean {
  const inappropriatePatterns = [
    /company.*secret/i,
    /confidential.*info/i,
    /confidential/i,
    /secret.*key/i,
    /password/i,
    // GSTIN format: 15-character alphanumeric format (Indian GSTIN format)
    /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}\b/,
    // GSTIN keywords
    /gst.*number/i,
    /gstin/i,
    /pan.*number/i,
    // Sexual keywords
    /sexual/i,
    /sex/i,
    /porn/i,
    /naked/i,
    /nude/i,
    /erotic/i,
    // Abusive / offensive keywords
    /\bfuck/i,
    /\bshit/i,
    /\bbitch/i,
    /\basshole/i,
    /\bidiot/i,
    /\bstupid/i,
    /\bbastard/i,
    /\bcunt/i,
    /\bdick/i,
    // Additional moderation and test keywords
    /abuse/i,
    /abusive/i,
    /\bflag/i
  ];
  return inappropriatePatterns.some(pattern => pattern.test(text));
}
