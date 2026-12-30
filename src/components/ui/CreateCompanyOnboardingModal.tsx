import React, { useState } from 'react';
import { Building, ArrowRight, ShieldCheck, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { Company } from '../../types/task';
import { cn } from '../../lib/utils';

interface CreateCompanyOnboardingModalProps {
  isOpen: boolean;
  userEmail?: string;
  onCompanyCreated: (company: Company) => void;
}

export const CreateCompanyOnboardingModal: React.FC<CreateCompanyOnboardingModalProps> = ({
  isOpen,
  userEmail = '',
  onCompanyCreated
}) => {
  const [name, setName] = useState('');
  const [firmType, setFirmType] = useState('CA & Tax Consultancy');
  const [hasGst, setHasGst] = useState(false);
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a valid Firm / Company Name.');
      return;
    }
    if (hasGst && !gstNumber.trim()) {
      setError('GSTIN is required when GST billing is enabled.');
      return;
    }

    setIsSubmitting(true);

    const newCompany: Company = {
      id: 'company_' + Date.now(),
      name: name.trim(),
      gstNumber: hasGst ? gstNumber.trim() : '',
      hasGst,
      createdAt: new Date().toLocaleDateString('en-GB'),
      ownerEmail: userEmail || '',
      invitedEmails: [],
      address: address.trim() || undefined,
      phone: phone.trim() || undefined
    };

    setTimeout(() => {
      onCompanyCreated(newCompany);
      setIsSubmitting(false);
    }, 300);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col animate-in zoom-in-95 duration-300 text-slate-900">
        
        {/* Header Header Gradient */}
        <div className="p-8 bg-gradient-to-r from-[#215893] to-[#153e6b] text-white space-y-3 relative overflow-hidden">
          <div className="absolute right-[-20px] top-[-20px] w-40 h-40 bg-white/5 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-[#ffd133] shadow-md shrink-0">
              <Building className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-[#ffd133] text-slate-950 text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-wider">
                  FIRST-TIME SETUP
                </span>
              </div>
              <h2 className="text-2xl font-black tracking-tight font-display text-white mt-1">
                Create Your Practice Firm
              </h2>
            </div>
          </div>
          
          <p className="text-xs text-white/80 leading-relaxed font-medium pt-1">
            Welcome to Office Boy! Each firm or company operates as a completely isolated workspace with its own clients, tasks, invoices, cash ledgers, and staff.
          </p>
        </div>

        {/* Form Content */}
        <form onSubmit={handleSubmit} className="p-8 space-y-6 bg-white">
          <div className="space-y-4 text-left">
            
            {/* Company Name */}
            <div>
              <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-1.5">
                Firm / Company Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. RS Tax & Audit Consultants"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                className="w-full p-3.5 bg-slate-50 border border-slate-250 rounded-xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#215893]/20 focus:border-[#215893] transition-all"
              />
            </div>

            {/* Grid 2 Columns: Sector & Phone */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-1.5">
                  Practice Category
                </label>
                <select
                  value={firmType}
                  onChange={(e) => setFirmType(e.target.value)}
                  className="w-full p-3.5 bg-slate-50 border border-slate-250 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#215893]/20 focus:border-[#215893] transition-all"
                >
                  <option value="CA & Tax Consultancy">CA & Tax Consultancy</option>
                  <option value="Auditing & Advisory Firm">Auditing & Advisory Firm</option>
                  <option value="Corporate Entity (Pvt Ltd)">Corporate Entity (Pvt Ltd)</option>
                  <option value="Partnership / LLP">Partnership / LLP</option>
                  <option value="Sole Proprietorship">Sole Proprietorship</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-1.5">
                  Office Contact Phone
                </label>
                <input
                  type="text"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-3.5 bg-slate-50 border border-slate-250 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#215893]/20 focus:border-[#215893] transition-all"
                />
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="text-[10px] font-black text-slate-450 uppercase tracking-widest block mb-1.5">
                Office Business Address
              </label>
              <input
                type="text"
                placeholder="Suite 101, Commercial Complex, Main Road, Chennai"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full p-3.5 bg-slate-50 border border-slate-250 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#215893]/20 focus:border-[#215893] transition-all"
              />
            </div>

            {/* GST Checkbox */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="onboardingGst"
                    checked={hasGst}
                    onChange={(e) => {
                      setHasGst(e.target.checked);
                      if (!e.target.checked) setGstNumber('');
                    }}
                    className="w-4 h-4 rounded text-[#215893] focus:ring-[#215893] cursor-pointer"
                  />
                  <label htmlFor="onboardingGst" className="text-xs font-bold text-slate-800 cursor-pointer select-none">
                    Enable GST Billing & Invoicing
                  </label>
                </div>
                <span className="text-[10px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                  18% Standard GST
                </span>
              </div>

              {hasGst && (
                <div className="animate-in fade-in slide-in-from-top-1 duration-150 pt-1">
                  <input
                    type="text"
                    placeholder="Enter 15-digit GSTIN (e.g. 33AAAAA0000A1Z5)"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                    className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#215893]/20 focus:border-[#215893] transition-all uppercase"
                  />
                </div>
              )}
            </div>

            {error && (
              <div className="flex items-center gap-2 text-rose-600 text-xs font-bold bg-rose-50 p-3.5 rounded-xl border border-rose-100 animate-in fade-in duration-200">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-[#215893] hover:bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-xl shadow-blue-900/10 transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Creating Workspace...' : 'Launch Company Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateCompanyOnboardingModal;
