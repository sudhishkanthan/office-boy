import React, { useState, useMemo } from 'react';
import { 
  Building2, Users, TrendingUp, DollarSign, Wallet, Plus, Trash2, 
  Edit, Check, AlertCircle, Printer, Download, ArrowRight, ShieldCheck, 
  Layers, Percent, PieChart, Landmark, MapPin, X
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Branch, CostCenter, Partner, PartnerAllocationStatement, Invoice, Transaction, Staff, Company } from '../types/task';

interface BranchPartnerManagementProps {
  companies: Company[];
  activeCompanyId: string;
  invoices: Invoice[];
  transactions: Transaction[];
  staffList: Staff[];
  userRole?: string;
}

export default function BranchPartnerManagement({
  companies,
  activeCompanyId,
  invoices,
  transactions,
  staffList,
  userRole
}: BranchPartnerManagementProps) {
  const activeCompany = companies.find(c => c.id === activeCompanyId);
  const [activeTab, setActiveTab] = useState<'branches' | 'partners'>('branches');
  const [selectedFiscalYear, setSelectedFiscalYear] = useState<string>('FY 2025-26');

  // ── 1. BRANCHES STATE ──
  const [branches, setBranches] = useState<Branch[]>(() => {
    try {
      const saved = localStorage.getItem(`rmk_branches_${activeCompanyId}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    // Initial Seed Branches if empty
    return [
      {
        id: `branch-ho-${activeCompanyId}`,
        companyId: activeCompanyId,
        code: 'HO-CHN',
        name: 'Chennai Head Office',
        city: 'Chennai',
        address: 'No. 12, Auditor Colony, Anna Salai, Chennai - 600001',
        gstNumber: activeCompany?.gstNumber || '33AAAAA0000A1Z5',
        isHeadOffice: true,
        createdAt: '01/04/2025'
      },
      {
        id: `branch-blr-${activeCompanyId}`,
        companyId: activeCompanyId,
        code: 'BR-BLR',
        name: 'Bengaluru Tech & Tax Branch',
        city: 'Bengaluru',
        address: '4th Floor, Prestige Trade Tower, Palace Road, Bengaluru - 560001',
        gstNumber: '29AAAAA0000A1Z2',
        isHeadOffice: false,
        createdAt: '15/06/2025'
      }
    ];
  });

  // ── 2. COST CENTERS STATE ──
  const [costCenters, setCostCenters] = useState<CostCenter[]>(() => {
    try {
      const saved = localStorage.getItem(`rmk_cost_centers_${activeCompanyId}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: `cc-audit-${activeCompanyId}`, companyId: activeCompanyId, branchId: `branch-ho-${activeCompanyId}`, code: 'CC-AUD', name: 'Statutory & Tax Audit Division', budget: 500000 },
      { id: `cc-gst-${activeCompanyId}`, companyId: activeCompanyId, branchId: `branch-ho-${activeCompanyId}`, code: 'CC-GST', name: 'GST & Compliance Advisory', budget: 300000 },
      { id: `cc-tech-${activeCompanyId}`, companyId: activeCompanyId, branchId: `branch-blr-${activeCompanyId}`, code: 'CC-TP', name: 'Transfer Pricing & Cross-Border Tax', budget: 450000 }
    ];
  });

  // ── 3. PARTNERS STATE ──
  const [partners, setPartners] = useState<Partner[]>(() => {
    try {
      const saved = localStorage.getItem(`rmk_partners_${activeCompanyId}`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: `partner-1-${activeCompanyId}`,
        companyId: activeCompanyId,
        name: 'CA. R. Muralidharan',
        email: 'murali@rmksrs.com',
        phone: '+91 98400 11223',
        profitSharePercentage: 55,
        capitalBalance: 1250000,
        salaryAllowance: 600000,
        drawings: 180000,
        notes: 'Senior Managing Partner - Corporate Audit & Advisory'
      },
      {
        id: `partner-2-${activeCompanyId}`,
        companyId: activeCompanyId,
        name: 'CA. S. Ramanathan',
        email: 'ramanathan@rmksrs.com',
        phone: '+91 98410 44556',
        profitSharePercentage: 45,
        capitalBalance: 950000,
        salaryAllowance: 480000,
        drawings: 140000,
        notes: 'Partner - Direct Taxes & Litigation'
      }
    ];
  });

  // Modals
  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [branchCity, setBranchCity] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [branchGst, setBranchGst] = useState('');
  const [branchIsHO, setBranchIsHO] = useState(false);

  const [showAddPartnerModal, setShowAddPartnerModal] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [partnerPsr, setPartnerPsr] = useState<number>(20);
  const [partnerCapital, setPartnerCapital] = useState<number>(500000);
  const [partnerSalary, setPartnerSalary] = useState<number>(300000);
  const [partnerDrawings, setPartnerDrawings] = useState<number>(50000);
  const [partnerNotes, setPartnerNotes] = useState('');

  // Save to LocalStorage effects
  const persistBranches = (list: Branch[]) => {
    setBranches(list);
    localStorage.setItem(`rmk_branches_${activeCompanyId}`, JSON.stringify(list));
  };
  const persistPartners = (list: Partner[]) => {
    setPartners(list);
    localStorage.setItem(`rmk_partners_${activeCompanyId}`, JSON.stringify(list));
  };

  // Branch P&L Computations
  const branchMetrics = useMemo(() => {
    return branches.map(br => {
      // Invoiced Revenue for this branch
      const branchInvoices = invoices.filter(i => i.branchId === br.id || (!i.branchId && br.isHeadOffice));
      const revenue = branchInvoices.reduce((sum, inv) => sum + (inv.amount || 0), 0);

      // Debit Expenses for this branch
      const branchExpenses = transactions.filter(t => t.type === 'Debit' && (t.branchId === br.id || (!t.branchId && br.isHeadOffice)));
      const expenses = branchExpenses.reduce((sum, tx) => sum + (tx.amount || 0), 0);

      const netProfit = revenue - expenses;
      const margin = revenue > 0 ? ((netProfit / revenue) * 100).toFixed(1) : '0';

      return {
        ...br,
        revenue,
        expenses,
        netProfit,
        margin
      };
    });
  }, [branches, invoices, transactions]);

  // Overall Firm Net Profit for Year-End Distribution
  const firmFinances = useMemo(() => {
    const totalRev = transactions.filter(t => t.type === 'Credit').reduce((sum, t) => sum + t.amount, 0) + 
      invoices.filter(i => i.status === 'Paid').reduce((sum, i) => sum + i.amount, 0);

    const totalExp = transactions.filter(t => t.type === 'Debit').reduce((sum, t) => sum + t.amount, 0);
    const netProfit = Math.max(0, totalRev - totalExp);

    // Sum of Partner Salary Allowances
    const totalPartnerSalaries = partners.reduce((sum, p) => sum + (p.salaryAllowance || 0), 0);
    const distributableProfit = Math.max(0, netProfit - totalPartnerSalaries);

    // Partner-by-partner allocation
    const allocations = partners.map(p => {
      const share = Math.round((distributableProfit * (p.profitSharePercentage || 0)) / 100);
      const closing = p.capitalBalance + p.salaryAllowance + share - p.drawings;
      return {
        partnerId: p.id,
        partnerName: p.name,
        psr: p.profitSharePercentage,
        openingCapital: p.capitalBalance,
        salaryAllowance: p.salaryAllowance,
        profitShare: share,
        drawings: p.drawings,
        closingCapital: closing
      };
    });

    return {
      totalRevenue: totalRev,
      totalExpenses: totalExp,
      netFirmProfit: netProfit,
      totalPartnerSalaries,
      distributableProfit,
      allocations
    };
  }, [transactions, invoices, partners]);

  // Total PSR Validation
  const totalPsr = partners.reduce((sum, p) => sum + Number(p.profitSharePercentage || 0), 0);

  // Add Branch Handler
  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim() || !branchCode.trim()) return;

    const newBr: Branch = {
      id: `branch_${Date.now()}`,
      companyId: activeCompanyId,
      code: branchCode.trim().toUpperCase(),
      name: branchName.trim(),
      city: branchCity.trim() || 'Chennai',
      address: branchAddress.trim(),
      gstNumber: branchGst.trim() || undefined,
      isHeadOffice: branchIsHO,
      createdAt: new Date().toLocaleDateString('en-GB')
    };

    const updated = branchIsHO 
      ? [...branches.map(b => ({ ...b, isHeadOffice: false })), newBr]
      : [...branches, newBr];

    persistBranches(updated);
    setBranchCode('');
    setBranchName('');
    setBranchCity('');
    setBranchAddress('');
    setBranchGst('');
    setBranchIsHO(false);
    setShowAddBranchModal(false);
  };

  // Add Partner Handler
  const handleAddPartner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim()) return;

    const newP: Partner = {
      id: `partner_${Date.now()}`,
      companyId: activeCompanyId,
      name: partnerName.trim(),
      email: partnerEmail.trim() || undefined,
      phone: partnerPhone.trim() || undefined,
      profitSharePercentage: partnerPsr,
      capitalBalance: partnerCapital,
      salaryAllowance: partnerSalary,
      drawings: partnerDrawings,
      notes: partnerNotes.trim()
    };

    persistPartners([...partners, newP]);
    setPartnerName('');
    setPartnerEmail('');
    setPartnerPhone('');
    setPartnerPsr(20);
    setPartnerCapital(500000);
    setPartnerSalary(300000);
    setPartnerDrawings(50000);
    setPartnerNotes('');
    setShowAddPartnerModal(false);
  };

  const handleDeletePartner = (id: string) => {
    if (window.confirm("Are you sure you want to remove this partner from the firm directory?")) {
      persistPartners(partners.filter(p => p.id !== id));
    }
  };

  const handleDeleteBranch = (id: string) => {
    if (branches.length <= 1) {
      alert("At least one head office branch must be maintained.");
      return;
    }
    if (window.confirm("Are you sure you want to delete this branch? Cost centers associated with this branch will be unassigned.")) {
      persistBranches(branches.filter(b => b.id !== id));
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300 pb-10 text-slate-900">
      
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-[#215893] to-[#174677] text-white p-6 md:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden text-left">
        <div className="space-y-2 max-w-2xl relative z-10">
          <div className="flex items-center gap-2">
            <span className="bg-[#ffd133] text-slate-950 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md tracking-wider">
              ENTERPRISE PRACTICE FINANCE
            </span>
            <span className="text-white/70 text-xs font-semibold">
              {activeCompany?.name || 'Firm Workspace'}
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-black font-display tracking-tight text-white">
            Multi-Branch Cost Centers & Partner Profit Share
          </h1>

          <p className="text-xs md:text-sm text-white/80 font-medium leading-relaxed">
            Monitor branch-wise P&L operating margins, cost center budget limits, and execute fiscal year-end partner profit sharing ratio (PSR) distributions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10 shrink-0">
          {activeTab === 'branches' ? (
            <button
              onClick={() => setShowAddBranchModal(true)}
              className="px-4 py-2.5 bg-[#ffd133] hover:bg-amber-400 text-slate-950 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Add Branch Office</span>
            </button>
          ) : (
            <button
              onClick={() => setShowAddPartnerModal(true)}
              className="px-4 py-2.5 bg-[#ffd133] hover:bg-amber-400 text-slate-950 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Add Firm Partner</span>
            </button>
          )}

          <button
            onClick={() => window.print()}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 border border-white/20 transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Financials</span>
          </button>
        </div>
      </div>

      {/* Tabs Selector */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl">
          <button
            onClick={() => setActiveTab('branches')}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-2",
              activeTab === 'branches' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
            )}
          >
            <Building2 className="w-4 h-4" />
            <span>Branch Cost Centers ({branches.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('partners')}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-2",
              activeTab === 'partners' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
            )}
          >
            <PieChart className="w-4 h-4" />
            <span>Partner Profit Allocation ({partners.length})</span>
          </button>
        </div>

        {/* Fiscal Year Selector */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase text-slate-400">Fiscal Period:</span>
          <select
            value={selectedFiscalYear}
            onChange={(e) => setSelectedFiscalYear(e.target.value)}
            className="p-1.5 px-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-[#215893] shadow-sm outline-none cursor-pointer"
          >
            <option value="FY 2025-26">FY 2025-26 (Current)</option>
            <option value="FY 2024-25">FY 2024-25 (Prior Year)</option>
            <option value="FY 2023-24">FY 2023-24</option>
          </select>
        </div>
      </div>

      {/* ── 1. BRANCH COST CENTERS VIEW ── */}
      {activeTab === 'branches' && (
        <div className="space-y-6 text-left">
          
          {/* Branch Performance KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {branchMetrics.map(br => (
              <div 
                key={br.id}
                className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 bg-blue-50 text-[#215893] border border-blue-100 rounded-lg text-[10px] font-mono font-black uppercase">
                      {br.code}
                    </span>
                    {br.isHeadOffice && (
                      <span className="px-2 py-0.5 bg-[#ffd133] text-slate-950 rounded-md text-[9px] font-black uppercase tracking-wider">
                        HEAD OFFICE
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-black text-slate-900 mt-2">
                    {br.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>{br.city} • {br.address || 'Standard Location'}</span>
                  </p>
                </div>

                {/* Branch Financials Mini Grid */}
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Billed Revenue:</span>
                    <span className="font-mono font-bold text-slate-900">₹{br.revenue.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Branch Expenses:</span>
                    <span className="font-mono font-bold text-rose-600">₹{br.expenses.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs font-black">
                    <span className="text-slate-700">Net Operating Margin:</span>
                    <span className={cn(
                      "font-mono",
                      br.netProfit >= 0 ? "text-emerald-700" : "text-rose-600"
                    )}>
                      ₹{br.netProfit.toLocaleString('en-IN')} ({br.margin}%)
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[10px] text-slate-400">
                  <span>GSTIN: {br.gstNumber || 'Unregistered'}</span>
                  <button
                    onClick={() => handleDeleteBranch(br.id)}
                    className="text-rose-500 hover:text-rose-700 font-bold uppercase transition-colors"
                  >
                    Delete Branch
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Cost Centers Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 font-display">
                  Practice Cost Centers & Overhead Allocation
                </h3>
                <p className="text-xs text-slate-500">
                  Track divisional budgets and expenditures across practice service units.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3.5">Code</th>
                    <th className="p-3.5">Cost Center Name</th>
                    <th className="p-3.5">Assigned Branch</th>
                    <th className="p-3.5 text-right">Annual Budget (₹)</th>
                    <th className="p-3.5 text-right">Actual Incurred (₹)</th>
                    <th className="p-3.5 text-right">Budget Utilization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {costCenters.map(cc => {
                    const parentBr = branches.find(b => b.id === cc.branchId);
                    const incurred = transactions
                      .filter(t => t.type === 'Debit' && t.costCenterId === cc.id)
                      .reduce((sum, t) => sum + t.amount, 0);
                    const utilPercent = cc.budget ? Math.min(100, Math.round((incurred / cc.budget) * 100)) : 0;

                    return (
                      <tr key={cc.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3.5 font-mono font-bold text-[#215893]">{cc.code}</td>
                        <td className="p-3.5 font-bold text-slate-900">{cc.name}</td>
                        <td className="p-3.5 text-slate-600 font-semibold">{parentBr?.name || 'Head Office'}</td>
                        <td className="p-3.5 text-right font-mono font-bold text-slate-900">
                          ₹{(cc.budget || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold text-rose-600">
                          ₹{incurred.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3.5 text-right font-mono">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-black",
                            utilPercent > 80 ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                          )}>
                            {utilPercent}%
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. PARTNER PROFIT SHARE ALLOCATION VIEW ── */}
      {activeTab === 'partners' && (
        <div className="space-y-6 text-left">
          
          {/* PSR Validation Alert */}
          {totalPsr !== 100 && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-amber-800 text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                <span className="font-bold">
                  Attention: Total Partner Profit Sharing Ratio (PSR) currently equals {totalPsr}%. It must strictly equal 100% for audit and tax compliance.
                </span>
              </div>
              <span className="font-mono font-black text-amber-900 bg-amber-200/50 px-2 py-1 rounded">
                Remaining: {100 - totalPsr}%
              </span>
            </div>
          )}

          {/* Firm Year-End Divisible Profit Breakdown Card */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Total Firm Gross Revenue</span>
              <span className="text-xl font-black font-mono text-slate-900">₹{firmFinances.totalRevenue.toLocaleString('en-IN')}</span>
              <p className="text-[10px] text-slate-400">Total fees & receipts credited</p>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Operating Overhead Expenses</span>
              <span className="text-xl font-black font-mono text-rose-600">₹{firmFinances.totalExpenses.toLocaleString('en-IN')}</span>
              <p className="text-[10px] text-slate-400">Office rent, staff, electricity & tech</p>
            </div>

            <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Partner Salary Remuneration</span>
              <span className="text-xl font-black font-mono text-blue-600">₹{firmFinances.totalPartnerSalaries.toLocaleString('en-IN')}</span>
              <p className="text-[10px] text-slate-400">Allowed under Sec 40(b) of IT Act</p>
            </div>

            <div className="p-5 rounded-3xl bg-gradient-to-br from-[#215893] to-slate-900 text-white shadow-lg space-y-1">
              <span className="text-[10px] font-bold text-[#ffd133] uppercase tracking-widest block">Net Divisible Profit for PSR</span>
              <span className="text-xl font-black font-mono text-white">₹{firmFinances.distributableProfit.toLocaleString('en-IN')}</span>
              <p className="text-[10px] text-white/70">To be shared as per partnership ratio</p>
            </div>
          </div>

          {/* Partner Capital Account & Distribution Schedule Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 font-display">
                  Partner Capital Account & Profit Distribution Schedule
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Statement prepared for Partnership Tax Return & Audit Report for {selectedFiscalYear}.
                </p>
              </div>

              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Partner Statement</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Partner Name</th>
                    <th className="p-3.5 text-center">PSR Ratio</th>
                    <th className="p-3.5 text-right">Opening Capital (₹)</th>
                    <th className="p-3.5 text-right">Salary Remuneration (₹)</th>
                    <th className="p-3.5 text-right">Profit Share (₹)</th>
                    <th className="p-3.5 text-right">Drawings Deducted (₹)</th>
                    <th className="p-3.5 text-right">Closing Capital Balance (₹)</th>
                    <th className="p-3.5 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {firmFinances.allocations.map(item => (
                    <tr key={item.partnerId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="p-3.5 font-bold text-slate-900">
                        {item.partnerName}
                      </td>
                      <td className="p-3.5 text-center font-mono font-black text-[#215893]">
                        <span className="bg-blue-50 px-2.5 py-1 rounded-md">
                          {item.psr}%
                        </span>
                      </td>
                      <td className="p-3.5 text-right font-mono font-semibold text-slate-800">
                        ₹{item.openingCapital.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3.5 text-right font-mono font-semibold text-blue-700">
                        + ₹{item.salaryAllowance.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-emerald-700">
                        + ₹{item.profitShare.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3.5 text-right font-mono font-semibold text-rose-600">
                        - ₹{item.drawings.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3.5 text-right font-mono font-black text-slate-950 text-sm bg-slate-50/60">
                        ₹{item.closingCapital.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          onClick={() => handleDeletePartner(item.partnerId)}
                          className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg"
                          title="Remove Partner"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── ADD BRANCH MODAL ── */}
      {showAddBranchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200 text-left">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 md:p-8 space-y-6 border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-base font-display">
                Create New Branch Office
              </h3>
              <button onClick={() => setShowAddBranchModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddBranch} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    Branch Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BR-HYD"
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 uppercase"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    City <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hyderabad"
                    value={branchCity}
                    onChange={(e) => setBranchCity(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                  Branch Office Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Hyderabad Advisory & Tax Branch"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                  Office Address
                </label>
                <input
                  type="text"
                  placeholder="Plot 45, HITEC City, Hyderabad"
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                  State GSTIN (Optional)
                </label>
                <input
                  type="text"
                  placeholder="36AAAAA0000A1Z9"
                  value={branchGst}
                  onChange={(e) => setBranchGst(e.target.value.toUpperCase())}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 uppercase"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="branchHo"
                  checked={branchIsHO}
                  onChange={(e) => setBranchIsHO(e.target.checked)}
                  className="w-4 h-4 rounded text-[#215893] cursor-pointer"
                />
                <label htmlFor="branchHo" className="text-xs font-bold text-slate-800 cursor-pointer select-none">
                  Set as Primary Head Office
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddBranchModal(false)}
                  className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-[#215893] text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-slate-900 shadow-md transition-all cursor-pointer"
                >
                  Create Branch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── ADD PARTNER MODAL ── */}
      {showAddPartnerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200 text-left">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 md:p-8 space-y-6 border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-base font-display">
                Add Partnership Member
              </h3>
              <button onClick={() => setShowAddPartnerModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddPartner} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                  Partner Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CA. K. Srinivasan"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    Profit Share Ratio (% PSR) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={100}
                    value={partnerPsr}
                    onChange={(e) => setPartnerPsr(Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    Opening Capital (₹)
                  </label>
                  <input
                    type="number"
                    value={partnerCapital}
                    onChange={(e) => setPartnerCapital(Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    Annual Salary / Remuneration (₹)
                  </label>
                  <input
                    type="number"
                    value={partnerSalary}
                    onChange={(e) => setPartnerSalary(Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    Current Year Drawings (₹)
                  </label>
                  <input
                    type="number"
                    value={partnerDrawings}
                    onChange={(e) => setPartnerDrawings(Number(e.target.value))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                  Designation / Specialization Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Audit Partner - Banking & NBFC"
                  value={partnerNotes}
                  onChange={(e) => setPartnerNotes(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddPartnerModal(false)}
                  className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-[#215893] text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-slate-900 shadow-md transition-all cursor-pointer"
                >
                  Save Partner
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
