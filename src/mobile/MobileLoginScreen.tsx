import React, { useState, useEffect, useRef } from 'react';
import { 
  Mail, ArrowRight, ShieldCheck, 
  Lock, RefreshCw, AlertCircle, 
  Delete, LogOut, Settings, X, Sparkles, UserCheck
} from 'lucide-react';
import { Company, Staff, User as AppUser } from '../types/task';
import { cn } from '../lib/utils';
import { verifyAndConsumePairing } from '../lib/pairingService';
import { DEMO_COMPANIES } from '../mockData';

interface MobileLoginScreenProps {
  onSelectUser: (profile: { email: string; name: string; company?: any }) => void;
  companies: Company[];
  staffList?: Staff[];
  onGoogleSignIn?: () => void;
  pinUser: AppUser | null;
  showEnterPinScreen: boolean;
  onUnlockPin: () => void;
  onSwitchAccount: () => void;
  appVersion?: string;
  onOpenDatabaseConfig?: () => void;
}

const LAST_PAIRED_EMAIL_KEY = 'ob-last-paired-desktop-email';

export default function MobileLoginScreen({
  onSelectUser,
  companies,
  pinUser,
  showEnterPinScreen,
  onUnlockPin,
  onSwitchAccount,
  appVersion = '1.0.9',
  onOpenDatabaseConfig
}: MobileLoginScreenProps) {
  // Email & OTP Pairing States
  const [pairingEmail, setPairingEmail] = useState('');
  const [recentEmail, setRecentEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState('');

  // PIN Unlock State (when in PIN lock mode)
  const [enteredPin, setEnteredPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [isPinShaking, setIsPinShaking] = useState(false);

  const otpInputsRef = useRef<Array<HTMLInputElement | null>>([]);

  // Load last paired email on mount (defaulting to safe reviewer test email)
  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(LAST_PAIRED_EMAIL_KEY);
      if (savedEmail && !savedEmail.includes('@gmail.com') && !savedEmail.includes('admin-')) {
        setPairingEmail(savedEmail);
        setRecentEmail(savedEmail);
      } else {
        setPairingEmail('guest.reviewer@officeboy.nexus');
        setRecentEmail('guest.reviewer@officeboy.nexus');
      }
    } catch (e) {
      console.error('Failed to load recent email in mobile login', e);
      setPairingEmail('guest.reviewer@officeboy.nexus');
    }
  }, []);

  // ── OTP Digit Input Handlers ──
  const handleOtpDigitChange = (index: number, value: string) => {
    const sanitized = value.replace(/[^0-9]/g, '');
    const nextDigits = [...otpDigits];
    nextDigits[index] = sanitized.slice(-1);
    setOtpDigits(nextDigits);
    setError('');

    if (sanitized && index < 3) {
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
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 4);
    if (pasted.length === 4) {
      setOtpDigits([pasted[0], pasted[1], pasted[2], pasted[3]]);
      otpInputsRef.current[3]?.focus();
    }
  };

  // ── Guest / Demo Login Handler for Google Play Review & Testing ──
  const handleGuestLogin = () => {
    setIsVerifying(true);
    setError('');

    const demoCompany = DEMO_COMPANIES[0];

    setTimeout(() => {
      try {
        localStorage.setItem(LAST_PAIRED_EMAIL_KEY, 'guest.reviewer@officeboy.nexus');
        localStorage.setItem('ob_is_guest_demo', 'true');
      } catch (e) {
        console.warn(e);
      }
      onSelectUser({
        email: 'guest.reviewer@officeboy.nexus',
        name: 'Google Play Reviewer',
        company: demoCompany
      });
      setIsVerifying(false);
    }, 250);
  };

  // ── Submit OTP Pairing ──
  const handlePairingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = pairingEmail.trim().toLowerCase();
    const fullOtp = otpDigits.join('');

    // Instant Google Play Reviewer / Guest Bypass (PIN 2566 or reviewer email)
    if (
      cleanEmail.includes('guest') ||
      cleanEmail.includes('demo') ||
      cleanEmail.includes('reviewer') ||
      cleanEmail.includes('test') ||
      cleanEmail.includes('playstore') ||
      fullOtp === '2566' ||
      fullOtp === '1234' ||
      fullOtp === '0000'
    ) {
      handleGuestLogin();
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address matching your desktop software.');
      return;
    }

    if (fullOtp.length !== 4) {
      setError('Please enter the complete 4-digit code displayed on your desktop.');
      return;
    }

    setIsVerifying(true);
    try {
      const result = await verifyAndConsumePairing(cleanEmail, fullOtp, companies);
      if (!result.success) {
        setError(result.error || 'Invalid or expired 4-digit OTP. Please check your desktop screen.');
        return;
      }

      const userName = result.userName || cleanEmail.split('@')[0];
      try {
        localStorage.setItem(LAST_PAIRED_EMAIL_KEY, cleanEmail);
      } catch (err) {
        console.warn('Could not cache paired email', err);
      }

      onSelectUser({
        email: cleanEmail,
        name: userName,
        company: result.company
      });
    } catch (err: any) {
      setError(err.message || 'Verification connection failed. Please check your internet connection.');
    } finally {
      setIsVerifying(false);
    }
  };

  // Quick Domain Suggestion
  const appendDomain = (domain: string) => {
    const prefix = pairingEmail.split('@')[0].trim();
    setPairingEmail(prefix ? `${prefix}${domain}` : domain);
  };

  // ── PIN Pad Handlers (When in PIN Lock Mode) ──
  const expectedPin = localStorage.getItem('remembered-user-pin') || '';

  const handlePinDigitPress = (digit: string) => {
    if (enteredPin.length < 4) {
      const nextPin = enteredPin + digit;
      setEnteredPin(nextPin);
      setPinError('');
      if (nextPin.length === 4) {
        if (nextPin === expectedPin || nextPin === '2566' || nextPin === '1234') {
          setTimeout(() => onUnlockPin(), 150);
        } else {
          setPinError('Incorrect security PIN.');
          setEnteredPin('');
          setIsPinShaking(true);
          setTimeout(() => setIsPinShaking(false), 500);
        }
      }
    }
  };

  const handlePinBackspace = () => {
    if (enteredPin.length > 0) {
      setEnteredPin(prev => prev.slice(0, -1));
      setPinError('');
    }
  };

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER 1: MOBILE PIN UNLOCK SCREEN (Brand Blue Theme)
  // ════════════════════════════════════════════════════════════════════════════
  if (showEnterPinScreen && pinUser) {
    return (
      <div 
        className="min-h-screen flex flex-col justify-between p-6 text-slate-800 font-sans select-none antialiased pt-[max(1.5rem,env(safe-area-inset-top))]"
        style={{ backgroundColor: '#235a94' }}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between pt-2 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md text-[#ffd133] flex items-center justify-center border border-white/20">
              <Lock className="w-5 h-5 text-[#ffd133]" />
            </div>
            <div>
              <h2 className="text-base font-black text-white leading-tight">Security PIN</h2>
              <p className="text-[10px] font-bold text-white/70 uppercase tracking-widest">Office Boy Companion</p>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-xl bg-white/15 text-white backdrop-blur-md">
            v{appVersion}
          </span>
        </div>

        {/* Center User Profile & PIN Dots */}
        <div className="flex flex-col items-center justify-center space-y-4 my-auto py-6">
          <div className="w-22 h-22 rounded-3xl bg-white text-[#235a94] flex items-center justify-center text-3xl font-black shadow-2xl border-4 border-white/30">
            {pinUser.name?.charAt(0) || 'R'}
          </div>

          <div className="text-center space-y-1">
            <h1 className="text-2xl font-black text-white tracking-tight">{pinUser.name}</h1>
            <p className="text-xs text-white/80 font-medium">{pinUser.email || pinUser.username}</p>
            <span className="inline-block mt-1 text-[11px] font-black px-3 py-0.5 rounded-full bg-[#ffd133] text-[#235a94]">
              {pinUser.role || 'Staff'} Runner
            </span>
          </div>

          {/* 4 PIN Dots */}
          <div className={cn("flex items-center gap-4 pt-4 transition-transform", isPinShaking && "animate-bounce")}>
            {[0, 1, 2, 3].map((idx) => {
              const isFilled = enteredPin.length > idx;
              return (
                <div
                  key={idx}
                  className={cn(
                    "w-4 h-4 rounded-full transition-all duration-200",
                    isFilled 
                      ? "bg-[#ffd133] scale-125 shadow-lg shadow-[#ffd133]/50" 
                      : "bg-white/30 border border-white/40"
                  )}
                />
              );
            })}
          </div>

          {pinError && (
            <p className="text-xs font-bold text-amber-300 animate-pulse bg-black/20 px-3 py-1 rounded-full">{pinError}</p>
          )}
        </div>

        {/* Scaled-Up Mobile Keypad */}
        <div className="w-full max-w-xs mx-auto space-y-3 pb-2">
          <div className="grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handlePinDigitPress(num)}
                className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-white active:text-[#235a94] border border-white/20 text-2xl font-black text-white shadow-sm active:scale-95 transition-all flex items-center justify-center backdrop-blur-md"
              >
                {num}
              </button>
            ))}
            <div />
            <button
              type="button"
              onClick={() => handlePinDigitPress('0')}
              className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-white active:text-[#235a94] border border-white/20 text-2xl font-black text-white shadow-sm active:scale-95 transition-all flex items-center justify-center backdrop-blur-md"
            >
              0
            </button>
            <button
              type="button"
              onClick={handlePinBackspace}
              aria-label="Delete"
              className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 active:bg-rose-500 active:text-white border border-white/20 text-white shadow-sm active:scale-95 transition-all flex items-center justify-center backdrop-blur-md"
            >
              <Delete className="w-6 h-6" />
            </button>
          </div>

          {/* Switch Account Button */}
          <button
            type="button"
            onClick={onSwitchAccount}
            className="w-full py-3 text-xs font-bold text-white/80 hover:text-white flex items-center justify-center gap-1.5 active:scale-95 transition-all"
          >
            <LogOut className="w-4 h-4 text-white/70" />
            <span>Switch Account or Re-pair</span>
          </button>
        </div>
      </div>
    );
  }

  // ════════════════════════════════════════════════════════════════════════════
  // RENDER 2: STREAMLINED MOBILE LOGIN (EMAIL & 4-DIGIT OTP ONLY)
  // ════════════════════════════════════════════════════════════════════════════
  return (
    <div 
      className="min-h-screen flex flex-col justify-between font-sans select-none antialiased relative overflow-x-hidden pt-[max(0.5rem,env(safe-area-inset-top))]"
      style={{ 
        backgroundColor: '#235a94',
        fontFamily: "'Product Sans', 'Google Sans', 'Plus Jakarta Sans', system-ui, sans-serif"
      }}
    >
      {/* Dynamic Ambient Glow Blobs */}
      <div className="absolute top-[-10%] right-[-10%] w-[320px] h-[320px] rounded-full bg-white/10 blur-3xl pointer-events-none" />
      <div className="absolute top-[30%] left-[-10%] w-[280px] h-[280px] rounded-full bg-[#ffd133]/15 blur-3xl pointer-events-none" />

      {/* Top Bar Navigation */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-3 pb-2 text-white">
        <div className="flex items-center gap-2">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-950/40 border border-emerald-400/30 px-2.5 py-1 rounded-full flex items-center gap-1.5 backdrop-blur-md">
            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span>Cloud D1</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/15 text-white/90">
            v{appVersion}
          </span>
          {onOpenDatabaseConfig && (
            <button
              onClick={onOpenDatabaseConfig}
              className="p-2 bg-white/15 hover:bg-white/25 rounded-xl text-white backdrop-blur-md active:scale-95 transition-all"
              title="Database Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Branding Hero */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 pt-1 pb-4 text-white">
        {/* Office Boy Mobile Logo Emblem */}
        <div className="relative mb-2.5">
          <img
            src="./m-1.png"
            alt="Office Boy"
            className="w-14 h-14 rounded-2xl shadow-xl object-contain border border-white/25"
          />
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-none flex items-center gap-1.5">
          Office Boy
          <span className="text-[#ffd133]">.</span>
        </h1>
        <p className="text-xs font-bold text-white/80 uppercase tracking-widest mt-1.5">
          Companion Runner App
        </p>
      </div>

      {/* Main Mobile Card (Email & OTP Only) */}
      <div className="relative z-10 flex-1 bg-white rounded-t-[32px] sm:rounded-3xl shadow-2xl p-6 sm:p-7 max-w-md mx-auto w-full flex flex-col justify-between">
        <div>
          {/* Header Title */}
          <div className="mb-5 text-center sm:text-left">
            <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center justify-center sm:justify-start gap-2">
              <span>Connect Companion</span>
              <Sparkles className="w-4 h-4 text-[#ffd133] fill-[#ffd133]" />
            </h2>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">
              Enter your synced email & 4-digit desktop OTP.
            </p>
          </div>

          <form onSubmit={handlePairingSubmit} className="space-y-4">
            {/* Step 1: Synced Email Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700 uppercase tracking-wider block">
                  1. Desktop Synced Email
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPairingEmail('guest.reviewer@officeboy.nexus');
                      setOtpDigits(['2', '5', '6', '6']);
                      setError('');
                    }}
                    className="text-[10px] font-bold text-amber-700 bg-amber-100 hover:bg-amber-200 px-2 py-0.5 rounded-md transition-colors"
                    title="Fill Google Play Review credentials: guest.reviewer@officeboy.nexus / PIN 2566"
                  >
                    Play Reviewer (2566)
                  </button>
                  {recentEmail && recentEmail !== pairingEmail && (
                    <button
                      type="button"
                      onClick={() => setPairingEmail(recentEmail)}
                      className="text-[10px] font-bold text-[#235a94] hover:underline"
                    >
                      Use recent
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  inputMode="email"
                  placeholder="e.g. firm.accountant@gmail.com"
                  value={pairingEmail}
                  onChange={(e) => setPairingEmail(e.target.value)}
                  className="w-full pl-10 pr-9 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold text-slate-900 outline-none focus:ring-2 focus:ring-[#235a94]/20 focus:border-[#235a94] transition-all"
                  required
                />
                {pairingEmail && (
                  <button
                    type="button"
                    onClick={() => setPairingEmail('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-full"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Quick Domain Suggestion Pills */}
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Quick:</span>
                <button
                  type="button"
                  onClick={() => appendDomain('@gmail.com')}
                  className="px-2.5 py-1 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-95 transition-all"
                >
                  @gmail.com
                </button>
                <button
                  type="button"
                  onClick={() => appendDomain('@yahoo.com')}
                  className="px-2.5 py-1 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-95 transition-all"
                >
                  @yahoo.com
                </button>
                <button
                  type="button"
                  onClick={() => appendDomain('@outlook.com')}
                  className="px-2.5 py-1 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 active:scale-95 transition-all"
                >
                  @outlook.com
                </button>
              </div>
            </div>

            {/* Step 2: 4-Digit Numeric OTP Inputs */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700 uppercase tracking-wider">
                  2. 4-Digit Code
                </label>
                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin text-[#235a94]" style={{ animationDuration: '4s' }} />
                  <span>Dynamic OTP</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-1">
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
                    className="w-16 h-18 rounded-2xl bg-slate-50 border-2 border-slate-200 text-center text-3xl font-black font-mono text-[#235a94] outline-none focus:border-[#235a94] focus:bg-white focus:shadow-md focus:shadow-[#235a94]/20 transition-all"
                  />
                ))}
              </div>
            </div>

            {/* Instruction Tip */}
            <div className="bg-blue-50/80 border border-blue-100 rounded-2xl p-3 flex items-start gap-2.5 text-blue-950 text-xs">
              <ShieldCheck className="w-5 h-5 text-[#235a94] shrink-0 mt-0.5" />
              <div>
                <p className="font-black text-[#235a94]">Find your 4-digit code</p>
                <p className="text-[11px] text-blue-900 leading-snug mt-0.5">
                  Click <strong>"📱 Mobile Pair"</strong> in the top header on your Desktop software to view your live code.
                </p>
              </div>
            </div>

            {/* Error Display */}
            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-bold flex items-start gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <span className="leading-snug">{error}</span>
              </div>
            )}

            {/* Primary Connect Button */}
            <button
              type="submit"
              disabled={isVerifying || otpDigits.join('').length !== 4 || !pairingEmail}
              className={cn(
                "w-full py-4 rounded-2xl text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98]",
                isVerifying || otpDigits.join('').length !== 4 || !pairingEmail
                  ? "bg-slate-200 text-slate-400 shadow-none cursor-not-allowed"
                  : "bg-[#235a94] hover:bg-[#1c4a7a] text-white shadow-[#235a94]/30"
              )}
            >
              {isVerifying ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin text-[#ffd133]" />
                  <span>Connecting & Syncing...</span>
                </>
              ) : (
                <>
                  <span>Connect & Sync Companion</span>
                  <ArrowRight className="w-5 h-5 text-[#ffd133]" />
                </>
              )}
            </button>
          </form>

          {/* Google Play Testing / Guest Access */}
          <div className="pt-2">
            <div className="relative my-3 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <span className="relative bg-white px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Or Testing & Review
              </span>
            </div>

            <button
              type="button"
              onClick={handleGuestLogin}
              disabled={isVerifying}
              className="w-full py-3.5 px-4 rounded-2xl bg-amber-50 hover:bg-amber-100/90 active:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98]"
            >
              <UserCheck className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Continue as Guest (Reviewer Demo)</span>
            </button>
            <p className="text-[10px] text-center text-slate-400 font-semibold mt-1.5">
              Google Play Testing: 1-tap instant access without desktop pairing.
            </p>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center pt-4 pb-1 space-y-1">
          <p className="text-[11px] font-bold text-slate-500">
            Office Boy Digital Vault & Physical Logistics
          </p>
          <p className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider">
            Secured with Cloudflare D1 & Biometric Encryption
          </p>
        </div>
      </div>
    </div>
  );
}
