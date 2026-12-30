
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText, Printer, ArrowLeft, Download, Plus, Trash2, Check,
  Building2, User, CreditCard, DollarSign, Sparkles, RefreshCw,
  Copy, Eye, Edit3, Settings, ShieldCheck, QrCode, Sliders,
  HelpCircle, ChevronDown, ChevronRight, Save, Share2, Layers,
  Receipt, Wallet, Calendar, AlertCircle, Upload, Minus, ZoomIn,
  ZoomOut, Maximize2, Image as ImageIcon, CheckCircle2, RotateCcw,
  Palette, Layout, Type
} from 'lucide-react';
import { Invoice, InvoiceItem, Client, Company, Staff, PayrollRecord, UserRole } from '../types/task';
import { cn } from '../lib/utils';

// Number to Words in Indian numbering system
export const amountInWords = (amount: number): string => {
  const sglDigit = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
  const dblDigit = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tensPlace = ["", "Ten", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const handleHundreds = (num: number): string => {
    let str = "";
    if (num > 99) {
      str += sglDigit[Math.floor(num / 100)] + " Hundred ";
      num %= 100;
    }
    if (num > 0) {
      if (str !== "") str += "and ";
      if (num < 10) str += sglDigit[num];
      else if (num < 20) str += dblDigit[num - 10];
      else {
        str += tensPlace[Math.floor(num / 10)];
        if (num % 10 > 0) str += "-" + sglDigit[num % 10];
      }
    }
    return str.trim();
  };

  let num = Math.floor(amount);
  if (num === 0) return "Rupees Zero Only";

  let words = "";
  if (num >= 10000000) {
    words += handleHundreds(Math.floor(num / 10000000)) + " Crore ";
    num %= 10000000;
  }
  if (num >= 100000) {
    words += handleHundreds(Math.floor(num / 100000)) + " Lakh ";
    num %= 100000;
  }
  if (num >= 1000) {
    words += handleHundreds(Math.floor(num / 1000)) + " Thousand ";
    num %= 1000;
  }
  if (num > 0) {
    words += handleHundreds(num);
  }

  const paise = Math.round((amount - Math.floor(amount)) * 100);
  let result = "Rupees " + words.trim();
  if (paise > 0) {
    result += ` and ${handleHundreds(paise)} Paise`;
  }
  return result + " Only";
};

// Preset palette options for unified borders
const BORDER_PALETTES = [
  { id: 'charcoal', name: 'Charcoal (Default)', color: '#334155', borderClass: 'border-slate-700' },
  { id: 'black', name: 'Sharp Black', color: '#000000', borderClass: 'border-black' },
  { id: 'dark-navy', name: 'Dark Navy', color: '#1e3a5f', borderClass: 'border-[#1e3a5f]' },
  { id: 'slate', name: 'Muted Slate', color: '#64748b', borderClass: 'border-slate-500' },
  { id: 'cool-gray', name: 'Neutral Gray', color: '#4b5563', borderClass: 'border-gray-600' },
];

export interface DocumentDesignerProps {
  initialMode?: 'invoice' | 'payslip';
  invoices?: Invoice[];
  setInvoices?: React.Dispatch<React.SetStateAction<Invoice[]>>;
  clients?: Client[];
  setClients?: React.Dispatch<React.SetStateAction<Client[]>>;
  staffList?: Staff[];
  payroll?: PayrollRecord[];
  setPayroll?: React.Dispatch<React.SetStateAction<PayrollRecord[]>>;
  companies: Company[];
  setCompanies?: React.Dispatch<React.SetStateAction<Company[]>>;
  activeCompanyId?: string;
  userRole?: UserRole;
  initialInvoiceId?: string;
  initialStaffId?: string;
  onClose: () => void;
}

export default function DocumentDesigner({
  initialMode = 'invoice',
  invoices = [],
  setInvoices,
  clients = [],
  setClients,
  staffList = [],
  payroll = [],
  setPayroll,
  companies = [],
  setCompanies,
  activeCompanyId,
  userRole = 'Admin',
  onClose
}: DocumentDesignerProps) {
  const activeCompany = companies.find(c => c.id === activeCompanyId) || companies[0];

  // Studio Mode: Invoice Template vs Payslip Template
  const [designerMode, setDesignerMode] = useState<'invoice' | 'payslip'>(initialMode);
  // View layout: 'split' (side by side), 'preview' (preview only), 'editor' (form only)
  const [viewMode, setViewMode] = useState<'split' | 'preview' | 'editor'>('split');
  // Active settings section in editor
  const [activeEditorTab, setActiveEditorTab] = useState<'branding' | 'styling' | 'content' | 'bank'>('branding');

  // Magnifier / Zoom level for preview sheet (default 75% for optimal viewability)
  const [zoomLevel, setZoomLevel] = useState<number>(0.75);

  // Notification banner
  const [notification, setNotification] = useState<string | null>(null);

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. COMPANY & LETTERHEAD TEMPLATE CONFIGURATION
  // ─────────────────────────────────────────────────────────────────────────────
  const [firmName, setFirmName] = useState(activeCompany?.name || 'RMK SRS & ASSOCIATES');
  const [firmAddress, setFirmAddress] = useState(
    activeCompany?.address || 'No. 14, First Floor, Anna Salai, Mount Road, Chennai - 600002'
  );
  const [firmGstin, setFirmGstin] = useState(activeCompany?.gstNumber || '33AAAAA0000A1Z5');
  const [firmPan, setFirmPan] = useState((activeCompany as any)?.panNumber || 'AAAAA0000A');
  const [firmPhone, setFirmPhone] = useState(activeCompany?.phone || '+91 98400 12345');
  const [firmEmail, setFirmEmail] = useState((activeCompany as any)?.email || 'accounts@rmksrs.com');

  // Custom Company Logo: strictly NO fallback to app './logo.png'
  const [firmLogoUrl, setFirmLogoUrl] = useState<string>(() => {
    const rawLogo = activeCompany?.logoUrl || '';
    if (rawLogo.includes('logo.png') || rawLogo === './logo.png' || rawLogo === '/logo.png') {
      return '';
    }
    return rawLogo;
  });
  const [firmLogoHeight, setFirmLogoHeight] = useState<number>(activeCompany?.templateLogoHeight || 42);
  const [firmThemeColor, setFirmThemeColor] = useState(activeCompany?.themeColor || '#215893');
  const [firmSignatoryTitle, setFirmSignatoryTitle] = useState(
    activeCompany?.signatoryTitle || `For ${activeCompany?.name || 'RMK SRS & ASSOCIATES'}, Authorized Signatory`
  );

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. UNIFIED BORDER & TYPOGRAPHY TEMPLATE CONFIGURATION
  // ─────────────────────────────────────────────────────────────────────────────
  // Single, consistent border color used throughout the entire document
  const [documentBorderColor, setDocumentBorderColor] = useState<string>(
    activeCompany?.templateBorderColor || '#334155'
  );
  const [borderWeight, setBorderWeight] = useState<'1px' | '1.5px'>('1px');
  const [fontFamily, setFontFamily] = useState<string>(
    activeCompany?.templateFontFamily || 'Inter, -apple-system, sans-serif'
  );
  const [invDocTitle, setInvDocTitle] = useState<string>(
    activeCompany?.templateDocTitle || 'TAX INVOICE'
  );

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. SECTION VISIBILITY & LAYOUT TOGGLES
  // ─────────────────────────────────────────────────────────────────────────────
  const [showHsnColumn, setShowHsnColumn] = useState<boolean>(
    activeCompany?.templateShowHsn !== undefined ? activeCompany.templateShowHsn : true
  );
  const [showPoRef, setShowPoRef] = useState<boolean>(
    activeCompany?.templateShowPo !== undefined ? activeCompany.templateShowPo : true
  );
  const [showReverseCharge, setShowReverseCharge] = useState<boolean>(
    activeCompany?.templateShowReverseCharge !== undefined ? activeCompany.templateShowReverseCharge : true
  );
  const [showUpiQr, setShowUpiQr] = useState<boolean>(
    activeCompany?.templateShowQr !== undefined ? activeCompany.templateShowQr : true
  );
  const [showAmountInWords, setShowAmountInWords] = useState<boolean>(
    activeCompany?.templateShowWords !== undefined ? activeCompany.templateShowWords : true
  );
  const [showSignatoryBlock, setShowSignatoryBlock] = useState<boolean>(
    activeCompany?.templateShowSignatory !== undefined ? activeCompany.templateShowSignatory : true
  );

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. DEFAULT BANK & TERMS TEMPLATE
  // ─────────────────────────────────────────────────────────────────────────────
  const [bankName, setBankName] = useState(activeCompany?.bankName || 'HDFC Bank');
  const [bankAccountNo, setBankAccountNo] = useState(activeCompany?.bankAccNo || '50200087654321');
  const [bankIfsc, setBankIfsc] = useState(activeCompany?.bankIfsc || 'HDFC0001234');
  const [bankBranch, setBankBranch] = useState(activeCompany?.bankBranch || 'Mount Road, Chennai');
  const [upiId, setUpiId] = useState(activeCompany?.upiId || 'rmksrs@hdfcbank');
  const [invPaymentTerms, setInvPaymentTerms] = useState(
    activeCompany?.invoiceTerms || 'Payment due within 15 days of invoice date. Interest @ 18% p.a. applicable for delayed payments.'
  );
  const [declarationText, setDeclarationText] = useState(
    activeCompany?.templateDeclaration || 'We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.'
  );

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. PAYSLIP SPECIFIC TEMPLATE FIELDS
  // ─────────────────────────────────────────────────────────────────────────────
  const [payslipDocTitle, setPayslipDocTitle] = useState('SALARY PAYSLIP');
  const [payslipNote, setPayslipNote] = useState(
    activeCompany?.templatePayslipNote || 'This is a system generated payslip and requires no physical signature when digitally acknowledged.'
  );
  const [showUan, setShowUan] = useState(true);
  const [showPfEsic, setShowPfEsic] = useState(true);

  // ─────────────────────────────────────────────────────────────────────────────
  // FILE UPLOAD HANDLER FOR CUSTOM COMPANY LOGO
  // ─────────────────────────────────────────────────────────────────────────────
  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      alert('Logo file size must be under 3MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setFirmLogoUrl(result);
      showNotification('Company logo uploaded successfully.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setFirmLogoUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    showNotification('Company logo removed.');
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // SAVE TEMPLATE CONFIGURATION TO COMPANY & LOCALSTORAGE
  // ─────────────────────────────────────────────────────────────────────────────
  const handleSaveTemplate = () => {
    if (!activeCompany) {
      alert('No active company selected.');
      return;
    }

    const updatedCompany: Company = {
      ...activeCompany,
      name: firmName,
      address: firmAddress,
      gstNumber: firmGstin,
      phone: firmPhone,
      logoUrl: firmLogoUrl, // Custom user logo or empty
      themeColor: firmThemeColor,
      signatoryTitle: firmSignatoryTitle,
      bankName: bankName,
      bankAccNo: bankAccountNo,
      bankIfsc: bankIfsc,
      bankBranch: bankBranch,
      upiId: upiId,
      invoiceTerms: invPaymentTerms,
      // Unified template customizations
      templateBorderColor: documentBorderColor,
      templateFontFamily: fontFamily,
      templateShowHsn: showHsnColumn,
      templateShowPo: showPoRef,
      templateShowReverseCharge: showReverseCharge,
      templateShowQr: showUpiQr,
      templateShowWords: showAmountInWords,
      templateShowSignatory: showSignatoryBlock,
      templateLogoHeight: firmLogoHeight,
      templateDocTitle: invDocTitle,
      templateDeclaration: declarationText,
      templatePayslipNote: payslipNote
    };

    if (setCompanies) {
      setCompanies(prev => prev.map(c => c.id === activeCompany.id ? updatedCompany : c));
    }

    // Persist to localStorage
    try {
      const storedCompanies = localStorage.getItem('office_boy_companies');
      if (storedCompanies) {
        const parsed: Company[] = JSON.parse(storedCompanies);
        const updated = parsed.map(c => c.id === activeCompany.id ? updatedCompany : c);
        localStorage.setItem('office_boy_companies', JSON.stringify(updated));
      }
      localStorage.setItem(`template_config_${activeCompany.id}`, JSON.stringify(updatedCompany));
    } catch (err) {
      console.warn('Failed to persist to localStorage', err);
    }

    showNotification('Template configuration saved successfully! All generated invoices and payslips will use this design.');
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // SAMPLE PREVIEW DATA (Used exclusively to preview the template in action)
  // ─────────────────────────────────────────────────────────────────────────────
  const sampleInvoiceData = useMemo(() => {
    const items = [
      { id: '1', desc: 'Monthly GSTR-1 and GSTR-3B Return Filing & Reconciliation', sac: '998231', qty: 1, unit: 'Month', rate: 4999, gstRate: 18 },
      { id: '2', desc: 'Quarterly TDS Compliance & Return Verification (Form 26Q / 24Q)', sac: '998231', qty: 1, unit: 'Quarter', rate: 3500, gstRate: 18 },
    ];

    const totalTaxable = items.reduce((sum, item) => sum + (item.rate * item.qty), 0);
    const cgst = Math.round((totalTaxable * 0.09) * 100) / 100;
    const sgst = Math.round((totalTaxable * 0.09) * 100) / 100;
    const grandTotal = Math.round(totalTaxable + cgst + sgst);

    return {
      invNo: 'INV-2026-0002',
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      poRef: 'PO-ACME-8841',
      clientName: 'Acme Enterprises Pvt Ltd',
      clientAddress: 'Suite 402, Trade Tower, Anna Salai, Chennai - 600002',
      clientGstin: '33AAACA1234A1Z1',
      clientPan: 'AAACA1234A',
      clientPhone: '+91 98765 43210',
      placeOfSupply: '33 - Tamil Nadu',
      items,
      totalTaxable,
      cgst,
      sgst,
      grandTotal
    };
  }, []);

  const samplePayslipData = useMemo(() => {
    return {
      slipNo: 'PAY-2026-09-001',
      payPeriod: 'September 2026',
      empName: 'Priya Sharma',
      empCode: 'EMP-014',
      designation: 'Senior Audit Associate',
      department: 'Direct Tax & Statutory Audit',
      doj: '2023-06-15',
      pan: 'ABCPS1234E',
      uan: '100987654321',
      bankName: 'HDFC Bank',
      bankAccNo: '50100234567890',
      paidDays: 30,
      workingDays: 30,
      lopDays: 0,
      earnings: [
        { label: 'Basic Salary', amount: 25000 },
        { label: 'House Rent Allowance (HRA)', amount: 12500 },
        { label: 'Special / Executive Allowance', amount: 7500 },
        { label: 'Conveyance Allowance', amount: 3000 },
      ],
      deductions: [
        { label: 'Provident Fund (Employee Share)', amount: 1800 },
        { label: 'Professional Tax (PT)', amount: 200 },
        { label: 'Tax Deducted at Source (TDS)', amount: 1200 },
      ]
    };
  }, []);

  const grossEarnings = samplePayslipData.earnings.reduce((s, e) => s + e.amount, 0);
  const totalDeductions = samplePayslipData.deductions.reduce((s, d) => s + d.amount, 0);
  const netSalary = grossEarnings - totalDeductions;

  // Live UPI QR code URL for preview
  const upiPaymentLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(firmName)}&am=${sampleInvoiceData.grandTotal}&cu=INR&tn=${encodeURIComponent(`Inv_${sampleInvoiceData.invNo}`)}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(upiPaymentLink)}`;

  // Direct print trigger
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans select-none text-slate-800">

      {/* ── High-Contrast Print Stylesheet (Pixel-Perfect A4 Vector Printing with Unified Borders) ── */}
      <style>{`
        :root {
          --template-border-color: ${documentBorderColor};
        }

        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 12mm 10mm 12mm;
          }
          *, *::before, *::after {
            box-sizing: border-box !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body {
            background: white !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            font-family: ${fontFamily} !important;
          }
          .no-print, header, nav, aside, button, .designer-editor-pane, .designer-toolbar, .magnifier-toolbar {
            display: none !important;
          }
          .designer-document-container {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
          }
          .a4-page-sheet {
            width: 100% !important;
            min-height: auto !important;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 !important;
            transform: none !important;
            page-break-after: avoid !important;
          }
          table {
            page-break-inside: auto !important;
          }
          tr {
            page-break-inside: avoid !important;
            page-break-after: auto !important;
          }
          /* Enforce unified border color on every printable border */
          .doc-border, .doc-border-b, .doc-border-t, .doc-border-l, .doc-border-r,
          .doc-table th, .doc-table td {
            border-color: ${documentBorderColor} !important;
          }
        }
      `}</style>

      {/* ── Top Studio Toolbar (Hidden in Print) ── */}
      <div className="no-print bg-[#215893] text-white px-6 py-3 border-b-2 border-[#ffd133] flex flex-wrap items-center justify-between gap-4 sticky top-0 z-40 shadow-lg">
        {/* Left: Back button & Title */}
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit Studio</span>
          </button>

          <div className="h-5 w-px bg-white/20" />

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-black uppercase tracking-wider text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#ffd133]" />
                Template Design Studio
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-[#ffd133] text-slate-900 uppercase">
                Template Editor
              </span>
            </div>
            <p className="text-[10px] text-white/80">
              Customize company branding, letterhead, unified borders, logo, and payment terms for all generated documents
            </p>
          </div>
        </div>

        {/* Center: Mode Switcher (Invoice Template vs Payslip Template) */}
        <div className="flex items-center p-1 bg-black/20 rounded-xl border border-white/10">
          <button
            onClick={() => setDesignerMode('invoice')}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
              designerMode === 'invoice'
                ? "bg-white text-[#215893] shadow-md"
                : "text-white/70 hover:text-white"
            )}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Invoice Template</span>
          </button>
          <button
            onClick={() => setDesignerMode('payslip')}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
              designerMode === 'payslip'
                ? "bg-white text-[#215893] shadow-md"
                : "text-white/70 hover:text-white"
            )}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Payslip Template</span>
          </button>
        </div>

        {/* Right: Layout Toggle & Primary Actions */}
        <div className="flex items-center gap-2.5">
          {/* View Mode Toggle */}
          <div className="hidden md:flex items-center bg-white/10 rounded-lg p-0.5 border border-white/10 text-xs">
            <button
              onClick={() => setViewMode('editor')}
              className={cn("px-2.5 py-1 rounded font-bold transition-all", viewMode === 'editor' ? "bg-white text-slate-900" : "text-white/80 hover:text-white")}
              title="Template Editor Only"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('split')}
              className={cn("px-2.5 py-1 rounded font-bold transition-all", viewMode === 'split' ? "bg-white text-slate-900" : "text-white/80 hover:text-white")}
              title="Split View"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('preview')}
              className={cn("px-2.5 py-1 rounded font-bold transition-all", viewMode === 'preview' ? "bg-white text-slate-900" : "text-white/80 hover:text-white")}
              title="Live Preview Only"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Save Template Action */}
          <button
            onClick={handleSaveTemplate}
            className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Template Settings</span>
          </button>

          {/* Direct Print Button */}
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#ffd133] hover:bg-[#ffe066] text-slate-950 rounded-xl text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Sample A4</span>
          </button>
        </div>
      </div>

      {/* ── Notification Toast ── */}
      {notification && (
        <div className="no-print fixed top-16 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-2xl border border-white/20 flex items-center gap-2.5 text-xs animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-semibold">{notification}</span>
        </div>
      )}

      {/* ── Hidden File Input for Custom Logo Upload ── */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleLogoFileUpload}
        accept="image/png,image/jpeg,image/svg+xml,image/webp"
        className="hidden"
      />

      {/* ── Main Studio Workspace ── */}
      <div className="flex-1 flex overflow-hidden">

        {/* ─────────────────────────────────────────────────────────────────── */}
        {/* LEFT PANE: Template Settings & Customizer Form                      */}
        {/* ─────────────────────────────────────────────────────────────────── */}
        {(viewMode === 'split' || viewMode === 'editor') && (
          <div className={cn(
            "designer-editor-pane border-r border-slate-200 bg-white overflow-y-auto p-6 space-y-6 scrollbar-thin",
            viewMode === 'split' ? "w-full md:w-[480px] lg:w-[520px] shrink-0" : "flex-1 max-w-4xl mx-auto"
          )}>

            {/* Editor Sub-Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                onClick={() => setActiveEditorTab('branding')}
                className={cn(
                  "flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5",
                  activeEditorTab === 'branding' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Branding</span>
              </button>
              <button
                onClick={() => setActiveEditorTab('styling')}
                className={cn(
                  "flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5",
                  activeEditorTab === 'styling' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Borders & Style</span>
              </button>
              <button
                onClick={() => setActiveEditorTab('content')}
                className={cn(
                  "flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5",
                  activeEditorTab === 'content' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Layout className="w-3.5 h-3.5" />
                <span>Layout & Fields</span>
              </button>
              <button
                onClick={() => setActiveEditorTab('bank')}
                className={cn(
                  "flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5",
                  activeEditorTab === 'bank' ? "bg-white text-[#215893] shadow-sm" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Bank & Terms</span>
              </button>
            </div>

            {/* TAB 1: BRANDING & LETTERHEAD */}
            {activeEditorTab === 'branding' && (
              <div className="space-y-4 animate-in fade-in duration-200">

                {/* Logo Upload Box (Strictly No App Logo) */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[#215893]" />
                      Company Logo (Optional)
                    </h3>
                    {firmLogoUrl && (
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                        Custom Logo Active
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Upload your firm or company logo. If no logo is uploaded, your company name will be beautifully formatted with standard typography.
                  </p>

                  {firmLogoUrl ? (
                    <div className="space-y-3 pt-1">
                      <div className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl">
                        <div className="flex items-center gap-3">
                          <img
                            src={firmLogoUrl}
                            alt="Company Logo Preview"
                            style={{ height: `${firmLogoHeight}px` }}
                            className="max-w-[160px] object-contain"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition-all"
                          >
                            Replace
                          </button>
                          <button
                            onClick={handleRemoveLogo}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                            title="Remove Logo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Logo Height Slider */}
                      <div>
                        <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          <span>Logo Height</span>
                          <span>{firmLogoHeight}px</span>
                        </div>
                        <input
                          type="range"
                          min={24}
                          max={72}
                          value={firmLogoHeight}
                          onChange={(e) => setFirmLogoHeight(Number(e.target.value))}
                          className="w-full accent-[#215893] cursor-pointer"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="pt-1">
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-slate-300 hover:border-[#215893] bg-white rounded-xl p-6 text-center cursor-pointer transition-all group"
                      >
                        <Upload className="w-6 h-6 text-slate-400 group-hover:text-[#215893] mx-auto mb-2 transition-colors" />
                        <span className="block text-xs font-bold text-slate-700 group-hover:text-[#215893] transition-colors">
                          Click to Upload Company Logo
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          Supports PNG, JPG, SVG, WebP (Max 3MB)
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Direct Logo URL Option */}
                  <div className="pt-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Or Logo Image URL
                    </label>
                    <input
                      type="text"
                      placeholder="https://example.com/company-logo.png"
                      value={firmLogoUrl}
                      onChange={(e) => setFirmLogoUrl(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:ring-2 focus:ring-[#215893]/20"
                    />
                  </div>
                </div>

                {/* Firm Letterhead Particulars */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#215893]" />
                    Company / Firm Particulars
                  </h3>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Firm / Company Name</label>
                      <input
                        type="text"
                        value={firmName}
                        onChange={(e) => setFirmName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800 outline-none focus:ring-2 focus:ring-[#215893]/20"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Registered Address</label>
                      <textarea
                        rows={2}
                        value={firmAddress}
                        onChange={(e) => setFirmAddress(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:ring-2 focus:ring-[#215893]/20"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">GSTIN Number</label>
                        <input
                          type="text"
                          value={firmGstin}
                          onChange={(e) => setFirmGstin(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-800 uppercase outline-none focus:ring-2 focus:ring-[#215893]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">PAN Number</label>
                        <input
                          type="text"
                          value={firmPan}
                          onChange={(e) => setFirmPan(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-800 uppercase outline-none focus:ring-2 focus:ring-[#215893]/20"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Phone Number</label>
                        <input
                          type="text"
                          value={firmPhone}
                          onChange={(e) => setFirmPhone(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-[#215893]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Email Address</label>
                        <input
                          type="email"
                          value={firmEmail}
                          onChange={(e) => setFirmEmail(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 outline-none focus:ring-2 focus:ring-[#215893]/20"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Brand Accent Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={firmThemeColor}
                          onChange={(e) => setFirmThemeColor(e.target.value)}
                          className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5"
                        />
                        <input
                          type="text"
                          value={firmThemeColor}
                          onChange={(e) => setFirmThemeColor(e.target.value)}
                          className="w-28 px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-mono text-xs uppercase"
                        />
                        <span className="text-[11px] text-slate-400">Used for document badges & highlights</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: UNIFIED BORDERS & STYLING */}
            {activeEditorTab === 'styling' && (
              <div className="space-y-4 animate-in fade-in duration-200">

                {/* Unified Document Border Setting */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-[#215893]" />
                      Unified Document Border Color
                    </h3>
                    <span className="w-4 h-4 rounded-full border border-slate-300" style={{ backgroundColor: documentBorderColor }} />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Fixes mismatched lines! This exact color will be applied uniformly to table borders, section dividers, boxes, and printed output.
                  </p>

                  {/* Color Presets */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {BORDER_PALETTES.map(pal => (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => setDocumentBorderColor(pal.color)}
                        className={cn(
                          "flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer",
                          documentBorderColor.toLowerCase() === pal.color.toLowerCase()
                            ? "bg-white border-[#215893] shadow-sm text-[#215893]"
                            : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                        )}
                      >
                        <span className="w-5 h-5 rounded-lg border border-slate-300 shrink-0" style={{ backgroundColor: pal.color }} />
                        <span className="truncate">{pal.name}</span>
                        {documentBorderColor.toLowerCase() === pal.color.toLowerCase() && (
                          <Check className="w-3.5 h-3.5 text-[#215893] ml-auto shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Custom Color Input */}
                  <div className="pt-2 flex items-center gap-3">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Custom Hex:</label>
                    <input
                      type="color"
                      value={documentBorderColor}
                      onChange={(e) => setDocumentBorderColor(e.target.value)}
                      className="w-8 h-8 rounded-lg border border-slate-200 cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={documentBorderColor}
                      onChange={(e) => setDocumentBorderColor(e.target.value)}
                      className="w-28 px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-mono text-xs uppercase"
                    />
                  </div>
                </div>

                {/* Typography & Document Title */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-[#215893]" />
                    Typography & Header Titles
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Document Header Title (Invoice)
                      </label>
                      <input
                        type="text"
                        value={invDocTitle}
                        onChange={(e) => setInvDocTitle(e.target.value)}
                        placeholder="TAX INVOICE"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Document Header Title (Payslip)
                      </label>
                      <input
                        type="text"
                        value={payslipDocTitle}
                        onChange={(e) => setPayslipDocTitle(e.target.value)}
                        placeholder="SALARY PAYSLIP"
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Document Font Family
                      </label>
                      <select
                        value={fontFamily}
                        onChange={(e) => setFontFamily(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-medium text-slate-800 outline-none"
                      >
                        <option value="Inter, -apple-system, sans-serif">Modern Sans-Serif (Inter / System)</option>
                        <option value="'Segoe UI', Roboto, Helvetica, Arial, sans-serif">Corporate Clean (Segoe UI / Roboto)</option>
                        <option value="Georgia, Cambria, 'Times New Roman', serif">Classic Executive (Georgia / Serif)</option>
                      </select>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 3: LAYOUT TOGGLES & VISIBLE FIELDS */}
            {activeEditorTab === 'content' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layout className="w-3.5 h-3.5 text-[#215893]" />
                    Invoice Layout & Column Toggles
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Enable or disable specific sections and columns to match your firm's compliance requirements.
                  </p>

                  <div className="space-y-2 pt-1 text-xs">
                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">HSN / SAC Code Column</span>
                        <span className="text-[10px] text-slate-400">Shows 6-digit SAC codes for GST compliance</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showHsnColumn}
                        onChange={(e) => setShowHsnColumn(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">PO / Reference Number</span>
                        <span className="text-[10px] text-slate-400">Shows client Purchase Order / Mandate reference</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showPoRef}
                        onChange={(e) => setShowPoRef(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">Reverse Charge Mechanism (RCM)</span>
                        <span className="text-[10px] text-slate-400">Shows reverse charge applicability indicator</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showReverseCharge}
                        onChange={(e) => setShowReverseCharge(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">Dynamic UPI Payment QR Code</span>
                        <span className="text-[10px] text-slate-400">Embeds scan-to-pay QR code for instant UPI collection</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showUpiQr}
                        onChange={(e) => setShowUpiQr(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">Amount in Words Banner</span>
                        <span className="text-[10px] text-slate-400">Indian numbering format (Crore, Lakh, Thousand)</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showAmountInWords}
                        onChange={(e) => setShowAmountInWords(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">Authorized Signatory Block</span>
                        <span className="text-[10px] text-slate-400">Partner stamp and authorization line</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showSignatoryBlock}
                        onChange={(e) => setShowSignatoryBlock(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>
                  </div>
                </div>

                {/* Payslip Specific Toggles */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-[#215893]" />
                    Payslip Layout Toggles
                  </h3>

                  <div className="space-y-2 pt-1 text-xs">
                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">PF UAN & ESIC Numbers</span>
                        <span className="text-[10px] text-slate-400">Show employee PF Universal Account Number</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showUan}
                        onChange={(e) => setShowUan(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>

                    <label className="flex items-center justify-between p-2.5 bg-white border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                      <div>
                        <span className="font-bold text-slate-800 block">Statutory Deductions (PF / PT / ESI)</span>
                        <span className="text-[10px] text-slate-400">Itemized deductions breakdown table</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={showPfEsic}
                        onChange={(e) => setShowPfEsic(e.target.checked)}
                        className="w-4 h-4 accent-[#215893] rounded"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: BANK CREDENTIALS & PAYMENT TERMS */}
            {activeEditorTab === 'bank' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#215893]" />
                    Default Bank Settlement Credentials
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    These credentials will appear on all invoices with UPI scan-to-pay functionality.
                  </p>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Bank Name</label>
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold text-slate-800 outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Account Number</label>
                        <input
                          type="text"
                          value={bankAccountNo}
                          onChange={(e) => setBankAccountNo(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-800 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">IFSC Code</label>
                        <input
                          type="text"
                          value={bankIfsc}
                          onChange={(e) => setBankIfsc(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-800 uppercase outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Branch Name</label>
                        <input
                          type="text"
                          value={bankBranch}
                          onChange={(e) => setBankBranch(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">UPI ID (VPA)</label>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-[#215893] outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Terms, Declarations & Signatory Title */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#215893]" />
                    Legal Terms & Signatory Title
                  </h3>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Default Payment Terms
                      </label>
                      <textarea
                        rows={2}
                        value={invPaymentTerms}
                        onChange={(e) => setInvPaymentTerms(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Statutory Declaration Note (Invoice)
                      </label>
                      <textarea
                        rows={2}
                        value={declarationText}
                        onChange={(e) => setDeclarationText(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Authorized Signatory Title
                      </label>
                      <input
                        type="text"
                        value={firmSignatoryTitle}
                        onChange={(e) => setFirmSignatoryTitle(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg font-semibold text-slate-800 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                        Payslip Disclaimer Note
                      </label>
                      <textarea
                        rows={2}
                        value={payslipNote}
                        onChange={(e) => setPayslipNote(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Save Template Button at Bottom of Editor Pane */}
            <div className="pt-2">
              <button
                onClick={handleSaveTemplate}
                className="w-full py-3 bg-[#215893] hover:bg-[#1a4778] text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Template Configuration</span>
              </button>
            </div>

          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────────── */}
        {/* RIGHT PANE: Live Template Preview with Magnifier / Zoom Bar         */}
        {/* ─────────────────────────────────────────────────────────────────── */}
        <div className="designer-document-container flex-1 overflow-y-auto p-4 md:p-8 flex flex-col items-center bg-slate-200/80">

          {/* ── Magnifier & Zoom Bar (Controls Preview Scale) ── */}
          <div className="no-print w-full max-w-[210mm] mb-4 bg-white/95 backdrop-blur-sm border border-slate-300 rounded-xl p-2.5 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-600 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#215893]" />
                Template Preview
              </span>
              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#215893] text-[10px] font-bold border border-blue-100">
                Sample Data
              </span>
            </div>

            {/* Magnifier (+ / -) Controls */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
              <button
                onClick={() => setZoomLevel(prev => Math.max(0.4, Number((prev - 0.1).toFixed(2))))}
                className="p-1.5 rounded hover:bg-white text-slate-700 hover:text-slate-900 transition-all cursor-pointer"
                title="Zoom Out (-)"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <span className="w-14 text-center font-mono font-bold text-xs text-slate-800 select-none">
                {Math.round(zoomLevel * 100)}%
              </span>

              <button
                onClick={() => setZoomLevel(prev => Math.min(1.5, Number((prev + 0.1).toFixed(2))))}
                className="p-1.5 rounded hover:bg-white text-slate-700 hover:text-slate-900 transition-all cursor-pointer"
                title="Zoom In (+)"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>

              <div className="h-4 w-px bg-slate-300 mx-1" />

              <button
                onClick={() => setZoomLevel(0.70)}
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer",
                  zoomLevel === 0.70 ? "bg-[#215893] text-white" : "hover:bg-white text-slate-600"
                )}
              >
                Fit (70%)
              </button>
              <button
                onClick={() => setZoomLevel(0.85)}
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer",
                  zoomLevel === 0.85 ? "bg-[#215893] text-white" : "hover:bg-white text-slate-600"
                )}
              >
                85%
              </button>
              <button
                onClick={() => setZoomLevel(1.0)}
                className={cn(
                  "px-2 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer",
                  zoomLevel === 1.0 ? "bg-[#215893] text-white" : "hover:bg-white text-slate-600"
                )}
              >
                100%
              </button>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════════ */}
          {/* SCALABLE PREVIEW CONTAINER (Zoomed smoothly)                         */}
          {/* ════════════════════════════════════════════════════════════════════ */}
          <div
            className="flex justify-center transition-transform duration-150 ease-out origin-top w-full"
            style={{
              transform: `scale(${zoomLevel})`,
              transformOrigin: 'top center',
              marginBottom: `${Math.max(0, (zoomLevel - 1) * 900)}px`
            }}
          >

            {/* ────────────────────────────────────────────────────────────────── */}
            {/* INVOICE TEMPLATE PREVIEW WITH 100% UNIFIED BORDERS                 */}
            {/* ────────────────────────────────────────────────────────────────── */}
            {designerMode === 'invoice' && (
              <div
                id="printable-invoice-document"
                className="a4-page-sheet w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 p-8 sm:p-12 shadow-2xl rounded-sm border flex flex-col justify-between select-text"
                style={{
                  minHeight: '297mm',
                  borderColor: documentBorderColor,
                  fontFamily: fontFamily
                }}
              >
                {/* 1. Header Section */}
                <div>
                  <div
                    className="doc-border-b flex items-start justify-between pb-5"
                    style={{ borderBottom: `1.5px solid ${documentBorderColor}` }}
                  >
                    {/* Left: Custom Company Logo & Letterhead */}
                    <div className="space-y-1 max-w-[60%]">
                      {firmLogoUrl ? (
                        <img
                          src={firmLogoUrl}
                          alt="Company Logo"
                          style={{ height: `${firmLogoHeight}px` }}
                          className="max-w-[180px] object-contain mb-2"
                        />
                      ) : null}
                      <h2 className="text-xl font-black text-slate-900 tracking-tight leading-tight">
                        {firmName}
                      </h2>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {firmAddress}
                      </p>
                      <div className="flex flex-wrap gap-x-4 text-[11px] font-bold text-slate-800 pt-0.5">
                        <span>GSTIN: <strong className="font-mono">{firmGstin}</strong></span>
                        <span>PAN: <strong className="font-mono">{firmPan}</strong></span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Email: {firmEmail} | Phone: {firmPhone}
                      </div>
                    </div>

                    {/* Right: Document Badge & Numbers */}
                    <div className="text-right space-y-1">
                      <div
                        className="inline-block px-3 py-1 font-black text-sm uppercase tracking-widest rounded-sm mb-2 text-white shadow-sm"
                        style={{ backgroundColor: firmThemeColor }}
                      >
                        {invDocTitle}
                      </div>
                      <div className="text-xs space-y-0.5">
                        <p>
                          <span className="text-slate-500 font-bold uppercase text-[10px]">Invoice No:</span>{' '}
                          <strong className="font-mono font-black text-slate-900">{sampleInvoiceData.invNo}</strong>
                        </p>
                        <p>
                          <span className="text-slate-500 font-bold uppercase text-[10px]">Date:</span>{' '}
                          <strong className="font-bold">{sampleInvoiceData.date}</strong>
                        </p>
                        <p>
                          <span className="text-slate-500 font-bold uppercase text-[10px]">Due Date:</span>{' '}
                          <strong className="font-bold text-rose-700">{sampleInvoiceData.dueDate}</strong>
                        </p>
                        {showPoRef && (
                          <p>
                            <span className="text-slate-500 font-bold uppercase text-[10px]">PO Ref:</span>{' '}
                            <strong className="font-mono">{sampleInvoiceData.poRef}</strong>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 2. Client and Dispatch Details Grid with Unified Border */}
                  <div
                    className="doc-border-b grid grid-cols-2 gap-6 py-4 text-xs"
                    style={{ borderBottom: `1px solid ${documentBorderColor}` }}
                  >
                    <div className="space-y-1 pr-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Billed To (Client):</span>
                      <h3 className="font-black text-slate-900 text-sm">{sampleInvoiceData.clientName}</h3>
                      <p className="text-slate-600 leading-relaxed text-[11px]">{sampleInvoiceData.clientAddress}</p>
                      <div className="space-y-0.5 pt-1 text-[11px]">
                        <p className="font-bold">GSTIN: <span className="font-mono">{sampleInvoiceData.clientGstin}</span></p>
                        <p className="font-bold">PAN: <span className="font-mono">{sampleInvoiceData.clientPan}</span></p>
                        <p className="text-slate-600">Phone: {sampleInvoiceData.clientPhone}</p>
                      </div>
                    </div>

                    <div
                      className="doc-border-l space-y-1.5 pl-4"
                      style={{ borderLeft: `1px solid ${documentBorderColor}` }}
                    >
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Dispatch & Compliance Details:</span>
                      <div className="space-y-1 text-[11px]">
                        <p><span className="text-slate-500">Place of Supply:</span> <strong>{sampleInvoiceData.placeOfSupply}</strong></p>
                        {showReverseCharge && (
                          <p><span className="text-slate-500">Reverse Charge:</span> <strong>No</strong></p>
                        )}
                        <p><span className="text-slate-500">Terms of Payment:</span> <span className="font-semibold text-slate-800">{invPaymentTerms}</span></p>
                      </div>
                    </div>
                  </div>

                  {/* 3. Structured Table with 100% Unified Borders */}
                  <div className="mt-4">
                    <table
                      className="doc-table w-full text-left border-collapse"
                      style={{ border: `1px solid ${documentBorderColor}` }}
                    >
                      <thead>
                        <tr
                          style={{
                            borderBottom: `1.5px solid ${documentBorderColor}`,
                            backgroundColor: '#f8fafc'
                          }}
                          className="text-[10px] uppercase tracking-wider font-black text-slate-900"
                        >
                          <th className="py-2.5 px-2 text-center w-8" style={{ borderRight: `1px solid ${documentBorderColor}` }}>#</th>
                          <th className="py-2.5 px-3" style={{ borderRight: `1px solid ${documentBorderColor}` }}>Description of Services</th>
                          {showHsnColumn && (
                            <th className="py-2.5 px-2 text-center w-20" style={{ borderRight: `1px solid ${documentBorderColor}` }}>HSN/SAC</th>
                          )}
                          <th className="py-2.5 px-2 text-center w-16" style={{ borderRight: `1px solid ${documentBorderColor}` }}>Qty</th>
                          <th className="py-2.5 px-3 text-right w-24" style={{ borderRight: `1px solid ${documentBorderColor}` }}>Rate (₹)</th>
                          <th className="py-2.5 px-3 text-right w-24" style={{ borderRight: `1px solid ${documentBorderColor}` }}>Taxable (₹)</th>
                          <th className="py-2.5 px-2 text-right w-16" style={{ borderRight: `1px solid ${documentBorderColor}` }}>GST %</th>
                          <th className="py-2.5 px-3 text-right w-24">Total (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="text-xs">
                        {sampleInvoiceData.items.map((item, idx) => (
                          <tr
                            key={item.id}
                            className="align-top"
                            style={{ borderBottom: `1px solid ${documentBorderColor}` }}
                          >
                            <td className="py-2.5 px-2 text-center text-slate-500 font-bold" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              <strong className="font-bold text-slate-900 block">{item.desc}</strong>
                            </td>
                            {showHsnColumn && (
                              <td className="py-2.5 px-2 text-center font-mono text-[11px] text-slate-600" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                                {item.sac}
                              </td>
                            )}
                            <td className="py-2.5 px-2 text-center font-semibold" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              {item.qty} {item.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              ₹{item.rate.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              ₹{item.rate.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-slate-600" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              {item.gstRate}%
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                              ₹{(Math.round(item.rate * 1.18)).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* 4. Subtotal, Tax Breakdown & Grand Total with Matching Borders */}
                  <div
                    className="doc-border-t mt-4 pt-3 flex justify-between items-start gap-6"
                    style={{ borderTop: `1.5px solid ${documentBorderColor}` }}
                  >
                    {/* Left: Amount in words & Bank settlement */}
                    <div className="flex-1 space-y-3">
                      {showAmountInWords && (
                        <div
                          className="p-3 rounded-sm text-left"
                          style={{
                            border: `1px solid ${documentBorderColor}`,
                            backgroundColor: '#fafafa'
                          }}
                        >
                          <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                            Amount in Words:
                          </span>
                          <p className="text-xs font-black text-slate-800 italic leading-snug">
                            {amountInWords(sampleInvoiceData.grandTotal)}
                          </p>
                        </div>
                      )}

                      {/* Bank & UPI QR Payment Box */}
                      <div
                        className="p-3 rounded-sm flex items-center justify-between gap-4 text-left"
                        style={{
                          border: `1px solid ${documentBorderColor}`,
                          backgroundColor: '#ffffff'
                        }}
                      >
                        <div className="text-[11px] space-y-0.5 flex-1">
                          <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                            Bank Wire & Settlement Particulars:
                          </span>
                          <p><strong className="text-slate-800">Bank:</strong> {bankName}</p>
                          <p><strong className="text-slate-800">A/C No:</strong> <span className="font-mono font-bold">{bankAccountNo}</span></p>
                          <p><strong className="text-slate-800">IFSC:</strong> <span className="font-mono font-bold">{bankIfsc}</span></p>
                          <p><strong className="text-slate-800">Branch:</strong> {bankBranch}</p>
                          <p><strong className="text-slate-800">UPI ID:</strong> <span className="font-bold font-mono" style={{ color: firmThemeColor }}>{upiId}</span></p>
                        </div>

                        {showUpiQr && (
                          <div
                            className="flex flex-col items-center shrink-0 p-1.5 rounded bg-white"
                            style={{ border: `1px solid ${documentBorderColor}` }}
                          >
                            <img src={qrCodeUrl} alt="UPI QR" className="w-20 h-20 mix-blend-multiply" />
                            <span className="text-[8px] font-extrabold uppercase text-slate-500 mt-1 tracking-wider">
                              Scan to Pay
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right: Calculations Table with Matching Borders */}
                    <div
                      className="w-72 text-xs rounded-sm overflow-hidden"
                      style={{ border: `1px solid ${documentBorderColor}` }}
                    >
                      <table className="w-full text-left border-collapse">
                        <tbody>
                          <tr style={{ borderBottom: `1px solid ${documentBorderColor}` }}>
                            <td className="py-1.5 px-3 text-slate-600 font-semibold">Total Taxable Amount:</td>
                            <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                              ₹{sampleInvoiceData.totalTaxable.toLocaleString()}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: `1px solid ${documentBorderColor}` }}>
                            <td className="py-1.5 px-3 text-slate-600 font-semibold">CGST (9%):</td>
                            <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-700">
                              ₹{sampleInvoiceData.cgst.toLocaleString()}
                            </td>
                          </tr>
                          <tr style={{ borderBottom: `1px solid ${documentBorderColor}` }}>
                            <td className="py-1.5 px-3 text-slate-600 font-semibold">SGST (9%):</td>
                            <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-700">
                              ₹{sampleInvoiceData.sgst.toLocaleString()}
                            </td>
                          </tr>
                          <tr
                            style={{
                              backgroundColor: '#f8fafc',
                              borderTop: `1.5px solid ${documentBorderColor}`
                            }}
                          >
                            <td className="py-2.5 px-3 font-black text-slate-900 uppercase tracking-wider text-xs">
                              Total Invoice Value:
                            </td>
                            <td
                              className="py-2.5 px-3 text-right font-mono font-black text-sm"
                              style={{ color: firmThemeColor }}
                            >
                              ₹{sampleInvoiceData.grandTotal.toLocaleString()}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* 5. Document Footer & Signatory Block */}
                <div
                  className="doc-border-t mt-8 pt-4 flex justify-between items-end gap-6 text-left"
                  style={{ borderTop: `1px solid ${documentBorderColor}` }}
                >
                  <div className="text-[10px] text-slate-500 space-y-1 max-w-[60%]">
                    <p className="font-bold uppercase tracking-wider text-slate-600">Declaration & Terms:</p>
                    <p className="italic leading-relaxed">{declarationText}</p>
                    <p className="pt-1 text-[9px] text-slate-400">
                      Subject to local jurisdiction. E. & O.E.
                    </p>
                  </div>

                  {showSignatoryBlock && (
                    <div className="text-right space-y-8 shrink-0">
                      <p className="text-[10px] font-bold text-slate-700">{firmSignatoryTitle}</p>
                      <div className="pt-8">
                        <div
                          className="w-48 inline-block"
                          style={{ borderTop: `1px solid ${documentBorderColor}` }}
                        />
                        <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 mt-1">
                          Authorized Signatory
                        </p>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* ────────────────────────────────────────────────────────────────── */}
            {/* PAYSLIP TEMPLATE PREVIEW WITH 100% UNIFIED BORDERS                 */}
            {/* ────────────────────────────────────────────────────────────────── */}
            {designerMode === 'payslip' && (
              <div
                id="printable-payslip-document"
                className="a4-page-sheet w-full max-w-[210mm] min-h-[297mm] bg-white text-slate-900 p-8 sm:p-12 shadow-2xl rounded-sm border flex flex-col justify-between select-text"
                style={{
                  minHeight: '297mm',
                  borderColor: documentBorderColor,
                  fontFamily: fontFamily
                }}
              >
                {/* 1. Header Section */}
                <div>
                  <div
                    className="doc-border-b flex items-start justify-between pb-5"
                    style={{ borderBottom: `1.5px solid ${documentBorderColor}` }}
                  >
                    <div className="space-y-1 max-w-[60%] text-left">
                      {firmLogoUrl ? (
                        <img
                          src={firmLogoUrl}
                          alt="Company Logo"
                          style={{ height: `${firmLogoHeight}px` }}
                          className="max-w-[180px] object-contain mb-2"
                        />
                      ) : null}
                      <h2 className="text-xl font-black text-slate-900 tracking-tight leading-tight">
                        {firmName}
                      </h2>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {firmAddress}
                      </p>
                      <div className="flex flex-wrap gap-x-4 text-[11px] font-bold text-slate-800 pt-0.5">
                        <span>GSTIN: <strong className="font-mono">{firmGstin}</strong></span>
                        <span>PAN: <strong className="font-mono">{firmPan}</strong></span>
                      </div>
                    </div>

                    <div className="text-right space-y-1">
                      <div
                        className="inline-block px-3 py-1 font-black text-sm uppercase tracking-widest rounded-sm mb-2 text-white shadow-sm"
                        style={{ backgroundColor: firmThemeColor }}
                      >
                        {payslipDocTitle}
                      </div>
                      <div className="text-xs space-y-0.5">
                        <p><span className="text-slate-500 font-bold uppercase text-[10px]">Slip No:</span> <strong className="font-mono">{samplePayslipData.slipNo}</strong></p>
                        <p><span className="text-slate-500 font-bold uppercase text-[10px]">Pay Period:</span> <strong>{samplePayslipData.payPeriod}</strong></p>
                        <p><span className="text-slate-500 font-bold uppercase text-[10px]">Generated:</span> <strong>{new Date().toLocaleDateString()}</strong></p>
                      </div>
                    </div>
                  </div>

                  {/* 2. Employee Details Grid */}
                  <div
                    className="doc-border-b grid grid-cols-2 gap-4 py-4 text-xs text-left"
                    style={{ borderBottom: `1px solid ${documentBorderColor}` }}
                  >
                    <div className="space-y-1">
                      <p><span className="text-slate-500">Employee Name:</span> <strong className="text-slate-900">{samplePayslipData.empName}</strong></p>
                      <p><span className="text-slate-500">Employee Code:</span> <span className="font-mono font-bold">{samplePayslipData.empCode}</span></p>
                      <p><span className="text-slate-500">Designation:</span> <strong>{samplePayslipData.designation}</strong></p>
                      <p><span className="text-slate-500">Department:</span> <span>{samplePayslipData.department}</span></p>
                    </div>

                    <div
                      className="doc-border-l pl-4 space-y-1"
                      style={{ borderLeft: `1px solid ${documentBorderColor}` }}
                    >
                      <p><span className="text-slate-500">Date of Joining:</span> <strong>{samplePayslipData.doj}</strong></p>
                      <p><span className="text-slate-500">PAN:</span> <span className="font-mono font-bold">{samplePayslipData.pan}</span></p>
                      {showUan && (
                        <p><span className="text-slate-500">PF UAN:</span> <span className="font-mono font-bold">{samplePayslipData.uan}</span></p>
                      )}
                      <p><span className="text-slate-500">Bank & Acc:</span> <span>{samplePayslipData.bankName} (****{samplePayslipData.bankAccNo.slice(-4)})</span></p>
                    </div>
                  </div>

                  {/* 3. Attendance Summary */}
                  <div
                    className="doc-border-b py-2 flex items-center justify-around text-xs bg-slate-50 font-bold text-slate-700 text-center"
                    style={{ borderBottom: `1px solid ${documentBorderColor}` }}
                  >
                    <span>Total Days: <strong className="font-mono text-slate-900">{samplePayslipData.workingDays}</strong></span>
                    <span>Paid Days: <strong className="font-mono text-emerald-700">{samplePayslipData.paidDays}</strong></span>
                    <span>LOP / Absent: <strong className="font-mono text-rose-700">{samplePayslipData.lopDays}</strong></span>
                  </div>

                  {/* 4. Earnings & Deductions Tables with Unified Borders */}
                  <div className="mt-4 grid grid-cols-2 gap-4 text-xs">

                    {/* Earnings Table */}
                    <div style={{ border: `1px solid ${documentBorderColor}` }} className="rounded-sm overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr
                            style={{
                              borderBottom: `1.5px solid ${documentBorderColor}`,
                              backgroundColor: '#f8fafc'
                            }}
                            className="font-black text-[10px] uppercase tracking-wider text-slate-900"
                          >
                            <th className="py-2 px-3" style={{ borderRight: `1px solid ${documentBorderColor}` }}>Earnings Component</th>
                            <th className="py-2 px-3 text-right">Amount (₹)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {samplePayslipData.earnings.map(e => (
                            <tr key={e.label} style={{ borderBottom: `1px solid ${documentBorderColor}` }}>
                              <td className="py-2 px-3 font-medium text-slate-800" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                                {e.label}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold">
                                ₹{e.amount.toLocaleString()}
                              </td>
                            </tr>
                          ))}
                          <tr style={{ backgroundColor: '#f8fafc', borderTop: `1.5px solid ${documentBorderColor}` }}>
                            <td className="py-2 px-3 font-bold text-slate-900 uppercase text-[10px]" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              Gross Earnings
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-black text-slate-900">
                              ₹{grossEarnings.toLocaleString()}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Deductions Table */}
                    <div style={{ border: `1px solid ${documentBorderColor}` }} className="rounded-sm overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr
                            style={{
                              borderBottom: `1.5px solid ${documentBorderColor}`,
                              backgroundColor: '#f8fafc'
                            }}
                            className="font-black text-[10px] uppercase tracking-wider text-slate-900"
                          >
                            <th className="py-2 px-3" style={{ borderRight: `1px solid ${documentBorderColor}` }}>Deductions Component</th>
                            <th className="py-2 px-3 text-right">Amount (₹)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {samplePayslipData.deductions.map(d => (
                            <tr key={d.label} style={{ borderBottom: `1px solid ${documentBorderColor}` }}>
                              <td className="py-2 px-3 font-medium text-slate-800" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                                {d.label}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-semibold text-rose-700">
                                ₹{d.amount.toLocaleString()}
                              </td>
                            </tr>
                          ))}
                          <tr style={{ backgroundColor: '#f8fafc', borderTop: `1.5px solid ${documentBorderColor}` }}>
                            <td className="py-2 px-3 font-bold text-slate-900 uppercase text-[10px]" style={{ borderRight: `1px solid ${documentBorderColor}` }}>
                              Total Deductions
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-black text-rose-700">
                              ₹{totalDeductions.toLocaleString()}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                  </div>

                  {/* 5. Net Pay Banner */}
                  <div
                    className="mt-4 p-4 rounded-sm flex items-center justify-between text-left"
                    style={{
                      border: `1.5px solid ${documentBorderColor}`,
                      backgroundColor: '#fafafa'
                    }}
                  >
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                        Net Take-Home Salary:
                      </span>
                      <p className="text-xs font-bold text-slate-700 italic mt-0.5">
                        {amountInWords(netSalary)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black font-mono" style={{ color: firmThemeColor }}>
                        ₹{netSalary.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 6. Signatures Section */}
                <div
                  className="doc-border-t mt-8 pt-4 flex justify-between items-end text-left"
                  style={{ borderTop: `1px solid ${documentBorderColor}` }}
                >
                  <div className="space-y-6 text-center">
                    <div className="w-36 inline-block" style={{ borderTop: `1px solid ${documentBorderColor}` }} />
                    <p className="text-[10px] font-bold text-slate-600">Employee Signature</p>
                  </div>

                  <div className="space-y-6 text-center">
                    <div className="w-36 inline-block" style={{ borderTop: `1px solid ${documentBorderColor}` }} />
                    <p className="text-[10px] font-bold text-slate-600">Prepared By (HR/Accounts)</p>
                  </div>

                  <div className="space-y-6 text-center">
                    <div className="w-36 inline-block" style={{ borderTop: `1px solid ${documentBorderColor}` }} />
                    <p className="text-[10px] font-bold text-slate-600">Approved By (Partner)</p>
                  </div>
                </div>

                {/* Payslip Note */}
                <p className="text-[9px] text-slate-400 text-center mt-4">
                  {payslipNote}
                </p>

              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
