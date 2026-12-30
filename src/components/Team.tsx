import React, { useState, useMemo, useEffect } from 'react';
import { 
  User as UserIcon, Shield, BookOpen, Clock, MoreVertical, Calendar, 
  CheckSquare, Plus, Send, X, FileText, CheckCircle2, PlayCircle, 
  ClipboardList, AlertCircle, Edit2, Trash2, Check, XCircle, Settings, Sliders, ShieldAlert,
  Briefcase, Landmark, Hourglass, CheckSquare as ApprovedIcon, Lock, ChevronRight,
  ArrowLeft, Mail, Filter, Download, UserCheck, TrendingUp, CalendarDays, Eye, Printer, Percent, IndianRupee, Search, Maximize2, Minimize2, ExternalLink, Sparkles
} from 'lucide-react';
import { cn, exportToCSV } from '../lib/utils';
import { getTodayAttendance, getTodayDateString, isPunchedIn, isPunchedOut } from '../lib/workdesk';
import { DailyReport, Staff, Task, Attendance, User, AppDocument, Client, TimesheetEntry, Company, PayrollRecord, Transaction, StaffPermissions } from '../types/task';
import ConfirmDialog from './ui/ConfirmDialog';
import { isSupabaseInitialized, fetchDocs } from '../lib/supabase';
import { useExcelTableFilter, ExcelTableHeader } from '../hooks/useExcelTableFilter';

interface TeamProps {
  userRole?: string;
  staffList: Staff[];
  setStaffList: React.Dispatch<React.SetStateAction<Staff[]>>;
  tasks: Task[];
  documents: AppDocument[];
  clients: Client[];
  attendance: Attendance[];
  setAttendance: React.Dispatch<React.SetStateAction<Attendance[]>>;
  currentUser: User;
  reports: DailyReport[];
  setReports: React.Dispatch<React.SetStateAction<DailyReport[]>>;
  timesheets: TimesheetEntry[];
  setTimesheets: React.Dispatch<React.SetStateAction<TimesheetEntry[]>>;
  companies?: Company[];
  setCompanies?: React.Dispatch<React.SetStateAction<Company[]>>;
  activeCompanyId?: string;
  payroll: PayrollRecord[];
  setPayroll: React.Dispatch<React.SetStateAction<PayrollRecord[]>>;
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  forceTab?: 'roster' | 'timesheets' | 'attendance' | 'payroll' | 'dashboard' | 'logs';
}

export default function Team({
  userRole,
  staffList,
  tasks,
  documents,
  clients,
  attendance,
  setAttendance,
  currentUser,
  reports,
  setReports,
  timesheets,
  setTimesheets,
  companies,
  setCompanies,
  activeCompanyId,
  payroll,
  setPayroll,
  transactions,
  setTransactions,
  setStaffList,
  forceTab
}: TeamProps) {
  const activeCompany = companies?.find(c => c.id === activeCompanyId);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const isAdmin = userRole === 'Admin';

  // Custom Roles & Permissions State
  const [customRoles, setCustomRoles] = useState<{ name: string; permissions: StaffPermissions }[]>(() => {
    try {
      const saved = localStorage.getItem('obss-custom-roles');
      return saved ? JSON.parse(saved) : [
        {
          name: 'Team Lead',
          permissions: {
            dashboard: true,
            tasks: true,
            clients: true,
            billing: false, // restricted billing
            documents: true,
            team: true,
            calendar: true
          }
        }
      ];
    } catch (e) {
      return [];
    }
  });

  const [showRoleManager, setShowRoleManager] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRolePerms, setNewRolePerms] = useState<StaffPermissions>({
    dashboard: true,
    tasks: true,
    clients: false,
    billing: false,
    documents: true,
    team: false,
    calendar: true
  });

  const getStaffActiveTaskCount = (staffId: string) => {
    return tasks.filter(t => t.status !== 'Completed' && (t.assignedStaffId === staffId || t.assignedStaffIds?.includes(staffId))).length;
  };

  // Tab selections
  const [adminTab, setAdminTab] = useState<'roster' | 'timesheets' | 'attendance' | 'payroll'>('roster');
  const [staffTab, setStaffTab] = useState<'dashboard' | 'logs' | 'attendance' | 'payroll'>('dashboard');

  const handlePopOut = () => {
    let popoutType = 'roster';
    let title = 'Staff Roster';
    if (isAdmin) {
      if (adminTab === 'timesheets') {
        popoutType = 'timesheets';
        title = 'Timesheet Approvals';
      } else if (adminTab === 'attendance') {
        popoutType = 'attendance';
        title = 'Attendance Log';
      } else if (adminTab === 'payroll') {
        popoutType = 'payroll';
        title = 'Payroll Manager';
      } else {
        popoutType = 'roster';
        title = 'Staff Roster';
      }
    } else {
      if (staffTab === 'dashboard') {
        popoutType = 'dashboard';
        title = 'Staff Dashboard';
      } else if (staffTab === 'logs') {
        popoutType = 'timesheets';
        title = 'My Timesheets';
      } else if (staffTab === 'attendance') {
        popoutType = 'attendance';
        title = 'My Attendance Logs';
      } else if (staffTab === 'payroll') {
        popoutType = 'payroll';
        title = 'My Payslips';
      }
    }
    window.electronAPI?.openWindow(`floating-table?type=${popoutType}`, { width: 1100, height: 750, title });
  };

  useEffect(() => {
    if (forceTab) {
      if (isAdmin) {
        if (['timesheets', 'payroll', 'attendance', 'roster'].includes(forceTab)) {
          setAdminTab(forceTab as any);
        }
      } else {
        if (forceTab === 'timesheets') {
          setStaffTab('logs');
        } else if (['attendance', 'payroll', 'dashboard'].includes(forceTab)) {
          setStaffTab(forceTab as any);
        }
      }
    }
  }, [forceTab, isAdmin]);
  const today = getTodayDateString();
  const todayEntry = getTodayAttendance(attendance, currentUser.id);
  const punchedIn = isPunchedIn(attendance, currentUser.id);
  const punchedOut = isPunchedOut(attendance, currentUser.id);

  const weeklyLoggedHours = React.useMemo(() => {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const oneWeekAgoStr = oneWeekAgo.toISOString().split('T')[0];
    return timesheets
      .filter(t => t.date >= oneWeekAgoStr)
      .reduce((sum, curr) => sum + curr.hours, 0);
  }, [timesheets]);

  // Search filtering state
  const [searchTerm, setSearchTerm] = useState('');

  // Suggestions search list state and handler for inviting staff members
  const [suggestions, setSuggestions] = useState<Array<{ name: string; email: string; photoURL?: string }>>([]);

  const handleEmailChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toLowerCase();
    
    const autoGuessName = (emailStr: string) => {
      if (!emailStr || !emailStr.includes('@')) return '';
      const part = emailStr.split('@')[0];
      return part
        .split(/[\._-]/)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    };

    const previousGuess = autoGuessName(inviteStaffData.email);
    const isNameEmptyOrGuessed = !inviteStaffData.name || inviteStaffData.name === previousGuess;
    const newGuess = autoGuessName(val);

    setInviteStaffData(prev => ({ 
      ...prev, 
      email: val,
      name: isNameEmptyOrGuessed ? newGuess : prev.name
    }));

    if (val.trim().length >= 2) {
      const localMatches = staffList
        .filter(s => s.email?.toLowerCase().includes(val) || s.name.toLowerCase().includes(val))
        .map(s => ({ name: s.name, email: s.email || s.username, photoURL: s.photoURL }));

      if (isSupabaseInitialized()) {
        try {
          const staffRows = await fetchDocs("staff");
          const fbMatches: any[] = [];
          staffRows.forEach((data: any) => {
            if (data.email && (data.email.toLowerCase().startsWith(val) || data.name?.toLowerCase().includes(val))) {
              fbMatches.push({
                name: data.name,
                email: data.email,
                photoURL: data.photoURL
              });
            }
          });

          const combined = [...localMatches, ...fbMatches];
          const unique = combined.filter((item, idx, self) => 
            self.findIndex(t => t.email.toLowerCase() === item.email.toLowerCase()) === idx
          );
          setSuggestions(unique.slice(0, 5));
        } catch (err) {
          console.error("Error fetching suggestions:", err);
          setSuggestions(localMatches.slice(0, 5));
        }
      } else {
        setSuggestions(localMatches.slice(0, 5));
      }
    } else {
      setSuggestions([]);
    }
  };

  // Detail Modal State
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [activeModalTab, setActiveModalTab] = useState<'tasks' | 'documents'>('tasks');

  // Staff management states
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null);
  const [showAdminEdit, setShowAdminEdit] = useState(false);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [showInviteStaff, setShowInviteStaff] = useState(false);
  const [inviteStaffData, setInviteStaffData] = useState({
    name: '',
    email: '',
    specialization: 'Accountant',
    salary: 15000,
    role: 'Staff'
  });
  const [inviteError, setInviteError] = useState('');

  const [newStaff, setNewStaff] = useState({ 
    name: '', 
    username: '', 
    specialization: 'Accountant', 
    salary: 15000,
    password: '123',
    role: 'Staff'
  });

  const [adminData, setAdminData] = useState({ name: currentUser.name, password: '' });

  // Timesheet Logging States
  const [tsTaskId, setTsTaskId] = useState('');
  const [tsHours, setTsHours] = useState(0);
  const [tsDate, setTsDate] = useState(today);
  const [tsDescription, setTsDescription] = useState('');

  // Confirmation dialogs
  const [confirmDelete, setConfirmDelete] = useState({ isOpen: false, id: '' });

  // Payroll Calculation Month/Year Selector
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1; // 1-12
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  // Editable Payroll Bonus & Deduction Adjustments State
  const [payrollBonuses, setPayrollBonuses] = useState<Record<string, number>>({});
  const [payrollAdjustments, setPayrollAdjustments] = useState<Record<string, number>>({});
  
  // Payslip Overlay View
  const [viewingPayslip, setViewingPayslip] = useState<PayrollRecord | null>(null);

  const monthsList = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];

  const getDaysInMonth = (m: number, y: number) => {
    return new Date(y, m, 0).getDate();
  };

  // Compute stats for Admin/Staff payroll calculations
  const payrollRecords = useMemo(() => {
    const daysInMonth = getDaysInMonth(selectedMonth, selectedYear);
    const targetPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

    return staffList.filter(s => !s.isArchived).map(staff => {
      const dbRecord = payroll.find(p => p.staffId === staff.id && p.month === selectedMonth && p.year === selectedYear);

      // Find monthly attendance logs
      const staffAtt = attendance.filter(a => a.staffId === staff.id && a.date.startsWith(targetPrefix));
      const presentCount = staffAtt.filter(a => a.status === 'Present').length;
      const absentCount = staffAtt.filter(a => a.status === 'Absent').length;
      const halfDayCount = staffAtt.filter(a => a.status === 'Half Day').length;

      const totalLogged = presentCount + absentCount + halfDayCount;
      const attendanceRate = totalLogged > 0 
        ? Math.round(((presentCount + (halfDayCount * 0.5)) / totalLogged) * 100)
        : 100;

      const baseSalary = staff.salary || 15000;
      const dailyRate = baseSalary / 30; // standard payroll divisor

      // Deductions calculation
      const calculatedDeduction = Math.round((absentCount * dailyRate) + (halfDayCount * dailyRate * 0.5));

      const bonus = dbRecord 
        ? dbRecord.bonus 
        : (payrollBonuses[staff.id] !== undefined ? payrollBonuses[staff.id] : 0);
      
      const adjustments = dbRecord 
        ? dbRecord.adjustments 
        : (payrollAdjustments[staff.id] !== undefined ? payrollAdjustments[staff.id] : 0);

      const netSalary = Math.max(0, baseSalary - calculatedDeduction - adjustments + bonus);

      return {
        id: dbRecord?.id || `calc-${staff.id}-${selectedMonth}-${selectedYear}`,
        staffId: staff.id,
        staffName: staff.name,
        month: selectedMonth,
        year: selectedYear,
        baseSalary,
        attendanceRate,
        absentDays: absentCount,
        halfDays: halfDayCount,
        deductions: calculatedDeduction,
        bonus,
        adjustments,
        netSalary,
        status: dbRecord?.status || 'Pending' as const,
        paidAt: dbRecord?.paidAt,
        companyId: activeCompanyId || staff.companyId || ''
      };
    });
  }, [staffList, attendance, payroll, selectedMonth, selectedYear, payrollBonuses, payrollAdjustments, activeCompanyId]);

  // Filter staff list based on search term
  const filteredStaffList = useMemo(() => {
    return staffList.filter(s => 
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      s.specialization.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.username && s.username.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [staffList, searchTerm]);

  // Attendance handlers
  const handleCheckIn = () => {
    if (punchedIn) return;
    const newEntry: Attendance = {
      id: todayEntry?.id || `att-${Date.now()}`,
      staffId: currentUser.id,
      date: today,
      status: 'Present',
      checkInTime: new Date().toISOString()
    };
    if (todayEntry) {
      setAttendance(attendance.map(a => (a.id === todayEntry.id ? newEntry : a)));
    } else {
      setAttendance([...attendance, newEntry]);
    }
    alert('Check-in successful! Have a productive day.');
  };

  const handleCheckOut = () => {
    if (!todayEntry || punchedOut) return;
    const checkOutDate = new Date();
    const compId = activeCompanyId || currentUser.companyId || '';
    const updated: Attendance = {
      ...todayEntry,
      checkOutTime: checkOutDate.toISOString(),
      companyId: compId
    };
    setAttendance(attendance.map(a => (a.id === todayEntry.id ? updated : a)));

    const checkIn = new Date(todayEntry.checkInTime || checkOutDate.toISOString());
    let elapsedHours = Number(((checkOutDate.getTime() - checkIn.getTime()) / (1000 * 60 * 60)).toFixed(2));
    if (elapsedHours < 0.1) {
      elapsedHours = 0.1;
    }
    const todayStr = today;
    
    const existingTimesheet = timesheets.find(t => 
      t.staffId === currentUser.id && 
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
      setTimesheets(timesheets.map(t => (t.id === existingTimesheet.id ? updatedTimesheet : t)));
    } else {
      const tsId = `ts-${Date.now()}`;
      const newTimesheet: TimesheetEntry = {
        id: tsId,
        staffId: currentUser.id,
        staffName: currentUser.name,
        date: todayStr,
        hours: elapsedHours,
        description: 'Punch-out attendance duration calculated automatically.',
        status: 'Approved',
        approvedBy: 'System',
        companyId: compId
      };
      setTimesheets([newTimesheet, ...timesheets]);
    }

    alert('Punch-out recorded. See you tomorrow!');
  };

  // Daily Work Report timeline submission
  const [newWorkDone, setNewWorkDone] = useState('');
  const [newPlannedWork, setNewPlannedWork] = useState('');

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkDone) return;
    const report: DailyReport = {
      id: Date.now().toString(),
      staffId: currentUser.id,
      date: today,
      workDone: newWorkDone,
      plannedWork: newPlannedWork,
    };
    setReports([report, ...reports]);
    setNewWorkDone('');
    setNewPlannedWork('');
    alert('Progress report posted successfully!');
  };

  // Staff creation, editing, deletion
  const handleAddStaff = () => {
    if (!newStaff.name || !newStaff.username) return;
    const staffId = `s-${Date.now()}`;
    const matchedRole = customRoles.find(r => r.name === newStaff.role);
    const rolePerms = matchedRole ? matchedRole.permissions : (newStaff.role === 'Admin' ? {
      dashboard: true,
      tasks: true,
      clients: true,
      billing: true,
      documents: true,
      team: true,
      calendar: true
    } : {
      dashboard: true,
      tasks: true,
      clients: false,
      billing: false,
      documents: true,
      team: true,
      calendar: true
    });

    const staff: Staff = {
      id: staffId,
      name: newStaff.name,
      username: newStaff.username,
      specialization: newStaff.specialization,
      salary: newStaff.salary,
      role: newStaff.role,
      password: newStaff.password || '123',
      companyId: activeCompanyId,
      permissions: rolePerms
    };
    setStaffList([...staffList, staff]);
    setShowAddStaff(false);
    setNewStaff({ name: '', username: '', specialization: 'Accountant', salary: 15000, password: '123', role: 'Staff' });
    alert('New staff member added to roster.');
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');

    const email = inviteStaffData.email.trim().toLowerCase();
    const name = inviteStaffData.name.trim();

    if (!email.endsWith('@gmail.com') && !email.includes('@')) {
      setInviteError('Please enter a valid Gmail address (e.g. user@gmail.com)');
      return;
    }

    if (!name) {
      setInviteError('Name is required');
      return;
    }

    if (staffList.some(s => s.email?.toLowerCase() === email)) {
      setInviteError('A staff member with this Gmail address is already registered or invited in this company.');
      return;
    }

    if (isSupabaseInitialized()) {
      try {
        const staffRows = await fetchDocs('staff');
        const hasActiveStaff = staffRows.some((s: any) => s.email?.toLowerCase() === email && !s.isArchived);
        if (hasActiveStaff) {
          setInviteError('This email is already registered as active staff in another company.');
          return;
        }

        const companyRows = await fetchDocs('companies');
        const hasInvite = companyRows.some((c: any) => 
          c.invitedEmails?.some((e: string) => e.toLowerCase() === email)
        );
        if (hasInvite) {
          setInviteError('This email is already invited by another company.');
          return;
        }
      } catch (err: any) {
        console.error("Error checking invitation uniqueness:", err);
        setInviteError("Could not verify email uniqueness. Check connection.");
        return;
      }
    }

    if (companies && setCompanies && activeCompanyId) {
      setCompanies(prev => prev.map(c => {
        if (c.id === activeCompanyId) {
          const invited = c.invitedEmails || [];
          if (!invited.includes(email)) {
            return {
              ...c,
              invitedEmails: [...invited, email]
            };
          }
        }
        return c;
      }));
    }

    const staffId = `s-${Date.now()}`;
    const matchedRole = customRoles.find(r => r.name === inviteStaffData.role);
    const rolePerms = matchedRole ? matchedRole.permissions : (inviteStaffData.role === 'Admin' ? {
      dashboard: true,
      tasks: true,
      clients: true,
      billing: true,
      documents: true,
      team: true,
      calendar: true
    } : {
      dashboard: true,
      tasks: true,
      clients: false,
      billing: false,
      documents: true,
      team: true,
      calendar: true
    });

    const newPendingStaff: Staff = {
      id: staffId,
      name: name,
      username: email,
      role: inviteStaffData.role,
      email: email,
      specialization: inviteStaffData.specialization,
      salary: inviteStaffData.salary,
      isPendingInvitation: true,
      companyId: activeCompanyId,
      photoURL: email.includes('@') ? `https://profiles.google.com/s2/photos/profile/${email}?sz=150` : undefined,
      permissions: rolePerms
    };

    setStaffList([...staffList, newPendingStaff]);
    
    setShowInviteStaff(false);
    setInviteStaffData({
      name: '',
      email: '',
      specialization: 'Accountant',
      salary: 15000,
      role: 'Staff'
    });
    alert(`Invitation successfully sent to ${email}. They can now log in via Google to access this workspace.`);
  };

  const handleUpdateStaff = () => {
    if (!editingStaff) return;
    setStaffList(staffList.map(s => s.id === editingStaff.id ? editingStaff : s));
    setEditingStaff(null);
    alert('Staff record updated.');
  };

  const handleUpdateAdmin = () => {
    alert('Admin profile updated successfully.');
    setShowAdminEdit(false);
  };

  const handleDeleteStaff = (id: string) => {
    const staff = staffList.find(s => s.id === id);
    const email = staff?.email?.trim().toLowerCase();

    setStaffList(staffList.map(s => s.id === id ? { ...s, isArchived: true } : s));

    if (email && companies && setCompanies && activeCompanyId) {
      setCompanies(prev => prev.map(c => {
        if (c.id === activeCompanyId) {
          const invited = c.invitedEmails || [];
          return {
            ...c,
            invitedEmails: invited.filter(e => e.toLowerCase() !== email)
          };
        }
        return c;
      }));
    }

    setConfirmDelete({ isOpen: false, id: '' });
    alert('Staff member archived. Access disabled.');
  };

  const handleReinstateStaff = (id: string) => {
    const staff = staffList.find(s => s.id === id);
    if (!staff) return;

    const email = staff.email?.trim().toLowerCase();

    setStaffList(staffList.map(s => s.id === id ? { ...s, isArchived: false } : s));

    if (email && companies && setCompanies && activeCompanyId) {
      setCompanies(prev => prev.map(c => {
        if (c.id === activeCompanyId) {
          const invited = c.invitedEmails || [];
          if (!invited.some(e => e.toLowerCase() === email)) {
            return {
              ...c,
              invitedEmails: [...invited, email]
            };
          }
        }
        return c;
      }));
    }

    alert('Staff member has been reinstated.');
  };

  const handleTogglePermission = (staffId: string, permissionKey: string) => {
    setStaffList(prev => prev.map(s => {
      if (s.id === staffId) {
        const permissions = s.permissions || {
          dashboard: true,
          tasks: true,
          clients: false,
          billing: false,
          documents: true,
          team: true
        };
        return {
          ...s,
          permissions: {
            ...permissions,
            [permissionKey]: !permissions[permissionKey as keyof typeof permissions]
          }
        };
      }
      return s;
    }));
  };

  const handleToggleRole = (staffId: string) => {
    setStaffList(prev => prev.map(s => {
      if (s.id === staffId) {
        const newRole = s.role === 'Admin' ? 'Staff' : 'Admin';
        return {
          ...s,
          role: newRole
        };
      }
      return s;
    }));
  };

  // Timesheets logging & approval handlers
  const userTasks = tasks.filter(t => 
    t.assignedStaffId === currentUser.id || 
    t.assignedStaffIds?.includes(currentUser.id) ||
    t.tickets?.some(ticket => ticket.assignedTo === currentUser.id)
  );
  
  const handleLogTimesheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tsHours || tsHours <= 0) {
      alert('Please enter valid hours.');
      return;
    }
    
    let linkedTaskTitle = '';
    if (tsTaskId) {
      const matched = tasks.find(t => t.id === tsTaskId);
      if (matched) linkedTaskTitle = matched.title;
    }

    const entry: TimesheetEntry = {
      id: `ts-${Date.now()}`,
      staffId: currentUser.id,
      staffName: currentUser.name,
      date: tsDate || today,
      taskId: tsTaskId || undefined,
      taskTitle: linkedTaskTitle || undefined,
      hours: tsHours,
      description: tsDescription,
      status: 'Pending',
      companyId: activeCompanyId || currentUser.companyId || ''
    };

    setTimesheets([entry, ...timesheets]);
    setTsTaskId('');
    setTsHours(0);
    setTsDescription('');
    alert('Timesheet logged successfully!');
  };

  const handleApproveTimesheet = (entryId: string) => {
    setTimesheets(prev => prev.map(entry => {
      if (entry.id === entryId) {
        return { ...entry, status: 'Approved', approvedBy: currentUser.name };
      }
      return entry;
    }));
  };

  const handleRejectTimesheet = (entryId: string) => {
    setTimesheets(prev => prev.map(entry => {
      if (entry.id === entryId) {
        return { ...entry, status: 'Rejected' };
      }
      return entry;
    }));
  };

  const handleDeleteTimesheet = (entryId: string) => {
    setTimesheets(prev => prev.filter(entry => entry.id !== entryId));
  };

  // Process payroll payment & create general ledger debit transaction
  const handleProcessPayroll = (record: typeof payrollRecords[0]) => {
    const payId = record.id.startsWith('calc-') ? `pay-${Date.now()}` : record.id;
    const paidRecord: PayrollRecord = {
      id: payId,
      staffId: record.staffId,
      staffName: record.staffName,
      month: record.month,
      year: record.year,
      baseSalary: record.baseSalary,
      attendanceRate: record.attendanceRate,
      absentDays: record.absentDays,
      halfDays: record.halfDays,
      deductions: record.deductions,
      bonus: record.bonus,
      adjustments: record.adjustments,
      netSalary: record.netSalary,
      status: 'Paid',
      paidAt: new Date().toISOString().split('T')[0],
      companyId: activeCompanyId || currentUser.companyId || ''
    };

    const exists = payroll.some(p => p.id === payId);
    if (exists) {
      setPayroll(payroll.map(p => p.id === payId ? paidRecord : p));
    } else {
      setPayroll([paidRecord, ...payroll]);
    }

    // Generate Ledger Debit Transaction & sync it to Billing/Ledger
    const txId = `tx-payroll-${Date.now()}`;
    const newTx: Transaction = {
      id: txId,
      date: new Date().toISOString().split('T')[0],
      type: 'Debit',
      category: 'Staff Salary',
      amount: record.netSalary,
      description: `Salary payout for ${record.staffName} (Period: ${monthsList.find(m => m.value === record.month)?.label} ${record.year})`,
      paymentMode: 'Bank'
    };

    if (transactions && setTransactions) {
      setTransactions([newTx, ...transactions]);
    }

    alert(`Payroll payout processed successfully for ${record.staffName}. Debit transaction logged in company book.`);
  };

  const timesheetStats = React.useMemo(() => {
    const list = isAdmin ? timesheets : timesheets.filter(t => t.staffId === currentUser.id);
    const total = list.reduce((sum, curr) => sum + curr.hours, 0);
    const approved = list.filter(t => t.status === 'Approved').reduce((sum, curr) => sum + curr.hours, 0);
    const pending = list.filter(t => t.status === 'Pending').reduce((sum, curr) => sum + curr.hours, 0);
    return { total, approved, pending };
  }, [timesheets, isAdmin, currentUser]);

  const baseTimesheets = useMemo(() => {
    return timesheets.filter(entry => isAdmin ? true : entry.staffId === currentUser.id);
  }, [timesheets, isAdmin, currentUser]);

  const timesheetConfigs = useMemo(() => [
    {
      key: 'staffName',
      label: 'Employee',
      getValue: (ts: TimesheetEntry) => ts.staffName
    },
    {
      key: 'date',
      label: 'Date',
      getValue: (ts: TimesheetEntry) => ts.date
    },
    {
      key: 'taskTitle',
      label: 'Task Details',
      getValue: (ts: TimesheetEntry) => ts.taskTitle || 'General Operations'
    },
    {
      key: 'hours',
      label: 'Hours',
      getValue: (ts: TimesheetEntry) => ts.hours,
      sortFn: (a: TimesheetEntry, b: TimesheetEntry, direction: 'asc' | 'desc') => {
        return direction === 'asc' ? a.hours - b.hours : b.hours - a.hours;
      }
    },
    {
      key: 'description',
      label: 'Description',
      getValue: (ts: TimesheetEntry) => ts.description
    },
    {
      key: 'status',
      label: 'Status',
      getValue: (ts: TimesheetEntry) => ts.status
    }
  ], []);

  const {
    filteredData: excelFilteredTimesheets,
    getFilterProps: getTimesheetFilterProps,
    clearFilters: clearTimesheetFilters,
    activeFilters: activeTimesheetFilters
  } = useExcelTableFilter(baseTimesheets, timesheetConfigs);

  const archivedStaff = useMemo(() => {
    return staffList.filter(s => s.isArchived);
  }, [staffList]);

  const archivedStaffConfigs = useMemo(() => [
    {
      key: 'name',
      label: 'Staff Member',
      getValue: (s: Staff) => s.name
    },
    {
      key: 'username',
      label: 'Username',
      getValue: (s: Staff) => s.username
    },
    {
      key: 'specialization',
      label: 'Specialization',
      getValue: (s: Staff) => s.specialization
    },
    {
      key: 'salary',
      label: 'Salary',
      getValue: (s: Staff) => s.salary || 0,
      sortFn: (a: Staff, b: Staff, direction: 'asc' | 'desc') => {
        const salaryA = a.salary || 0;
        const salaryB = b.salary || 0;
        return direction === 'asc' ? salaryA - salaryB : salaryB - salaryA;
      }
    },
    {
      key: 'role',
      label: 'Access Role',
      getValue: (s: Staff) => s.role
    }
  ], []);

  const {
    filteredData: excelFilteredArchivedStaff,
    getFilterProps: getArchivedStaffFilterProps,
    clearFilters: clearArchivedStaffFilters,
    activeFilters: activeArchivedStaffFilters
  } = useExcelTableFilter(archivedStaff, archivedStaffConfigs);

  const permissionKeys = ['dashboard', 'tasks', 'clients', 'billing', 'documents', 'team'];

  const staffPerformanceStats = useMemo(() => {
    const totalMyTasks = tasks.filter(t => 
      t.assignedStaffId === currentUser.id || 
      t.assignedStaffIds?.includes(currentUser.id) ||
      t.tickets?.some(ticket => ticket.assignedTo === currentUser.id)
    );
    const completedTasksCount = totalMyTasks.filter(t => t.status === 'Completed').length;
    const reviewTasksCount = totalMyTasks.filter(t => t.status === 'Review').length;
    
    const targetPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    const myMonthlyAtt = attendance.filter(a => a.staffId === currentUser.id && a.date.startsWith(targetPrefix));
    const presents = myMonthlyAtt.filter(a => a.status === 'Present').length;
    const halfs = myMonthlyAtt.filter(a => a.status === 'Half Day').length;
    const totalLogged = myMonthlyAtt.length;
    
    const attRate = totalLogged > 0
      ? Math.round(((presents + (halfs * 0.5)) / totalLogged) * 100)
      : 100;

    return {
      totalTasks: totalMyTasks.length,
      completedTasks: completedTasksCount,
      reviewTasks: reviewTasksCount,
      activeTasks: totalMyTasks.length - completedTasksCount,
      attendanceRate: attRate
    };
  }, [tasks, attendance, currentUser, currentYear, currentMonth]);

  const allocatedTasks = selectedStaff 
    ? tasks.filter(t => 
        t.assignedStaffId === selectedStaff.id || 
        t.assignedStaffIds?.includes(selectedStaff.id) ||
        t.tickets?.some(ticket => ticket.assignedTo === selectedStaff.id)
      )
    : [];

  const allocatedDocs = selectedStaff 
    ? documents.filter(d => {
        const isReceivedDirectly = d.receivedById === selectedStaff.id;
        const linkedTask = d.linkedTaskId ? tasks.find(t => t.id === d.linkedTaskId) : null;
        const isLinkedToMyTask = linkedTask 
          ? (linkedTask.assignedStaffId === selectedStaff.id || 
             linkedTask.assignedStaffIds?.includes(selectedStaff.id) ||
             linkedTask.tickets?.some(ticket => ticket.assignedTo === selectedStaff.id)) 
          : false;
        return isReceivedDirectly || isLinkedToMyTask;
      })
    : [];

  const selectedStaffPerformance = useMemo(() => {
    if (!selectedStaff) return null;
    const staffId = selectedStaff.id;
    const allocated = tasks.filter(t => 
      t.assignedStaffId === staffId || 
      t.assignedStaffIds?.includes(staffId) ||
      t.tickets?.some(ticket => ticket.assignedTo === staffId)
    );
    const total = allocated.length;
    const completed = allocated.filter(t => t.status === 'Completed').length;
    
    // Overdue active tasks: Due date is past today, and status is not Completed.
    const todayMs = new Date(today).getTime();
    const overdueCount = allocated.filter(t => t.status !== 'Completed' && new Date(t.dueDate).getTime() < todayMs).length;
    
    const complianceRate = total > 0 
      ? Math.max(0, Math.round(((total - overdueCount) / total) * 100))
      : 100;
      
    const taskCompletionRate = total > 0 ? Math.round((completed / total) * 100) : 100;
    
    // Subtask/ticket resolution rate
    const totalTickets = allocated.reduce((acc, t) => acc + (t.tickets?.length || 0), 0);
    const resolvedTickets = allocated.reduce((acc, t) => acc + (t.tickets?.filter(tk => tk.status === 'Resolved').length || 0), 0);
    const ticketResolutionRate = totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 100;

    // Attendance rate for this month
    const targetPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
    const monthlyAtt = attendance.filter(a => a.staffId === staffId && a.date.startsWith(targetPrefix));
    const presents = monthlyAtt.filter(a => a.status === 'Present').length;
    const halfs = monthlyAtt.filter(a => a.status === 'Half Day').length;
    const totalLogged = monthlyAtt.length;
    const attendanceRate = totalLogged > 0
      ? Math.round(((presents + (halfs * 0.5)) / totalLogged) * 100)
      : 100;

    // Weighted performance index:
    // 40% task completion, 30% on-time compliance, 15% ticket resolution, 15% attendance
    const performanceIndex = Math.round(
      (taskCompletionRate * 0.4) + 
      (complianceRate * 0.3) + 
      (ticketResolutionRate * 0.15) + 
      (attendanceRate * 0.15)
    );

    // Performance status & star rating
    let ratingStars = 5;
    let statusLabel = 'Excellent';
    let statusColor = 'text-emerald-750 bg-emerald-50 border-emerald-200';
    
    if (performanceIndex >= 90) {
      ratingStars = 5;
      statusLabel = 'Outstanding';
      statusColor = 'text-emerald-800 bg-emerald-50 border-emerald-250';
    } else if (performanceIndex >= 75) {
      ratingStars = 4;
      statusLabel = 'Highly Productive';
      statusColor = 'text-blue-705 bg-blue-50 border-blue-150';
    } else if (performanceIndex >= 50) {
      ratingStars = 3;
      statusLabel = 'Good Standing';
      statusColor = 'text-amber-705 bg-amber-50 border-amber-150';
    } else {
      ratingStars = 2;
      statusLabel = 'Needs Improvement';
      statusColor = 'text-red-705 bg-red-50 border-red-150';
    }

    // Dynamic merit badge
    let badge = 'Operational Executive';
    const spec = selectedStaff.specialization.toLowerCase();
    if (spec.includes('accountant')) {
      badge = 'Compliance Specialist';
    } else if (spec.includes('auditor')) {
      badge = 'Senior Audit Officer';
    } else if (spec.includes('data entry')) {
      badge = 'Tally Poweruser';
    } else if (spec.includes('boy')) {
      badge = 'Logistics Lead';
    }

    return {
      performanceIndex,
      taskCompletionRate,
      complianceRate,
      ticketResolutionRate,
      attendanceRate,
      ratingStars,
      statusLabel,
      statusColor,
      badge
    };
  }, [selectedStaff, tasks, attendance, currentYear, currentMonth]);

  if (selectedStaff) {
    return (
      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400 text-slate-900">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setSelectedStaff(null)}
            className="flex items-center gap-1.5 text-slate-500 hover:text-[#215893] text-xs font-bold uppercase tracking-widest transition-colors group"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Operations Console</span>
          </button>
          <span className="text-slate-300 text-sm">/</span>
          <span className="text-slate-400 text-xs font-bold font-mono">#{selectedStaff.id}</span>
        </div>

        <div className="bg-white rounded-md border border-slate-100 shadow-sm p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#215893] text-2xl font-black shadow-sm">
              {selectedStaff.name[0]}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg text-[9px] font-black uppercase tracking-widest border bg-purple-50 text-purple-700 border-purple-100">
                  {selectedStaff.specialization}
                </span>
                <span className="text-[10px] text-slate-400 font-bold">Username: {selectedStaff.username}</span>
              </div>
              <h2 className="text-2xl font-bold font-display text-slate-900 tracking-tight">{selectedStaff.name}</h2>
              <p className="text-xs text-slate-500 font-mono font-semibold">
                Roster Role: {selectedStaff.role} {selectedStaff.salary ? `| Salary: ₹${selectedStaff.salary.toLocaleString()}/mo` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-col text-left md:text-right shrink-0">
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">Attendance Today</p>
            <span className={cn(
              "px-3 py-1 rounded-full text-xs font-bold uppercase border mt-1.5 inline-block text-center",
              attendance.some(a => a.staffId === selectedStaff.id && a.date === today)
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-50 text-slate-400 border-slate-200"
            )}>
              {attendance.some(a => a.staffId === selectedStaff.id && a.date === today) ? 'Present' : 'Absent / Not Logged'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-[#215893]" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-[#215893] uppercase tracking-wider">Total Assigned Tasks</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{allocatedTasks.length}</h4>
              </div>
              <Briefcase className="w-5 h-5 text-[#215893] shrink-0" />
            </div>
          </div>
          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-amber-500" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">Active Tasks</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight animate-pulse">
                  {allocatedTasks.filter(t => t.status !== 'Completed').length}
                </h4>
              </div>
              <Clock className="w-5 h-5 text-amber-500 shrink-0" />
            </div>
          </div>
          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-blue-500" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-blue-500 uppercase tracking-wider">Logged Documents</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{allocatedDocs.length}</h4>
              </div>
              <FileText className="w-5 h-5 text-blue-500 shrink-0" />
            </div>
          </div>
          <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
            <div className="h-3 w-full shrink-0 bg-emerald-500" />
            <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
              <div className="space-y-1 text-left">
                <p className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-wider">Verified Docs</p>
                <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                  {allocatedDocs.filter(d => d.status === 'Verified' || d.status === 'Submitted').length}
                </h4>
              </div>
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            </div>
          </div>
        </div>

        {selectedStaffPerformance && (
          <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 grid grid-cols-1 md:grid-cols-[1fr_2fr] gap-6 text-left items-stretch">
            {/* Performance Score Circle Card */}
            <div className="border-r border-slate-100 pr-0 md:pr-6 flex flex-col justify-center items-center text-center space-y-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Weighted Performance Score</p>
              
              <div className="relative w-28 h-28 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90">
                  <circle 
                    cx="56" cy="56" r="48" 
                    className="stroke-slate-100" strokeWidth="8" fill="transparent" 
                  />
                  <circle 
                    cx="56" cy="56" r="48" 
                    className="stroke-[#215893]" strokeWidth="8" fill="transparent" 
                    strokeDasharray={301.6} 
                    strokeDashoffset={301.6 - (301.6 * selectedStaffPerformance.performanceIndex) / 100}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-3xl font-black text-slate-800 font-mono">{selectedStaffPerformance.performanceIndex}%</span>
                </div>
              </div>

              <div className="space-y-1">
                <span className={cn("px-2.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider border inline-block", selectedStaffPerformance.statusColor)}>
                  {selectedStaffPerformance.statusLabel}
                </span>
                <div className="flex items-center justify-center gap-0.5 text-amber-500 pt-1">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <span key={idx} className={idx < selectedStaffPerformance.ratingStars ? "opacity-100" : "opacity-20"}>★</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Performance Breakdown Specs */}
            <div className="flex flex-col justify-between space-y-4 md:space-y-0">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#215893]" />
                    Operational Specs & Metrics
                  </h3>
                  <p className="text-[10px] text-slate-450 mt-0.5">Automated evaluation metrics based on logs for this period</p>
                </div>
                <div className="px-2 py-1 bg-indigo-50/50 border border-indigo-100 rounded-lg flex items-center gap-1.5 shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#215893]" />
                  <span className="text-[9px] font-black uppercase text-[#215893] tracking-widest">{selectedStaffPerformance.badge}</span>
                </div>
              </div>

              {/* Progress bars grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Task Completion Rate */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-slate-500 uppercase tracking-wide">Task Completion Rate</span>
                    <span className="text-slate-800 font-mono">{selectedStaffPerformance.taskCompletionRate}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-sky-500 rounded-full transition-all" 
                      style={{ width: `${selectedStaffPerformance.taskCompletionRate}%` }}
                    />
                  </div>
                </div>

                {/* 2. On-Time Compliance */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-slate-500 uppercase tracking-wide">On-Time Due Date Compliance</span>
                    <span className="text-slate-800 font-mono">{selectedStaffPerformance.complianceRate}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-500 rounded-full transition-all" 
                      style={{ width: `${selectedStaffPerformance.complianceRate}%` }}
                    />
                  </div>
                </div>

                {/* 3. Subtask Resolution */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-slate-500 uppercase tracking-wide">Subtask / Ticket Resolution</span>
                    <span className="text-slate-800 font-mono">{selectedStaffPerformance.ticketResolutionRate}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-violet-500 rounded-full transition-all" 
                      style={{ width: `${selectedStaffPerformance.ticketResolutionRate}%` }}
                    />
                  </div>
                </div>

                {/* 4. Attendance Consistency */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold">
                    <span className="text-slate-500 uppercase tracking-wide">Attendance Consistency</span>
                    <span className="text-slate-800 font-mono">{selectedStaffPerformance.attendanceRate}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-[#215893] rounded-full transition-all" 
                      style={{ width: `${selectedStaffPerformance.attendanceRate}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-slate-400 italic">
                * Evaluation is dynamically computed using timesheets, ticket states, and punch-in checkins.
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="flex border-b border-slate-200 bg-slate-50/50 px-6 select-none gap-2">
            <button
              onClick={() => setActiveModalTab('tasks')}
              className={cn(
                "px-4 py-3.5 text-xs font-bold uppercase tracking-widest border-b-2 transition-all active:scale-95",
                activeModalTab === 'tasks' 
                  ? "border-[#215893] text-[#215893]" 
                  : "border-transparent text-slate-400 hover:text-slate-600"
              )}
            >
              Assigned Tasks ({allocatedTasks.length})
            </button>
            <button
              onClick={() => setActiveModalTab('documents')}
              className={cn(
                "px-4 py-3.5 text-xs font-bold uppercase tracking-widest border-b-2 transition-all active:scale-95",
                activeModalTab === 'documents' 
                  ? "border-[#215893] text-[#215893]" 
                  : "border-transparent text-slate-400 hover:text-slate-600"
              )}
            >
              Documents ({allocatedDocs.length})
            </button>
          </div>

          <div className="p-6">
            {activeModalTab === 'tasks' ? (
              allocatedTasks.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-sm">No tasks allocated to this staff member.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-[9px] uppercase tracking-widest font-bold text-slate-700 border-b border-slate-200">
                      <tr className="divide-x divide-slate-200 text-center">
                        <th className="px-4 py-3 text-left">Client / Organization</th>
                        <th className="px-4 py-3 text-left">Task Details</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Verification</th>
                        <th className="px-4 py-3">Due Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {allocatedTasks.map(task => {
                        const client = clients.find(c => c.id === task.clientId);
                        return (
                          <tr key={task.id} className="hover:bg-slate-50/50 divide-x divide-slate-200">
                            <td className="px-4 py-3 font-bold text-[#215893]">{client?.name || 'Unknown Client'}</td>
                            <td className="px-4 py-3 font-bold text-slate-800">{task.title}</td>
                            <td className="px-4 py-3 text-center">
                              <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-semibold rounded">
                                {task.type}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest border",
                                task.status === 'Completed' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                task.status === 'Review' ? "bg-amber-50 text-amber-600 border-amber-100" :
                                task.status === 'In Progress' ? "bg-blue-50 text-blue-600 border-blue-100" : "bg-slate-50 text-slate-500 border-slate-100"
                              )}>
                                {task.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest border",
                                task.verificationStatus === 'Completed' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                                task.verificationStatus === 'In Progress' ? "bg-blue-50 text-blue-600 border-blue-100" :
                                "bg-slate-50 text-slate-500 border-slate-100"
                              )}>
                                {task.verificationStatus || 'Pending'}
                              </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-500 text-center">{task.dueDate}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              allocatedDocs.length === 0 ? (
                <div className="text-center py-12 text-slate-400">
                  <p className="text-sm">No documents received or linked to this staff member.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-[9px] uppercase tracking-widest font-bold text-slate-700 border-b border-slate-200">
                      <tr className="divide-x divide-slate-200">
                        <th className="px-4 py-3">Client</th>
                        <th className="px-4 py-3">Document Name</th>
                        <th className="px-4 py-3">Category / Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Logistics Flow</th>
                        <th className="px-4 py-3">Added Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {allocatedDocs.map(doc => (
                        <tr key={doc.id} className="hover:bg-slate-50/50 divide-x divide-slate-200">
                          <td className="px-4 py-3 font-bold text-[#215893]">{doc.clientName || 'Unknown Client'}</td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-800">{doc.name}</div>
                            {doc.notes && <div className="text-[10px] text-slate-400 italic max-w-xs truncate">{doc.notes}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium text-slate-700 text-xs">{doc.category}</span>
                              <span className="text-[9px] text-slate-400 uppercase font-semibold">{doc.type}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest border",
                              doc.status === 'Verified' || doc.status === 'Submitted' ? "bg-emerald-50 text-emerald-600 border-emerald-100" :
                              doc.status === 'Pending Review' ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-rose-50 text-rose-600 border-rose-100"
                            )}>
                              {doc.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="space-y-0.5">
                              {doc.givenBy && (
                                <div>
                                  <span className="text-slate-400 font-medium">Given: </span>
                                  <span className="font-semibold text-slate-700">{doc.givenBy}</span>
                                </div>
                              )}
                              {doc.returnedTo && (
                                <div>
                                  <span className="text-slate-400 font-medium">Returned: </span>
                                  <span className="font-semibold text-slate-700">{doc.returnedTo}</span>
                                </div>
                              )}
                              {!doc.givenBy && !doc.returnedTo && <span className="text-slate-400">-</span>}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500">{doc.addedDate}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-800 animate-in fade-in duration-300">
      
      {/* ── Page Header Area (Aligned with Billing/Clients workspace style) ── */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200/60 pb-5">
        <div>
          <h1 className="text-2xl font-black text-[#215893] font-display uppercase tracking-tight">Administration</h1>
          <p className="text-slate-500 text-sm mt-1 leading-relaxed">
            {isAdmin 
              ? "Control user access roles, permissions, timesheet approvals, check-in logs, and process monthly employee payroll."
              : "Log timesheet duration, post daily report updates, mark attendance logs, and download paid monthly payslips."}
          </p>
        </div>

        {/* Tab Switcher & Window Actions Container */}
        <div className="flex items-center gap-3 self-start xl:self-auto shrink-0">
          {!forceTab && (
            <div className="flex items-center gap-1 bg-slate-100 border border-slate-200/50 rounded-md px-1 h-12 shadow-inner overflow-x-auto max-w-full scrollbar-none">
              {isAdmin ? (
                <>
                  <button
                    onClick={() => setAdminTab('roster')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      adminTab === 'roster'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <UserIcon className="w-3.5 h-3.5" />
                    Roster
                  </button>
                  <button
                    onClick={() => setAdminTab('timesheets')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      adminTab === 'timesheets'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    Approvals
                  </button>
                  <button
                    onClick={() => setAdminTab('attendance')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      adminTab === 'attendance'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Attendance
                  </button>
                  <button
                    onClick={() => setAdminTab('payroll')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      adminTab === 'payroll'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <Landmark className="w-3.5 h-3.5" />
                    Payroll
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setStaffTab('dashboard')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      staffTab === 'dashboard'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    Performance
                  </button>
                  <button
                    onClick={() => setStaffTab('logs')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      staffTab === 'logs'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    Log Sheet
                  </button>
                  <button
                    onClick={() => setStaffTab('attendance')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      staffTab === 'attendance'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    Attendance
                  </button>
                  <button
                    onClick={() => setStaffTab('payroll')}
                    className={cn(
                      "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
                      staffTab === 'payroll'
                        ? "bg-[#215893] text-white shadow-md"
                        : "text-slate-500 hover:text-slate-800"
                    )}
                  >
                    <Landmark className="w-3.5 h-3.5" />
                    Payslips
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ----------------- RENDER ADMIN CONSOLE ----------------- */}
      {isAdmin ? (
        <div className="space-y-6">
          
          {/* TAB 1: Roster & Controls */}
          {adminTab === 'roster' && (
            <div className="space-y-6">
              
              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-sky-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-sky-500 uppercase tracking-wider">Active Roster Size</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                        {staffList.filter(s => !s.isArchived).length} Staff
                      </h4>
                    </div>
                    <UserCheck className="w-5 h-5 text-sky-500 shrink-0" />
                  </div>
                </div>

                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-violet-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-violet-500 uppercase tracking-wider">System Administrators</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                        {staffList.filter(s => s.role === 'Admin' && !s.isArchived).length + (currentUser.role === 'Admin' ? 1 : 0)} Admins
                      </h4>
                    </div>
                    <Shield className="w-5 h-5 text-violet-500 shrink-0" />
                  </div>
                </div>

                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-amber-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">Pending Invitations</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight animate-pulse">
                        {staffList.filter(s => s.isPendingInvitation).length} Pending
                      </h4>
                    </div>
                    <Hourglass className="w-5 h-5 text-amber-500 shrink-0" />
                  </div>
                </div>
              </div>

              {/* Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="Search employee or spec..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] transition-all w-64 text-slate-800 font-semibold"
                    />
                    {searchTerm && (
                      <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setShowRoleManager(true)}
                    className="flex items-center gap-2 px-5 py-2.5 border border-[#215893]/30 bg-[#215893]/5 text-[#215893] rounded-md hover:bg-[#215893]/10 transition-all text-xs font-bold uppercase tracking-wider active:scale-95 cursor-pointer h-10"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Manage Roles</span>
                  </button>
                  <button 
                    onClick={() => setShowInviteStaff(true)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-[#215893] text-white rounded-md hover:bg-slate-900 transition-all text-xs font-bold uppercase tracking-wider shadow-lg shadow-[#215893]/15 active:scale-95 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Invite Staff</span>
                  </button>
                  <button 
                    onClick={() => setShowAddStaff(true)}
                    className="flex items-center gap-2 px-5 py-2.5 border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 transition-all text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Local</span>
                  </button>
                  {!window.location.hash.startsWith('#floating-') && (
                    <>
                      <button 
                        type="button"
                        onClick={() => setIsFullscreen(!isFullscreen)}
                        className="p-2.5 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-10 flex items-center justify-center"
                        title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                      >
                        {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                      </button>
                      <button 
                        type="button"
                        onClick={() => window.electronAPI?.openWindow('floating-table?type=roster', { width: 1100, height: 750, title: 'Staff Roster' })}
                        className="p-2.5 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-10 flex items-center justify-center"
                        title="Open in Separate Window"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Roster table */}
              <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden text-slate-900 font-semibold", isFullscreen && adminTab === 'roster' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
                      <tr className="divide-x divide-slate-200">
                        <th className="px-6 py-4">Employee Details</th>
                        <th className="px-6 py-4">Access Role</th>
                        <th className="px-6 py-4 text-center">Permissions Panel</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredStaffList.filter(s => !s.isArchived).length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-6 py-12 text-center text-slate-400 font-medium">
                            No employees found.
                          </td>
                        </tr>
                      ) : (
                        filteredStaffList.filter(s => !s.isArchived).map(staff => (
                          <tr key={staff.id} className="hover:bg-slate-50/30 transition-all font-semibold divide-x divide-slate-200">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-sm shrink-0 border border-slate-200">
                                  {staff.name[0]}
                                </div>
                                <div>
                                  <div className="font-extrabold text-slate-800 flex items-center gap-1.5">
                                    <span>{staff.name}</span>
                                    {staff.isPendingInvitation && (
                                      <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase border bg-amber-50 text-amber-700 border-amber-250 tracking-wide">
                                        Invited
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-slate-400 text-[10px] font-bold flex items-center gap-1.5 mt-0.5">
                                    <span>{staff.specialization}</span>
                                    <span>•</span>
                                    {(() => {
                                      const activeCount = getStaffActiveTaskCount(staff.id);
                                      return (
                                        <span className={cn(
                                          "px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border",
                                          activeCount >= 5 ? "bg-rose-50 text-rose-700 border-rose-200" :
                                          activeCount >= 3 ? "bg-amber-50 text-amber-700 border-amber-200" :
                                          "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        )}>
                                          Workload: {activeCount} {activeCount >= 5 ? 'Overloaded' : activeCount >= 3 ? 'Optimal' : 'Available'}
                                        </span>
                                      );
                                    })()}
                                    <span>•</span>
                                    <span className="font-mono text-[9px] lowercase">{staff.username}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <span className={cn(
                                  "px-2 py-0.5 rounded text-[9px] font-black uppercase border tracking-widest",
                                  staff.role === 'Admin'
                                    ? "bg-purple-50 text-purple-700 border-purple-200"
                                    : "bg-slate-100 text-slate-600 border-slate-250"
                                )}>
                                  {staff.role}
                                </span>
                                <button
                                  onClick={() => handleToggleRole(staff.id)}
                                  className="p-1 hover:bg-slate-100 rounded-md text-slate-400 hover:text-slate-600 transition-colors"
                                  title="Toggle Role"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                {permissionKeys.map(key => {
                                  const hasPerm = staff.permissions?.[key as keyof typeof staff.permissions] !== false;
                                  return (
                                    <button
                                      key={key}
                                      onClick={() => handleTogglePermission(staff.id, key)}
                                      className={cn(
                                        "px-2 py-0.5 rounded-sm text-[8px] font-black uppercase tracking-wider border transition-all active:scale-95 cursor-pointer",
                                        hasPerm
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : "bg-rose-50 text-rose-500 border-rose-100 opacity-60 hover:opacity-100"
                                      )}
                                      title={`Toggle ${key} access`}
                                    >
                                      {key}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setSelectedStaff(staff)}
                                  className="text-[#215893] hover:text-white hover:bg-[#215893] font-black text-[9px] uppercase tracking-widest bg-blue-50/50 border border-blue-100 px-3 py-1.5 rounded-md transition-all active:scale-95 cursor-pointer"
                                >
                                  View Specs
                                </button>
                                <button
                                  onClick={() => setEditingStaff(staff)}
                                  className="p-1.5 text-slate-400 hover:text-[#215893] hover:bg-slate-50 rounded-md transition-colors"
                                  title="Edit details"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setConfirmDelete({ isOpen: true, id: staff.id })}
                                  className="p-1.5 text-slate-350 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                                  title="Archive account"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Archived Staff collapsed logs */}
              {archivedStaff.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-md p-5 space-y-3 shadow-inner">
                  <h4 className="font-bold text-xs text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Archived Roster Directory ({archivedStaff.length})</span>
                  </h4>
                  <div className="overflow-x-auto bg-white rounded-md border border-slate-200 shadow-sm">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-[9px] uppercase tracking-widest font-black text-slate-500 border-b border-slate-200">
                        <tr className="divide-x divide-slate-200">
                          <th className="px-5 py-3">Employee Name</th>
                          <th className="px-5 py-3">Username / Email</th>
                          <th className="px-5 py-3">Specialization</th>
                          <th className="px-5 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold">
                        {archivedStaff.map(staff => (
                          <tr key={staff.id} className="hover:bg-slate-50/50 divide-x divide-slate-200">
                            <td className="px-5 py-3 text-slate-800">{staff.name}</td>
                            <td className="px-5 py-3 font-mono text-xs text-slate-400">{staff.username}</td>
                            <td className="px-5 py-3 text-slate-500">{staff.specialization}</td>
                            <td className="px-5 py-3 text-right">
                              <button
                                onClick={() => handleReinstateStaff(staff.id)}
                                className="px-3 py-1 bg-indigo-50 border border-indigo-200 hover:bg-[#215893] hover:text-white hover:border-[#215893] text-indigo-700 text-[10px] font-black uppercase rounded-md transition-colors cursor-pointer"
                              >
                                Restore
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Timesheet & Report Approvals */}
          {adminTab === 'timesheets' && (
            <div className="space-y-6">
              
              {/* Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-sky-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-sky-500 uppercase tracking-wider">Total Logged Duration</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{timesheetStats.total} hrs</h4>
                    </div>
                    <Clock className="w-5 h-5 text-sky-500 shrink-0" />
                  </div>
                </div>
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-emerald-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-wider">Approved Duration</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{timesheetStats.approved} hrs</h4>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  </div>
                </div>
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-amber-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">Pending Approval</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight animate-pulse">{timesheetStats.pending} hrs</h4>
                    </div>
                    <Hourglass className="w-5 h-5 text-amber-500 shrink-0" />
                  </div>
                </div>
              </div>

              {/* Approvals Table */}
              <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden text-slate-900 font-semibold", isFullscreen && adminTab === 'timesheets' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
                <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Timesheet Log Ledger</h3>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => exportToCSV(excelFilteredTimesheets, timesheetConfigs, 'timesheets')}
                      className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold uppercase tracking-wider rounded-md transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
                    {!window.location.hash.startsWith('#floating-') && (
                      <>
                        <button 
                          type="button"
                          onClick={() => setIsFullscreen(!isFullscreen)}
                          className="p-2.5 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-9 flex items-center justify-center"
                          title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                        >
                          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        </button>
                        <button 
                          type="button"
                          onClick={() => window.electronAPI?.openWindow('floating-table?type=timesheets', { width: 1100, height: 750, title: 'Timesheets Log' })}
                          className="p-2.5 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-9 flex items-center justify-center"
                          title="Open in Separate Window"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
                      <tr className="divide-x divide-slate-200">
                        <ExcelTableHeader label="Employee" columnKey="staffName" className="px-6 py-4" {...getTimesheetFilterProps('staffName')} />
                        <ExcelTableHeader label="Date" columnKey="date" className="px-6 py-4" {...getTimesheetFilterProps('date')} />
                        <ExcelTableHeader label="Task Details" columnKey="taskTitle" className="px-6 py-4" {...getTimesheetFilterProps('taskTitle')} />
                        <ExcelTableHeader label="Hours" columnKey="hours" className="px-6 py-4" alignRight {...getTimesheetFilterProps('hours')} />
                        <ExcelTableHeader label="Description" columnKey="description" className="px-6 py-4" {...getTimesheetFilterProps('description')} />
                        <ExcelTableHeader label="Status" columnKey="status" className="px-6 py-4" {...getTimesheetFilterProps('status')} />
                        <th className="px-6 py-4 text-right font-bold border-b border-slate-200">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {excelFilteredTimesheets.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-medium">
                            No timesheet entries found.
                          </td>
                        </tr>
                      ) : (
                        excelFilteredTimesheets.map(entry => (
                          <tr key={entry.id} className="hover:bg-slate-50/30 transition-all font-semibold divide-x divide-slate-200">
                            <td className="px-6 py-4 font-bold text-[#215893]">{entry.staffName}</td>
                            <td className="px-6 py-4 font-mono text-xs text-slate-500">{entry.date}</td>
                            <td className="px-6 py-4 text-slate-800">{entry.taskTitle || 'General Operations'}</td>
                            <td className="px-6 py-4 text-right font-mono font-bold text-slate-700">{entry.hours}h</td>
                            <td className="px-6 py-4 text-slate-500 max-w-xs truncate">{entry.description}</td>
                            <td className="px-6 py-4 text-center">
                              <span className={cn(
                                "px-2 py-0.5 rounded text-[9px] font-black uppercase border tracking-widest inline-block text-center",
                                entry.status === 'Approved' ? "bg-emerald-50 text-emerald-700 border-emerald-250" :
                                entry.status === 'Rejected' ? "bg-rose-50 text-rose-600 border-rose-250" :
                                "bg-amber-50 text-amber-700 border-amber-250 animate-pulse"
                              )}>
                                {entry.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {entry.status === 'Pending' && (
                                  <>
                                    <button
                                      onClick={() => handleApproveTimesheet(entry.id)}
                                      className="p-1 hover:bg-emerald-50 text-emerald-600 hover:text-emerald-700 rounded transition-colors"
                                      title="Approve Hours"
                                    >
                                      <Check className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => handleRejectTimesheet(entry.id)}
                                      className="p-1 hover:bg-rose-50 text-rose-500 hover:text-rose-700 rounded transition-colors"
                                      title="Reject Hours"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                                <button
                                  onClick={() => handleDeleteTimesheet(entry.id)}
                                  className="p-1 hover:bg-slate-50 text-slate-350 hover:text-rose-600 rounded transition-colors"
                                  title="Delete Entry"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Daily Work Reports List */}
              <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 space-y-4 text-slate-900 font-semibold">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2">Daily Progress Reports</h3>
                <div className="space-y-4">
                  {reports.length === 0 ? (
                    <p className="text-slate-400 text-sm text-center py-6">No daily work reports posted today.</p>
                  ) : (
                    reports.map(report => {
                      const staff = staffList.find(s => s.id === report.staffId);
                      return (
                        <div key={report.id} className="border border-slate-100 bg-slate-50/50 rounded-md p-4 space-y-2">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <span className="font-extrabold text-[#215893] text-xs">{staff?.name || 'Unknown Staff'}</span>
                            <span className="text-[10px] text-slate-400 font-bold font-mono">{report.date}</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-semibold">
                            <div className="space-y-0.5">
                              <span className="text-[8px] uppercase font-black tracking-widest text-slate-400">Accomplishments:</span>
                              <p className="text-slate-700 leading-relaxed">{report.workDone}</p>
                            </div>
                            {report.plannedWork && (
                              <div className="space-y-0.5">
                                <span className="text-[8px] uppercase font-black tracking-widest text-slate-400">Next Plans:</span>
                                <p className="text-slate-550 leading-relaxed">{report.plannedWork}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Attendance Tracking */}
          {adminTab === 'attendance' && (
            <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm p-6 space-y-6 text-slate-900", isFullscreen && adminTab === 'attendance' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider"> Roster Daily Log Checker</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-slate-400 mr-2">Selected: {today}</span>
                  {!window.location.hash.startsWith('#floating-') && (
                    <>
                      <button 
                        type="button"
                        onClick={() => setIsFullscreen(!isFullscreen)}
                        className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                        title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                      >
                        {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      </button>
                      <button 
                        type="button"
                        onClick={() => window.electronAPI?.openWindow('floating-table?type=attendance', { width: 1100, height: 750, title: 'Attendance Log' })}
                        className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                        title="Open in Separate Window"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200/60 rounded-md font-semibold">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
                    <tr className="divide-x divide-slate-200">
                      <th className="px-6 py-4">Employee</th>
                      <th className="px-6 py-4 text-center">Status Today</th>
                      <th className="px-6 py-4 text-center">Check In</th>
                      <th className="px-6 py-4 text-center">Check Out</th>
                      <th className="px-6 py-4 text-right">Overrides</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {staffList.filter(s => !s.isArchived).map(staff => {
                      const log = attendance.find(a => a.staffId === staff.id && a.date === today);
                      return (
                        <tr key={staff.id} className="hover:bg-slate-50/30 divide-x divide-slate-200">
                          <td className="px-6 py-4 font-bold text-slate-850">{staff.name}</td>
                          <td className="px-6 py-4 text-center">
                            <span className={cn(
                              "px-2.5 py-1 rounded-sm text-[9px] font-black uppercase border tracking-widest inline-block text-center min-w-[85px]",
                              log?.status === 'Present' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                              log?.status === 'Half Day' ? "bg-amber-50 text-amber-700 border-amber-250" :
                              "bg-slate-50 text-slate-400 border-slate-200"
                            )}>
                              {log?.status || 'Absent'}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center font-mono text-xs text-slate-500">
                            {log?.checkInTime ? new Date(log.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                          </td>
                          <td className="px-6 py-4 text-center font-mono text-xs text-slate-500">
                            {log?.checkOutTime ? new Date(log.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  const key = `att-${Date.now()}`;
                                  const mockEntry: Attendance = {
                                    id: log?.id || key,
                                    staffId: staff.id,
                                    date: today,
                                    status: 'Present',
                                    checkInTime: new Date().toISOString()
                                  };
                                  setAttendance(log ? attendance.map(a => a.id === log.id ? mockEntry : a) : [...attendance, mockEntry]);
                                }}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-750 text-[9px] font-bold uppercase rounded border border-emerald-200/50 transition-colors cursor-pointer"
                              >
                                Present
                              </button>
                              <button
                                onClick={() => {
                                  const key = `att-${Date.now()}`;
                                  const mockEntry: Attendance = {
                                    id: log?.id || key,
                                    staffId: staff.id,
                                    date: today,
                                    status: 'Half Day',
                                    checkInTime: new Date().toISOString()
                                  };
                                  setAttendance(log ? attendance.map(a => a.id === log.id ? mockEntry : a) : [...attendance, mockEntry]);
                                }}
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-750 text-[9px] font-bold uppercase rounded border border-amber-200/50 transition-colors cursor-pointer"
                              >
                                Half Day
                              </button>
                              <button
                                onClick={() => {
                                  if (log) {
                                    setAttendance(attendance.filter(a => a.id !== log.id));
                                  }
                                }}
                                className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-650 text-[9px] font-bold uppercase rounded transition-colors cursor-pointer"
                              >
                                Absent
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: Payroll Manager */}
          {adminTab === 'payroll' && (
            <div className="space-y-6">
              
              {/* Selector & Statistics Panel */}
              <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm p-6 space-y-4", isFullscreen && adminTab === 'payroll' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Payroll calculation cycle</h3>
                  
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(Number(e.target.value))}
                      className="px-3.5 py-2 border border-slate-200 rounded-md text-xs font-bold text-slate-700 bg-white"
                    >
                      {monthsList.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(Number(e.target.value))}
                      className="px-3.5 py-2 border border-slate-200 rounded-md text-xs font-bold text-slate-700 bg-white"
                    >
                      {[currentYear - 1, currentYear, currentYear + 1].map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                    {!window.location.hash.startsWith('#floating-') && (
                      <>
                        <button 
                          type="button"
                          onClick={() => setIsFullscreen(!isFullscreen)}
                          className="p-2.5 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                          title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                        >
                          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        </button>
                        <button 
                          type="button"
                          onClick={() => window.electronAPI?.openWindow('floating-table?type=payroll', { width: 1100, height: 750, title: 'Payroll Manager' })}
                          className="p-2.5 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                          title="Open in Separate Window"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
                  <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                    <div className="h-3 w-full shrink-0 bg-indigo-500" />
                    <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                      <div className="space-y-1 text-left">
                        <p className="text-[10px] font-extrabold text-indigo-500 uppercase tracking-wider">Total Month Liability</p>
                        <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                          ₹{payrollRecords.reduce((sum, r) => sum + r.netSalary, 0).toLocaleString()}
                        </h4>
                      </div>
                      <IndianRupee className="w-5 h-5 text-indigo-500 shrink-0" />
                    </div>
                  </div>
                  <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                    <div className="h-3 w-full shrink-0 bg-emerald-500" />
                    <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                      <div className="space-y-1 text-left">
                        <p className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-wider">Payout Completed</p>
                        <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                          ₹{payrollRecords.filter(r => r.status === 'Paid').reduce((sum, r) => sum + r.netSalary, 0).toLocaleString()}
                        </h4>
                      </div>
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    </div>
                  </div>
                  <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                    <div className="h-3 w-full shrink-0 bg-amber-500" />
                    <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                      <div className="space-y-1 text-left">
                        <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">Pending payouts</p>
                        <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                          {payrollRecords.filter(r => r.status === 'Pending').length} Staff
                        </h4>
                      </div>
                      <Hourglass className="w-5 h-5 text-amber-500 shrink-0" />
                    </div>
                  </div>
                  <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                    <div className="h-3 w-full shrink-0 bg-sky-500" />
                    <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                      <div className="space-y-1 text-left">
                        <p className="text-[10px] font-extrabold text-sky-500 uppercase tracking-wider">Allocated Bonuses</p>
                        <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                          ₹{payrollRecords.reduce((sum, r) => sum + r.bonus, 0).toLocaleString()}
                        </h4>
                      </div>
                      <TrendingUp className="w-5 h-5 text-sky-500 shrink-0" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Payroll list table */}
              <div className="bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden text-slate-900 font-semibold">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
                      <tr className="divide-x divide-slate-200">
                        <th className="px-6 py-4">Staff Member</th>
                        <th className="px-6 py-4 text-center">Attendance %</th>
                        <th className="px-6 py-4 text-right">Base Salary</th>
                        <th className="px-6 py-4 text-right">Deductions</th>
                        <th className="px-6 py-4 text-center">Bonus Allowance</th>
                        <th className="px-6 py-4 text-center">Manual Deduct</th>
                        <th className="px-6 py-4 text-right">Net Payout</th>
                        <th className="px-6 py-4 text-center">Status</th>
                        <th className="px-6 py-4 text-right">Payout Processing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {payrollRecords.map(record => (
                        <tr key={record.staffId} className="hover:bg-slate-50/30 transition-all divide-x divide-slate-200">
                          <td className="px-6 py-4">
                            <div>
                              <div className="font-extrabold text-slate-800">{record.staffName}</div>
                              <div className="text-[9px] font-mono text-slate-400 mt-0.5">Absent: {record.absentDays}d | Half: {record.halfDays}d</div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <span className={cn(
                                "font-bold text-xs",
                                record.attendanceRate >= 90 ? "text-emerald-600" :
                                record.attendanceRate >= 75 ? "text-amber-500" : "text-rose-600"
                              )}>
                                {record.attendanceRate}%
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right font-mono font-bold text-slate-650">
                            ₹{record.baseSalary.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 text-right font-mono font-bold text-rose-500">
                            -₹{record.deductions.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 text-center">
                            {record.status === 'Paid' ? (
                              <span className="font-bold text-indigo-600">₹{record.bonus.toLocaleString()}</span>
                            ) : (
                              <div className="relative inline-block">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold">₹</span>
                                <input
                                  type="number"
                                  value={record.bonus || ''}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value));
                                    setPayrollBonuses(prev => ({ ...prev, [record.staffId]: val }));
                                  }}
                                  className="w-20 pl-5 pr-1 py-1 text-center border border-slate-200 rounded-md text-xs font-semibold text-slate-700 bg-slate-50"
                                />
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 text-center">
                            {record.status === 'Paid' ? (
                              <span className="font-bold text-rose-600">₹{record.adjustments.toLocaleString()}</span>
                            ) : (
                              <div className="relative inline-block">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold">₹</span>
                                <input
                                  type="number"
                                  value={record.adjustments || ''}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const val = Math.max(0, Number(e.target.value));
                                    setPayrollAdjustments(prev => ({ ...prev, [record.staffId]: val }));
                                  }}
                                  className="w-20 pl-5 pr-1 py-1 text-center border border-slate-200 rounded-md text-xs font-semibold text-slate-700 bg-slate-50"
                                />
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right font-mono font-black text-slate-900 text-sm">
                            ₹{record.netSalary.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={cn(
                              "px-2 py-0.5 rounded text-[8px] font-black uppercase border tracking-widest inline-block text-center",
                              record.status === 'Paid'
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-250 animate-pulse"
                            )}>
                              {record.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            {record.status === 'Paid' ? (
                              <button
                                onClick={() => setViewingPayslip(record as PayrollRecord)}
                                className="px-3 py-1.5 border border-indigo-200 text-[#215893] bg-indigo-50/50 hover:bg-[#215893] hover:text-white rounded-md text-[9px] uppercase tracking-widest font-black transition-all flex items-center gap-1 ml-auto cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Payslip</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => handleProcessPayroll(record)}
                                className="px-3 py-1.5 bg-[#215893] hover:bg-slate-900 text-white text-[9px] font-black uppercase rounded-md shadow-md transition-all active:scale-95 ml-auto flex items-center gap-1 cursor-pointer"
                              >
                                <IndianRupee className="w-3.5 h-3.5" />
                                <span>Payout</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        // ----------------- RENDER STAFF OPERATIONS PORTAL -----------------
        <div className="space-y-6">

          {/* STAFF TAB 1: My Performance */}
          {staffTab === 'dashboard' && (
            <div className="space-y-6">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-sky-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-sky-500 uppercase tracking-wider">Active Task Assignments</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{staffPerformanceStats.activeTasks} Tasks</h4>
                    </div>
                    <Briefcase className="w-5 h-5 text-sky-500 shrink-0" />
                  </div>
                </div>
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-amber-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-amber-500 uppercase tracking-wider">Tasks In Review</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{staffPerformanceStats.reviewTasks} Tasks</h4>
                    </div>
                    <Clock className="w-5 h-5 text-amber-500 shrink-0" />
                  </div>
                </div>
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-emerald-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-emerald-500 uppercase tracking-wider">Completed Tasks</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{staffPerformanceStats.completedTasks} Tasks</h4>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  </div>
                </div>
                <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all relative">
                  <div className="h-3 w-full shrink-0 bg-violet-500" />
                  <div className="p-5 pt-4 flex items-center justify-between relative z-10 bg-transparent flex-1">
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] font-extrabold text-violet-500 uppercase tracking-wider">Attendance Rate</p>
                      <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{staffPerformanceStats.attendanceRate}%</h4>
                    </div>
                    <Percent className="w-5 h-5 text-violet-500 shrink-0" />
                  </div>
                </div>
              </div>

              {/* Glowing Punch Desk Card */}
              <div className="bg-white rounded-md border border-slate-250 shadow-md p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-[#215893]" />
                <div className="space-y-2 text-center md:text-left text-slate-805">
                  <h3 className="text-lg font-extrabold uppercase text-slate-800 tracking-wide">Attendance Punch card desk</h3>
                  <p className="text-slate-500 text-xs md:text-sm font-semibold max-w-xl">
                    {punchedIn 
                      ? 'You are punched in and on duty. Have an excellent, productive work day!'
                      : punchedOut
                        ? 'You have punched out for today. See you tomorrow!'
                        : 'Please punch in below to mark your attendance before starting your daily operations.'}
                  </p>
                  {punchedIn && todayEntry?.checkInTime && (
                    <div className="text-xs font-mono text-emerald-600 font-extrabold pt-1">
                      Punched In at: {new Date(todayEntry.checkInTime).toLocaleTimeString()}
                    </div>
                  )}
                  {punchedOut && todayEntry?.checkOutTime && (
                    <div className="text-xs font-mono text-slate-400 font-extrabold pt-1">
                      Punched Out at: {new Date(todayEntry.checkOutTime).toLocaleTimeString()}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleCheckIn}
                    disabled={punchedIn || punchedOut}
                    className={cn(
                      "px-6 py-3.5 rounded-md font-black text-xs uppercase tracking-widest transition-all active:scale-95 shadow-md border cursor-pointer",
                      punchedIn || punchedOut
                        ? "bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed"
                        : "bg-emerald-500 border-emerald-600 text-white shadow-emerald-500/10 hover:bg-emerald-600"
                    )}
                  >
                    {punchedIn ? 'Punched In' : punchedOut ? 'Punched Out' : 'Punch In'}
                  </button>
                  
                  {punchedIn && (
                    <button
                      onClick={handleCheckOut}
                      className="px-6 py-3.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-black text-xs uppercase tracking-widest transition-all active:scale-95 shadow-md shadow-rose-600/10 cursor-pointer"
                    >
                      Punch Out
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STAFF TAB 2: Log Timesheets & Reports */}
          {staffTab === 'logs' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Daily Work Report Form */}
              <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 flex flex-col justify-between text-slate-900 font-semibold">
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h3 className="font-extrabold text-slate-800 text-sm">Post Daily Progress Report</h3>
                    <p className="text-slate-450 text-[10px] mt-0.5">Let organizers know what is done and planned.</p>
                  </div>
                  
                  <form onSubmit={handleSubmitReport} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] uppercase font-black tracking-widest text-slate-450">Work Completed Today</label>
                      <textarea
                        value={newWorkDone}
                        onChange={(e) => setNewWorkDone(e.target.value)}
                        placeholder="Write a clear brief describing what you accomplished..."
                        className="w-full px-4 py-3 border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#215893] bg-slate-50 min-h-[100px]"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Planned For Tomorrow</label>
                      <textarea
                        value={newPlannedWork}
                        onChange={(e) => setNewPlannedWork(e.target.value)}
                        placeholder="Tasks or plans scheduled for tomorrow..."
                        className="w-full px-4 py-3 border border-slate-200 rounded-md text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#215893] bg-slate-50 min-h-[80px]"
                      />
                    </div>
                    
                    <button
                      type="submit"
                      className="w-full py-3 bg-[#215893] hover:bg-slate-900 text-white rounded-md text-xs font-black uppercase tracking-widest shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Post Report</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Log Timesheet Form */}
              <div className="bg-white rounded-md border border-slate-200 shadow-sm p-6 flex flex-col justify-between text-slate-900 font-semibold">
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-3">
                    <h3 className="font-extrabold text-slate-800 text-sm">Log Timesheet Hours</h3>
                    <p className="text-slate-450 text-[10px] mt-0.5">Submit logged hours for approval.</p>
                  </div>

                  <form onSubmit={handleLogTimesheet} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Link Assigned Task</label>
                      <select
                        value={tsTaskId}
                        onChange={(e) => setTsTaskId(e.target.value)}
                        className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                      >
                        <option value="">General Office Operations</option>
                        {userTasks.map(t => (
                          <option key={t.id} value={t.id}>{t.title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Hours Logged</label>
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          max="24"
                          value={tsHours || ''}
                          onChange={(e) => setTsHours(Number(e.target.value))}
                          placeholder="e.g. 4.5"
                          className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                          required
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Date Logged</label>
                        <input
                          type="date"
                          value={tsDate}
                          onChange={(e) => setTsDate(e.target.value)}
                          className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Description of Work</label>
                      <input
                        type="text"
                        value={tsDescription}
                        onChange={(e) => setTsDescription(e.target.value)}
                        placeholder="What were you working on during this duration..."
                        className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-[#215893] hover:bg-slate-900 text-white rounded-md text-xs font-black uppercase tracking-widest shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Log Hours</span>
                    </button>
                  </form>
                </div>
              </div>

              {/* Personal Timesheet History */}
              <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm p-6 flex flex-col justify-between text-slate-900 font-semibold", isFullscreen && staffTab === 'logs' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                    <div>
                      <h3 className="font-extrabold text-slate-800 text-sm">Your Logged History</h3>
                      <p className="text-slate-450 text-[10px] mt-0.5">Recent hours and status overview.</p>
                    </div>
                    {!window.location.hash.startsWith('#floating-') && (
                      <div className="flex items-center gap-1.5">
                        <button 
                          type="button"
                          onClick={() => setIsFullscreen(!isFullscreen)}
                          className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                          title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                        >
                          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        </button>
                        <button 
                          type="button"
                          onClick={() => window.electronAPI?.openWindow('floating-table?type=timesheets', { width: 1100, height: 750, title: 'Timesheets Log' })}
                          className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                          title="Open in Separate Window"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                    {timesheets.filter(t => t.staffId === currentUser.id).length === 0 ? (
                      <p className="text-slate-400 text-xs text-center py-6">No hours logged yet.</p>
                    ) : (
                      timesheets.filter(t => t.staffId === currentUser.id).map(ts => (
                        <div key={ts.id} className="border border-slate-100 bg-slate-50 rounded-md p-3.5 flex items-center justify-between text-xs">
                          <div className="space-y-0.5">
                            <div className="font-bold text-slate-800">{ts.taskTitle || 'General Office Operations'}</div>
                            <div className="text-slate-400 text-[10px] font-semibold">{ts.date} • {ts.hours} hours logged</div>
                          </div>
                          
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[8px] font-black uppercase border tracking-widest",
                            ts.status === 'Approved' ? "bg-emerald-50 text-emerald-700 border-emerald-100" :
                            ts.status === 'Rejected' ? "bg-rose-50 text-rose-600 border-rose-100" :
                            "bg-amber-50 text-amber-700 border-amber-100"
                          )}>
                            {ts.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STAFF TAB 3: My Attendance logs */}
          {staffTab === 'attendance' && (
            <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm p-6 space-y-6 text-slate-900", isFullscreen && staffTab === 'attendance' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Your Attendance Timeline</h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 font-bold uppercase tracking-widest font-mono mr-2">Current logs</span>
                  {!window.location.hash.startsWith('#floating-') && (
                    <>
                      <button 
                        type="button"
                        onClick={() => setIsFullscreen(!isFullscreen)}
                        className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                        title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                      >
                        {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      </button>
                      <button 
                        type="button"
                        onClick={() => window.electronAPI?.openWindow('floating-table?type=attendance', { width: 1100, height: 750, title: 'Attendance Log' })}
                        className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                        title="Open in Separate Window"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-3 font-semibold">
                {attendance.filter(a => a.staffId === currentUser.id).length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-6">No attendance records logged.</p>
                ) : (
                  attendance.filter(a => a.staffId === currentUser.id).map(a => (
                    <div key={a.id} className="flex items-center justify-between p-4 border border-slate-150 rounded-md hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <Calendar className="w-5 h-5 text-[#215893] shrink-0" />
                        <div>
                          <div className="font-extrabold text-slate-850 text-xs">{a.date}</div>
                          <div className="text-[9px] text-slate-400 font-bold mt-0.5">
                            {a.checkInTime && `In: ${new Date(a.checkInTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`}
                            {a.checkOutTime && ` | Out: ${new Date(a.checkOutTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`}
                          </div>
                        </div>
                      </div>
                      <span className={cn(
                        "px-2.5 py-0.5 rounded text-[9px] font-black uppercase border tracking-widest",
                        a.status === 'Present' ? "bg-emerald-50 text-emerald-700 border-emerald-250" :
                        a.status === 'Half Day' ? "bg-amber-50 text-amber-700 border-amber-250" : "bg-rose-50 text-rose-700 border-rose-250"
                      )}>
                        {a.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* STAFF TAB 4: Payslips & Salary */}
          {staffTab === 'payroll' && (
            <div className="space-y-6">
              
              <div className="bg-white rounded-md border border-slate-200 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
                <div>
                  <h3 className="text-sm font-black text-slate-850 uppercase tracking-wider">Salary Agreement Breakdown</h3>
                  <p className="text-slate-400 text-xs mt-0.5">Calculated based on standard active company agreements.</p>
                </div>
                <div className="bg-[#215893]/5 border border-[#215893]/10 px-5 py-3.5 rounded-md flex items-center gap-3 shrink-0 text-[#215893]">
                  <Landmark className="w-7 h-7" />
                  <div>
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Base Monthly Salary</span>
                    <h4 className="text-xl font-black font-mono mt-0.5">₹{(currentUser.salary || 15000).toLocaleString()}/mo</h4>
                  </div>
                </div>
              </div>

              {/* Paid Payslips History List */}
              <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden text-slate-900 font-semibold", isFullscreen && staffTab === 'payroll' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
                <div className="p-6 border-b border-slate-105 flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Paid Salary Invoices</h3>
                  {!window.location.hash.startsWith('#floating-') && (
                    <div className="flex items-center gap-1.5">
                      <button 
                        type="button"
                        onClick={() => setIsFullscreen(!isFullscreen)}
                        className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                        title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                      >
                        {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                      </button>
                      <button 
                        type="button"
                        onClick={() => window.electronAPI?.openWindow('floating-table?type=payroll', { width: 1100, height: 750, title: 'Payroll Manager' })}
                        className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer h-8 flex items-center justify-center"
                        title="Open in Separate Window"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="divide-y divide-slate-100">
                  {payroll.filter(p => p.staffId === currentUser.id && p.status === 'Paid').length === 0 ? (
                    <div className="text-center py-12 text-slate-400 text-sm">
                      No payslips found in repository.
                    </div>
                  ) : (
                    payroll.filter(p => p.staffId === currentUser.id && p.status === 'Paid').map(slip => (
                      <div key={slip.id} className="p-5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-3">
                          <FileText className="w-5 h-5 text-[#215893] shrink-0" />
                          <div>
                            <div className="font-extrabold text-slate-900 text-xs">{monthsList.find(m => m.value === slip.month)?.label} {slip.year}</div>
                            <div className="text-slate-400 text-[10px] font-bold">Net Payout: ₹{slip.netSalary.toLocaleString()} • Deposited: {slip.paidAt || 'Recent'}</div>
                          </div>
                        </div>

                        <button
                          onClick={() => setViewingPayslip(slip)}
                          className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-md transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Receipt</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* -------------------- PAYSLIP PRINT-FRIENDLY RECEIPT MODAL -------------------- */}
      {viewingPayslip && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setViewingPayslip(null)} />
          
          <div className="bg-white rounded-md shadow-2xl overflow-hidden w-full max-w-md relative border border-slate-200 max-h-[90vh] flex flex-col text-slate-800 animate-in zoom-in duration-200">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">Salary Payslip Receipt</h3>
              <button 
                onClick={() => setViewingPayslip(null)}
                className="p-1 hover:bg-slate-105 rounded-lg text-slate-400 hover:text-slate-650 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-8 space-y-6 overflow-y-auto select-text font-sans" id="payslip-print-receipt">
              <div className="flex justify-between items-start gap-4">
                <div className="flex items-center gap-3">
                  {activeCompany?.logoUrl && (
                    <img src={activeCompany.logoUrl} alt="Company Logo" className="h-9 w-auto object-contain" />
                  )}
                  <div>
                    <h4 className="text-lg font-black leading-tight" style={{ color: activeCompany?.themeColor || '#215893' }}>
                      {activeCompany?.name || 'OBSS'}
                    </h4>
                    <p className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider">Office Operations Ledger</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 tracking-widest">
                    PAID
                  </span>
                  <p className="text-[9px] text-slate-400 font-mono mt-1">{viewingPayslip.paidAt}</p>
                </div>
              </div>

              <div className="border-t border-b border-slate-150 py-4 grid grid-cols-2 gap-4 text-xs font-semibold">
                <div>
                  <span className="text-[8px] uppercase font-black tracking-widest text-slate-400">Employee Details</span>
                  <div className="font-extrabold text-slate-900 mt-1">{viewingPayslip.staffName}</div>
                  <div className="text-slate-450 font-medium"> Roster Personnel</div>
                </div>
                <div className="text-right">
                  <span className="text-[8px] uppercase font-black tracking-widest text-slate-400">Salary Cycle</span>
                  <div className="font-extrabold text-slate-900 mt-1">
                    {monthsList.find(m => m.value === viewingPayslip.month)?.label} {viewingPayslip.year}
                  </div>
                  <div className="text-slate-450 font-mono text-[9px]">ID: {viewingPayslip.id}</div>
                </div>
              </div>

              {/* Earnings & Deductions Breakdown */}
              <div className="space-y-3 font-semibold">
                <h5 className="text-[9px] uppercase font-black tracking-widest border-b border-slate-100 pb-1.5" style={{ color: activeCompany?.themeColor || '#215893' }}>Salary Payout Breakdowns</h5>
                
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Base Monthly Salary:</span>
                    <span className="font-mono font-bold text-slate-800">₹{viewingPayslip.baseSalary.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Attendance Rate:</span>
                    <span className="font-mono font-bold text-slate-800">{viewingPayslip.attendanceRate}%</span>
                  </div>
                  {viewingPayslip.deductions > 0 && (
                    <div className="flex justify-between items-center text-rose-500">
                      <span>Attendance Deductions:</span>
                      <span className="font-mono font-bold">-₹{viewingPayslip.deductions.toLocaleString()}</span>
                    </div>
                  )}
                  {viewingPayslip.adjustments > 0 && (
                    <div className="flex justify-between items-center text-rose-500">
                      <span>Other Manual Deductions:</span>
                      <span className="font-mono font-bold">-₹{viewingPayslip.adjustments.toLocaleString()}</span>
                    </div>
                  )}
                  {viewingPayslip.bonus > 0 && (
                    <div className="flex justify-between items-center text-indigo-650">
                      <span>Performance Bonus:</span>
                      <span className="font-mono font-bold">+₹{viewingPayslip.bonus.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-md p-4 flex items-center justify-between mt-4 shadow-inner">
                <span className="text-xs font-black uppercase text-slate-500 tracking-wider">Net Amount Deposited</span>
                <span className="text-lg font-black font-mono text-slate-900">₹{viewingPayslip.netSalary.toLocaleString()}</span>
              </div>

              {/* Signatory / Verification details */}
              <div className="pt-6 mt-6 border-t border-slate-150 flex justify-between items-end text-xs font-semibold">
                <div className="text-slate-400 text-[9px] space-y-0.5 font-medium">
                  <p>Generated electronically.</p>
                  <p>No signature required for verification.</p>
                </div>
                <div className="text-right flex flex-col items-end">
                  <p className="font-bold text-slate-900">For {activeCompany?.name || 'OBSS'}</p>
                  <div className="w-28 border-b border-slate-300 mt-6"></div>
                  <p className="text-[8px] text-slate-400 font-bold uppercase tracking-wider mt-1">
                    {activeCompany?.signatoryTitle || 'Authorized Signatory'}
                  </p>
                </div>
              </div>
            </div>
            
            {/* Print friendly Action footer */}
            <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-2 shrink-0">
              <button
                onClick={() => {
                  window.print();
                }}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold uppercase rounded-md transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* -------------------- ADMIN DIALOG MODALS -------------------- */}

      {/* MODAL 1: Invite Staff member */}
      {showInviteStaff && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowInviteStaff(false)} />
          
          <div className="bg-white rounded-md shadow-2xl overflow-hidden w-full max-w-sm relative border border-slate-200 animate-in zoom-in duration-200 text-slate-800">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-850 uppercase tracking-wider">Invite Roster User</h3>
              <button 
                onClick={() => setShowInviteStaff(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-650 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleInviteStaff} className="p-6 space-y-4 font-semibold">
              {inviteError && (
                <div className="p-3 bg-rose-50 border border-rose-100 rounded-md text-rose-600 text-xs font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{inviteError}</span>
                </div>
              )}

              <div className="space-y-1.5 relative">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Gmail Address</label>
                <input
                  type="email"
                  value={inviteStaffData.email}
                  onChange={handleEmailChange}
                  placeholder="e.g. employee@gmail.com"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  required
                />
                
                {suggestions.length > 0 && (
                  <div className="absolute z-20 w-full bg-white border border-slate-200 rounded-md shadow-xl mt-1 overflow-hidden divide-y divide-slate-100">
                    {suggestions.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setInviteStaffData(prev => ({ ...prev, email: item.email, name: item.name }));
                          setSuggestions([]);
                        }}
                        className="w-full px-4 py-2.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2"
                      >
                        {item.photoURL ? (
                          <img src={item.photoURL} alt="" className="w-5 h-5 rounded-full shrink-0" />
                        ) : (
                          <div className="w-5 h-5 rounded-full bg-slate-100 text-slate-650 flex items-center justify-center font-bold text-[9px] shrink-0 border">
                            {item.name[0]}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900">{item.name}</div>
                          <div className="text-[9px] text-slate-400 font-mono">{item.email}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Full Name</label>
                <input
                  type="text"
                  value={inviteStaffData.name}
                  onChange={(e) => setInviteStaffData(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. John Doe"
                  className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Specialization</label>
                  <select
                    value={inviteStaffData.specialization}
                    onChange={(e) => setInviteStaffData(prev => ({ ...prev, specialization: e.target.value }))}
                    className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  >
                    <option value="Accountant">Accountant</option>
                    <option value="Assisting Staff">Assisting Staff</option>
                    <option value="Data Entry Operator">Data Entry Operator</option>
                    <option value="Auditor">Auditor</option>
                    <option value="Office Boy">Office Boy</option>
                  </select>
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Salary (₹)</label>
                  <input
                    type="number"
                    value={inviteStaffData.salary}
                    onChange={(e) => setInviteStaffData(prev => ({ ...prev, salary: Number(e.target.value) }))}
                    className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Access Role</label>
                <select
                  value={inviteStaffData.role}
                  onChange={(e) => setInviteStaffData(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                >
                  <option value="Staff">Staff</option>
                  <option value="Team Lead">Team Lead</option>
                  <option value="Admin">Admin</option>
                  {customRoles.filter(r => r.name !== 'Team Lead').map(r => (
                    <option key={r.name} value={r.name}>{r.name}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-[#215893] hover:bg-slate-905 text-white rounded-md text-xs font-black uppercase tracking-widest shadow-lg transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Invite</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Add Local Staff Member */}
      {showAddStaff && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowAddStaff(false)} />
          
          <div className="bg-white rounded-md shadow-2xl overflow-hidden w-full max-w-sm relative border border-slate-200 animate-in zoom-in duration-200 text-slate-800">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-850 uppercase tracking-wider">Add Local Employee</h3>
              <button 
                onClick={() => setShowAddStaff(false)}
                className="p-1 hover:bg-slate-105 rounded-lg text-slate-400 hover:text-slate-655 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 font-semibold">
              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Full Name</label>
                <input
                  type="text"
                  value={newStaff.name}
                  onChange={(e) => setNewStaff(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. John Doe"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Username / PIN Code</label>
                <input
                  type="text"
                  value={newStaff.username}
                  onChange={(e) => setNewStaff(prev => ({ ...prev, username: e.target.value }))}
                  placeholder="e.g. jdoe"
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Specialization</label>
                  <select
                    value={newStaff.specialization}
                    onChange={(e) => setNewStaff(prev => ({ ...prev, specialization: e.target.value }))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  >
                    <option value="Accountant">Accountant</option>
                    <option value="Assisting Staff">Assisting Staff</option>
                    <option value="Data Entry Operator">Data Entry Operator</option>
                    <option value="Auditor">Auditor</option>
                    <option value="Office Boy">Office Boy</option>
                  </select>
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Salary (₹)</label>
                  <input
                    type="number"
                    value={newStaff.salary}
                    onChange={(e) => setNewStaff(prev => ({ ...prev, salary: Number(e.target.value) }))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Access Role</label>
                <select
                  value={newStaff.role}
                  onChange={(e) => setNewStaff(prev => ({ ...prev, role: e.target.value }))}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                >
                  <option value="Staff">Staff</option>
                  <option value="Team Lead">Team Lead</option>
                  <option value="Admin">Admin</option>
                  {customRoles.filter(r => r.name !== 'Team Lead').map(r => (
                    <option key={r.name} value={r.name}>{r.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Password</label>
                <input
                  type="text"
                  value={newStaff.password}
                  onChange={(e) => setNewStaff(prev => ({ ...prev, password: e.target.value }))}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                />
              </div>

              <button
                onClick={handleAddStaff}
                className="w-full py-3 bg-[#215893] hover:bg-slate-900 text-white rounded-md text-xs font-black uppercase tracking-widest shadow-md transition-all active:scale-95 cursor-pointer"
              >
                Create Staff User
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Edit Staff details */}
      {editingStaff && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setEditingStaff(null)} />
          
          <div className="bg-white rounded-md shadow-2xl overflow-hidden w-full max-w-sm relative border border-slate-200 animate-in zoom-in duration-200 text-slate-800">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-850 uppercase tracking-wider">Edit Staff Profile</h3>
              <button 
                onClick={() => setEditingStaff(null)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-655 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 font-semibold">
              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Full Name</label>
                <input
                  type="text"
                  value={editingStaff.name}
                  onChange={(e) => setEditingStaff({ ...editingStaff, name: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Username / Email ID</label>
                <input
                  type="text"
                  value={editingStaff.username}
                  disabled={editingStaff.email ? true : false}
                  onChange={(e) => setEditingStaff({ ...editingStaff, username: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Specialization</label>
                  <input
                    type="text"
                    value={editingStaff.specialization}
                    onChange={(e) => setEditingStaff({ ...editingStaff, specialization: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  />
                </div>
                
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Base Salary (₹)</label>
                  <input
                    type="number"
                    value={editingStaff.salary || 0}
                    onChange={(e) => setEditingStaff({ ...editingStaff, salary: Number(e.target.value) })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Access Role</label>
                <select
                  value={editingStaff.role}
                  onChange={(e) => {
                    const matchedRole = customRoles.find(r => r.name === e.target.value);
                    const rolePerms = matchedRole ? matchedRole.permissions : (e.target.value === 'Admin' ? {
                      dashboard: true,
                      tasks: true,
                      clients: true,
                      billing: true,
                      documents: true,
                      team: true,
                      calendar: true
                    } : {
                      dashboard: true,
                      tasks: true,
                      clients: false,
                      billing: false,
                      documents: true,
                      team: true,
                      calendar: true
                    });
                    setEditingStaff({
                      ...editingStaff,
                      role: e.target.value,
                      permissions: rolePerms
                    });
                  }}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                >
                  <option value="Staff">Staff</option>
                  <option value="Team Lead">Team Lead</option>
                  <option value="Admin">Admin</option>
                  {customRoles.filter(r => r.name !== 'Team Lead').map(r => (
                    <option key={r.name} value={r.name}>{r.name}</option>
                  ))}
                </select>
              </div>

              {!editingStaff.email && (
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-black tracking-widest text-slate-455">Credential Pin / Password</label>
                  <input
                    type="text"
                    value={editingStaff.password || ''}
                    onChange={(e) => setEditingStaff({ ...editingStaff, password: e.target.value })}
                    className="w-full p-3 bg-slate-55 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  />
                </div>
              )}

              <button
                onClick={handleUpdateStaff}
                className="w-full py-3 bg-[#215893] hover:bg-slate-900 text-white rounded-md text-xs font-black uppercase tracking-widest shadow-md transition-all active:scale-95 cursor-pointer"
              >
                Save Profile Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Custom Roles & Permissions Builder */}
      {showRoleManager && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowRoleManager(false)} />
          
          <div className="bg-white rounded-xl shadow-2xl overflow-hidden w-full max-w-lg relative border border-slate-200 animate-in zoom-in duration-200 text-slate-800 text-left">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-850 uppercase tracking-wider flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-[#215893]" />
                  Custom Roles Builder
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Define access permissions & operations</p>
              </div>
              <button 
                onClick={() => setShowRoleManager(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-655 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Add New Custom Role Form */}
              <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 space-y-4 font-semibold">
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Create Custom Role</h4>
                <div className="flex gap-2">
                  <input 
                    type="text"
                    placeholder="e.g. Supervisor, Tax Auditor"
                    value={newRoleName}
                    onChange={(e) => setNewRoleName(e.target.value)}
                    className="flex-1 p-2 bg-white border border-slate-200 rounded-md text-xs font-semibold outline-none focus:border-[#215893] text-slate-900"
                  />
                  <button
                    onClick={() => {
                      const name = newRoleName.trim();
                      if (!name) return;
                      if (['Admin', 'Staff', 'Team Lead'].includes(name) || customRoles.some(r => r.name.toLowerCase() === name.toLowerCase())) {
                        alert("Role name already exists or is reserved.");
                        return;
                      }
                      const updated = [...customRoles, { name, permissions: newRolePerms }];
                      setCustomRoles(updated);
                      localStorage.setItem('obss-custom-roles', JSON.stringify(updated));
                      setNewRoleName('');
                      alert(`Custom role "${name}" created successfully!`);
                    }}
                    className="bg-[#215893] hover:bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-md transition-all uppercase tracking-wider"
                  >
                    Add Role
                  </button>
                </div>

                {/* Checkboxes grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  {Object.keys(newRolePerms).map((perm) => (
                    <label key={perm} className="flex items-center gap-2 cursor-pointer select-none text-[11px] font-bold text-slate-600">
                      <input 
                        type="checkbox"
                        checked={newRolePerms[perm as keyof StaffPermissions] || false}
                        onChange={() => setNewRolePerms(prev => ({
                          ...prev,
                          [perm]: !prev[perm as keyof StaffPermissions]
                        }))}
                        className="rounded border-slate-300 text-[#215893] focus:ring-[#215893]/20"
                      />
                      <span className="capitalize">{perm}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Roles List */}
              <div className="space-y-3 font-semibold">
                <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Current Custom Roles</h4>
                <div className="max-h-[180px] overflow-y-auto space-y-2 pr-1 border border-slate-100 rounded-lg p-2 bg-slate-50/30">
                  {customRoles.map((role) => (
                    <div key={role.name} className="flex items-center justify-between bg-white border border-slate-200 rounded-lg p-3 shadow-sm">
                      <div>
                        <span className="font-extrabold text-xs text-slate-800">{role.name}</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {Object.entries(role.permissions).map(([perm, val]) => val && (
                            <span key={perm} className="text-[8px] font-bold bg-slate-100 text-slate-500 px-1 py-0.5 rounded capitalize">
                              {perm}
                            </span>
                          ))}
                        </div>
                      </div>
                      {role.name !== 'Team Lead' && (
                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to delete the custom role "${role.name}"? Staff members currently on this role will fall back to Staff.`)) {
                              const updated = customRoles.filter(r => r.name !== role.name);
                              setCustomRoles(updated);
                              localStorage.setItem('obss-custom-roles', JSON.stringify(updated));
                            }
                          }}
                          className="text-slate-400 hover:text-red-500 p-1 rounded hover:bg-red-50 transition-colors"
                          title="Delete Role"
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {customRoles.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-6 font-medium">No custom roles created yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAYSLIP PRINT MODAL */}
      {viewingPayslip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col animate-in zoom-in duration-200 text-slate-800 font-sans">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider">Salary Payslip Statement</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#215893] text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-slate-900 transition-all cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Payslip
                </button>
                <button
                  onClick={() => setViewingPayslip(null)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 overflow-y-auto max-h-[80vh] bg-white text-left" id="payslip-printable">
              {/* Header Letterhead */}
              <div className="flex justify-between items-start border-b border-slate-200 pb-6">
                <div>
                  <h2 className="text-xl font-black text-[#215893] uppercase tracking-tight">{activeCompany?.name || 'OBSS Office Boy'}</h2>
                  <p className="text-xs text-slate-500 font-semibold">{activeCompany?.address || 'Corporate Office'}</p>
                </div>
                <div className="text-right">
                  <span className="px-3 py-1 bg-indigo-50 text-[#215893] border border-indigo-100 rounded-md text-[10px] font-black uppercase tracking-widest">
                    Salary Payslip
                  </span>
                  <p className="text-xs font-bold text-slate-700 mt-2">
                    {monthsList.find(m => m.value === viewingPayslip.month)?.label} {viewingPayslip.year}
                  </p>
                </div>
              </div>

              {/* Employee Summary Box */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Employee Name</p>
                  <p className="font-extrabold text-slate-900">{viewingPayslip.staffName}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Staff ID</p>
                  <p className="font-mono font-bold text-slate-800">{viewingPayslip.staffId}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Attendance Consistency</p>
                  <p className="font-extrabold text-emerald-600">{viewingPayslip.attendanceRate}%</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Absences & Half-days</p>
                  <p className="font-semibold text-slate-700">{viewingPayslip.absentDays} Days Absent, {viewingPayslip.halfDays} Half Days</p>
                </div>
              </div>

              {/* Earnings & Deductions Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
                    <tr>
                      <th className="p-3 border-r border-slate-200">Salary Component</th>
                      <th className="p-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-semibold text-slate-800">
                    <tr>
                      <td className="p-3 border-r border-slate-200">Base Salary</td>
                      <td className="p-3 text-right font-mono">₹{viewingPayslip.baseSalary.toLocaleString()}</td>
                    </tr>
                    {viewingPayslip.bonus > 0 && (
                      <tr className="bg-emerald-50/50 text-emerald-800">
                        <td className="p-3 border-r border-slate-200">Incentives & Performance Bonus</td>
                        <td className="p-3 text-right font-mono">+₹{viewingPayslip.bonus.toLocaleString()}</td>
                      </tr>
                    )}
                    {viewingPayslip.deductions > 0 && (
                      <tr className="bg-rose-50/50 text-rose-800">
                        <td className="p-3 border-r border-slate-200">Attendance Deductions</td>
                        <td className="p-3 text-right font-mono">-₹{viewingPayslip.deductions.toLocaleString()}</td>
                      </tr>
                    )}
                    {viewingPayslip.adjustments > 0 && (
                      <tr className="bg-rose-50/50 text-rose-800">
                        <td className="p-3 border-r border-slate-200">Other Deductions / Advance Adjustments</td>
                        <td className="p-3 text-right font-mono">-₹{viewingPayslip.adjustments.toLocaleString()}</td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot className="bg-slate-100 font-black text-slate-900 border-t border-slate-300">
                    <tr>
                      <td className="p-3 border-r border-slate-200 uppercase text-[10px] tracking-wider">Net Payable Salary</td>
                      <td className="p-3 text-right font-mono text-sm text-[#215893]">₹{viewingPayslip.netSalary.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Signatures */}
              <div className="pt-8 flex justify-between items-end text-xs text-slate-500 border-t border-slate-100">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Payment Status</p>
                  <p className="font-extrabold text-emerald-600 text-sm uppercase">{viewingPayslip.status}</p>
                  {viewingPayslip.paidAt && <p className="text-[10px]">Paid on {viewingPayslip.paidAt}</p>}
                </div>
                <div className="text-right">
                  <div className="w-36 border-b border-slate-300 ml-auto mb-2"></div>
                  <p className="font-bold text-slate-800">Authorized Signature</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        onClose={() => setConfirmDelete({ isOpen: false, id: '' })}
        onConfirm={() => handleDeleteStaff(confirmDelete.id)}
        title="Archive Staff Access"
        message="Are you sure you want to archive this staff member? This will disable their access and remove their active roster status, keeping histories."
        confirmLabel="Archive"
        cancelLabel="Keep Active"
        variant="danger"
      />
    </div>
  );
}
