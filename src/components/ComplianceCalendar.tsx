import { officeDay,addDays,lateDays } from '../lib/business';
import React, { useState, useMemo } from 'react';
import { 
  Calendar as CalendarIcon, Clock, AlertTriangle, Calculator, FileText, 
  CheckCircle2, ChevronLeft, ChevronRight, Search, Filter, Plus, 
  Printer, Copy, Check, ShieldAlert, ArrowRight, ExternalLink, RefreshCw, X
} from 'lucide-react';
import { cn } from '../lib/utils';
import { Task, Client, ComplianceEvent, ComplianceCategory, PenaltyCalculationRequest, PenaltyCalculationResult } from '../types/task';

interface ComplianceCalendarProps {
  tasks: Task[];
  clients: Client[];
  activeCompanyId?: string;
  companyName?: string;
}

// Built-in Indian Statutory Deadlines Knowledge Base
const getStatutoryEvents = (year: number, month: number): ComplianceEvent[] => {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const monthStr = pad(month);

  const events: ComplianceEvent[] = [
    {
      id: `stat-tds-deposit-${year}-${monthStr}`,
      title: 'TDS / TCS Monthly Deposit',
      category: 'TDS',
      dueDate: `${year}-${monthStr}-07`,
      frequency: 'Monthly',
      description: 'Deposit of Tax Deducted/Collected at Source under Section 200(3) for preceding month challan ITNS 281.',
      applicableSection: 'Section 200(3) & 201(1A)',
      standardPenaltyDescription: '1.5% interest per month on delayed deposit under Section 201(1A).',
      isStatutory: true
    },
    {
      id: `stat-gstr1-${year}-${monthStr}`,
      title: 'GSTR-1 Monthly Return Filing',
      category: 'GST',
      dueDate: `${year}-${monthStr}-11`,
      frequency: 'Monthly',
      description: 'Statement of Outward supplies of goods or services for monthly taxpayers under Section 37.',
      applicableSection: 'Section 37 & 47',
      standardPenaltyDescription: '₹50/day (₹20/day for NIL returns) late fee under Section 47.',
      isStatutory: true
    },
    {
      id: `stat-pf-esi-${year}-${monthStr}`,
      title: 'PF & ESI Monthly Contribution Deposit',
      category: 'PF/ESI',
      dueDate: `${year}-${monthStr}-15`,
      frequency: 'Monthly',
      description: 'Electronic Challan cum Return (ECR) for Provident Fund and ESIC payment for preceding wage month.',
      applicableSection: 'EPF & MP Act 1952',
      standardPenaltyDescription: 'Damages ranging from 5% to 25% p.a. plus 12% penal interest.',
      isStatutory: true
    },
    {
      id: `stat-gstr3b-${year}-${monthStr}`,
      title: 'GSTR-3B Monthly Return & Tax Settlement',
      category: 'GST',
      dueDate: `${year}-${monthStr}-20`,
      frequency: 'Monthly',
      description: 'Summary return of inward and outward supplies along with net cash tax payment for monthly filers.',
      applicableSection: 'Section 39, 47 & 50',
      standardPenaltyDescription: '₹50/day late fee + 18% p.a. interest on net cash tax liability.',
      isStatutory: true
    }
  ];

  // Advance Tax Installments
  if (month === 6) {
    events.push({
      id: `stat-advtax-q1-${year}`,
      title: 'Advance Tax 1st Installment (15%)',
      category: 'Income Tax',
      dueDate: `${year}-06-15`,
      frequency: 'Quarterly',
      description: 'Payment of first installment of Advance Tax (15% of estimated tax liability) for Corporate & Non-Corporate taxpayers.',
      applicableSection: 'Section 208, 211 & 234C',
      standardPenaltyDescription: 'Simple interest @ 1% per month under Section 234C on deferment.',
      isStatutory: true
    });
  } else if (month === 9) {
    events.push({
      id: `stat-advtax-q2-${year}`,
      title: 'Advance Tax 2nd Installment (45%)',
      category: 'Income Tax',
      dueDate: `${year}-09-15`,
      frequency: 'Quarterly',
      description: 'Payment of second installment of Advance Tax (cumulative 45% of estimated tax liability).',
      applicableSection: 'Section 211 & 234C',
      standardPenaltyDescription: 'Simple interest @ 1% per month under Section 234C.',
      isStatutory: true
    });
    events.push({
      id: `stat-tax-audit-${year}`,
      title: 'Tax Audit Report (Form 3CA/3CB-3CD)',
      category: 'Income Tax',
      dueDate: `${year}-09-30`,
      frequency: 'Annual',
      description: 'Filing of Audit Report under Section 44AB for corporate taxpayers and businesses requiring statutory tax audit.',
      applicableSection: 'Section 44AB & 271B',
      standardPenaltyDescription: 'Penalty of 0.5% of turnover or ₹1,50,000 (whichever is less) under Section 271B.',
      isStatutory: true
    });
  } else if (month === 12) {
    events.push({
      id: `stat-advtax-q3-${year}`,
      title: 'Advance Tax 3rd Installment (75%)',
      category: 'Income Tax',
      dueDate: `${year}-12-15`,
      frequency: 'Quarterly',
      description: 'Payment of third installment of Advance Tax (cumulative 75% of estimated tax liability).',
      applicableSection: 'Section 211 & 234C',
      standardPenaltyDescription: 'Simple interest @ 1% per month under Section 234C.',
      isStatutory: true
    });
    events.push({
      id: `stat-gstr9-${year}`,
      title: 'GSTR-9 & 9C Annual GST Reconciliation',
      category: 'GST',
      dueDate: `${year}-12-31`,
      frequency: 'Annual',
      description: 'Annual GST Return (GSTR-9) and Reconciliation Statement (GSTR-9C) for the preceding Financial Year.',
      applicableSection: 'Section 44 & 47(2)',
      standardPenaltyDescription: '₹200/day (capped at 0.50% of turnover in state/UT).',
      isStatutory: true
    });
  } else if (month === 3) {
    events.push({
      id: `stat-advtax-q4-${year}`,
      title: 'Advance Tax 4th Installment (100%)',
      category: 'Income Tax',
      dueDate: `${year}-03-15`,
      frequency: 'Quarterly',
      description: 'Payment of final installment of Advance Tax (100% of estimated tax liability).',
      applicableSection: 'Section 211 & 234C',
      standardPenaltyDescription: 'Simple interest @ 1% per month under Section 234C.',
      isStatutory: true
    });
  } else if (month === 7) {
    events.push({
      id: `stat-itr-non-audit-${year}`,
      title: 'ITR Filing (Non-Audit Cases)',
      category: 'Income Tax',
      dueDate: `${year}-07-31`,
      frequency: 'Annual',
      description: 'Filing of Income Tax Return for Individuals, HUFs, and non-audit partnerships for preceding Assessment Year.',
      applicableSection: 'Section 139(1) & 234F',
      standardPenaltyDescription: 'Late fee up to ₹5,000 under Section 234F + 1% interest per month under Section 234A.',
      isStatutory: true
    });
    events.push({
      id: `stat-tds-q1-${year}`,
      title: 'Quarterly TDS Return (Q1: Form 24Q/26Q)',
      category: 'TDS',
      dueDate: `${year}-07-31`,
      frequency: 'Quarterly',
      description: 'Quarterly statement of tax deducted for quarter ending 30th June.',
      applicableSection: 'Section 200(3) & 234E',
      standardPenaltyDescription: 'Late fee of ₹200 per day under Section 234E (capped at TDS amount).',
      isStatutory: true
    });
  } else if (month === 10) {
    events.push({
      id: `stat-tds-q2-${year}`,
      title: 'Quarterly TDS Return (Q2: Form 24Q/26Q)',
      category: 'TDS',
      dueDate: `${year}-10-31`,
      frequency: 'Quarterly',
      description: 'Quarterly statement of tax deducted for quarter ending 30th September.',
      applicableSection: 'Section 200(3) & 234E',
      standardPenaltyDescription: 'Late fee of ₹200 per day under Section 234E.',
      isStatutory: true
    });
    events.push({
      id: `stat-mca-aoc4-${year}`,
      title: 'MCA Form AOC-4 (Financial Statements)',
      category: 'MCA',
      dueDate: `${year}-10-30`,
      frequency: 'Annual',
      description: 'Filing of Audited Financial Statements with Registrar of Companies (ROC) within 30 days of AGM.',
      applicableSection: 'Section 137 & 403',
      standardPenaltyDescription: 'Additional fee of ₹100 per day without cap under Section 403.',
      isStatutory: true
    });
  } else if (month === 11) {
    events.push({
      id: `stat-mca-mgt7-${year}`,
      title: 'MCA Form MGT-7 (Annual Return)',
      category: 'MCA',
      dueDate: `${year}-11-29`,
      frequency: 'Annual',
      description: 'Filing of Annual Return of company with ROC within 60 days of AGM.',
      applicableSection: 'Section 92 & 403',
      standardPenaltyDescription: 'Additional fee of ₹100 per day without cap under Section 403.',
      isStatutory: true
    });
  } else if (month === 1) {
    events.push({
      id: `stat-tds-q3-${year}`,
      title: 'Quarterly TDS Return (Q3: Form 24Q/26Q)',
      category: 'TDS',
      dueDate: `${year}-01-31`,
      frequency: 'Quarterly',
      description: 'Quarterly statement of tax deducted for quarter ending 31st December.',
      applicableSection: 'Section 200(3) & 234E',
      standardPenaltyDescription: 'Late fee of ₹200 per day under Section 234E.',
      isStatutory: true
    });
  } else if (month === 5) {
    events.push({
      id: `stat-tds-q4-${year}`,
      title: 'Quarterly TDS Return (Q4: Form 24Q/26Q)',
      category: 'TDS',
      dueDate: `${year}-05-31`,
      frequency: 'Quarterly',
      description: 'Quarterly statement of tax deducted for quarter ending 31st March.',
      applicableSection: 'Section 200(3) & 234E',
      standardPenaltyDescription: 'Late fee of ₹200 per day under Section 234E.',
      isStatutory: true
    });
  }

  return events;
};

export default function ComplianceCalendar({
  tasks,
  clients,
  activeCompanyId,
  companyName = 'RMK SRS & ASSOCIATES'
}: ComplianceCalendarProps) {
  const today = officeDay();
  const [currentYear, setCurrentYear] = useState<number>(Number(today.slice(0,4)));
  const [currentMonth, setCurrentMonth] = useState<number>(Number(today.slice(5,7))); // 1-12
  const [selectedCategory, setSelectedCategory] = useState<ComplianceCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'calendar' | 'deadlines' | 'calculator'>('calendar');

  // Custom User/Firm Deadlines
  const [calendarVersion, setCalendarVersion] = useState(0);
  const customEvents = useMemo<ComplianceEvent[]>(() => {
    try {
      const saved = localStorage.getItem(`rmk_custom_compliance_${activeCompanyId || 'default'}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }, [calendarVersion,activeCompanyId]);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ComplianceCategory>('GST');
  const [newDueDate, setNewDueDate] = useState('');
  const [newFrequency, setNewFrequency] = useState<ComplianceEvent['frequency']>('Monthly');
  const [newDesc, setNewDesc] = useState('');

  // Penalty Calculator States
  const [calcType, setCalcType] = useState<'GST' | 'INCOME_TAX' | 'TDS' | 'MCA'>('GST');
  const [calcDueDate, setCalcDueDate] = useState(`${currentYear}-${currentMonth.toString().padStart(2, '0')}-20`);
  const [calcFilingDate, setCalcFilingDate] = useState(today);
  const [calcTaxLiability, setCalcTaxLiability] = useState<number>(25000);
  const [calcIsNil, setCalcIsNil] = useState(false);
  const [calcAnnualIncome, setCalcAnnualIncome] = useState<number>(750000);
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Month navigation
  const handlePrevMonth = () => {
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Merge statutory + custom events
  const allEvents = useMemo(() => {
    const statutory = getStatutoryEvents(currentYear, currentMonth);
    const customForMonth = customEvents.filter(e => {
      const parts = e.dueDate.split('-');
      return parseInt(parts[0]) === currentYear && parseInt(parts[1]) === currentMonth;
    });
    return [...statutory, ...customForMonth].sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  }, [currentYear, currentMonth, customEvents]);

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return allEvents.filter(ev => {
      const matchCat = selectedCategory === 'All' || ev.category === selectedCategory;
      const matchSearch = !searchQuery.trim() || 
        ev.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ev.applicableSection?.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [allEvents, selectedCategory, searchQuery]);

  // Add Custom Event Handler
  const handleAddCustomEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !addDays(newDueDate,0)) return;

    const newEv: ComplianceEvent = {
      id: `custom-event-${Date.now()}`,
      title: newTitle.trim(),
      category: newCategory,
      dueDate: newDueDate,
      frequency: newFrequency,
      description: newDesc.trim() || 'Internal Firm Compliance Deadline',
      isStatutory: false,
      companyId: activeCompanyId
    };

    const updated = [...customEvents, newEv];
    setCalendarVersion(v=>v+1);
    localStorage.setItem(`rmk_custom_compliance_${activeCompanyId || 'default'}`, JSON.stringify(updated));
    window.dispatchEvent(new Event('office-boy-deadlines'));

    setNewTitle('');
    setNewDueDate('');
    setNewDesc('');
    setShowAddModal(false);
  };

  // Penalty Calculation Engine
  const penaltyResult: PenaltyCalculationResult = useMemo(() => {
    const delayDays = lateDays(calcDueDate,calcFilingDate);
    if (delayDays === null) return {lateFee:0,interest:0,totalPenalty:0,
      breakdown:['Enter valid due and filing dates.'],applicableSections:[]};

    let lateFee = 0;
    let interest = 0;
    const breakdown: string[] = [];
    const sections: string[] = [];

    if (delayDays === 0) {
      return {
        lateFee: 0,
        interest: 0,
        totalPenalty: 0,
        breakdown: ['No delay detected. Return filed on or before statutory due date.'],
        applicableSections: []
      };
    }

    if (calcType === 'GST') {
      sections.push('Section 47 (Late Fee)', 'Section 50 (Interest on Net Cash Liability)');
      // Section 47: ₹50/day (₹25 CGST + ₹25 SGST) or ₹20/day for NIL
      const ratePerDay = calcIsNil ? 20 : 50;
      lateFee = Math.min(10000, delayDays * ratePerDay);
      breakdown.push(`Late fee under Sec 47: ${delayDays} days × ₹${ratePerDay}/day = ₹${lateFee.toLocaleString('en-IN')}`);

      // Section 50: Interest @ 18% p.a. on net cash liability
      if (!calcIsNil && calcTaxLiability > 0) {
        interest = Math.round((calcTaxLiability * 0.18 * delayDays) / 365);
        breakdown.push(`Interest under Sec 50: (₹${calcTaxLiability.toLocaleString('en-IN')} × 18% × ${delayDays} days) / 365 = ₹${interest.toLocaleString('en-IN')}`);
      }
    } else if (calcType === 'INCOME_TAX') {
      sections.push('Section 234F (Late Fee)', 'Section 234A (Interest for Delay)');
      // Section 234F: ₹1,000 if total income <= 5L, else ₹5,000
      lateFee = calcAnnualIncome <= 500000 ? 1000 : 5000;
      breakdown.push(`Late fee under Sec 234F: ₹${lateFee.toLocaleString('en-IN')} (Based on total income of ₹${calcAnnualIncome.toLocaleString('en-IN')})`);

      // Section 234A: 1% per month or part of month
      const delayMonths = Math.ceil(delayDays / 30);
      if (calcTaxLiability > 0) {
        interest = Math.round(calcTaxLiability * 0.01 * delayMonths);
        breakdown.push(`Interest under Sec 234A: ₹${calcTaxLiability.toLocaleString('en-IN')} × 1% × ${delayMonths} month(s) = ₹${interest.toLocaleString('en-IN')}`);
      }
    } else if (calcType === 'TDS') {
      sections.push('Section 234E (Late Fee)', 'Section 201(1A) (Interest for Late Payment)');
      // Section 234E: ₹200/day capped at total TDS amount
      const rawFee = delayDays * 200;
      lateFee = calcTaxLiability > 0 ? Math.min(calcTaxLiability, rawFee) : rawFee;
      breakdown.push(`Late fee under Sec 234E: ${delayDays} days × ₹200/day = ₹${lateFee.toLocaleString('en-IN')}${calcTaxLiability > 0 && rawFee > calcTaxLiability ? ' (Capped at total TDS amount)' : ''}`);

      // Section 201(1A): 1.5% per month for late payment
      const delayMonths = Math.ceil(delayDays / 30);
      if (calcTaxLiability > 0) {
        interest = Math.round(calcTaxLiability * 0.015 * delayMonths);
        breakdown.push(`Interest under Sec 201(1A): ₹${calcTaxLiability.toLocaleString('en-IN')} × 1.5% × ${delayMonths} month(s) = ₹${interest.toLocaleString('en-IN')}`);
      }
    } else if (calcType === 'MCA') {
      sections.push('Section 403 of Companies Act, 2013');
      // MCA: ₹100 per day additional fee
      lateFee = delayDays * 100;
      breakdown.push(`Additional ROC Filing Fee: ${delayDays} days × ₹100/day = ₹${lateFee.toLocaleString('en-IN')}`);
    }

    return {
      lateFee,
      interest,
      totalPenalty: lateFee + interest,
      breakdown,
      applicableSections: sections
    };
  }, [calcType, calcDueDate, calcFilingDate, calcTaxLiability, calcIsNil, calcAnnualIncome]);

  // Copy Notice for Client
  const handleCopyNotice = () => {
    if (lateDays(calcDueDate,calcFilingDate) === null) return;
    const noticeText = `STATUTORY LATE FILING & PENALTY ESTIMATE
Prepared by: ${companyName}
Act / Filing: ${calcType}
Statutory Due Date: ${calcDueDate}
Filing Date: ${calcFilingDate}
Delay Duration: ${lateDays(calcDueDate,calcFilingDate) ?? '—'} Days

ESTIMATED COMPUTATION:
• Late Filing Fee: ₹${penaltyResult.lateFee.toLocaleString('en-IN')}
• Statutory Interest: ₹${penaltyResult.interest.toLocaleString('en-IN')}
• TOTAL ESTIMATED PENALTY: ₹${penaltyResult.totalPenalty.toLocaleString('en-IN')}

Applicable Sections: ${penaltyResult.applicableSections.join(', ')}
Details:
${penaltyResult.breakdown.map(b => ` - ${b}`).join('\n')}

Note: This is an automated preliminary estimate as per Indian Taxation Laws. Exact challan payment must be confirmed against portal assessment.`;

    navigator.clipboard.writeText(noticeText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2000);
  };

  const categories: Array<ComplianceCategory | 'All'> = ['All', 'GST', 'Income Tax', 'TDS', 'MCA', 'PF/ESI'];

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300 pb-10 text-slate-900">
      
      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-[#215893] to-[#163f6d] text-white p-6 md:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute right-[-30px] top-[-30px] w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none" />

        <div className="space-y-2 max-w-2xl relative z-10 text-left">
          <div className="flex items-center gap-2">
            <span className="bg-[#ffd133] text-slate-950 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md tracking-wider">
              STATUTORY COMPLIANCE SUITE
            </span>
            <span className="text-white/70 text-xs font-semibold">
              CBDT • GSTN • MCA • EPFO
            </span>
          </div>

          <h1 className="text-2xl md:text-3xl font-black font-display tracking-tight text-white">
            Tax Compliance Calendar & Penalty Calculator
          </h1>

          <p className="text-xs md:text-sm text-white/80 font-medium leading-relaxed">
            Monitor statutory deadlines across GST, Income Tax, TDS, and MCA. Prevent client penalties with automated Section 47/50, 234F, and 234E estimations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10 shrink-0">
          <button
            onClick={() => setActiveTab('calculator')}
            className={cn(
              "px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-md",
              activeTab === 'calculator'
                ? "bg-[#ffd133] text-slate-950"
                : "bg-white/10 hover:bg-white/20 text-white border border-white/20"
            )}
          >
            <Calculator className="w-4 h-4" />
            <span>Penalty Calculator</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 bg-white text-[#215893] hover:bg-slate-100 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Custom Deadline</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs Selector */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl">
          <button
            onClick={() => setActiveTab('calendar')}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
              activeTab === 'calendar' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
            )}
          >
            Calendar View
          </button>
          <button
            onClick={() => setActiveTab('deadlines')}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
              activeTab === 'deadlines' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
            )}
          >
            All Deadlines ({filteredEvents.length})
          </button>
          <button
            onClick={() => setActiveTab('calculator')}
            className={cn(
              "px-5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer",
              activeTab === 'calculator' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
            )}
          >
            Penalty Engine
          </button>
        </div>

        {/* Month Selector Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevMonth}
            className="p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-700 transition-all cursor-pointer shadow-sm"
            title="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="px-4 py-1.5 bg-white border border-slate-200 rounded-xl font-display font-black text-sm text-[#215893] shadow-sm select-none">
            {monthNames[currentMonth - 1]} {currentYear}
          </div>

          <button
            onClick={handleNextMonth}
            className="p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-slate-700 transition-all cursor-pointer shadow-sm"
            title="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter Bar (for Calendar and Deadlines views) */}
      {activeTab !== 'calculator' && (
        <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          {/* Category Badges */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto no-scrollbar">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer",
                  selectedCategory === cat
                    ? "bg-[#215893] text-white shadow-sm"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search circular / section..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-[#215893] focus:bg-white transition-all"
            />
          </div>
        </div>
      )}

      {/* ── 1. CALENDAR VIEW ── */}
      {activeTab === 'calendar' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredEvents.map(event => {
              const [y, m, d] = event.dueDate.split('-');
              const isPast = event.dueDate < today;
              const isDueToday = event.dueDate === today;

              // Cross check against tasks
              const relevantTasks = tasks.filter(t => {
                if (event.category === 'GST') return t.type === 'GST';
                if (event.category === 'Income Tax') return t.type === 'Tax';
                if (event.category === 'TDS') return t.type === 'Statutory' || t.tdsSection;
                return true;
              });
              const completedCount = relevantTasks.filter(t => t.status === 'Completed').length;
              const pendingCount = relevantTasks.length - completedCount;

              return (
                <div
                  key={event.id}
                  className={cn(
                    "p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-4 hover:shadow-md text-left relative",
                    isDueToday 
                      ? "border-amber-400 bg-amber-50/20 ring-2 ring-amber-400/20" 
                      : isPast 
                        ? "border-slate-200 bg-slate-50/30" 
                        : "border-slate-200 bg-white hover:border-[#215893]/40"
                  )}
                >
                  <div className="space-y-3">
                    {/* Header: Day Badge & Category */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex flex-col items-center justify-center font-bold shadow-sm shrink-0 border",
                          isDueToday 
                            ? "bg-amber-500 text-white border-amber-600" 
                            : isPast 
                              ? "bg-slate-100 text-slate-700 border-slate-200" 
                              : "bg-blue-50 text-[#215893] border-blue-100"
                        )}>
                          <span className="text-[9px] uppercase leading-none">{monthNames[parseInt(m) - 1].slice(0, 3)}</span>
                          <span className="text-sm font-black leading-none mt-0.5">{parseInt(d)}</span>
                        </div>
                        <div>
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider",
                            event.category === 'GST' && "bg-blue-50 text-blue-700 border border-blue-100",
                            event.category === 'Income Tax' && "bg-emerald-50 text-emerald-700 border border-emerald-100",
                            event.category === 'TDS' && "bg-purple-50 text-purple-700 border border-purple-100",
                            event.category === 'MCA' && "bg-amber-50 text-amber-700 border border-amber-100",
                            event.category === 'PF/ESI' && "bg-rose-50 text-rose-700 border border-rose-100",
                            event.category === 'Custom' && "bg-slate-100 text-slate-700 border border-slate-200"
                          )}>
                            {event.category}
                          </span>
                        </div>
                      </div>

                      {isDueToday ? (
                        <span className="px-2 py-0.5 bg-amber-500 text-white text-[9px] font-black uppercase rounded-full animate-pulse">
                          DUE TODAY
                        </span>
                      ) : isPast ? (
                        <span className="text-[10px] font-bold text-slate-400 uppercase">
                          Passed
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-600 uppercase">
                          Upcoming
                        </span>
                      )}
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h3 className="text-sm font-black text-slate-900 leading-snug">
                        {event.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 font-medium leading-relaxed mt-1 line-clamp-2">
                        {event.description}
                      </p>
                    </div>

                    {/* Section & Penalty preview */}
                    {event.applicableSection && (
                      <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[10px] text-slate-600 font-mono space-y-1">
                        <div className="font-bold text-[#215893]">Section: {event.applicableSection}</div>
                        {event.standardPenaltyDescription && (
                          <div className="text-slate-500 font-sans text-[10px] flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                            <span>{event.standardPenaltyDescription}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Firm Client Status Cross-Check */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-semibold">
                      Firm Client Progress:
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                        {completedCount} Done
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">
                        {pendingCount} Pending
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 2. ALL DEADLINES TABLE VIEW ── */}
      {activeTab === 'deadlines' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden text-left">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                <tr>
                  <th className="p-4">Due Date</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Compliance Title</th>
                  <th className="p-4">Applicable Act / Section</th>
                  <th className="p-4">Statutory Late Fee / Penalty</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.map(event => (
                  <tr key={event.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="p-4 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {event.dueDate}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider",
                        event.category === 'GST' && "bg-blue-50 text-blue-700 border border-blue-100",
                        event.category === 'Income Tax' && "bg-emerald-50 text-emerald-700 border border-emerald-100",
                        event.category === 'TDS' && "bg-purple-50 text-purple-700 border border-purple-100",
                        event.category === 'MCA' && "bg-amber-50 text-amber-700 border border-amber-100",
                        event.category === 'PF/ESI' && "bg-rose-50 text-rose-700 border border-rose-100"
                      )}>
                        {event.category}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-slate-900">
                      <div>{event.title}</div>
                      <div className="text-[10px] text-slate-400 font-normal mt-0.5">{event.description}</div>
                    </td>
                    <td className="p-4 font-mono text-slate-700 font-semibold whitespace-nowrap">
                      {event.applicableSection || 'N/A'}
                    </td>
                    <td className="p-4 text-slate-600 text-[11px] font-medium max-w-xs">
                      {event.standardPenaltyDescription || 'Standard Interest / Fee'}
                    </td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => {
                          setCalcDueDate(event.dueDate);
                          setCalcType(event.category === 'GST' ? 'GST' : event.category === 'TDS' ? 'TDS' : event.category === 'MCA' ? 'MCA' : 'INCOME_TAX');
                          setActiveTab('calculator');
                        }}
                        className="px-3 py-1.5 bg-[#215893]/10 hover:bg-[#215893] hover:text-white text-[#215893] rounded-lg font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer"
                      >
                        Calculate Penalty
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 3. INTERACTIVE PENALTY CALCULATOR ── */}
      {activeTab === 'calculator' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
          
          {/* Left Column: Calculator Configuration Form */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-900 font-display tracking-tight">
                  Statutory Late Fee & Interest Estimator
                </h2>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Calculate late filing fees and interest according to CGST Act, Income Tax Act, and Companies Act.
                </p>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {(['GST', 'INCOME_TAX', 'TDS', 'MCA'] as const).map(t => (
                  <button
                    key={t}
                    onClick={() => setCalcType(t)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer",
                      calcType === t ? "bg-[#215893] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {t.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              
              {/* Statutory Due Date */}
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                  Statutory Due Date
                </label>
                <input
                  type="date"
                  value={calcDueDate}
                  onChange={(e) => setCalcDueDate(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-[#215893] font-mono"
                />
              </div>

              {/* Actual / Estimated Filing Date */}
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                  Actual / Expected Filing Date
                </label>
                <input
                  type="date"
                  value={calcFilingDate}
                  onChange={(e) => setCalcFilingDate(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-[#215893] font-mono"
                />
              </div>

              {/* Net Cash Tax Liability */}
              {calcType !== 'MCA' && (
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                    {calcType === 'GST' ? 'Net Cash Tax Payable (₹)' : calcType === 'TDS' ? 'Total TDS Deducted (₹)' : 'Outstanding Tax Payable (₹)'}
                  </label>
                  <input
                    type="number"
                    value={calcTaxLiability}
                    onChange={(e) => setCalcTaxLiability(Math.max(0, Number(e.target.value)))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-[#215893] font-mono"
                    placeholder="e.g. 25000"
                  />
                </div>
              )}

              {/* Specific Filters for GST & Income Tax */}
              {calcType === 'GST' && (
                <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl h-[46px] self-end">
                  <input
                    type="checkbox"
                    id="nilReturn"
                    checked={calcIsNil}
                    onChange={(e) => setCalcIsNil(e.target.checked)}
                    className="w-4 h-4 rounded text-[#215893] focus:ring-[#215893] cursor-pointer"
                  />
                  <label htmlFor="nilReturn" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                    NIL Return (₹20/day late fee rate)
                  </label>
                </div>
              )}

              {calcType === 'INCOME_TAX' && (
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1.5">
                    Total Taxable Annual Income (₹)
                  </label>
                  <input
                    type="number"
                    value={calcAnnualIncome}
                    onChange={(e) => setCalcAnnualIncome(Math.max(0, Number(e.target.value)))}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-[#215893] font-mono"
                    placeholder="e.g. 750000"
                  />
                </div>
              )}
            </div>

            {/* Applicable Rule Description Card */}
            <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100 text-xs text-slate-600 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-[#215893] uppercase text-[10px] tracking-wider">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Statutory Authority Rule Reference:</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                {calcType === 'GST' && "CGST Act Sec 47 specifies ₹50/day (₹25 CGST + ₹25 SGST) up to max ₹10,000. Sec 50 levies 18% simple interest per annum on net cash paid via electronic cash ledger."}
                {calcType === 'INCOME_TAX' && "Income Tax Sec 234F levies ₹1,000 late fee if income ≤ ₹5 Lakhs, and ₹5,000 if income > ₹5 Lakhs. Sec 234A charges 1% per month on unpaid self-assessment tax."}
                {calcType === 'TDS' && "Sec 234E mandates ₹200/day late filing fee capped at total TDS amount. Sec 201(1A) charges 1.5% interest per month for delayed tax deposit."}
                {calcType === 'MCA' && "Companies Act Sec 403 imposes ₹100 per day additional filing fee without upper limit for delayed AOC-4 and MGT-7 filings."}
              </p>
            </div>
          </div>

          {/* Right Column: Computed Penalty Summary & Notice Generator */}
          <div className="bg-gradient-to-b from-slate-900 to-slate-950 text-white rounded-3xl p-6 md:p-8 shadow-xl flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="text-[10px] font-black uppercase text-[#ffd133] tracking-widest">
                  ESTIMATED PENALTY & INTEREST
                </span>
                <span className="px-2 py-0.5 bg-white/10 text-white rounded text-[10px] font-mono">
                  {lateDays(calcDueDate,calcFilingDate) ?? '—'} Days Late
                </span>
              </div>

              {/* Total Penalty Big Number */}
              <div className="py-2">
                <div className="text-3xl md:text-4xl font-black font-mono text-white tracking-tight">
                  ₹{penaltyResult.totalPenalty.toLocaleString('en-IN')}
                </div>
                <p className="text-xs text-white/60 font-medium mt-1">
                  Total Statutory Liability (Late Fee + Interest)
                </p>
              </div>

              {/* Split Breakdown */}
              <div className="grid grid-cols-2 gap-3 py-2 border-y border-white/10">
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-[9px] font-bold text-white/50 uppercase tracking-wider block">Late Filing Fee</span>
                  <span className="text-base font-black font-mono text-[#ffd133]">₹{penaltyResult.lateFee.toLocaleString('en-IN')}</span>
                </div>
                <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                  <span className="text-[9px] font-bold text-white/50 uppercase tracking-wider block">Penal Interest</span>
                  <span className="text-base font-black font-mono text-rose-400">₹{penaltyResult.interest.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Calculation Line-Items */}
              <div className="space-y-2 pt-2">
                <span className="text-[10px] font-bold uppercase text-white/40 tracking-wider block">Computation Breakdown</span>
                {penaltyResult.breakdown.map((item, idx) => (
                  <div key={idx} className="p-2.5 bg-white/5 rounded-xl border border-white/5 text-[11px] text-white/80 font-mono leading-relaxed">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons: Copy Client Notice & Print */}
            <div className="space-y-2.5 pt-4 border-t border-white/10">
              <button
                onClick={handleCopyNotice}
                className="w-full py-3 bg-[#ffd133] hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95 cursor-pointer"
              >
                {copiedNotice ? <Check className="w-4 h-4 text-slate-950" /> : <Copy className="w-4 h-4" />}
                <span>{copiedNotice ? 'Copied Client Notice!' : 'Copy Notice for Client'}</span>
              </button>

              <button
                onClick={() => window.print()}
                className="w-full py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/10"
              >
                <Printer className="w-4 h-4" />
                <span>Print Penalty Statement</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ADD CUSTOM DEADLINE MODAL ── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200 text-left">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 md:p-8 space-y-6 border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="font-bold text-slate-900 text-base font-display">
                Add Custom Compliance Deadline
              </h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomEvent} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                  Compliance Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Client Specific Internal Audit Submission"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#215893]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ComplianceCategory)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#215893]"
                  >
                    <option value="GST">GST</option>
                    <option value="Income Tax">Income Tax</option>
                    <option value="TDS">TDS</option>
                    <option value="MCA">MCA / ROC</option>
                    <option value="PF/ESI">PF / ESI</option>
                    <option value="Custom">Custom / Internal</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#215893]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Notes, required files, or client instructions..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-[#215893]"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 bg-[#215893] text-white font-black text-xs uppercase tracking-wider rounded-xl hover:bg-slate-900 shadow-md transition-all cursor-pointer"
                >
                  Save Deadline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
