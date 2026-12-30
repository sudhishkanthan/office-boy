import React, { useState, useEffect, useRef } from 'react';
import { Lock, Delete, LogOut, AlertCircle } from 'lucide-react';
import { User } from '../../types/task';
import { cn } from '../../lib/utils';

interface PinUnlockScreenProps {
  user: User;
  onUnlock: () => void;
  onSwitchAccount: () => void;
}

export default function PinUnlockScreen({ user, onUnlock, onSwitchAccount }: PinUnlockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Retrieve stored PIN for verification
  const expectedPin = localStorage.getItem('remembered-user-pin') || '';

  const verifyPin = (inputPin: string) => {
    if (inputPin === expectedPin) {
      onUnlock();
    } else {
      setError('Incorrect security PIN. Please try again.');
      setPin('');
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }
  };

  const handleNumberPress = (num: string) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      setError('');
      if (newPin.length === 4) {
        setTimeout(() => verifyPin(newPin), 200);
      }
    }
  };

  const handleBackspace = () => {
    if (pin.length > 0) {
      setPin(prev => prev.slice(0, -1));
      setError('');
    }
  };

  // Keep input focused on mount
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  // Bind Escape key to switch account
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onSwitchAccount();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSwitchAccount]);

  const handleContainerClick = () => {
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div 
      className="w-full max-w-sm mx-auto space-y-6 text-center animate-in fade-in duration-300 text-slate-800 select-none"
      style={{ fontFamily: "'Product Sans', 'Google Sans', sans-serif" }}
      onClick={handleContainerClick}
    >
      
      {/* Upper Lock Header */}
      <div className="flex flex-col items-center space-y-3">
        <div className="relative w-14 h-14 group">
          {/* Pulsing decorative background */}
          <div className="absolute inset-0 bg-gradient-to-tr from-[#215893] to-[#ffd133] rounded-full rotate-6 opacity-25 animate-pulse" />
          <div className="relative w-14 h-14 bg-gradient-to-br from-[#215893] to-[#1a4b80] rounded-full flex items-center justify-center shadow-md">
            <Lock className="w-6 h-6 text-[#ffd133]" />
          </div>
        </div>
        
        <div className="space-y-1">
          <h1 className="text-lg font-black text-[#215893] tracking-tight">Security Lock</h1>
          <p className="text-[9px] text-slate-400 font-extrabold uppercase tracking-widest font-sans">Office Boy Console</p>
        </div>
      </div>

      {/* User Card Profile details */}
      <div className="flex items-center gap-3 bg-white/60 border border-slate-200/80 backdrop-blur-sm rounded-2xl p-3 shadow-sm hover:bg-white/80 transition-colors">
        <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shadow-inner shrink-0">
          {user.photoURL ? (
            <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" />
          ) : (
            <span className="font-black text-[#215893] text-sm uppercase">{user.name[0]}</span>
          )}
        </div>
        <div className="text-left flex-1 min-w-0">
          <h3 className="text-xs font-extrabold text-slate-850 truncate leading-tight">{user.name}</h3>
          <p className="text-[9px] text-slate-450 font-bold truncate mt-0.5">{user.email || user.username}</p>
        </div>
        <span className="px-2.5 py-0.5 bg-[#ffd133] text-slate-950 rounded-lg text-[8px] font-black uppercase tracking-wider shrink-0 shadow-sm border border-[#ffd133]/30">
          {user.role}
        </span>
      </div>

      {/* PIN Input dots display */}
      <div className="space-y-4">
        {/* Hidden Input to trigger keyboard on mobile/desktop */}
        <div className="relative w-0 h-0 overflow-hidden">
          <input
            ref={inputRef}
            type="password"
            pattern="[0-9]*"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').substring(0, 4);
              setPin(val);
              setError('');
              if (val.length === 4) {
                verifyPin(val);
              }
            }}
            placeholder="••••"
            className="absolute -top-10 left-0 w-10 h-10 opacity-0"
            autoComplete="off"
          />
        </div>

        {/* Shaking Container for Dots */}
        <div 
          className={cn(
            "flex justify-center gap-5 py-2 transition-transform",
            isShaking && "animate-shake"
          )}
          style={{
            animation: isShaking ? 'shake 0.5s ease-in-out' : 'none'
          }}
        >
          {[0, 1, 2, 3].map((index) => {
            const isFilled = pin.length > index;
            return (
              <div
                key={index}
                className={cn(
                  "w-5 h-5 rounded-full border-2 transition-all duration-200 flex items-center justify-center relative",
                  isFilled 
                    ? "bg-[#215893] border-[#215893] scale-110 shadow-lg shadow-[#215893]/20" 
                    : "bg-white/40 border-slate-355"
                )}
              >
                {isFilled && (
                  <div className="w-2 h-2 rounded-full bg-[#ffd133] animate-ping duration-1000 absolute opacity-70" />
                )}
                {isFilled && (
                  <div className="w-2 h-2 rounded-full bg-[#ffd133] z-10" />
                )}
              </div>
            );
          })}
        </div>

        {error ? (
          <div className="text-rose-600 text-[11px] font-bold flex items-center justify-center gap-1.5 animate-pulse">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : (
          <p className="text-[11px] font-semibold text-slate-400">Click anywhere and type your security PIN code</p>
        )}

        {/* Footer controls inside PIN Screen */}
        <div className="flex justify-between items-center px-2 pt-4 border-t border-slate-200/50 mt-4">
          <button
            type="button"
            onClick={onSwitchAccount}
            className="text-[10px] uppercase tracking-wider text-[#215893] hover:text-[#1a4675] hover:underline font-black cursor-pointer"
          >
            Switch Profile
          </button>
          {pin.length > 0 && (
            <button
              type="button"
              onClick={handleBackspace}
              className="text-[10px] uppercase tracking-wider text-slate-400 hover:text-slate-600 hover:underline font-black cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Keyframe injection */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-6px); }
          40%, 80% { transform: translateX(6px); }
        }
      `}</style>
    </div>
  );
}
