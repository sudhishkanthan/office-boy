import React, { useState } from 'react';
import { Building, Plus, Trash2, Edit, X, AlertCircle, Lock } from 'lucide-react';
import { Company } from '../types/task';
import { cn } from '../lib/utils';

interface CompanyManagementProps {
  companies: Company[];
  setCompanies: React.Dispatch<React.SetStateAction<Company[]>>;
  activeCompanyId: string;
  setActiveCompanyId: (id: string) => void;
  onSwitchCompany: (id: string) => void;
  userRole?: string;
  currentUserEmail?: string;
}

export default function CompanyManagement({
  companies,
  setCompanies,
  activeCompanyId,
  setActiveCompanyId,
  onSwitchCompany,
  userRole,
  currentUserEmail
}: CompanyManagementProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [name, setName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [hasGst, setHasGst] = useState(false);
  const [error, setError] = useState('');

  if (userRole?.toLowerCase() !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] bg-white rounded-md border border-slate-200 shadow-sm p-8 text-center space-y-4 max-w-md mx-auto my-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-550 shadow-inner">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Access Denied</h2>
          <p className="text-slate-500 text-sm font-medium leading-relaxed">
            Only administrators are authorized to access and modify company workspace configurations. Please contact your manager if you require administrative access.
          </p>
        </div>
      </div>
    );
  }

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleOpenAdd = () => {
    setEditingCompany(null);
    setName('');
    setGstNumber('');
    setHasGst(false);
    setError('');
    setShowModal(true);
  };

  const handleOpenEdit = (company: Company, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCompany(company);
    setName(company.name);
    setGstNumber(company.gstNumber || '');
    setHasGst(company.hasGst || !!company.gstNumber);
    setError('');
    setShowModal(true);
  };

  const handleSave = () => {
    if (!name.trim()) {
      setError('Company name is required.');
      return;
    }
    if (hasGst && !gstNumber.trim()) {
      setError('GSTIN is required when GST is enabled.');
      return;
    }

    if (editingCompany) {
      // Edit
      setCompanies(companies.map(c => 
        c.id === editingCompany.id 
          ? { ...c, name: name.trim(), gstNumber: hasGst ? gstNumber.trim() : '', hasGst, ownerEmail: c.ownerEmail || currentUserEmail || '' } 
          : c
      ));
    } else {
      // Add
      const newCompany: Company = {
        id: 'company_' + Date.now(),
        name: name.trim(),
        gstNumber: hasGst ? gstNumber.trim() : '',
        hasGst,
        createdAt: new Date().toLocaleDateString('en-GB'),
        ownerEmail: currentUserEmail || '',
        invitedEmails: []
      };
      setCompanies([...companies, newCompany]);
      onSwitchCompany(newCompany.id);
    }
    setShowModal(false);
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setConfirmDeleteId(id);
  };

  const confirmDelete = () => {
    if (!confirmDeleteId) return;

    const remaining = companies.filter(c => c.id !== confirmDeleteId);

    // If deleting active company, switch to remaining or empty
    if (confirmDeleteId === activeCompanyId) {
      if (remaining.length > 0) {
        onSwitchCompany(remaining[0].id);
      } else {
        onSwitchCompany('');
      }
    }

    // Clean up local storage for this company
    localStorage.removeItem(`rmk_clients_${confirmDeleteId}`);
    localStorage.removeItem(`rmk_tasks_${confirmDeleteId}`);
    localStorage.removeItem(`rmk_invoices_${confirmDeleteId}`);
    localStorage.removeItem(`rmk_transactions_${confirmDeleteId}`);

    setCompanies(remaining);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 font-display tracking-tight">Company Management</h1>
        <p className="text-slate-500 text-sm font-medium mt-1">Manage your companies and switch between them.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {companies.map((company) => {
          const isActive = company.id === activeCompanyId;
          return (
            <div
              key={company.id}
              onClick={() => {
                if (!isActive) onSwitchCompany(company.id);
              }}
              className={cn(
                "bg-white p-6 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between hover:shadow-xl hover:shadow-indigo-500/5 group min-h-[180px]",
                isActive 
                  ? "border-[#215893] ring-1 ring-[#215893]/50" 
                  : "border-slate-100"
              )}
            >
              {isActive && (
                <span className="absolute top-4 right-4 px-2.5 py-0.5 bg-[#215893]/10 text-[#215893] text-[10px] font-bold uppercase rounded-full">
                  Active
                </span>
              )}

              <div className="space-y-4">
                <div className="w-10 h-10 rounded-md bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-600 group-hover:bg-[#215893]/5 group-hover:text-[#215893] transition-all">
                  <Building className="w-5 h-5" />
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 text-lg tracking-tight group-hover:text-[#215893] transition-colors">
                    {company.name}
                  </h3>
                  <p className="text-slate-400 text-xs font-medium mt-0.5">
                    {company.gstNumber ? `GSTIN: ${company.gstNumber}` : 'No GSTIN'}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-50 mt-4 flex items-center justify-between">
                <span className="text-[10px] text-slate-400 font-bold uppercase">
                  Created: {company.createdAt}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => handleOpenEdit(company, e)}
                    className="p-1.5 text-slate-400 hover:text-[#215893] hover:bg-slate-50 rounded-lg transition-all"
                    title="Edit Company"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => handleDelete(company.id, e)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                    title="Delete Company Workspace"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {/* Add Company Card */}
        <div
          onClick={handleOpenAdd}
          className="border-2 border-dashed border-slate-200 hover:border-slate-400 hover:bg-slate-50/50 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all min-h-[180px] group"
        >
          <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-[#215893]/5 group-hover:text-[#215893] transition-all mb-3">
            <Plus className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-700 text-sm tracking-tight group-hover:text-[#215893] transition-colors">
            Add Company
          </h3>
          <p className="text-slate-400 text-[11px] font-medium mt-0.5">
            Create a new workspace
          </p>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-md shadow-2xl p-8 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 uppercase text-xs tracking-widest">
                {editingCompany ? 'Edit Company Workspace' : 'Add Company Workspace'}
              </h3>
              <button onClick={() => setShowModal(false)}>
                <X className="w-5 h-5 text-slate-400 hover:text-slate-600 transition-colors" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">
                  Company Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Acme Corp"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-[#215893] focus:ring-1 focus:ring-[#215893] text-slate-900 transition-all font-medium"
                />
              </div>

              <div className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  id="enableGst"
                  checked={hasGst}
                  onChange={(e) => {
                    setHasGst(e.target.checked);
                    if (!e.target.checked) setGstNumber('');
                  }}
                  className="rounded text-[#215893] focus:ring-[#215893] h-4 w-4"
                />
                <label htmlFor="enableGst" className="text-xs font-bold text-slate-700 select-none">
                  Enable GST Billing
                </label>
              </div>

              {hasGst && (
                <div className="animate-in fade-in slide-in-from-top-1 duration-150">
                  <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">
                    GSTIN (Required)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 33AAAAA..."
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-sm outline-none focus:border-[#215893] focus:ring-1 focus:ring-[#215893] text-slate-900 transition-all font-medium font-mono"
                  />
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 text-rose-500 text-xs font-bold bg-rose-50 p-3 rounded-md">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-widest rounded-md hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="flex-1 py-3 bg-[#215893] text-white font-bold text-xs uppercase tracking-widest rounded-md hover:bg-slate-900 transition-all shadow-xl shadow-slate-200"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-sm rounded-md shadow-2xl p-8 space-y-6 text-center animate-in zoom-in-95 duration-200">
            <div className="mx-auto w-12 h-12 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 text-lg tracking-tight">Delete Workspace?</h3>
              <p className="text-slate-500 text-sm leading-relaxed">
                This will permanently delete this company's workspace and all associated clients, audits, invoices, and ledger records. This action cannot be undone.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-widest rounded-md hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="flex-1 py-3 bg-rose-600 text-white font-bold text-xs uppercase tracking-widest rounded-md hover:bg-rose-700 transition-all shadow-xl shadow-rose-100"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
