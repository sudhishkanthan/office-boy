import React, { useState } from 'react';
import { ShieldAlert, Check, X, ShieldCheck } from 'lucide-react';
import { User } from '../../types/task';

interface CreatePinModalProps {
  user: User;
  onSave: (pin: string) => void;
}

export default function CreatePinModal({ user, onSave }: CreatePinModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPin = pin.trim();
    const cleanConfirm = confirmPin.trim();

    if (cleanPin.length !== 4 || !/^\d+$/.test(cleanPin)) {
      setError('PIN must be exactly 4 digits (numeric only).');
      return;
    }

    if (cleanPin !== cleanConfirm) {
      setError('PINs do not match. Please verify both fields.');
      return;
    }

    onSave(cleanPin);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md text-slate-900">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 space-y-6 animate-in zoom-in duration-150 border border-slate-100">
        
        {/* Header Title */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-14 h-14 bg-indigo-50 border border-indigo-100 rounded-full flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-7 h-7 text-[#215893]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">Create Login PIN</h3>
            <p className="text-xs text-slate-400 font-semibold leading-relaxed">
              Create a 4-digit PIN to secure your quick access next time you open the application.
            </p>
          </div>
        </div>

        {/* User preview */}
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-2xl p-3 shadow-inner">
          <div className="w-10 h-10 rounded-xl overflow-hidden bg-indigo-50 border border-indigo-100 flex items-center justify-center shadow-sm shrink-0">
            {user.photoURL ? (
              <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              <span className="font-extrabold text-indigo-700 text-xs uppercase">{user.name[0]}</span>
            )}
          </div>
          <div className="text-left flex-1 min-w-0">
            <h4 className="text-xs font-bold text-slate-800 truncate">{user.name}</h4>
            <p className="text-[9px] text-slate-400 font-mono truncate">{user.email || user.username}</p>
          </div>
          <span className="px-2 py-0.5 bg-[#215893]/10 text-[#215893] rounded-lg text-[8px] font-extrabold uppercase tracking-widest">
            {user.role}
          </span>
        </div>

        {/* PIN Entry Forms */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 ml-1 block">New PIN</label>
              <input
                type="password"
                maxLength={4}
                pattern="\d*"
                placeholder="••••"
                value={pin}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '');
                  setPin(val);
                }}
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-center text-xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-[#215893] transition-all font-extrabold text-slate-800 tracking-widest font-mono"
                required
              />
            </div>
            
            <div>
              <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 ml-1 block">Confirm PIN</label>
              <input
                type="password"
                maxLength={4}
                pattern="\d*"
                placeholder="••••"
                value={confirmPin}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '');
                  setConfirmPin(val);
                }}
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-center text-xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-[#215893] transition-all font-extrabold text-slate-800 tracking-widest font-mono"
                required
              />
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl p-3.5 text-xs font-semibold leading-normal flex items-center gap-2 animate-pulse">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button 
            type="submit"
            className="w-full py-4 bg-[#215893] text-white rounded-2xl font-extrabold text-xs uppercase tracking-widest shadow-lg shadow-[#215893]/20 hover:shadow-xl hover:bg-[#1a4b80] transition-all duration-200 flex items-center justify-center gap-2 group active:scale-[0.98]"
          >
            <Check className="w-4 h-4" />
            <span>Set PIN & Continue</span>
          </button>
        </form>

      </div>
    </div>
  );
}
