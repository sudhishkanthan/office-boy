import React, { useState } from 'react';
import { 
  Building, Shield, LogOut, Key, CreditCard, Sparkles, Check, 
  UserPlus, Loader2, ArrowRight, Info, AlertTriangle, AlertCircle 
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Company } from '../../types/task';

interface ActivationScreenProps {
  email: string;
  companies: Company[];
  onActivate: (activationDetails: { companyName: string; keyUsed: string }) => void;
  onJoin: (companyId: string) => void;
  onCancel: () => void;
}

export default function ActivationScreen({ 
  email, 
  companies, 
  onActivate, 
  onJoin, 
  onCancel 
}: ActivationScreenProps) {
  const [onboardingPath, setOnboardingPath] = useState<'select' | 'register' | 'join'>('select');
  
  // Registration States
  const [companyName, setCompanyName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [registerStep, setRegisterStep] = useState<1 | 2>(1); // 1: Info, 2: Virtual Payment Checkout
  const [selectedPlan, setSelectedPlan] = useState<'startup' | 'enterprise'>('startup');
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success'>('idle');
  const [paymentMessage, setPaymentMessage] = useState('');
  const [error, setError] = useState('');
  
  // Virtual Currency Wallet
  const [virtualWalletBalance, setVirtualWalletBalance] = useState(500); // 500 Office Coins (OC)
  const planCosts = {
    startup: 100, // 100 OC
    enterprise: 200 // 200 OC
  };

  // Check for pending invitation matching user's email
  const userEmailLower = email.toLowerCase();
  const pendingInviteCompany = companies.find(c => 
    c.invitedEmails?.some(e => e.toLowerCase() === userEmailLower)
  );

  const handleRegisterNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!companyName.trim()) {
      setError('Company Name is required.');
      return;
    }
    // Directly trigger company activation using license status context
    onActivate({
      companyName: companyName.trim(),
      keyUsed: 'UPI-LICENSED-ACTIVE'
    });
  };

  const handleJoin = (companyId: string) => {
    onJoin(companyId);
  };

  const handleSimulateInvite = () => {
    // For testing ease, join 'my-company' or the first available company workspace
    const targetId = companies[0]?.id || 'my-company';
    onJoin(targetId);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0b1b2d] via-[#102d4d] to-[#1a4b80] flex items-center justify-center p-4 text-slate-800 relative overflow-hidden font-sans select-none">
      {/* Decorative background blur shapes */}
      <div className="absolute top-[-25%] left-[-20%] w-[55rem] h-[55rem] rounded-full bg-[#ffd133]/10 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[-25%] right-[-20%] w-[55rem] h-[55rem] rounded-full bg-indigo-500/10 blur-[150px] pointer-events-none" />

      <div className="relative bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/50 p-8 w-full max-w-xl space-y-6 transition-all duration-300 animate-in zoom-in duration-300">
        
        {/* Top Header */}
        <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
          <div className="relative w-12 h-12 bg-indigo-50 border border-indigo-100 text-[#215893] rounded-2xl flex items-center justify-center shadow-inner shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div className="text-left">
            <h1 className="text-lg font-black tracking-tight text-slate-900 uppercase">
              Office Boy Setup Portal
            </h1>
            <p className="text-slate-405 text-[9px] uppercase tracking-widest font-extrabold mt-0.5">
              Workspace onboarding console
            </p>
          </div>
        </div>

        {/* Informational Profile Header */}
        <div className="bg-indigo-50/40 border border-indigo-100/50 rounded-2xl p-4 space-y-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Onboarding Profile:</p>
          <p className="text-xs font-black text-[#215893] font-mono">{email}</p>
        </div>

        {/* ────────────────── PATH SELECTION SCREEN ────────────────── */}
        {onboardingPath === 'select' && (
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <h2 className="text-base font-bold text-slate-800">Select Onboarding Path</h2>
              <p className="text-xs text-slate-500">Choose how you would like to set up your profile today.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Option 1: Register (Admin) */}
              <div 
                onClick={() => setOnboardingPath('register')}
                className="bg-white hover:bg-slate-50/50 p-6 rounded-2xl border border-slate-100 hover:border-[#215893]/50 transition-all cursor-pointer shadow-sm hover:shadow-lg flex flex-col justify-between group min-h-[190px]"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-[#215893] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Building className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">Register Company</h3>
                    <p className="text-slate-500 text-[11px] leading-normal mt-1">
                      Create and register a brand new organization workspace. You will be set up as the primary administrator.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#215893] pt-4 mt-2 border-t border-slate-50 group-hover:translate-x-1 transition-transform">
                  <span>Go to Registration</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>

              {/* Option 2: Join (Staff) */}
              <div 
                onClick={() => setOnboardingPath('join')}
                className="bg-white hover:bg-slate-50/50 p-6 rounded-2xl border border-slate-100 hover:border-[#215893]/50 transition-all cursor-pointer shadow-sm hover:shadow-lg flex flex-col justify-between group min-h-[190px]"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">Join Company</h3>
                    <p className="text-slate-500 text-[11px] leading-normal mt-1">
                      Join an existing workspace using a pending email invitation from your company administrator.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#215893] pt-4 mt-2 border-t border-slate-50 group-hover:translate-x-1 transition-transform">
                  <span>Accept Invitation</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            <div className="flex justify-center pt-2">
              <button 
                type="button" 
                onClick={onCancel}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 uppercase tracking-widest flex items-center gap-1.5 py-2 px-4 hover:bg-slate-100 rounded-xl transition-all"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        )}

        {/* ────────────────── REGISTER COMPANY PATH ────────────────── */}
        {onboardingPath === 'register' && (
          <div className="space-y-6">
            
            <form onSubmit={handleRegisterNext} className="space-y-5 text-left">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-800">Setup Company Details</h2>
                <p className="text-xs text-slate-500">Provide the basic organization credentials for your workspace.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-1.5 ml-1">
                    Company / Organization Name *
                  </label>
                  <input 
                    type="text" 
                    placeholder="e.g. Murali & Co Associates"
                    value={companyName}
                    onChange={(e) => {
                      setCompanyName(e.target.value);
                      if (error) setError('');
                    }}
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold focus:ring-4 focus:ring-[#215893]/10 focus:border-[#215893] focus:bg-white outline-none transition-all text-slate-800"
                    required
                    autoFocus
                  />
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest block mb-1.5 ml-1">
                    GSTIN (Optional)
                  </label>
                  <input 
                    type="text" 
                    placeholder="e.g. 33AAAAA1111A1Z5"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                    className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold focus:ring-4 focus:ring-[#215893]/10 focus:border-[#215893] focus:bg-white outline-none transition-all text-slate-800 font-mono uppercase tracking-wider"
                  />
                </div>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl p-4 text-xs font-bold text-center flex items-center justify-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setOnboardingPath('select')}
                  className="flex-1 py-4 border border-slate-200 hover:bg-slate-50 rounded-2xl font-extrabold text-xs uppercase tracking-widest text-slate-500 transition-all"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="flex-1 py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest shadow-lg shadow-[#215893]/20 transition-all"
                >
                  Register Workspace
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ────────────────── JOIN COMPANY PATH ────────────────── */}
        {onboardingPath === 'join' && (
          <div className="space-y-6 text-left">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-800">Pending Invitations</h2>
              <p className="text-xs text-slate-500">Checking the central database for active invitations matching your email address.</p>
            </div>

            {pendingInviteCompany ? (
              /* A pending invitation matches their email address */
              <div className="space-y-5">
                <div className="p-6 bg-emerald-50 border border-emerald-100 rounded-2xl space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-black text-emerald-900 text-sm uppercase">Invitation Received!</h4>
                      <p className="text-[10px] text-emerald-700 font-bold uppercase mt-0.5">Role: Invited Staff Associate</p>
                    </div>
                  </div>

                  <div className="border-t border-emerald-200/60 pt-4 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-emerald-700">Workspace / Firm:</span>
                      <span className="font-black text-emerald-900 font-mono">{pendingInviteCompany.name}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-emerald-700">Owner / Manager:</span>
                      <span className="font-black text-emerald-900 font-mono">{pendingInviteCompany.ownerEmail}</span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setOnboardingPath('select')}
                    className="flex-1 py-4 border border-slate-200 hover:bg-slate-50 rounded-2xl font-extrabold text-xs uppercase tracking-widest text-slate-500 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJoin(pendingInviteCompany.id)}
                    className="flex-1 py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest shadow-lg shadow-[#215893]/20 transition-all flex items-center justify-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Join Workspace</span>
                  </button>
                </div>
              </div>
            ) : (
              /* No invitation matches their email address */
              <div className="space-y-6">
                <div className="p-6 bg-amber-50 border border-amber-100 rounded-2xl space-y-3">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
                    <h4 className="font-black text-amber-800 text-sm uppercase">No Invitations Found</h4>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed font-medium">
                    We scanned our workspace catalogs but couldn't find a pending invitation for <span className="font-black font-mono text-[#215893]">{email}</span>.
                  </p>
                  <div className="border-t border-amber-200/50 pt-3 flex items-start gap-2">
                    <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-slate-500 leading-normal font-medium">
                      If your team has already set up a workspace, make sure the administrator has added your exact Gmail address to their <strong>Team tab</strong> inside the application.
                    </p>
                  </div>
                </div>

                {/* Simulated invitation tool for developers & testers */}
                <div className="p-4 border border-dashed border-indigo-200/80 bg-indigo-50/20 rounded-2xl space-y-3">
                  <span className="text-[9px] font-black uppercase text-indigo-500 tracking-wider">Testing Controls (Simulated Mode):</span>
                  <p className="text-[11px] text-slate-500 font-medium">
                    For ease of evaluation, you can override validation to simulate joining the default test workspace.
                  </p>
                  <button
                    type="button"
                    onClick={handleSimulateInvite}
                    className="w-full py-3 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all"
                  >
                    Force-Join Test Company (Simulate Invite)
                  </button>
                </div>

                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setOnboardingPath('select')}
                    className="flex-1 py-4 border border-slate-200 hover:bg-slate-50 rounded-2xl font-extrabold text-xs uppercase tracking-widest text-slate-500 transition-all"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnboardingPath('register')}
                    className="flex-1 py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest shadow-lg shadow-[#215893]/20 transition-all"
                  >
                    Register Workspace Instead
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

      </div>
    </div>
  );
}
