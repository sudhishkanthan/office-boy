import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Mail, User, Check, Trash2, ArrowRight, ShieldCheck, Smartphone, KeyRound, RefreshCw, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';
import { verifyAndConsumePairing } from '../../lib/pairingService';

interface GoogleSignInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectUser: (profile: { email: string; name: string; pairedCompanyId?: string; company?: any }) => void;
  existingUsers?: Array<{ email?: string; name: string; role: string }>;
  companies?: Array<{ name: string; ownerEmail?: string; invitedEmails?: string[] }>;
}

interface SavedAccount {
  email: string;
  name: string;
  source: 'device' | 'company' | 'staff';
  label?: string;
}

const STORAGE_KEY = 'ob-recent-google-accounts';
const LAST_PAIRED_EMAIL_KEY = 'ob-last-paired-desktop-email';

export default function GoogleSignInModal({
  isOpen,
  onClose,
  onSelectUser,
  existingUsers = [],
  companies = []
}: GoogleSignInModalProps) {
  // Default to OTP pairing mode for seamless mobile connect without Google webview redirect issues
  const [activeTab, setActiveTab] = useState<'otp' | 'list' | 'custom'>('otp');
  
  // OTP Pairing Form State
  const [pairingEmail, setPairingEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);
  
  // Direct / Manual Form State
  const [customEmail, setCustomEmail] = useState('');
  const [customName, setCustomName] = useState('');
  
  const [error, setError] = useState('');
  const [savedDeviceAccounts, setSavedDeviceAccounts] = useState<Array<{ email: string; name: string }>>([]);

  const otpInputsRef = useRef<Array<HTMLInputElement | null>>([]);

  // Load saved device accounts and last paired email on open
  useEffect(() => {
    if (isOpen) {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setSavedDeviceAccounts(parsed);
          }
        }
        const lastEmail = localStorage.getItem(LAST_PAIRED_EMAIL_KEY) || (companies[0]?.ownerEmail) || '';
        if (lastEmail) {
          setPairingEmail(lastEmail);
        }
      } catch (e) {
        console.error('Failed to load recent google accounts', e);
      }
      setOtpDigits(['', '', '', '']);
      setError('');
    }
  }, [isOpen, companies]);

  if (!isOpen) return null;

  // Build list of all recognized accounts
  const combinedAccounts: SavedAccount[] = [];

  // 1. Device saved accounts (highest priority for fast 1-tap re-login)
  savedDeviceAccounts.forEach(acc => {
    if (acc.email && !combinedAccounts.some(c => c.email.toLowerCase() === acc.email.toLowerCase())) {
      combinedAccounts.push({
        email: acc.email,
        name: acc.name || acc.email.split('@')[0],
        source: 'device',
        label: 'This Device'
      });
    }
  });

  // 2. Company owners / admins
  companies.forEach(comp => {
    if (comp.ownerEmail && !combinedAccounts.some(c => c.email.toLowerCase() === comp.ownerEmail!.toLowerCase())) {
      combinedAccounts.push({
        email: comp.ownerEmail,
        name: `${comp.name}`,
        source: 'company',
        label: 'Admin'
      });
    }
  });

  // 3. Registered staff
  existingUsers.forEach(u => {
    if (u.email && !combinedAccounts.some(c => c.email.toLowerCase() === u.email!.toLowerCase())) {
      combinedAccounts.push({
        email: u.email,
        name: u.name,
        source: 'staff',
        label: u.role || 'Staff'
      });
    }
  });

  // Fallback if empty
  if (combinedAccounts.length === 0) {
    combinedAccounts.push({
      email: 'admin@officeboy.com',
      name: 'Office Boy Admin',
      source: 'company',
      label: 'Admin'
    });
  }

  const saveAccountToDevice = (acc: { email: string; name: string }) => {
    try {
      const cleanEmail = acc.email.trim().toLowerCase();
      const cleanName = acc.name.trim() || cleanEmail.split('@')[0];
      const updated = [
        { email: cleanEmail, name: cleanName },
        ...savedDeviceAccounts.filter(a => a.email.toLowerCase() !== cleanEmail)
      ].slice(0, 5);
      setSavedDeviceAccounts(updated);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      localStorage.setItem(LAST_PAIRED_EMAIL_KEY, cleanEmail);
    } catch (e) {
      console.error('Failed to save recent account', e);
    }
  };

  const handleSelectAccount = (acc: { email: string; name: string }) => {
    saveAccountToDevice(acc);
    onSelectUser({
      email: acc.email.trim().toLowerCase(),
      name: acc.name.trim() || acc.email.split('@')[0]
    });
  };

  const handleRemoveDeviceAccount = (e: React.MouseEvent, email: string) => {
    e.stopPropagation();
    try {
      const updated = savedDeviceAccounts.filter(a => a.email.toLowerCase() !== email.toLowerCase());
      setSavedDeviceAccounts(updated);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to remove account', err);
    }
  };

  // ── OTP Digit Input Handlers ──
  const handleOtpDigitChange = (index: number, value: string) => {
    const char = value.slice(-1); // take last character typed
    const nextDigits = [...otpDigits];
    nextDigits[index] = char;
    setOtpDigits(nextDigits);
    setError('');

    // If a digit was entered, auto-focus next input
    if (char && index < 3) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').trim().replace(/[^0-9]/g, '');
    if (pasted.length >= 4) {
      setOtpDigits([pasted[0], pasted[1], pasted[2], pasted[3]]);
      otpInputsRef.current[3]?.focus();
    }
  };

  // ── Submit OTP Pairing ──
  const handlePairingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = pairingEmail.trim().toLowerCase();
    const fullOtp = otpDigits.join('');

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter the email address synced with the desktop software.');
      return;
    }

    if (fullOtp.length !== 4) {
      setError('Please enter the full 4-digit code shown on the desktop software.');
      return;
    }

    setIsVerifying(true);
    try {
      const result = await verifyAndConsumePairing(cleanEmail, fullOtp, companies);
      if (!result.success) {
        setError(result.error || 'Invalid or expired 4-digit OTP. Please check your desktop screen.');
        setIsVerifying(false);
        return;
      }

      // Successful pairing!
      const userProfile = {
        email: cleanEmail,
        name: result.userName || cleanEmail.split('@')[0],
        pairedCompanyId: result.companyId
      };
      saveAccountToDevice(userProfile);
      onSelectUser(userProfile);
    } catch (err: any) {
      console.error('Pairing error:', err);
      setError(err.message || 'Failed to verify pairing code. Please try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  // ── Submit Custom Account Entry ──
  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = customEmail.trim().toLowerCase();
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      setError('Please enter a valid Google or company email address');
      return;
    }

    const derivedName = customName.trim() || cleanEmail
      .split('@')[0]
      .split(/[._-]/)
      .filter(Boolean)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ') || cleanEmail;

    handleSelectAccount({
      email: cleanEmail,
      name: derivedName
    });

    setCustomEmail('');
    setCustomName('');
    setActiveTab('otp');
  };

  const handleAppendDomain = (domain: string, isPairing = true) => {
    if (isPairing) {
      const prefix = pairingEmail.split('@')[0].trim();
      setPairingEmail(prefix ? `${prefix}${domain}` : domain);
    } else {
      const prefix = customEmail.split('@')[0].trim();
      setCustomEmail(prefix ? `${prefix}${domain}` : domain);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col max-h-[94vh] animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="pt-6 pb-3.5 px-6 flex flex-col items-center border-b border-slate-100 relative bg-gradient-to-b from-slate-50 to-white">
          <button 
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-650 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          
          {/* Logo Badge */}
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#215893] to-sky-600 text-[#ffd133] shadow-md shadow-[#215893]/20 flex items-center justify-center mb-2.5">
            <Smartphone className="w-6 h-6 text-white" />
          </div>
          
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Connect Office Boy Runner</h2>
          <p className="text-slate-500 text-xs mt-0.5 font-medium">Sync with your desktop accounting workspace</p>

          {/* 3-Tab Pill Switcher */}
          <div className="flex w-full bg-slate-100 p-1 rounded-2xl mt-4 border border-slate-200/60">
            <button
              type="button"
              onClick={() => setActiveTab('otp')}
              className={cn(
                "flex-1 py-2 text-xs font-black rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer",
                activeTab === 'otp'
                  ? "bg-[#215893] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <KeyRound className="w-3.5 h-3.5 text-[#ffd133]" />
              <span>Desktop OTP</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={cn(
                "flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer",
                activeTab === 'list'
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <span>Saved ({combinedAccounts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('custom')}
              className={cn(
                "flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer",
                activeTab === 'custom'
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>Manual</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          
          {/* ═════════ TAB 1: 4-DIGIT DYNAMIC OTP PAIRING (PRIMARY) ═════════ */}
          {activeTab === 'otp' && (
            <form onSubmit={handlePairingSubmit} className="space-y-4 pt-1">
              <div className="bg-sky-50 border border-sky-200/90 rounded-2xl p-3.5 flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#215893] shrink-0 mt-0.5" />
                <div className="text-[11px] text-sky-950 leading-relaxed">
                  <span className="font-bold text-[#215893] block">60-Second Instant Desktop Pair</span>
                  Open your Desktop software and click <strong>"📱 Mobile Pair"</strong> in the header to view the live 4-digit code.
                </div>
              </div>

              {/* Step 1: Synced Email */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider block ml-1">
                  1. Desktop Synced Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    placeholder="e.g. rmk.srs.associates@gmail.com"
                    value={pairingEmail}
                    onChange={(e) => setPairingEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-[#215893] focus:bg-white text-slate-900 font-semibold font-mono transition-all"
                    required
                  />
                </div>

                {/* Quick Domain Suggestion Chips */}
                <div className="flex items-center gap-1.5 mt-1.5 ml-1">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Quick:</span>
                  <button
                    type="button"
                    onClick={() => handleAppendDomain('@gmail.com', true)}
                    className="px-2 py-0.5 text-[10px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                  >
                    @gmail.com
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAppendDomain('@googlemail.com', true)}
                    className="px-2 py-0.5 text-[10px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                  >
                    @googlemail.com
                  </button>
                </div>
              </div>

              {/* Step 2: 4-Digit OTP Inputs */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between ml-1">
                  <label className="text-[11px] font-extrabold text-slate-600 uppercase tracking-wider">
                    2. Enter 4-Digit OTP from Desktop
                  </label>
                  <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" style={{ animationDuration: '4s' }} />
                    <span>60s window</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2.5 sm:gap-3 py-1">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => { otpInputsRef.current[idx] = el; }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className="w-14 h-16 sm:w-16 sm:h-18 rounded-2xl bg-slate-50 border-2 border-slate-200 text-center text-3xl font-black font-mono text-[#215893] outline-none focus:border-[#215893] focus:bg-white focus:shadow-md focus:shadow-[#215893]/15 transition-all"
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-semibold flex items-start gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                  <span className="leading-snug">{error}</span>
                </div>
              )}

              {/* Connect Button */}
              <button
                type="submit"
                disabled={isVerifying || otpDigits.join('').length !== 4 || !pairingEmail}
                className={cn(
                  "w-full py-4 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer",
                  isVerifying || otpDigits.join('').length !== 4 || !pairingEmail
                    ? "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none"
                    : "bg-[#215893] hover:bg-[#1a4675] active:scale-[0.98] text-white shadow-[#215893]/25"
                )}
              >
                {isVerifying ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#ffd133]" />
                    <span>Verifying Code & Syncing Firm...</span>
                  </>
                ) : (
                  <>
                    <span>Connect & Sync Workspace</span>
                    <ArrowRight className="w-4 h-4 text-[#ffd133]" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ═════════ TAB 2: SAVED ACCOUNTS LIST ═════════ */}
          {activeTab === 'list' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1 mb-1">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Select previously used account
                </span>
                <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> 1-Tap Login
                </span>
              </div>

              {combinedAccounts.map((account) => {
                const isDeviceSaved = savedDeviceAccounts.some(d => d.email.toLowerCase() === account.email.toLowerCase());
                return (
                  <div
                    key={account.email}
                    onClick={() => handleSelectAccount(account)}
                    className="w-full flex items-center justify-between p-3.5 bg-slate-50/80 hover:bg-sky-50/50 border border-slate-200/70 hover:border-sky-300 rounded-2xl transition-all text-left cursor-pointer group shadow-sm active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#215893] to-sky-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm shadow-[#215893]/20">
                        {account.name.charAt(0).toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="font-bold text-slate-900 text-sm truncate group-hover:text-[#215893] transition-colors">
                            {account.name}
                          </h4>
                          {account.label && (
                            <span className={cn(
                              "text-[9px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider",
                              account.source === 'device' ? "bg-amber-100 text-amber-800 border border-amber-200" :
                              account.source === 'company' ? "bg-[#215893]/10 text-[#215893] border border-[#215893]/20" :
                              "bg-slate-200 text-slate-700"
                            )}>
                              {account.label}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 font-mono truncate mt-0.5">
                          {account.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {isDeviceSaved && (
                        <button
                          type="button"
                          onClick={(e) => handleRemoveDeviceAccount(e, account.email)}
                          title="Remove from this device"
                          className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div className="w-7 h-7 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 group-hover:border-[#215893] group-hover:bg-[#215893] group-hover:text-white transition-all shadow-xs">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => setActiveTab('otp')}
                className="w-full flex items-center justify-center gap-2 p-3.5 bg-white hover:bg-slate-50 border-2 border-dashed border-slate-200 hover:border-slate-300 rounded-2xl transition-all text-slate-600 font-bold text-xs uppercase tracking-wider mt-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#215893]" />
                <span>Pair with Desktop OTP instead</span>
              </button>
            </div>
          )}

          {/* ═════════ TAB 3: MANUAL EMAIL ENTRY ═════════ */}
          {activeTab === 'custom' && (
            <form onSubmit={handleCustomSubmit} className="space-y-4 pt-1">
              <div className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1.5 ml-1">
                    Google / Company Email Address <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="email"
                      autoFocus
                      placeholder="e.g. yourname@gmail.com"
                      value={customEmail}
                      onChange={(e) => setCustomEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-[#215893] focus:bg-white text-slate-900 font-medium font-mono transition-all"
                      required
                    />
                  </div>

                  <div className="flex items-center gap-1.5 mt-2 ml-1">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Quick:</span>
                    <button
                      type="button"
                      onClick={() => handleAppendDomain('@gmail.com', false)}
                      className="px-2 py-0.5 text-[10px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                    >
                      @gmail.com
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAppendDomain('@googlemail.com', false)}
                      className="px-2 py-0.5 text-[10px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                    >
                      @googlemail.com
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5 ml-1">
                    <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      Your Full Name
                    </label>
                    <span className="text-[10px] text-slate-400 font-medium">(Optional)</span>
                  </div>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text"
                      placeholder="e.g. Rahul Sharma (auto-derived if empty)"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:border-[#215893] focus:bg-white text-slate-900 font-medium transition-all"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-semibold text-center animate-in fade-in">
                  {error}
                </div>
              )}

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('otp')}
                  className="px-4 py-3.5 border border-slate-200 text-slate-650 rounded-2xl text-xs font-bold uppercase tracking-wider hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-3.5 bg-[#4285F4] hover:bg-[#3367D6] active:scale-[0.98] text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-[#4285F4]/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer info */}
        <div className="p-3.5 bg-slate-50 text-center text-[10px] text-slate-400 font-medium border-t border-slate-100 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>Encrypted companion session. Physical documents & dashboard synced.</span>
        </div>
      </div>
    </div>
  );
}
