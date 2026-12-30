import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, ShieldCheck, ShieldAlert, Award, FileCheck, Landmark, Clock, BarChart, 
  ArrowLeft, Search, Filter, Check, X, RefreshCw, Copy, ExternalLink, Image, AlertCircle
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { adminService } from '../../services/licensing/adminService';
import { PaymentRequest, UserSubscriptionInfo, SuperAdminStats } from '../../services/licensing/types';

interface SuperAdminPortalProps {
  adminEmail: string;
  onClose: () => void;
}

export default function SuperAdminPortal({ adminEmail, onClose }: SuperAdminPortalProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'users' | 'pending'>('dashboard');
  const [users, setUsers] = useState<UserSubscriptionInfo[]>([]);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [licenseFilter, setLicenseFilter] = useState<'All' | 'Active' | 'Expired' | 'Awaiting Approval' | 'Unlicensed' | 'Rejected'>('All');
  
  // Actions states
  const [rejectReasonId, setRejectReasonId] = useState<string | null>(null);
  const [rejectionReasonText, setRejectionReasonText] = useState('');
  const [actionProcessing, setActionProcessing] = useState(false);

  // Load portal data
  // Blob URLs allow the existing View Screenshot link to open an embedded receipt.
  const receiptUrls = React.useRef(new Set<string>());
  useEffect(() => () => {
    receiptUrls.current.forEach(url => URL.revokeObjectURL(url));
    receiptUrls.current.clear();
  }, []);
  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const usersList = await adminService.getUsersList();
      const combinedPayments = await adminService.getPaymentRequests();
      setUsers(usersList);
      receiptUrls.current.forEach(url => URL.revokeObjectURL(url));
      receiptUrls.current.clear();
      setPayments(combinedPayments.map(request => {
        const value = request.screenshotUrl;
        if (!value?.startsWith('data:image/jpeg;base64,')) return request;
        try {
          const bytes = Uint8Array.from(atob(value.split(',')[1]),char => char.charCodeAt(0));
          const url = URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
          receiptUrls.current.add(url);
          return {...request,screenshotUrl:url};
        } catch { return {...request,screenshotUrl:undefined}; }
      }));

      // Compute Stats
      const computedStats = await adminService.getDashboardStats(usersList,combinedPayments);
      setStats(computedStats);
    } catch (e: any) {
      setError(e.message || 'Failed to load administrative database records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApprove = async (requestId: string) => {
    setActionProcessing(true);
    try {
      await adminService.approvePayment(requestId, adminEmail);
      alert('Payment approved. Licence issued.');
      await loadData();
    } catch (e: any) {
      alert(e.message || 'Failed to approve payment.');
    } finally {
      setActionProcessing(false);
    }
  };

  const handleRejectClick = (requestId: string) => {
    setRejectReasonId(requestId);
    setRejectionReasonText('');
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectReasonId || !rejectionReasonText.trim()) return;
    
    setActionProcessing(true);
    try {
      await adminService.rejectPayment(rejectReasonId, rejectionReasonText.trim(), adminEmail);
      alert('Payment request declined.');
      setRejectReasonId(null);
      await loadData();
    } catch (e: any) {
      alert(e.message || 'Failed to decline payment.');
    } finally {
      setActionProcessing(false);
    }
  };

  const handleDeleteUser = async (uid: string, name: string) => {
    if (window.confirm(`Are you sure you want to completely delete user "${name}" and revoke their license status? This action is permanent and cannot be undone.`)) {
      setActionProcessing(true);
      try {
        await adminService.deleteUserAndLicense(uid);
        alert(`User "${name}" has been deleted and their license status revoked.`);
        await loadData();
      } catch (e: any) {
        alert(e.message || 'Failed to delete user.');
      } finally {
        setActionProcessing(false);
      }
    }
  };

  // Filtered users list
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      const matchesSearch = 
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        user.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
        (user.licenseKey && user.licenseKey.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (user.utrNumber && user.utrNumber.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesLicense = licenseFilter === 'All' || user.licenseStatus === licenseFilter;

      return matchesSearch && matchesLicense;
    });
  }, [users, searchTerm, licenseFilter]);

  // Pending approval list
  const pendingRequests = useMemo(() => {
    return payments.filter(p => p.status === 'Awaiting Approval');
  }, [payments]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans select-none animate-in fade-in duration-300">
      
      {/* Super Admin Top Header (Light/Core Blue accents) */}
      <header className="bg-[#215893] border-b border-[#1b487a] py-4 px-6 flex items-center justify-between shrink-0 shadow-md relative z-20">
        <div className="flex items-center gap-3">
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-md transition-all text-white/80 hover:text-white flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer border border-white/20"
            title="Exit Admin Control Center"
          >
            <ArrowLeft className="w-4.5 h-4.5" />
            <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline">Exit Panel</span>
          </button>
          <div className="h-6 w-px bg-white/25" />
          <div className="flex items-center gap-2 text-left">
            <ShieldAlert className="w-6 h-6 text-[#ffd133]" />
            <div>
              <h1 className="text-sm font-black uppercase tracking-wider text-[#ffd133] leading-none">Office Boy Super Admin Portal</h1>
              <p className="text-[10px] text-white/70 uppercase tracking-widest font-extrabold mt-1">Control Panel Node &bull; {adminEmail}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={loadData}
            className="p-2 bg-white/10 hover:bg-white/20 rounded-md border border-white/15 transition-all text-white/90 hover:text-white"
            title="Refresh database collections"
          >
            <RefreshCw className={cn("w-4 h-4", loading ? "animate-spin" : "")} />
          </button>
        </div>
      </header>

      {loading && !stats ? (
        <div className="flex-1 flex flex-col items-center justify-center space-y-4 bg-slate-50">
          <RefreshCw className="w-10 h-10 text-[#215893] animate-spin" />
          <p className="text-[#215893] font-bold uppercase text-xs tracking-wider">Synchronizing Admin Collections...</p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Side Tabs bar (Mirrors Main Sidebar design: w-[100px], yellow border, blue bg) */}
          <nav className="w-[100px] bg-[#215893] border-r-[6.06px] border-[#ffd133] py-4 flex flex-col justify-start space-y-4 shrink-0 select-none text-white">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={cn(
                "w-full flex flex-col items-center justify-center gap-1.5 py-2 px-1 font-bold transition-all group relative border-none bg-transparent cursor-pointer",
                activeTab === 'dashboard' ? "text-white font-black" : "text-white/70 hover:text-white"
              )}
            >
              <BarChart strokeWidth={1.75} className={cn("w-5 h-5 transition-colors", activeTab === 'dashboard' ? "text-[#ffd133]" : "text-white/70 group-hover:text-[#ffd133]")} />
              <span className="text-center text-[9px] leading-tight mt-1">Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('users')}
              className={cn(
                "w-full flex flex-col items-center justify-center gap-1.5 py-2 px-1 font-bold transition-all group relative border-none bg-transparent cursor-pointer",
                activeTab === 'users' ? "text-white font-black" : "text-white/70 hover:text-white"
              )}
            >
              <Users strokeWidth={1.75} className={cn("w-5 h-5 transition-colors", activeTab === 'users' ? "text-[#ffd133]" : "text-white/70 group-hover:text-[#ffd133]")} />
              <span className="text-center text-[9px] leading-tight mt-1">Directory</span>
            </button>

            <button
              onClick={() => setActiveTab('pending')}
              className={cn(
                "w-full flex flex-col items-center justify-center gap-1.5 py-2 px-1 font-bold transition-all group relative border-none bg-transparent cursor-pointer",
                activeTab === 'pending' ? "text-white font-black" : "text-white/70 hover:text-white"
              )}
            >
              <div className="relative">
                <Clock strokeWidth={1.75} className={cn("w-5 h-5 transition-colors", activeTab === 'pending' ? "text-[#ffd133]" : "text-white/70 group-hover:text-[#ffd133]")} />
                {pendingRequests.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[7px] font-black w-3.5 h-3.5 rounded-full flex items-center justify-center border border-[#215893]">
                    {pendingRequests.length}
                  </span>
                )}
              </div>
              <span className="text-center text-[9px] leading-tight mt-1">Pending</span>
            </button>
          </nav>

          {/* Core Content Area */}
          <main className="flex-1 p-6 overflow-y-auto bg-slate-50 text-slate-800">
            {error && (
              <div className="bg-rose-50 border border-rose-100 text-rose-600 p-4 rounded-md text-xs font-semibold flex items-center gap-3 mb-6">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* TAB 1: STATISTICS DASHBOARD */}
            {activeTab === 'dashboard' && stats && (
              <div className="space-y-8 animate-in fade-in duration-200">
                <div className="text-left space-y-1">
                  <h2 className="text-base font-black text-[#215893] uppercase tracking-wider">Subscription Overview</h2>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-wide">Live aggregation of licenses, billing summaries, and user volumes.</p>
                </div>

                {/* Dashboard Stats grid (Mirrors Dashboard Box design: rounded-md) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-left">
                  <StatItem label="Total Registered Users" value={stats.totalUsers} color="border-l-4 border-l-blue-500" desc="Google logins recorded" />
                  <StatItem label="Active License Holds" value={stats.activeLicenses} color="border-l-4 border-l-emerald-500" desc="Unlocked premium spaces" />
                  <StatItem label="Expired Licenses" value={stats.expiredLicenses} color="border-l-4 border-l-rose-500" desc="Requires subscription renewal" />
                  <StatItem label="Pending Reviews" value={stats.pendingPayments} color="border-l-4 border-l-amber-500" desc="Awaiting approval queue" />
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-left">
                  <StatItem label="Lifetime Subscriptions" value={stats.lifetimeCustomers} color="border-l-4 border-l-purple-500" desc="Standard Lifetime license" />
                  <StatItem label="Yearly Subscriptions" value={stats.yearlyCustomers} color="border-l-4 border-l-sky-500" desc="Standard Yearly license" />
                  <StatItem label="Monthly Collected Revenue" value={`₹${stats.monthlyRevenue}`} color="border-l-4 border-l-teal-500" desc="This calendar month" />
                  <StatItem label="Total System Revenue" value={`₹${stats.totalRevenue}`} color="border-l-4 border-l-[#215893]" desc="Accumulated collections" />
                </div>
              </div>
            )}

            {/* TAB 2: USER DIRECTORY REGISTRY */}
            {activeTab === 'users' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-left space-y-1">
                    <h2 className="text-base font-black text-[#215893] uppercase tracking-wider">Registered Users Directory</h2>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-wide">Registry of all workspace profiles, license keys, and transactional logs.</p>
                  </div>

                  {/* Search and Filters */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input 
                        type="text"
                        placeholder="Search name, email, key, UTR..."
                        className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-md text-xs font-bold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#215893] transition-all w-60 shadow-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                    <select
                      className="px-3 py-2 bg-white border border-slate-200 rounded-md text-xs font-bold text-slate-600 outline-none focus:border-[#215893] shadow-sm"
                      value={licenseFilter}
                      onChange={(e) => setLicenseFilter(e.target.value as any)}
                    >
                      <option value="All">All Licenses</option>
                      <option value="Active">Active Only</option>
                      <option value="Expired">Expired Only</option>
                      <option value="Awaiting Approval">Awaiting Approval</option>
                      <option value="Unlicensed">Unlicensed Only</option>
                      <option value="Rejected">Rejected Only</option>
                    </select>
                  </div>
                </div>

                {/* Users Table (rounded-md with thin borders) */}
                <div className="bg-white rounded-md border border-slate-200 overflow-hidden text-left shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-semibold text-slate-700">
                      <thead className="bg-slate-50 text-[10px] text-slate-400 uppercase tracking-wider border-b border-slate-200">
                        <tr className="divide-x divide-slate-100">
                          <th className="px-5 py-4">User Identity</th>
                          <th className="px-5 py-4">Subscription Plan</th>
                          <th className="px-5 py-4">License Status</th>
                          <th className="px-5 py-4">License Key Details</th>
                          <th className="px-5 py-4">Filing dates</th>
                          <th className="px-5 py-4">Verify data</th>
                          <th className="px-5 py-4 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredUsers.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                              No users match the search queries.
                            </td>
                          </tr>
                        ) : (
                          filteredUsers.map((user) => (
                            <tr key={user.uid} className="hover:bg-slate-50/50 transition-all divide-x divide-slate-100">
                              {/* Identity */}
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-100 flex-shrink-0 border border-slate-250">
                                    <img 
                                      src={user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${user.name}`} 
                                      alt={user.name} 
                                      className="w-full h-full object-cover" 
                                    />
                                  </div>
                                  <div>
                                    <h4 className="font-extrabold text-slate-800">{user.name}</h4>
                                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">{user.email}</p>
                                  </div>
                                </div>
                              </td>

                              {/* Subscription Plan */}
                              <td className="px-5 py-4 font-mono text-[10px] uppercase text-slate-600">
                                {user.planId ? (
                                  <span className="font-black text-[#215893]">
                                    {user.planId === 'lifetime' ? 'Lifetime Plan' : 'Yearly Plan'}
                                  </span>
                                ) : (
                                  'Unsubscribed'
                                )}
                              </td>

                              {/* License Status */}
                              <td className="px-5 py-4">
                                <span className={cn(
                                  "px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-widest border",
                                  user.licenseStatus === 'Active' ? "bg-emerald-50 border-emerald-250 text-emerald-700" :
                                  user.licenseStatus === 'Expired' ? "bg-rose-50 border-rose-250 text-rose-600" :
                                  user.licenseStatus === 'Awaiting Approval' ? "bg-amber-50 border-amber-250 text-amber-650 animate-pulse" :
                                  "bg-slate-50 border-slate-200 text-slate-500"
                                )}>
                                  {user.licenseStatus}
                                </span>
                              </td>

                              {/* License Key */}
                              <td className="px-5 py-4 font-mono text-[11px] text-slate-600">
                                {user.licenseKey ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold tracking-wider text-slate-800 select-all">{user.licenseKey}</span>
                                    <button 
                                      onClick={() => navigator.clipboard.writeText(user.licenseKey!)}
                                      className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition-all cursor-pointer border-none bg-transparent"
                                      title="Copy Key"
                                    >
                                      <Copy className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  '-'
                                )}
                              </td>

                              {/* Dates */}
                              <td className="px-5 py-4 text-[10px] text-slate-500 font-mono space-y-1">
                                <div><span className="text-slate-400 uppercase font-extrabold text-[9px]">Reg:</span> {user.registrationDate ? new Date(user.registrationDate).toLocaleDateString('en-GB') : '-'}</div>
                                {user.expiryDate && (
                                  <div>
                                    <span className="text-slate-400 uppercase font-extrabold text-[9px]">Exp:</span> {new Date(user.expiryDate).toLocaleDateString('en-GB')}
                                  </div>
                                )}
                              </td>

                              {/* Verification Data */}
                              <td className="px-5 py-4 font-mono text-[10px] text-slate-500 space-y-1">
                                {user.utrNumber && (
                                  <div>
                                    <span className="text-slate-400 uppercase font-extrabold text-[9px]">UTR:</span> {user.utrNumber}
                                  </div>
                                )}
                                {user.screenshotUrl && (
                                  <a 
                                    href={user.screenshotUrl} 
                                    target="_blank" 
                                    rel="noreferrer"
                                    className="text-blue-600 hover:underline flex items-center gap-1 mt-1 font-bold text-[9px]"
                                  >
                                    <Image className="w-3.5 h-3.5" /> Screenshot <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </td>

                              {/* Actions */}
                              <td className="px-5 py-4 text-center">
                                <button
                                  onClick={() => handleDeleteUser(user.uid, user.name)}
                                  disabled={actionProcessing}
                                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 hover:text-rose-700 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1 mx-auto cursor-pointer disabled:opacity-50"
                                  title="Delete User and Revoke License"
                                >
                                  <X className="w-3.5 h-3.5" /> Delete
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: PENDING APPROVAL QUEUE */}
            {activeTab === 'pending' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="text-left space-y-1">
                  <h2 className="text-base font-black text-[#215893] uppercase tracking-wider">Pending Verification Reviews</h2>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-wide">Verify the transaction UTR number against your business bank account before approving licenses.</p>
                </div>

                {pendingRequests.length === 0 ? (
                  <div className="p-12 text-center bg-white rounded-md border border-slate-200 text-slate-400 shadow-sm">
                    <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <h3 className="font-extrabold text-slate-700">No pending approvals</h3>
                    <p className="text-xs mt-1 text-slate-400 leading-normal">All submitted license key requests have been successfully processed.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 text-left">
                    {pendingRequests.map((req) => (
                      <div 
                        key={req.id} 
                        className="bg-white border border-slate-200 rounded-md p-6 flex flex-col lg:flex-row gap-6 justify-between shadow-sm hover:shadow-md transition-all"
                      >
                        {/* Left Info Column */}
                        <div className="flex-1 space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 border border-slate-200">
                              {req.name[0]}
                            </div>
                            <div>
                              <h4 className="font-black text-slate-800 text-sm leading-tight">{req.name}</h4>
                              <p className="text-xs text-slate-400 font-mono mt-1">{req.email} &bull; UID: {req.userUid}</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-xs font-semibold">
                            <div>
                              <span className="text-slate-400 block uppercase text-[9px] tracking-wider mb-1 font-extrabold">Purchased Plan</span>
                              <span className="text-[#215893] font-black text-sm uppercase">{req.planId}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block uppercase text-[9px] tracking-wider mb-1 font-extrabold">Amount Submitted</span>
                              <span className="text-emerald-600 font-black text-sm">₹{req.amount}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block uppercase text-[9px] tracking-wider mb-1 font-extrabold">Submitted Date</span>
                              <span className="text-slate-500 font-mono">{new Date(req.submittedTime).toLocaleString()}</span>
                            </div>
                          </div>

                          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md flex flex-col gap-2">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">UTR / Transaction ID:</span>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black font-mono text-slate-800 select-all tracking-wider">{req.utrNumber}</span>
                              <button 
                                onClick={() => navigator.clipboard.writeText(req.utrNumber)}
                                className="p-1 hover:bg-slate-200 rounded text-slate-400 hover:text-slate-700 transition-all border-none bg-transparent cursor-pointer"
                                title="Copy UTR"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Right Screenshot Preview & Actions Column */}
                        <div className="w-full lg:w-80 flex flex-col justify-between gap-4">
                          {req.screenshotUrl ? (
                            <div className="bg-slate-100 border border-slate-250 rounded-md p-3 flex flex-col items-center justify-center text-slate-450 h-32 relative overflow-hidden group select-none shadow-inner">
                              <img src={req.screenshotUrl} alt="Payment Receipt" className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-105 transition-transform" />
                              <a 
                                href={req.screenshotUrl} 
                                target="_blank" 
                                rel="noreferrer" 
                                className="relative z-10 px-4 py-2 bg-slate-900/90 text-[10px] font-black uppercase text-white tracking-widest rounded-md flex items-center gap-1.5 backdrop-blur shadow cursor-pointer border-none"
                              >
                                View Screenshot <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          ) : (
                            <div className="bg-slate-50 border border-slate-200 rounded-md flex flex-col items-center justify-center text-slate-400 h-32">
                              <Image className="w-7 h-7 stroke-1" />
                              <span className="text-[9px] font-black uppercase tracking-wider mt-2">No Screenshot Receipt Uploaded</span>
                            </div>
                          )}

                          {/* Approval and Rejection Buttons */}
                          {rejectReasonId === req.id ? (
                            <form onSubmit={handleRejectSubmit} className="space-y-2">
                              <input 
                                type="text"
                                placeholder="Enter rejection reason..."
                                className="w-full p-2.5 bg-white border border-slate-250 rounded-md text-xs text-slate-800 outline-none focus:border-rose-500 font-semibold"
                                value={rejectionReasonText}
                                onChange={(e) => setRejectionReasonText(e.target.value)}
                                required
                              />
                              <div className="flex gap-2">
                                <button 
                                  type="button" 
                                  onClick={() => setRejectReasonId(null)}
                                  className="flex-1 py-2 bg-slate-100 text-xs font-bold text-slate-500 hover:bg-slate-200 rounded-md uppercase transition-all cursor-pointer border-none"
                                >
                                  Cancel
                                </button>
                                <button 
                                  type="submit" 
                                  className="flex-1 py-2 bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 rounded-md uppercase transition-all cursor-pointer border-none"
                                >
                                  Decline
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="flex gap-3">
                              <button
                                onClick={() => handleRejectClick(req.id)}
                                disabled={actionProcessing}
                                className="flex-1 py-3 border border-rose-200 bg-rose-50 text-rose-650 hover:bg-rose-100 hover:text-rose-800 rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <X className="w-4 h-4" />
                                Decline Request
                              </button>
                              <button
                                onClick={() => handleApprove(req.id)}
                                disabled={actionProcessing}
                                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 border-none text-white rounded-md text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/10 cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-4 h-4" />
                                Approve License
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  );
}

/* Helper Stats Card Subcomponent (Mirrors Dashboard Box design: rounded-md) */
interface StatItemProps {
  label: string;
  value: number | string;
  color: string;
  desc?: string;
}

function StatItem({ label, value, color, desc }: StatItemProps) {
  return (
    <div className={cn(
      "bg-white p-5 rounded-md border border-slate-200 shadow-sm flex flex-col justify-between min-h-[120px] transition-all hover:shadow-md text-left",
      color
    )}>
      <div className="space-y-1">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">{label}</span>
        <h3 className="text-2xl font-black text-slate-800 tracking-tight mt-1">{value}</h3>
      </div>
      {desc && (
        <span className="text-[9px] font-bold text-slate-400 uppercase font-mono tracking-wider mt-2 block">{desc}</span>
      )}
    </div>
  );
}
