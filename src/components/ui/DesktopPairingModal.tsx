import React, { useState, useEffect } from 'react';
import { X, Smartphone, Copy, Check, RefreshCw, ShieldCheck, Download, ExternalLink, QrCode } from 'lucide-react';
import { generatePairingOtp, publishPairingCode } from '../../lib/pairingService';

interface DesktopPairingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserEmail?: string;
  currentUserName?: string;
  currentUserRole?: string;
  activeCompanyId?: string;
  activeCompanyName?: string;
  activeCompany?: any;
}

export default function DesktopPairingModal({
  isOpen,
  onClose,
  currentUserEmail,
  currentUserName,
  currentUserRole,
  activeCompanyId,
  activeCompanyName,
  activeCompany
}: DesktopPairingModalProps) {
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [currentOtp, setCurrentOtp] = useState('----');
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const email = (currentUserEmail || '').trim().toLowerCase();
  const [pairingError,setPairingError] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let disposed=false, busy=false, until=0;
    const updateOtp=async()=>{
      if (disposed || busy) return;
      if (Date.now()<until) {
        setSecondsRemaining(Math.ceil((until-Date.now())/1000));
        return;
      }
      busy=true;
      setCurrentOtp('----');
      setSecondsRemaining(0);
      const otp=generatePairingOtp();
      const start=Date.now();
      try {
        const ready=await publishPairingCode(email,otp,{
          companyId:activeCompanyId,companyName:activeCompanyName,userName:currentUserName
        });
        if(disposed) return;
        if(!ready) throw Error('Pairing unavailable');
        until=start+60000;
        setPairingError(false);
        if(Date.now()<until) {
          setCurrentOtp(otp);
          setSecondsRemaining(Math.ceil((until-Date.now())/1000));
        }
      } catch {
        if (!disposed) setPairingError(true);
        until=Date.now()+15000;
      } finally {busy=false;}
    };
    void updateOtp();
    const timer=setInterval(updateOtp,1000);
    return ()=>{disposed=true;clearInterval(timer);};
  },[isOpen,email,activeCompanyId,activeCompanyName,currentUserName]);

  if (!isOpen) return null;

  const handleCopyOtp = () => {
    navigator.clipboard.writeText(currentOtp);
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 2000);
  };

  const handleCopyEmail = () => {
    navigator.clipboard.writeText(email);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2000);
  };

  // 60-second circle progress calculations (radius 18, circumference ~113.1)
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const progressPercent = secondsRemaining / 60;
  const strokeDashoffset = circumference - progressPercent * circumference;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border border-slate-100 flex flex-col animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="p-6 pb-4 bg-gradient-to-r from-[#215893] to-[#1a4675] text-white flex items-center justify-between relative">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-[#ffd133] shadow-inner">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight flex items-center gap-2">
                <span>Pair Mobile Runner App</span>
                <span className="text-[10px] bg-[#ffd133] text-slate-900 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                  {pairingError ? 'Reconnect to pair' : 'Live OTP'}
                </span>
              </h3>
              <p className="text-white/70 text-xs font-medium mt-0.5">
                Dynamic 60-Second Companion Code
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Active Company Banner */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Connected Workspace</span>
              <span className="text-xs font-extrabold text-slate-800">{activeCompanyName || 'My CA Firm'}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Ready to Sync</span>
            </div>
          </div>

          {/* STEP 1: Desktop Email Display */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider block ml-1">
              Step 1: Enter this Email on Mobile App
            </label>
            <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-100/80 border border-slate-200 rounded-2xl">
              <span className="font-mono text-sm font-bold text-slate-800 truncate select-all">
                {email}
              </span>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="flex items-center gap-1 text-[11px] font-bold text-[#215893] hover:text-[#1a4675] px-2 py-1 rounded-lg hover:bg-white transition-all cursor-pointer"
              >
                {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEmail ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {/* STEP 2: 4-Digit OTP Code & Live Countdown */}
          <div className="space-y-2">
            <div className="flex items-center justify-between ml-1">
              <label className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                Step 2: Enter this 4-Digit Code
              </label>
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <RefreshCw className="w-3 h-3 text-slate-400 animate-spin" style={{ animationDuration: '4s' }} />
                <span>Refreshes every 60s</span>
              </span>
            </div>

            {/* OTP Display Card */}
            <div className="bg-gradient-to-b from-sky-50/50 to-white border-2 border-sky-200/80 rounded-3xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
              {/* 4 Digit Boxes */}
              <div className="flex items-center gap-2 sm:gap-3">
                {currentOtp.split('').map((digit, idx) => (
                  <div
                    key={idx}
                    className="w-13 h-15 sm:w-14 sm:h-16 rounded-2xl bg-white border-2 border-[#215893] text-[#215893] shadow-md shadow-[#215893]/10 flex items-center justify-center text-3xl sm:text-4xl font-black font-mono tracking-tight"
                  >
                    {digit}
                  </div>
                ))}
              </div>

              {/* Countdown Circular Widget */}
              <div className="flex items-center gap-3 shrink-0">
                <div className="relative w-12 h-12 flex items-center justify-center">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 44 44">
                    <circle
                      cx="22"
                      cy="22"
                      r={radius}
                      className="stroke-slate-200"
                      strokeWidth="3.5"
                      fill="none"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r={radius}
                      className={secondsRemaining <= 10 ? "stroke-rose-500 transition-all duration-300" : "stroke-[#215893] transition-all duration-300"}
                      strokeWidth="3.5"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                  <span className={secondsRemaining <= 10 ? "absolute text-xs font-black font-mono text-rose-600" : "absolute text-xs font-black font-mono text-slate-700"}>
                    {secondsRemaining}s
                  </span>
                </div>

                <button
                  type="button"
                  disabled={currentOtp==='----'}
                  onClick={handleCopyOtp}
                  className="px-3.5 py-2.5 bg-[#215893] hover:bg-[#1a4675] text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
                >
                  {copiedOtp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedOtp ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Guide Steps */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-slate-600 text-xs space-y-2">
            <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
              <span>Quick Instructions for Staff / Runner:</span>
            </div>
            <ul className="space-y-1.5 list-disc list-inside text-[11px] leading-relaxed">
              <li>Open the <strong>Office Boy Runner</strong> app on your Android phone.</li>
              <li>On the login screen, select <strong>"Connect with Desktop OTP"</strong>.</li>
              <li>Enter the email and 4-digit code shown above, then tap <strong>"Connect & Sync"</strong>.</li>
              <li>The mobile app connects instantly, requiring <strong>no Google login or browser redirects</strong>.</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium text-[11px]">
            APK File: <span className="font-mono font-bold text-slate-700">mobile-apk/OfficeBoy-Runner.apk</span>
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold rounded-xl text-xs uppercase tracking-wider transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
