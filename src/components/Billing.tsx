import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  CreditCard, Download, FileCheck, 
  Clock, AlertCircle, CheckCircle, Search, X, Printer, Mail, MapPin, Hash, Trash2,
  Banknote, ReceiptText, Plus, ArrowUpRight, ArrowDownRight, Wallet, Sparkles, Filter, ChevronRight,
  Users, TrendingUp, Maximize2, Minimize2, ExternalLink, Check, Edit2, MessageSquare, Building2
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { mockFirmSettings } from '../mockData';
import { cn, exportToCSV } from '../lib/utils';
import { Invoice, Client, UserRole, Transaction, Company } from '../types/task';
import ConfirmDialog from './ui/ConfirmDialog';
import Ledger from './Ledger';
import BranchPartnerManagement from './BranchPartnerManagement';
import { useExcelTableFilter, ExcelTableHeader } from '../hooks/useExcelTableFilter';

interface BillingProps {
  invoices: Invoice[];
  setInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>;
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  userRole: UserRole;
  filterQuery?: string;
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  ledgerFilterQuery?: string;
  initialView?: 'invoices' | 'ledger' | 'clients' | 'analytics' | 'branches';
  companies?: Company[];
  activeCompanyId?: string;
}

const convertNumberToWords = (amount: number): string => {
  const sglDigit = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"],
    dblDigit = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"],
    tensPlace = ["", "Ten", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"],
    handle_hundreds = (num: number): string => {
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

  // Crores
  if (num >= 10000000) {
    words += handle_hundreds(Math.floor(num / 10000000)) + " Crore ";
    num %= 10000000;
  }
  // Lakhs
  if (num >= 100000) {
    words += handle_hundreds(Math.floor(num / 100000)) + " Lakh ";
    num %= 100000;
  }
  // Thousands
  if (num >= 1000) {
    words += handle_hundreds(Math.floor(num / 1000)) + " Thousand ";
    num %= 1000;
  }
  // Hundreds & Below
  if (num > 0) {
    words += handle_hundreds(num);
  }

  return "Rupees " + words.trim() + " Only";
};

export default function Billing({ 
  invoices, 
  setInvoices, 
  clients, 
  setClients,
  userRole, 
  filterQuery, 
  transactions, 
  setTransactions, 
  ledgerFilterQuery, 
  initialView,
  companies,
  activeCompanyId
}: BillingProps) {
  const activeCompany = companies?.find(c => c.id === activeCompanyId);
  const upiId = activeCompany?.upiId || 'billing@obss.com';
  const upiName = activeCompany?.upiName || 'OBSS Advisory';
  const hasGstEnabled = activeCompany?.hasGst || false;

  // Customizer styling options
  const themeColor = activeCompany?.themeColor || '#215893';
  const logoUrl = activeCompany?.logoUrl || '';
  const cleanLogoUrl = useMemo(() => {
    if (!logoUrl || logoUrl.includes('logo.png') || logoUrl === './logo.png' || logoUrl === '/logo.png') {
      return '';
    }
    return logoUrl;
  }, [logoUrl]);
  const docBorderColor = activeCompany?.templateBorderColor || '#334155';
  const signatoryTitle = activeCompany?.signatoryTitle || `For ${activeCompany?.name || 'RMK SRS & ASSOCIATES'}, Authorized Signatory`;
  const bankNameVal = activeCompany?.bankName || 'HDFC Bank';
  const bankAccNoVal = activeCompany?.bankAccNo || '50200087654321';
  const bankIfscVal = activeCompany?.bankIfsc || 'HDFC0000123';
  const bankBranchVal = activeCompany?.bankBranch || 'Chennai Main';
  const invoiceTermsVal = activeCompany?.invoiceTerms || 'We declare that this invoice shows the actual price of the services described and that all particulars are true and correct. Full payment is due upon receipt of this invoice.';

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTab, setActiveTab] = useState<'invoices' | 'ledger' | 'clients' | 'analytics' | 'retainers' | 'branches'>(
    initialView || 'invoices'
  );
  const [searchTerm, setSearchTerm] = useState(filterQuery || '');
  
  // Invoice Inline Edit States
  const [isEditingInvoiceNum, setIsEditingInvoiceNum] = useState(false);
  const [tempInvoiceNum, setTempInvoiceNum] = useState('');
  
  useEffect(() => {
    if (initialView) {
      setActiveTab(initialView);
    }
  }, [initialView]);

  useEffect(() => {
    if (filterQuery !== undefined) {
      setSearchTerm(filterQuery);
    }
  }, [filterQuery]);

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [selectedClientForStatement, setSelectedClientForStatement] = useState<Client | null>(null);

  // Sync temp state with selected invoice
  useEffect(() => {
    if (selectedInvoice) {
      setTempInvoiceNum(selectedInvoice.invoiceNumber);
    } else {
      setIsEditingInvoiceNum(false);
      setTempInvoiceNum('');
    }
  }, [selectedInvoice]);

  const handleSaveInvoiceNumber = () => {
    if (!selectedInvoice) return;
    const cleanNum = tempInvoiceNum.trim();
    if (!cleanNum) {
      alert("Invoice number cannot be empty.");
      return;
    }
    // Check duplicate
    const isDuplicate = invoices.some(inv => inv.id !== selectedInvoice.id && inv.invoiceNumber.toLowerCase() === cleanNum.toLowerCase());
    if (isDuplicate) {
      alert(`The invoice number "${cleanNum}" is already in use by another invoice.`);
      return;
    }

    const oldNum = selectedInvoice.invoiceNumber;

    // Update Invoices list
    setInvoices(prev => prev.map(inv => {
      if (inv.id === selectedInvoice.id) {
        return { ...inv, invoiceNumber: cleanNum };
      }
      return inv;
    }));

    // Update selected invoice details
    setSelectedInvoice(prev => prev ? { ...prev, invoiceNumber: cleanNum } : null);

    // Update double-entry ledger references
    if (setTransactions && transactions) {
      setTransactions(prev => prev.map(tx => {
        let desc = tx.description;
        if (desc.includes(oldNum)) {
          desc = desc.replaceAll(oldNum, cleanNum);
        }
        return { ...tx, description: desc };
      }));
    }

    setIsEditingInvoiceNum(false);
    alert(`Invoice number successfully changed to "${cleanNum}"`);
  };

  const [showAddInvoiceModal, setShowAddInvoiceModal] = useState(false);
  const [confirm, setConfirm] = useState<{ isOpen: boolean; type: 'single-invoice' | 'all-invoices'; id: string }>({
    isOpen: false,
    type: 'single-invoice',
    id: ''
  });

  const [retainers, setRetainers] = useState<{
    id: string;
    clientId: string;
    clientName: string;
    amount: number;
    description: string;
    lastBillingDate: string;
    status: 'Active' | 'Paused';
  }[]>(() => [
    { id: 'ret-1', clientId: clients[0]?.id || '1', clientName: clients[0]?.name || 'Mock Client Inc', amount: 8500, description: "Monthly statutory compliance and GST filing contract", lastBillingDate: "2026-05-01", status: 'Active' },
    { id: 'ret-2', clientId: clients[1]?.id || '2', clientName: clients[1]?.name || 'Acme advisory services', amount: 15000, description: "Monthly corporate tax planning and bookkeeping audit retainer", lastBillingDate: "2026-05-01", status: 'Active' }
  ]);
  const [showAddRetainer, setShowAddRetainer] = useState(false);
  const [newRetainer, setNewRetainer] = useState({
    clientId: '',
    amount: 0,
    description: 'Monthly bookkeeping and GST filing contract'
  });
  
  const isAdmin = userRole === 'Admin';

  // ── Unified Financial Stats Calculations ──────────────────────────────────────
  const billingStats = useMemo(() => {
    const totalBilled = clients.reduce((acc, curr) => acc + (curr.totalBilled || 0), 0);
    const totalCollected = clients.reduce((acc, curr) => acc + (curr.totalPaid || 0), 0);
    const totalOutstanding = clients.reduce((acc, curr) => acc + (curr.balance || 0), 0);

    // Cash flow metrics from Ledger
    const totalReceived = transactions.filter(t => t.type === 'Credit').reduce((acc, curr) => acc + curr.amount, 0);
    const totalSpent = transactions.filter(t => t.type === 'Debit').reduce((acc, curr) => acc + curr.amount, 0);
    const cashInHand = totalReceived - totalSpent;

    // Liquidity score: collection efficiency
    const collectionEfficiency = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 100;

    return {
      outstanding: totalOutstanding,
      collected: totalCollected,
      cashInHand,
      efficiency: collectionEfficiency
    };
  }, [clients, transactions]);

  const searchFilteredInvoices = useMemo(() => {
    return invoices.filter(invoice => {
      const client = clients.find(c => c.id === invoice.clientId);
      const clientName = client ? client.name.toLowerCase() : '';
      return invoice.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        clientName.includes(searchTerm.toLowerCase());
    });
  }, [invoices, clients, searchTerm]);

  const invoiceConfigs = useMemo(() => [
    {
      key: 'invoiceNumber',
      label: 'Bill No.',
      getValue: (i: Invoice) => i.invoiceNumber
    },
    {
      key: 'clientId',
      label: 'Client Name',
      getValue: (i: Invoice) => {
        const client = clients.find(c => c.id === i.clientId);
        return client ? client.name : 'Unknown Client';
      }
    },
    {
      key: 'amount',
      label: 'Total Amount',
      getValue: (i: Invoice) => i.amount,
      sortFn: (a: Invoice, b: Invoice, direction: 'asc' | 'desc') => {
        return direction === 'asc' ? a.amount - b.amount : b.amount - a.amount;
      }
    },
    {
      key: 'status',
      label: 'Status',
      getValue: (i: Invoice) => i.status
    }
  ], [clients]);

  const {
    filteredData: excelFilteredInvoices,
    getFilterProps: getInvoiceFilterProps,
    clearFilters: clearInvoiceFilters,
    activeFilters: activeInvoiceFilters
  } = useExcelTableFilter(searchFilteredInvoices, invoiceConfigs);

  const searchFilteredClients = useMemo(() => {
    return clients.filter(c => {
      return c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.gstNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.panNumber?.toLowerCase().includes(searchTerm.toLowerCase());
    });
  }, [clients, searchTerm]);

  const clientStatementConfigs = useMemo(() => [
    {
      key: 'name',
      label: 'Client Name',
      getValue: (c: Client) => c.name,
      getFilterValue: (c: Client) => `${c.name} (${c.type})`
    },
    {
      key: 'totalBilled',
      label: 'Total Billed',
      getValue: (c: Client) => c.totalBilled || 0,
      sortFn: (a: Client, b: Client, direction: 'asc' | 'desc') => {
        const valA = a.totalBilled || 0;
        const valB = b.totalBilled || 0;
        return direction === 'asc' ? valA - valB : valB - valA;
      }
    },
    {
      key: 'totalPaid',
      label: 'Total Collected',
      getValue: (c: Client) => c.totalPaid || 0,
      sortFn: (a: Client, b: Client, direction: 'asc' | 'desc') => {
        const valA = a.totalPaid || 0;
        const valB = b.totalPaid || 0;
        return direction === 'asc' ? valA - valB : valB - valA;
      }
    },
    {
      key: 'balance',
      label: 'Outstanding Balance',
      getValue: (c: Client) => c.balance || ((c.totalBilled || 0) - (c.totalPaid || 0)),
      sortFn: (a: Client, b: Client, direction: 'asc' | 'desc') => {
        const valA = a.balance || ((a.totalBilled || 0) - (a.totalPaid || 0));
        const valB = b.balance || ((b.totalBilled || 0) - (b.totalPaid || 0));
        return direction === 'asc' ? valA - valB : valB - valA;
      }
    }
  ], []);

  const {
    filteredData: excelFilteredClients,
    getFilterProps: getClientFilterProps,
    clearFilters: clearClientFilters,
    activeFilters: activeClientFilters
  } = useExcelTableFilter(searchFilteredClients, clientStatementConfigs);

  // New Invoice Form State
  const [newInvoice, setNewInvoice] = useState<{
    clientId: string;
    invoiceNumber: string;
    status: Invoice['status'];
    date: string;
    dueDate: string;
    terms: string;
    clientAddress: string;
    clientGst: string;
    items: { description: string; qty: number; rate: number; unit: string; amount: number }[];
  }>({
    clientId: '',
    invoiceNumber: '',
    status: 'Draft',
    date: '',
    dueDate: '',
    terms: 'Due on Receipt',
    clientAddress: '',
    clientGst: '',
    items: [{ description: 'Professional Consultancy Services', qty: 1, rate: 0, unit: 'Piece', amount: 0 }]
  });

  const calculateDueDate = (terms: string, dateStr: string): string => {
    let days = 0;
    if (terms === 'Net 15') days = 15;
    else if (terms === 'Net 30') days = 30;
    else if (terms === 'Net 45') days = 45;
    else if (terms === 'Net 60') days = 60;
    
    const dateObj = dateStr ? new Date(dateStr) : new Date();
    if (days > 0) {
      dateObj.setDate(dateObj.getDate() + days);
    }
    return dateObj.toISOString().split('T')[0];
  };

  useEffect(() => {
    if (showAddInvoiceModal) {
      const defaultNumber = `INV-${String(invoices.length + 1).padStart(6, '0')}`;
      const defaultDate = new Date().toISOString().split('T')[0];
      setNewInvoice({
        clientId: '',
        invoiceNumber: defaultNumber,
        status: 'Draft',
        date: defaultDate,
        dueDate: defaultDate,
        terms: 'Due on Receipt',
        clientAddress: '',
        clientGst: '',
        items: [{ description: 'Professional Consultancy Services', qty: 1, rate: 0, unit: 'Piece', amount: 0 }]
      });
    }
  }, [showAddInvoiceModal, invoices.length]);

  const handleCreateInvoice = () => {
    if (!newInvoice.clientId) return;
    const client = clients.find(c => c.id === newInvoice.clientId);
    const base = newInvoice.items.reduce((sum, item) => sum + item.amount, 0);
    const gstRate = hasGstEnabled ? 18 : 0;
    const gst = hasGstEnabled ? Math.round(base * 0.18) : 0;
    const total = base + gst;

    const inv: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: newInvoice.invoiceNumber || `INV-${String(invoices.length + 1).padStart(6, '0')}`,
      clientId: newInvoice.clientId,
      baseAmount: base,
      gstAmount: gst,
      gstRate: gstRate,
      amount: total,
      status: newInvoice.status,
      date: newInvoice.date || new Date().toISOString().split('T')[0],
      dueDate: newInvoice.dueDate || new Date().toISOString().split('T')[0],
      terms: newInvoice.terms,
      clientAddress: newInvoice.clientAddress || 'Address on file',
      clientGst: newInvoice.clientGst || client?.gstNumber || '',
      items: newInvoice.items.map(item => ({ 
        description: item.description, 
        amount: item.amount,
        qty: item.qty,
        rate: item.rate,
        unit: item.unit
      }))
    };

    setInvoices([inv, ...invoices]);

    // Update client balance (billed total increases, paid total stays same if draft/sent, increases if paid)
    setClients(prev => prev.map(c => {
      if (c.id === inv.clientId) {
        const billed = (c.totalBilled || 0) + inv.amount;
        const paid = inv.status === 'Paid' ? (c.totalPaid || 0) + inv.amount : (c.totalPaid || 0);
        return { ...c, totalBilled: billed, totalPaid: paid, balance: billed - paid };
      }
      return c;
    }));

    // If invoice is created as Paid, auto-record a credit transaction in the ledger
    if (inv.status === 'Paid') {
      const tx: Transaction = {
        id: `tx-auto-${Date.now()}`,
        date: inv.date,
        clientId: inv.clientId,
        type: 'Credit',
        category: 'Service Fee',
        amount: inv.amount,
        description: `Payment received for Invoice ${inv.invoiceNumber}`,
        paymentMode: 'Bank'
      };
      setTransactions(prev => [tx, ...prev]);
    }

    setShowAddInvoiceModal(false);
    setNewInvoice({
      clientId: '',
      invoiceNumber: '',
      status: 'Draft',
      date: '',
      dueDate: '',
      terms: 'Due on Receipt',
      clientAddress: '',
      clientGst: '',
      items: [{ description: 'Professional Consultancy Services', qty: 1, rate: 0, unit: 'Piece', amount: 0 }]
    });
  };

  const handleUpdateInvoiceStatus = useCallback((invoiceId: string, newStatus: Invoice['status']) => {
    const inv = invoices.find(i => i.id === invoiceId);
    if (!inv) return;

    const oldStatus = inv.status;
    if (oldStatus === newStatus) return;

    setInvoices(prev => prev.map(i => i.id === invoiceId ? { ...i, status: newStatus } : i));

    // Handle balance syncing when invoice transitions to/from Paid
    if (newStatus === 'Paid') {
      setClients(prev => prev.map(c => {
        if (c.id === inv.clientId) {
          const billed = c.totalBilled || 0;
          const paid = (c.totalPaid || 0) + inv.amount;
          return { ...c, totalPaid: paid, balance: billed - paid };
        }
        return c;
      }));

      // Auto transaction entry in ledger
      const tx: Transaction = {
        id: `tx-auto-${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
        clientId: inv.clientId,
        type: 'Credit',
        category: 'Service Fee',
        amount: inv.amount,
        description: `Payment received for Invoice ${inv.invoiceNumber}`,
        paymentMode: 'Bank'
      };
      setTransactions(prev => [tx, ...prev]);
    } else if (oldStatus === 'Paid') {
      setClients(prev => prev.map(c => {
        if (c.id === inv.clientId) {
          const billed = c.totalBilled || 0;
          const paid = Math.max(0, (c.totalPaid || 0) - inv.amount);
          return { ...c, totalPaid: paid, balance: billed - paid };
        }
        return c;
      }));
      // Remove the auto-generated transaction
      setTransactions(prev => prev.filter(t => t.description !== `Payment received for Invoice ${inv.invoiceNumber}`));
    }
  }, [invoices, setInvoices, setClients, setTransactions]);

  const handleDeleteInvoice = (id: string) => {
    const invToDelete = invoices.find(i => i.id === id);
    if (invToDelete) {
      setClients(prev => prev.map(c => {
        if (c.id === invToDelete.clientId) {
          const billed = Math.max(0, (c.totalBilled || 0) - invToDelete.amount);
          const paid = invToDelete.status === 'Paid' ? Math.max(0, (c.totalPaid || 0) - invToDelete.amount) : (c.totalPaid || 0);
          return { ...c, totalBilled: billed, totalPaid: paid, balance: billed - paid };
        }
        return c;
      }));
      if (invToDelete.status === 'Paid') {
        setTransactions(prev => prev.filter(t => t.description !== `Payment received for Invoice ${invToDelete.invoiceNumber}`));
      }
    }
    setInvoices(invoices.filter(i => i.id !== id));
  };

  const handleClearAllInvoices = () => {
    // Revert client billing numbers representing invoices
    setClients(prev => prev.map(c => ({
      ...c,
      totalBilled: 0,
      totalPaid: 0,
      balance: 0
    })));
    // Remove auto-generated payments from transactions ledger
    setTransactions(prev => prev.filter(t => !t.description.startsWith('Payment received for Invoice')));
    setInvoices([]);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* ── Header Area ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200/60 pb-5">
        <div>
          <h1 className="text-2xl font-black text-[#215893] font-display uppercase tracking-tight">
            Billing & Finance Workspace
          </h1>
          <p className="text-slate-500 text-sm mt-1 leading-relaxed">
            Track business revenue, generate GST invoices, manage client ledger balances, and record general ledger transactions.
          </p>
        </div>
        
        {/* Sub-tab switcher */}
        <div className="flex items-center gap-1 bg-slate-100 border border-slate-200/50 rounded-md px-1 h-12 shadow-inner overflow-x-auto max-w-full scrollbar-none shrink-0 self-start xl:self-auto">
          <button
            onClick={() => setActiveTab('invoices')}
            className={cn(
              "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
              activeTab === 'invoices'
                ? "bg-[#215893] text-white shadow-md"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            <ReceiptText className="w-3.5 h-3.5" />
            Invoices
          </button>
          <button
            onClick={() => setActiveTab('ledger')}
            className={cn(
              "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
              activeTab === 'ledger'
                ? "bg-[#215893] text-white shadow-md"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            <Banknote className="w-3.5 h-3.5" />
            Ledger & Cash Flow
          </button>
          <button
            onClick={() => setActiveTab('clients')}
            className={cn(
              "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
              activeTab === 'clients'
                ? "bg-[#215893] text-white shadow-md"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            <Users className="w-3.5 h-3.5" />
            Client Statements
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={cn(
              "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
              activeTab === 'analytics'
                ? "bg-[#215893] text-white shadow-md"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Financial Analytics
          </button>
          <button
            onClick={() => setActiveTab('branches')}
            className={cn(
              "flex items-center gap-2 px-5 h-10 rounded-md text-xs font-black uppercase tracking-wider transition-all cursor-pointer",
              activeTab === 'branches'
                ? "bg-[#215893] text-white shadow-md"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            <Building2 className="w-3.5 h-3.5" />
            Branches & Partners
          </button>
        </div>
      </div>

      {/* ── Consolidated Stats Cards ────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <SummaryCard 
          label="Total Receivables" 
          value={`₹${billingStats.outstanding.toLocaleString()}`} 
          subText={`${invoices.filter(i => i.status !== 'Paid').length} Unpaid bills`}
          color="blue"
          icon={ReceiptText}
        />
        <SummaryCard 
          label="Revenue Collected" 
          value={`₹${billingStats.collected.toLocaleString()}`} 
          subText={`${invoices.filter(i => i.status === 'Paid').length} Bills paid in full`}
          color="emerald"
          icon={CheckCircle}
        />
        <SummaryCard 
          label="Net Cash Balance" 
          value={`₹${billingStats.cashInHand.toLocaleString()}`} 
          subText="Combined bank & cash ledger"
          color="indigo"
          icon={Wallet}
        />
        <SummaryCard 
          label="Collection Efficiency" 
          value={`${billingStats.efficiency}%`} 
          subText="Received vs total billed"
          color="amber"
          icon={TrendingUp}
        />
      </div>

      {/* ── Tab Views ────────────────────────────────────────────────────────────── */}
      
      {/* 1. INVOICES TAB */}
      {activeTab === 'invoices' && (
        <div className="space-y-6">
          {/* Action bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search invoice or client..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] transition-all w-64 text-slate-800 font-semibold"
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {Object.keys(activeInvoiceFilters).length > 0 && (
                <button
                  onClick={clearInvoiceFilters}
                  className="flex items-center gap-1.5 px-4 py-2.5 border border-dashed border-[#215893] text-[#215893] bg-blue-50/50 rounded-md hover:bg-blue-55 transition-all text-xs font-bold uppercase cursor-pointer"
                >
                  Clear Filters ({Object.keys(activeInvoiceFilters).length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {excelFilteredInvoices.length > 0 && (
                <button 
                  type="button"
                  onClick={() => exportToCSV(excelFilteredInvoices, invoiceConfigs, 'invoices')}
                  className="flex items-center gap-2 px-5 py-2.5 border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 transition-all text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export CSV
                </button>
              )}
              {!window.location.hash.startsWith('#floating-') && (
                <>
                  <button 
                    type="button"
                    onClick={() => setIsFullscreen(!isFullscreen)}
                    className="p-2.5 bg-white hover:bg-slate-50 text-slate-655 rounded-md border border-slate-200 transition-all cursor-pointer"
                    title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                  >
                    {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button 
                    type="button"
                    onClick={() => window.electronAPI?.openWindow('floating-table?type=invoices', { width: 1100, height: 750, title: 'Invoices Registry' })}
                    className="p-2.5 bg-white hover:bg-slate-50 text-slate-655 rounded-md border border-slate-200 transition-all cursor-pointer"
                    title="Open in Separate Window"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              {isAdmin && (
                <button 
                  onClick={() => setConfirm({ isOpen: true, type: 'all-invoices', id: '' })}
                  className="flex items-center gap-2 px-5 py-2.5 border border-rose-100 bg-rose-50 text-rose-600 rounded-md hover:bg-rose-100 transition-all text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Clear All
                </button>
              )}
              <button 
                onClick={() => setShowAddInvoiceModal(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-[#215893] text-white rounded-md hover:bg-slate-900 transition-all text-xs font-bold shadow-lg shadow-[#215893]/15 uppercase tracking-wider active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Generate Invoice
              </button>
            </div>
          </div>

          {/* Invoices List Card */}
          <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden", isFullscreen && activeTab === 'invoices' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
                  <tr className="divide-x divide-slate-200">
                    <ExcelTableHeader label="Bill No." columnKey="invoiceNumber" className="px-6 py-4" {...getInvoiceFilterProps('invoiceNumber')} />
                    <ExcelTableHeader label="Client Name" columnKey="clientId" className="px-6 py-4" {...getInvoiceFilterProps('clientId')} />
                    <ExcelTableHeader label="Total Amount" columnKey="amount" className="px-6 py-4" {...getInvoiceFilterProps('amount')} />
                    <ExcelTableHeader label="Status" columnKey="status" className="px-6 py-4" {...getInvoiceFilterProps('status')} />
                    <th className="px-6 py-4 text-right font-bold border-b border-slate-200">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {excelFilteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-medium">
                        No invoices found matching current criteria.
                      </td>
                    </tr>
                  ) : (
                    excelFilteredInvoices.map((invoice) => {
                      const client = clients.find(c => c.id === invoice.clientId);
                      return (
                        <tr key={invoice.id} className="hover:bg-slate-50/30 transition-all font-semibold divide-x divide-slate-200">
                          <td className="px-6 py-4 font-bold text-slate-900">
                            {invoice.invoiceNumber}
                          </td>
                          <td className="px-6 py-4 text-slate-900">
                            <div className="flex flex-col">
                              <span className="font-extrabold text-slate-800">{client?.name || 'Unknown Client'}</span>
                              <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider mt-0.5">{invoice.date}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-slate-900">
                            <div className="flex flex-col">
                              <span className="font-extrabold text-slate-800">₹{invoice.amount.toLocaleString()}</span>
                              {invoice.gstAmount > 0 && <span className="text-[9px] text-emerald-600 font-bold uppercase mt-0.5">Incl. GST (18%)</span>}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <select
                              value={invoice.status}
                              onChange={(e) => handleUpdateInvoiceStatus(invoice.id, e.target.value as Invoice['status'])}
                              className={cn(
                                "px-2.5 py-1 rounded-sm text-[9px] font-black uppercase tracking-wider border outline-none bg-white cursor-pointer transition-all",
                                invoice.status === 'Paid' && "bg-emerald-50 text-emerald-700 border-emerald-200",
                                invoice.status === 'Sent' && "bg-blue-50 text-blue-700 border-blue-200",
                                invoice.status === 'Draft' && "bg-slate-50 text-slate-600 border-slate-300",
                                invoice.status === 'Overdue' && "bg-rose-50 text-rose-700 border-rose-200"
                              )}
                            >
                              <option value="Draft">Draft</option>
                              <option value="Sent">Sent</option>
                              <option value="Paid">Paid</option>
                              <option value="Overdue">Overdue</option>
                            </select>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {/* WhatsApp 1-Click Share */}
                              <button 
                                onClick={() => {
                                  const client = clients.find(c => String(c.id) === String(invoice.clientId));
                                  const rawPhone = client?.phone?.replace(/[^0-9]/g, '') || '';
                                  const phone = rawPhone ? (rawPhone.length === 10 ? '91' + rawPhone : rawPhone) : '';
                                  const text = `Hello ${client?.name || 'Valued Client'},\n\nInvoice *#${invoice.invoiceNumber}* for *₹${invoice.amount.toLocaleString()}* has been generated by *${upiName}*.\n\nDue Date: ${invoice.dueDate}\nStatus: ${invoice.status}\n\nPay via UPI: upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${invoice.amount}&cu=INR\n\nThank you!`;
                                  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank');
                                }}
                                className="p-1.5 text-emerald-600 hover:text-white hover:bg-emerald-600 font-bold bg-emerald-50 border border-emerald-200 rounded-md transition-all active:scale-95 cursor-pointer"
                                title="Share Invoice via WhatsApp"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </button>

                              <button 
                                onClick={() => setSelectedInvoice(invoice)}
                                className="text-[#215893] hover:text-white hover:bg-[#215893] font-black text-[9px] uppercase tracking-widest bg-blue-50/50 border border-blue-100 px-3 py-1.5 rounded-md transition-all active:scale-95 cursor-pointer"
                              >
                                View Details
                              </button>
                              {isAdmin && (
                                <button 
                                  onClick={() => setConfirm({ isOpen: true, type: 'single-invoice', id: invoice.id })}
                                  className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-sm transition-all cursor-pointer"
                                  title="Delete Bill"
                                >
                                  <Trash2 className="w-4.5 h-4.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. LEDGER TAB (Renders Ledger Sub-Component) */}
      {activeTab === 'ledger' && (
        <Ledger
          transactions={transactions}
          setTransactions={setTransactions}
          clients={clients}
          setClients={setClients}
          userRole={userRole}
          filterQuery={ledgerFilterQuery}
          companies={companies}
          activeCompanyId={activeCompanyId}
        />
      )}

      {/* 3. CLIENT BALANCES / STATEMENTS TAB */}
      {activeTab === 'clients' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/20 p-4 border border-slate-200/50 rounded-md">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search clients..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-md text-xs outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] transition-all w-64 text-slate-800 font-semibold"
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {Object.keys(activeClientFilters).length > 0 && (
                <button
                  onClick={clearClientFilters}
                  className="flex items-center gap-1.5 px-4 py-2.5 border border-dashed border-[#215893] text-[#215893] bg-blue-50/50 rounded-md hover:bg-blue-55 transition-all text-xs font-bold uppercase cursor-pointer"
                >
                  Clear Filters ({Object.keys(activeClientFilters).length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {excelFilteredClients.length > 0 && (
                <button 
                  type="button"
                  onClick={() => exportToCSV(excelFilteredClients, clientStatementConfigs, 'client_statements')}
                  className="flex items-center gap-2 px-5 py-2.5 border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 transition-all text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Export CSV
                </button>
              )}
              {!window.location.hash.startsWith('#floating-') && (
                <>
                  <button 
                    type="button"
                    onClick={() => setIsFullscreen(!isFullscreen)}
                    className="p-2.5 bg-white hover:bg-slate-50 text-slate-655 rounded-md border border-slate-200 transition-all cursor-pointer"
                    title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
                  >
                    {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <button 
                    type="button"
                    onClick={() => window.electronAPI?.openWindow('floating-table?type=client-statements', { width: 1100, height: 750, title: 'Client Statements Ledger' })}
                    className="p-2.5 bg-white hover:bg-slate-50 text-slate-655 rounded-md border border-slate-200 transition-all cursor-pointer"
                    title="Open in Separate Window"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden text-slate-900", isFullscreen && activeTab === 'clients' ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
                  <tr className="divide-x divide-slate-200">
                    <ExcelTableHeader label="Client Name" columnKey="name" className="px-6 py-4" {...getClientFilterProps('name')} />
                    <ExcelTableHeader label="Total Billed" columnKey="totalBilled" className="px-6 py-4" {...getClientFilterProps('totalBilled')} />
                    <ExcelTableHeader label="Total Collected" columnKey="totalPaid" className="px-6 py-4" {...getClientFilterProps('totalPaid')} />
                    <ExcelTableHeader label="Outstanding Balance" columnKey="balance" className="px-6 py-4" {...getClientFilterProps('balance')} />
                    <th className="px-6 py-4 text-right font-bold border-b border-slate-200">Statement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {excelFilteredClients.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-medium">
                        No clients found matching query.
                      </td>
                    </tr>
                  ) : (
                    excelFilteredClients.map((client) => {
                      const billed = client.totalBilled || 0;
                      const paid = client.totalPaid || 0;
                      const bal = client.balance || (billed - paid);
                      return (
                        <tr key={client.id} className="hover:bg-slate-50/30 transition-all font-semibold divide-x divide-slate-200">
                          <td className="px-6 py-4">
                            <div className="flex flex-col">
                              <span className="font-extrabold text-slate-800">{client.name}</span>
                              <span className="text-[9px] text-slate-400 font-black uppercase tracking-wider mt-0.5">{client.type}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-slate-600">₹{billed.toLocaleString()}</td>
                          <td className="px-6 py-4 text-emerald-600">₹{paid.toLocaleString()}</td>
                          <td className="px-6 py-4">
                            <span className={cn(
                              "px-2.5 py-1 rounded-sm text-xs font-bold border",
                              bal > 0 ? "bg-rose-50 text-rose-600 border-rose-100" : "bg-emerald-50 text-emerald-600 border-emerald-100"
                            )}>
                              ₹{bal.toLocaleString()}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              onClick={() => setSelectedClientForStatement(client)}
                              className="inline-flex items-center gap-1.5 text-[#215893] hover:text-white hover:bg-[#215893] font-black text-[9px] uppercase tracking-widest bg-[#215893]/10 border border-[#215893]/20 px-3 py-1.5 rounded-md transition-all active:scale-95 cursor-pointer"
                            >
                              Generate Ledger
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. FINANCIAL ANALYTICS TAB */}
      {activeTab === 'analytics' && (
        <BillingAnalytics 
          invoices={invoices} 
          transactions={transactions} 
          clients={clients} 
        />
      )}

      {/* 5. MULTI-BRANCH COST CENTERS & PARTNER PROFIT SHARE TAB */}
      {activeTab === 'branches' && (
        <BranchPartnerManagement 
          companies={companies || []}
          activeCompanyId={activeCompanyId || ''}
          invoices={invoices}
          transactions={transactions}
          staffList={[]}
          userRole={userRole}
        />
      )}

      {/* ── MODALS & DRAWER PREVIEWS ────────────────────────────────────────────── */}

      {/* A. CREATE INVOICE MODAL */}
      {showAddInvoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white w-full max-w-2xl rounded-md border border-slate-100 shadow-2xl p-8 space-y-6 animate-in zoom-in duration-200 text-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Generate Professional Bill</h3>
                {hasGstEnabled && <p className="text-[9px] font-extrabold text-[#215893] uppercase tracking-widest mt-0.5">Calculates GST (18%) automatically</p>}
              </div>
              <button onClick={() => setShowAddInvoiceModal(false)} className="p-1 hover:bg-slate-100 rounded-sm text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Select Client</label>
                  <select 
                    value={newInvoice.clientId}
                    onChange={(e) => {
                      const client = clients.find(c => c.id === e.target.value);
                      setNewInvoice({
                        ...newInvoice, 
                        clientId: e.target.value,
                        clientAddress: client?.address || '',
                        clientGst: client?.gstNumber || ''
                      });
                    }}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all" 
                  >
                    <option value="">Choose a client...</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Invoice Number</label>
                  <input 
                    type="text"
                    value={newInvoice.invoiceNumber}
                    onChange={(e) => setNewInvoice({ ...newInvoice, invoiceNumber: e.target.value })}
                    placeholder="INV-000001"
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Invoice Date</label>
                  <input 
                    type="date"
                    value={newInvoice.date}
                    onChange={(e) => {
                      const d = e.target.value;
                      setNewInvoice(prev => ({
                        ...prev,
                        date: d,
                        dueDate: calculateDueDate(prev.terms, d)
                      }));
                    }}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Payment Terms</label>
                  <select 
                    value={newInvoice.terms}
                    onChange={(e) => {
                      const t = e.target.value;
                      setNewInvoice(prev => ({
                        ...prev,
                        terms: t,
                        dueDate: calculateDueDate(t, prev.date)
                      }));
                    }}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  >
                    <option value="Due on Receipt">Due on Receipt</option>
                    <option value="Net 15">Net 15</option>
                    <option value="Net 30">Net 30</option>
                    <option value="Net 45">Net 45</option>
                    <option value="Net 60">Net 60</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Due Date</label>
                  <input 
                    type="date"
                    value={newInvoice.dueDate}
                    onChange={(e) => setNewInvoice({ ...newInvoice, dueDate: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Initial Status</label>
                  <select 
                    value={newInvoice.status}
                    onChange={(e) => setNewInvoice({ ...newInvoice, status: e.target.value as Invoice['status'] })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all" 
                  >
                    <option value="Draft">Draft</option>
                    <option value="Sent">Sent</option>
                    <option value="Paid">Paid</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>

                {hasGstEnabled && (
                  <div className="col-span-2">
                    <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Client GSTIN</label>
                    <input 
                      type="text"
                      value={newInvoice.clientGst}
                      onChange={(e) => setNewInvoice({ ...newInvoice, clientGst: e.target.value })}
                      placeholder="e.g. 33AAAAA1111A1Z1"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all font-mono"
                    />
                  </div>
                )}

                <div className="col-span-2">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Billing Address</label>
                  <textarea 
                    value={newInvoice.clientAddress}
                    onChange={(e) => setNewInvoice({ ...newInvoice, clientAddress: e.target.value })}
                    placeholder="Client billing address details..."
                    rows={2}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all resize-none"
                  />
                </div>
              </div>

              {/* Dynamic Items Table */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Invoice Items</label>
                  <button 
                    type="button"
                    onClick={() => setNewInvoice({
                      ...newInvoice,
                      items: [...newInvoice.items, { description: '', qty: 1, rate: 0, unit: 'Piece', amount: 0 }]
                    })}
                    className="flex items-center gap-1 text-[10px] font-extrabold text-[#215893] uppercase tracking-wider hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Item
                  </button>
                </div>

                <div className="border border-slate-200/60 rounded-md overflow-hidden text-xs max-h-[220px] overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-100 text-slate-700 font-bold text-[9px] uppercase tracking-wider border-b border-slate-200">
                      <tr className="divide-x divide-slate-200">
                        <th className="px-3 py-2">Description</th>
                        <th className="px-3 py-2 w-48 text-right">Amount (₹)</th>
                        <th className="px-2 py-2 w-8 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {newInvoice.items.map((item, idx) => (
                        <tr key={idx} className="divide-x divide-slate-200">
                          <td className="p-1">
                            <input 
                              type="text" 
                              value={item.description}
                              onChange={(e) => {
                                const newItems = [...newInvoice.items];
                                newItems[idx].description = e.target.value;
                                setNewInvoice({ ...newInvoice, items: newItems });
                              }}
                              placeholder="Service description..."
                              className="w-full p-1.5 bg-slate-50/50 border border-transparent hover:border-slate-200 focus:border-[#215893] rounded-sm outline-none transition-all text-xs font-semibold text-slate-800"
                            />
                          </td>
                          <td className="p-1">
                            <input 
                              type="number" 
                              min="0"
                              step="any"
                              value={item.amount || ''}
                              onChange={(e) => {
                                const newItems = [...newInvoice.items];
                                const amt = parseFloat(e.target.value) || 0;
                                newItems[idx].amount = amt;
                                newItems[idx].qty = 1;
                                newItems[idx].rate = amt;
                                newItems[idx].unit = 'Piece';
                                setNewInvoice({ ...newInvoice, items: newItems });
                              }}
                              placeholder="0"
                              className="w-full p-1.5 bg-slate-50/50 border border-transparent hover:border-slate-200 focus:border-[#215893] rounded-sm outline-none transition-all text-xs font-semibold text-right text-slate-800"
                            />
                          </td>
                          <td className="p-1 text-center">
                            {newInvoice.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setNewInvoice({
                                    ...newInvoice,
                                    items: newInvoice.items.filter((_, i) => i !== idx)
                                  });
                                }}
                                className="p-1 text-slate-300 hover:text-rose-500 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Autocomputed GST Details */}
              {(() => {
                const baseAmount = newInvoice.items.reduce((sum, item) => sum + item.amount, 0);
                const gstAmount = hasGstEnabled ? Math.round(baseAmount * 0.18) : 0;
                const totalAmount = baseAmount + gstAmount;
                return (
                  <div className="bg-slate-50 p-4 rounded-md border border-slate-100 space-y-2">
                     <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        <span>Base Taxable Value</span>
                        <span className="text-slate-800">₹{baseAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                     </div>
                     {hasGstEnabled && (
                       <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                          <span>GST (18%)</span>
                          <span className="text-emerald-600">₹{gstAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                       </div>
                     )}
                     <div className="flex justify-between text-xs font-black text-slate-900 uppercase tracking-widest pt-2 border-t border-slate-200">
                        <span>Total Amount due</span>
                        <span className="text-[#215893] font-extrabold">₹{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                     </div>
                  </div>
                );
              })()}
            </div>

            <button 
              onClick={handleCreateInvoice}
              disabled={
                !newInvoice.clientId || 
                newInvoice.items.length === 0 || 
                newInvoice.items.reduce((sum, item) => sum + item.amount, 0) <= 0 ||
                newInvoice.items.some(item => !item.description)
              }
              className="w-full py-3 bg-[#215893] text-white rounded-md font-bold text-xs uppercase tracking-widest hover:bg-slate-900 transition-all shadow-lg shadow-[#215893]/15 active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Generate & Record Bill
            </button>
          </div>
        </div>
      )}

      {/* B. INVOICE PREVIEW MODAL */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-md border border-slate-100 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200 text-slate-800">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-xs uppercase tracking-widest text-slate-800">Tax Invoice Preview</span>
                <span className="text-[10px] font-mono text-slate-500">#{selectedInvoice.invoiceNumber}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="p-1.5 hover:bg-slate-200/60 rounded-md text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 flex overflow-hidden">
              {/* Left Column - Printable Invoice */}
              <div 
                className="flex-1 overflow-y-auto p-8 sm:p-10 space-y-6 relative bg-white border-r border-slate-200 shadow-inner text-left" 
                id="invoice-printable"
                style={{ fontFamily: activeCompany?.templateFontFamily || 'Inter, -apple-system, sans-serif' }}
              >
                {/* 1. Header Letterhead with Clean Alignment */}
                <div 
                  className="flex justify-between items-start pb-5"
                  style={{ borderBottom: `1.5px solid ${docBorderColor}` }}
                >
                  <div className="space-y-1 max-w-[60%] text-left">
                    {cleanLogoUrl ? (
                      <img 
                        src={cleanLogoUrl} 
                        alt="Company Logo" 
                        style={{ height: `${activeCompany?.templateLogoHeight || 42}px` }}
                        className="max-w-[180px] object-contain mb-2 block" 
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : null}
                    <h2 className="text-xl font-black text-slate-900 tracking-tight leading-tight">
                      {activeCompany?.name || 'RMK SRS & ASSOCIATES'}
                    </h2>
                    <p className="text-[11px] text-slate-600 leading-relaxed whitespace-pre-line">
                      {activeCompany?.address || 'Corporate Office Address'}
                    </p>
                    <div className="flex flex-wrap gap-x-4 text-[11px] font-bold text-slate-800 pt-0.5">
                      {activeCompany?.gstNumber && <span>GSTIN: <strong className="font-mono">{activeCompany.gstNumber}</strong></span>}
                      {(activeCompany as any)?.panNumber && <span>PAN: <strong className="font-mono">{(activeCompany as any).panNumber}</strong></span>}
                    </div>
                    {(activeCompany?.email || activeCompany?.phone) && (
                      <div className="text-[10px] text-slate-500 pt-0.5">
                        {activeCompany?.email && `Email: ${(activeCompany as any).email}`}
                        {activeCompany?.email && activeCompany?.phone && ' | '}
                        {activeCompany?.phone && `Phone: ${activeCompany.phone}`}
                      </div>
                    )}
                  </div>

                  <div className="text-right space-y-1">
                    <div 
                      className="inline-block px-3 py-1 font-black text-sm uppercase tracking-widest rounded-sm mb-2 text-white shadow-sm" 
                      style={{ backgroundColor: themeColor }}
                    >
                      {activeCompany?.templateDocTitle || 'TAX INVOICE'}
                    </div>
                    <div className="text-xs space-y-0.5 font-sans">
                      <div className="flex items-center justify-end gap-1.5 py-0.5">
                        <span className="text-slate-500 font-bold uppercase text-[10px]">Invoice No:</span>
                        {isEditingInvoiceNum ? (
                          <div className="flex items-center gap-1">
                            <input 
                              type="text"
                              value={tempInvoiceNum}
                              onChange={(e) => setTempInvoiceNum(e.target.value)}
                              className="px-1.5 py-0.5 border border-slate-300 rounded text-slate-800 text-[10px] font-bold outline-none focus:border-[#215893]"
                              style={{ width: '100px' }}
                            />
                            <button 
                              onClick={handleSaveInvoiceNumber}
                              className="p-0.5 hover:bg-emerald-50 rounded text-emerald-600 hover:text-emerald-700 cursor-pointer"
                              title="Save"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => setIsEditingInvoiceNum(false)}
                              className="p-0.5 hover:bg-rose-50 rounded text-rose-500 hover:text-rose-600 cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="font-mono font-black text-slate-900">{selectedInvoice.invoiceNumber}</span>
                            {isAdmin && (
                              <button 
                                onClick={() => {
                                  setTempInvoiceNum(selectedInvoice.invoiceNumber);
                                  setIsEditingInvoiceNum(true);
                                }}
                                className="p-0.5 hover:bg-slate-100 rounded text-slate-400 hover:text-[#215893] transition-colors cursor-pointer"
                                title="Edit Bill Number"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      <p><span className="text-slate-500 font-bold uppercase text-[10px]">Date:</span> <strong className="font-bold">{selectedInvoice.date}</strong></p>
                      <p><span className="text-slate-500 font-bold uppercase text-[10px]">Due Date:</span> <strong className="font-bold text-rose-700">{selectedInvoice.dueDate}</strong></p>
                    </div>
                  </div>
                </div>

                {/* 2. Structured 2-Column Billed To & Compliance Details */}
                {(() => {
                  const invoiceClient = clients.find(c => String(c.id) === String(selectedInvoice.clientId));
                  const clientGstStr = selectedInvoice.clientGst || invoiceClient?.gstNumber || "";
                  return (
                    <div 
                      className="grid grid-cols-2 gap-6 py-4 text-xs text-left"
                      style={{ borderBottom: `1px solid ${docBorderColor}` }}
                    >
                      <div className="space-y-1 pr-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Billed To (Client):</span>
                        <h3 className="font-black text-slate-900 text-sm">{invoiceClient?.name || 'Client Details'}</h3>
                        <p className="text-slate-600 leading-relaxed text-[11px] whitespace-pre-line">{selectedInvoice.clientAddress || invoiceClient?.address || "Address details on file"}</p>
                        <div className="space-y-0.5 pt-1 text-[11px]">
                          {clientGstStr && <p className="font-bold">GSTIN: <span className="font-mono">{clientGstStr}</span></p>}
                          {invoiceClient?.panNumber && <p className="font-bold">PAN: <span className="font-mono">{invoiceClient.panNumber}</span></p>}
                          {invoiceClient?.phone && <p className="text-slate-600">Phone: {invoiceClient.phone}</p>}
                        </div>
                      </div>

                      <div 
                        className="space-y-1.5 pl-4"
                        style={{ borderLeft: `1px solid ${docBorderColor}` }}
                      >
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Dispatch & Compliance Details:</span>
                        <div className="space-y-1 text-[11px]">
                          <p><span className="text-slate-500">Place of Supply:</span> <strong>{clientGstStr && !clientGstStr.startsWith("33") ? "Inter-State Supply" : "33 - Tamil Nadu"}</strong></p>
                          <p><span className="text-slate-500">Reverse Charge:</span> <strong>No</strong></p>
                          <p><span className="text-slate-500">Terms of Payment:</span> <span className="font-semibold text-slate-800">{selectedInvoice.terms || invoiceTermsVal}</span></p>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Service Line Items Table with Unified Borders */}
                <div className="mt-4">
                  <table 
                    className="w-full text-left border-collapse"
                    style={{ border: `1px solid ${docBorderColor}` }}
                  >
                    <thead>
                      <tr 
                        style={{ 
                          borderBottom: `1.5px solid ${docBorderColor}`,
                          backgroundColor: '#f8fafc' 
                        }} 
                        className="text-[10px] uppercase tracking-wider font-black text-slate-900"
                      >
                        <th className="py-2.5 px-2 text-center w-8" style={{ borderRight: `1px solid ${docBorderColor}` }}>#</th>
                        <th className="py-2.5 px-3" style={{ borderRight: `1px solid ${docBorderColor}` }}>Description of Services</th>
                        <th className="py-2.5 px-2 text-center w-16" style={{ borderRight: `1px solid ${docBorderColor}` }}>Qty</th>
                        <th className="py-2.5 px-3 text-right w-24" style={{ borderRight: `1px solid ${docBorderColor}` }}>Rate (₹)</th>
                        <th className="py-2.5 px-3 text-right w-24" style={{ borderRight: `1px solid ${docBorderColor}` }}>Taxable (₹)</th>
                        <th className="py-2.5 px-3 text-right w-24">Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs">
                      {selectedInvoice.items.map((item, idx) => (
                        <tr 
                          key={idx} 
                          className="align-top"
                          style={{ borderBottom: `1px solid ${docBorderColor}` }}
                        >
                          <td className="py-2.5 px-2 text-center text-slate-500 font-bold" style={{ borderRight: `1px solid ${docBorderColor}` }}>
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3" style={{ borderRight: `1px solid ${docBorderColor}` }}>
                            <strong className="font-bold text-slate-900 block">{item.description}</strong>
                            {item.month && (
                              <span className="text-[9px] text-slate-500 font-normal uppercase tracking-wider block mt-0.5">
                                Period: {item.month} {item.year}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-center font-semibold" style={{ borderRight: `1px solid ${docBorderColor}` }}>
                            {item.qty || 1} {item.unit || ''}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold" style={{ borderRight: `1px solid ${docBorderColor}` }}>
                            ₹{Number(item.rate || item.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold" style={{ borderRight: `1px solid ${docBorderColor}` }}>
                            ₹{Number(item.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                            ₹{Number(item.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* 4. Subtotal, Tax Breakdown & Grand Total with Matching Borders */}
                <div 
                  className="mt-4 pt-3 flex justify-between items-start gap-6"
                  style={{ borderTop: `1.5px solid ${docBorderColor}` }}
                >
                  {/* Left: Amount in words & Bank settlement */}
                  <div className="flex-1 space-y-3 text-left">
                    <div 
                      className="p-3 rounded-sm"
                      style={{ 
                        border: `1px solid ${docBorderColor}`,
                        backgroundColor: '#fafafa' 
                      }}
                    >
                      <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                        Amount in Words:
                      </span>
                      <p className="text-xs font-black text-slate-800 italic leading-snug">
                        {convertNumberToWords(selectedInvoice.amount)}
                      </p>
                    </div>

                    {/* Bank Wire & UPI QR Payment Box */}
                    <div 
                      className="p-3 rounded-sm flex items-center justify-between gap-4"
                      style={{ 
                        border: `1px solid ${docBorderColor}`,
                        backgroundColor: '#ffffff' 
                      }}
                    >
                      <div className="text-[11px] space-y-0.5 flex-1">
                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 block mb-0.5">
                          Bank Wire & Settlement Particulars:
                        </span>
                        <p><strong className="text-slate-800">Bank:</strong> {bankNameVal}</p>
                        <p><strong className="text-slate-800">A/C No:</strong> <span className="font-mono font-bold">{bankAccNoVal}</span></p>
                        <p><strong className="text-slate-800">IFSC:</strong> <span className="font-mono font-bold">{bankIfscVal}</span></p>
                        <p><strong className="text-slate-800">Branch:</strong> {bankBranchVal}</p>
                        <p><strong className="text-slate-800">UPI ID:</strong> <span className="font-bold font-mono" style={{ color: themeColor }}>{upiId}</span></p>
                      </div>

                      <div 
                        className="flex flex-col items-center shrink-0 p-1.5 rounded bg-white"
                        style={{ border: `1px solid ${docBorderColor}` }}
                      >
                        <img 
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(`upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${selectedInvoice.amount}&cu=INR&tn=Invoice_${selectedInvoice.invoiceNumber}`)}`}
                          alt="UPI QR" 
                          className="w-16 h-16 mix-blend-multiply" 
                        />
                        <span className="text-[8px] font-extrabold uppercase text-slate-500 mt-1 tracking-wider">
                          Scan to Pay
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Calculations Table with Matching Borders */}
                  <div 
                    className="w-72 text-xs rounded-sm overflow-hidden"
                    style={{ border: `1px solid ${docBorderColor}` }}
                  >
                    <table className="w-full text-left border-collapse">
                      <tbody>
                        <tr style={{ borderBottom: `1px solid ${docBorderColor}` }}>
                          <td className="py-1.5 px-3 text-slate-600 font-semibold">Total Taxable Amount:</td>
                          <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                            ₹{selectedInvoice.baseAmount.toFixed(2)}
                          </td>
                        </tr>
                        {selectedInvoice.gstAmount > 0 && (() => {
                          const invoiceClient = clients.find(c => String(c.id) === String(selectedInvoice.clientId));
                          const clientGstStr = selectedInvoice.clientGst || invoiceClient?.gstNumber || "";
                          const isInterstate = clientGstStr && !clientGstStr.startsWith("33");
                          
                          if (isInterstate) {
                            return (
                              <tr style={{ borderBottom: `1px solid ${docBorderColor}` }}>
                                <td className="py-1.5 px-3 text-slate-600 font-semibold">IGST (18%):</td>
                                <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-700">
                                  ₹{selectedInvoice.gstAmount.toFixed(2)}
                                </td>
                              </tr>
                            );
                          } else {
                            const splitGst = Math.round(selectedInvoice.gstAmount / 2 * 100) / 100;
                            return (
                              <>
                                <tr style={{ borderBottom: `1px solid ${docBorderColor}` }}>
                                  <td className="py-1.5 px-3 text-slate-600 font-semibold">CGST (9%):</td>
                                  <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-700">
                                    ₹{splitGst.toFixed(2)}
                                  </td>
                                </tr>
                                <tr style={{ borderBottom: `1px solid ${docBorderColor}` }}>
                                  <td className="py-1.5 px-3 text-slate-600 font-semibold">SGST (9%):</td>
                                  <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-700">
                                    ₹{splitGst.toFixed(2)}
                                  </td>
                                </tr>
                              </>
                            );
                          }
                        })()}
                        <tr 
                          style={{ 
                            backgroundColor: '#f8fafc',
                            borderTop: `1.5px solid ${docBorderColor}`
                          }}
                        >
                          <td className="py-2.5 px-3 font-black text-slate-900 uppercase tracking-wider text-xs">
                            Total Value:
                          </td>
                          <td 
                            className="py-2.5 px-3 text-right font-mono font-black text-sm"
                            style={{ color: themeColor }}
                          >
                            ₹{selectedInvoice.amount.toFixed(2)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-1.5 px-3 text-slate-500 font-bold uppercase text-[10px]">
                            Balance Due:
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-black text-xs text-slate-900">
                            ₹{(selectedInvoice.status === 'Paid' ? 0 : selectedInvoice.amount).toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 5. Footer & Signatory Authorization Line */}
                <div 
                  className="mt-8 pt-4 flex justify-between items-end gap-6 text-left"
                  style={{ borderTop: `1px solid ${docBorderColor}` }}
                >
                  <div className="text-[10px] text-slate-500 space-y-1 max-w-[60%]">
                    <p className="font-bold uppercase tracking-wider text-slate-600">Declaration & Terms:</p>
                    <p className="italic leading-relaxed">{invoiceTermsVal}</p>
                    <p className="pt-1 text-[9px] text-slate-400">
                      Subject to local jurisdiction. E. & O.E.
                    </p>
                  </div>

                  <div className="text-right space-y-8 shrink-0">
                    <p className="text-[10px] font-bold text-slate-700">{signatoryTitle}</p>
                    <div className="pt-8">
                      <div 
                        className="w-48 inline-block"
                        style={{ borderTop: `1px solid ${docBorderColor}` }}
                      />
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 mt-1">
                        Authorized Signatory
                      </p>
                    </div>
                  </div>
                </div>
              </div>

            {/* Right Column - Administrative & Collections Dashboard */}
            <div className="bg-slate-50 p-6 border-l border-slate-150 flex flex-col justify-between shrink-0 w-80 space-y-6 text-left overflow-y-auto">
              <div className="space-y-6">
                <div>
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Administrative Panel</h4>
                  <h3 className="text-sm font-black text-slate-800 uppercase mt-0.5">Billing & Payment Actions</h3>
                </div>

                {/* Ledger Sync Status */}
                <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-450 uppercase tracking-wider">Invoice Status</span>
                    <span className={cn(
                      "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wide border",
                      selectedInvoice.status === 'Paid' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                      selectedInvoice.status === 'Overdue' ? "bg-rose-50 text-rose-700 border-rose-250 animate-pulse" :
                      selectedInvoice.status === 'Sent' ? "bg-blue-50 text-blue-700 border-blue-200" :
                      "bg-slate-150 text-slate-700 border-slate-250"
                    )}>
                      {selectedInvoice.status}
                    </span>
                  </div>

                  {selectedInvoice.status !== 'Paid' ? (
                    <button
                      onClick={() => {
                        // 1. Mark invoice as Paid
                        const updatedInvoices = invoices.map(inv => 
                          inv.id === selectedInvoice.id ? { ...inv, status: 'Paid' as const } : inv
                        );
                        setInvoices(updatedInvoices);
                        setSelectedInvoice({ ...selectedInvoice, status: 'Paid' });

                        // 2. Add credit transaction to double-entry ledger
                        const newTx: Transaction = {
                          id: `tx-billing-${Date.now()}`,
                          date: new Date().toISOString().split('T')[0],
                          description: `Payment Receipt - Invoice #${selectedInvoice.invoiceNumber}`,
                          amount: selectedInvoice.amount,
                          type: 'Credit',
                          category: 'Service Fee',
                          paymentMode: 'Bank',
                          clientId: selectedInvoice.clientId
                        };
                        setTransactions([newTx, ...transactions]);

                        // 3. Update client total paid/balance
                        setClients(prev => prev.map(c => {
                          if (c.id === selectedInvoice.clientId) {
                            const paid = (c.totalPaid || 0) + selectedInvoice.amount;
                            const billed = c.totalBilled || 0;
                            return { ...c, totalPaid: paid, balance: billed - paid };
                          }
                          return c;
                        }));

                        alert(`Invoice #${selectedInvoice.invoiceNumber} paid successfully. Logged Credit transaction of ₹${selectedInvoice.amount.toLocaleString()} into Bank Cash Ledger.`);
                      }}
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-550 text-white rounded-lg text-[9px] font-black uppercase tracking-wider shadow-sm flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                    >
                      <Banknote className="w-3.5 h-3.5" /> Mark Paid & Sync Ledger
                    </button>
                  ) : (
                    <div className="py-2 px-3 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-lg text-[9px] text-center font-bold">
                      ✓ Transaction Synced to Cash Ledger
                    </div>
                  )}
                </div>

                {/* Overdue payment reminders triggers */}
                {selectedInvoice.status !== 'Paid' && (
                  <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                    <span className="text-[9px] font-bold text-slate-455 uppercase tracking-wider block">Reminders Control</span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          const client = clients.find(c => c.id === selectedInvoice.clientId);
                          let phone = client?.phone || '';
                          phone = phone.replace(/\D/g, '');
                          if (phone.length === 10) {
                            phone = '91' + phone;
                          }
                          const textMessage = `Hello ${client?.name || 'Sir/Madam'},\n\nThis is a friendly reminder that Invoice #${selectedInvoice.invoiceNumber} for ₹${selectedInvoice.amount.toLocaleString()} is currently ${selectedInvoice.status}. The due date was ${selectedInvoice.dueDate}.\n\nYou can pay directly using UPI: upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${selectedInvoice.amount}&cu=INR&tn=${selectedInvoice.invoiceNumber}\n\nThank you!`;
                          window.open(`https://wa.me/${phone}?text=${encodeURIComponent(textMessage)}`, '_blank');
                        }}
                        className="py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-[9px] font-bold uppercase tracking-wider text-center cursor-pointer"
                      >
                        WhatsApp
                      </button>
                      <button
                        onClick={() => {
                          const client = clients.find(c => c.id === selectedInvoice.clientId);
                          const email = client?.email || '';
                          const subject = `Overdue Payment Reminder: Invoice #${selectedInvoice.invoiceNumber}`;
                          const emailBody = `Dear ${client?.name || 'Client'},\n\nWe hope you are doing well.\n\nThis is a friendly reminder that your Invoice #${selectedInvoice.invoiceNumber} of ₹${selectedInvoice.amount.toLocaleString()} is currently ${selectedInvoice.status}. The due date was ${selectedInvoice.dueDate}.\n\nPlease pay using UPI at your earliest convenience:\n\nUPI Address: ${upiId}\nPayee Name: ${upiName}\nAmount: ₹${selectedInvoice.amount}\nInvoice Ref: ${selectedInvoice.invoiceNumber}\n\nRegards,\n${upiName} Team`;
                          window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailBody)}`;
                        }}
                        className="py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-[9px] font-bold uppercase tracking-wider text-center cursor-pointer"
                      >
                        Email Alert
                      </button>
                    </div>
                  </div>
                )}

                {/* Dynamic UPI Payment QR Code */}
                {selectedInvoice.status !== 'Paid' && (
                  <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 flex flex-col items-center">
                    <span className="text-[9px] font-bold text-slate-455 uppercase tracking-wider text-left w-full block">Scan & Pay via UPI</span>
                    
                    {/* Generates standard upi://pay link */}
                    {(() => {
                      const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${selectedInvoice.amount}&cu=INR&tn=${selectedInvoice.invoiceNumber}`;
                      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiUrl)}`;
                      return (
                        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/60 shadow-inner flex flex-col items-center">
                          <img src={qrUrl} alt="UPI QR Code" className="w-28 h-28 mix-blend-multiply" />
                          <span className="text-[7px] text-slate-455 font-mono mt-1 select-all">{upiUrl.substring(0, 36)}...</span>
                        </div>
                      );
                    })()}

                    {/* Copy UPI Payment Link button */}
                    <button
                      onClick={() => {
                        const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${selectedInvoice.amount}&cu=INR&tn=${selectedInvoice.invoiceNumber}`;
                        navigator.clipboard.writeText(upiUrl);
                        alert(`UPI Payment Link copied to clipboard:\n${upiUrl}`);
                      }}
                      className="w-full py-2 bg-[#215893] hover:bg-[#1a4675] text-white rounded-lg text-[9px] font-black uppercase tracking-wider shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      Copy UPI Payment Link
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

            {/* Print and Email Controls */}
            <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end gap-3 shrink-0">
              <button 
                className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-md text-slate-600 font-bold text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all shadow-sm cursor-pointer"
                onClick={() => {
                  const printElement = document.getElementById('invoice-printable');
                  if (!printElement) return;

                  let iframe = document.getElementById('print-iframe') as HTMLIFrameElement;
                  if (!iframe) {
                    iframe = document.createElement('iframe');
                    iframe.id = 'print-iframe';
                    iframe.style.position = 'fixed';
                    iframe.style.right = '0';
                    iframe.style.bottom = '0';
                    iframe.style.width = '0';
                    iframe.style.height = '0';
                    iframe.style.border = '0';
                    document.body.appendChild(iframe);
                  }

                  const doc = iframe.contentDocument || iframe.contentWindow?.document;
                  if (doc) {
                    doc.open();
                    const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
                      .map(el => el.outerHTML)
                      .join('\n');

                    doc.write(`
                      <!DOCTYPE html>
                      <html>
                        <head>
                          <title>Invoice #${selectedInvoice.invoiceNumber}</title>
                          ${styleTags}
                          <style>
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
                              font-family: ${activeCompany?.templateFontFamily || 'Inter, -apple-system, sans-serif'} !important;
                            }
                            #invoice-printable {
                              width: 100% !important;
                              max-width: 100% !important;
                              margin: 0 !important;
                              padding: 0 !important;
                              border: none !important;
                              box-shadow: none !important;
                              background: white !important;
                            }
                            .no-print {
                              display: none !important;
                            }
                          </style>
                        </head>
                        <body>
                          <div id="invoice-printable">
                            ${printElement.innerHTML}
                          </div>
                        </body>
                      </html>
                    `);
                    doc.close();

                    setTimeout(() => {
                      iframe.contentWindow?.focus();
                      iframe.contentWindow?.print();
                    }, 400);
                  }
                }}
              >
                <Printer className="w-4 h-4" />
                Print Invoice
              </button>
              <button 
                className="flex items-center gap-2 px-6 py-2.5 bg-[#215893] text-white rounded-md font-bold text-[10px] uppercase tracking-widest hover:bg-slate-900 shadow-lg shadow-[#215893]/15 transition-all cursor-pointer"
                onClick={() => {
                  const client = clients.find(c => String(c.id) === String(selectedInvoice.clientId));
                  const email = client?.email || '';
                  const subject = `Tax Invoice ${selectedInvoice.invoiceNumber}`;
                  const body = `Dear ${client?.name || 'Client'},\n\nPlease find details for tax invoice ${selectedInvoice.invoiceNumber} for ₹${selectedInvoice.amount.toLocaleString()} for professional consultancy services.\n\nYou can pay directly using UPI at your convenience:\nUPI Address: ${upiId}\nPayee Name: ${upiName}\nAmount: ₹${selectedInvoice.amount}\nReference Invoice: ${selectedInvoice.invoiceNumber}\n\nThank you for your business,\n${mockFirmSettings.name}`;
                  window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
                }}
              >
                <Mail className="w-4 h-4" />
                Email to Client
              </button>
            </div>
          </div>
        </div>
      )}

      {/* C. CLIENT STATEMENT LEDGER MODAL */}
      {selectedClientForStatement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-md border border-slate-100 shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200 text-slate-800">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Account Statement / Ledger</h3>
              <button 
                onClick={() => setSelectedClientForStatement(null)}
                className="p-1 hover:bg-slate-200 rounded-sm text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div id="ledger-printable" className="flex-1 overflow-y-auto p-12 space-y-8 bg-white text-slate-800 font-sans relative">
              <style>{`
                @media print {
                  html, body {
                    background: white !important;
                    color: black !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    width: 100% !important;
                    height: auto !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }
                  #ledger-printable {
                    width: 100% !important;
                    max-width: 100% !important;
                    padding: 1.5cm !important;
                    margin: 0 !important;
                    border: none !important;
                    box-shadow: none !important;
                    min-height: auto !important;
                    box-sizing: border-box !important;
                    position: relative !important;
                    background: white !important;
                    color: black !important;
                  }
                  /* Normalize font weight, selection, and fallback to local system fonts to prevent Microsoft Print to PDF rasterization */
                  * {
                    font-family: "Segoe UI", Calibri, Arial, sans-serif !important;
                    font-weight: normal !important;
                    -webkit-user-select: text !important;
                    user-select: text !important;
                  }
                  .font-bold, font-bold, [style*="font-weight: bold"], [style*="font-weight:bold"], th, strong, h1, h2, h3, h4 {
                    font-weight: 700 !important;
                  }
                  .font-black, .font-extrabold, .font-semibold {
                    font-weight: 700 !important;
                  }
                  /* Enforce neutral grey/black borders instead of blue-undertone slate */
                  * {
                    border-color: #d4d4d8 !important;
                  }
                  table, th, td, tr, div, hr, [class*="border-"] {
                    border-color: #71717a !important;
                  }
                }
              `}</style>

              {/* Header Letterhead */}
              <div className="flex justify-between items-start gap-8 border-b border-slate-100 pb-6 relative z-10">
                <div className="space-y-1 text-slate-800 text-[11px] leading-relaxed text-left max-w-[60%]">
                  {cleanLogoUrl ? (
                    <img 
                      src={cleanLogoUrl} 
                      alt="Company Logo" 
                      style={{ height: `${activeCompany?.templateLogoHeight || 42}px` }}
                      className="max-w-[180px] object-contain mb-2 block" 
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : null}
                  <h2 className="text-xl font-black text-slate-900 tracking-tight leading-tight">{activeCompany?.name || mockFirmSettings.name}</h2>
                  <p className="text-[11px] text-slate-600 leading-relaxed whitespace-pre-line">{activeCompany?.address || mockFirmSettings.address}</p>
                  <div className="flex flex-wrap gap-x-4 text-[11px] font-bold text-slate-800 pt-0.5">
                    {activeCompany?.gstNumber && <span>GSTIN: <strong className="font-mono">{activeCompany.gstNumber}</strong></span>}
                    {(activeCompany as any)?.panNumber && <span>PAN: <strong className="font-mono">{(activeCompany as any).panNumber}</strong></span>}
                  </div>
                  {(activeCompany?.email || activeCompany?.phone) && (
                    <div className="text-[10px] text-slate-500 pt-0.5">
                      {activeCompany?.email && `Email: ${(activeCompany as any).email}`}
                      {activeCompany?.email && activeCompany?.phone && ' | '}
                      {activeCompany?.phone && `Phone: ${activeCompany.phone}`}
                    </div>
                  )}
                </div>
                <div className="text-right space-y-3">
                  <h1 className="text-4xl font-bold tracking-wide font-sans uppercase" style={{ color: themeColor }}>Client Ledger</h1>
                  <div className="text-[11px] text-slate-700 leading-normal space-y-0.5 font-sans">
                    <p><span className="font-bold text-slate-900">Statement Period:</span> All Transactions</p>
                    <p><span className="font-bold text-slate-900">As of Date:</span> {new Date().toLocaleDateString('en-GB')}</p>
                  </div>
                </div>
              </div>

              {/* Client Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
                <div className="space-y-2 font-semibold">
                  <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Customer Details</p>
                  <div className="space-y-1 text-slate-600 text-xs">
                    <p className="text-base font-extrabold text-slate-900">{selectedClientForStatement.name}</p>
                    {hasGstEnabled && selectedClientForStatement.gstNumber && <p>GSTIN: {selectedClientForStatement.gstNumber}</p>}
                    {selectedClientForStatement.panNumber && <p>PAN: {selectedClientForStatement.panNumber}</p>}
                    <p>Email: {selectedClientForStatement.email}</p>
                  </div>
                </div>
                <div className="rounded-md p-5 text-right space-y-1 border border-slate-200 font-sans" style={{ borderRightWidth: '6px', borderRightColor: themeColor }}>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Outstanding Balance</p>
                  <p className="text-3xl font-extrabold" style={{ color: themeColor }}>₹{(selectedClientForStatement.balance || 0).toLocaleString()}</p>
                  <p className="text-[9px] text-slate-400 font-bold italic">Generated as on {new Date().toLocaleDateString()}</p>
                </div>
              </div>

              {/* Transactions Statement Table */}
              <div className="space-y-3 pt-4">
                <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">Transaction Statement Records</p>
                <div className="relative z-10 bg-white">
                  <table className="w-full text-left text-xs border-collapse border border-slate-800 font-sans">
                    <thead>
                      <tr className="border-b border-slate-800 text-white" style={{ backgroundColor: themeColor }}>
                        <th className="px-3 py-2 font-bold w-[15%] border-r border-slate-800">Date</th>
                        <th className="px-3 py-2 font-bold w-[45%] border-r border-slate-800">Details / Description</th>
                        <th className="px-3 py-2 font-bold w-[20%] text-right border-r border-slate-800">Debit (Invoiced)</th>
                        <th className="px-3 py-2 font-bold w-[20%] text-right">Credit (Paid)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      <tr className="divide-x divide-slate-800">
                        <td className="px-3 py-2 text-slate-500 font-mono">{selectedClientForStatement.createdAt || 'Account Opening'}</td>
                        <td className="px-3 py-2 text-slate-900 font-medium">Account Opened</td>
                        <td className="px-3 py-2 text-right text-slate-600 font-mono">₹0.00</td>
                        <td className="px-3 py-2 text-right text-slate-600 font-mono">₹0.00</td>
                      </tr>
                      {/* Invoices */}
                      {invoices.filter(i => i.clientId === selectedClientForStatement.id).map((inv, idx) => (
                        <tr key={`inv-${idx}`} className="divide-x divide-slate-800">
                          <td className="px-3 py-2 text-slate-500 font-mono">{inv.date}</td>
                          <td className="px-3 py-2 text-slate-900 font-medium">Invoiced: Bill {inv.invoiceNumber}</td>
                          <td className="px-3 py-2 text-right text-slate-900 font-bold font-mono">₹{inv.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className="px-3 py-2 text-right text-slate-650 font-mono">₹0.00</td>
                        </tr>
                      ))}
                      {/* Ledger Receipts */}
                      {transactions.filter(t => t.clientId === selectedClientForStatement.id && t.type === 'Credit').map((t, idx) => (
                        <tr key={`tx-${idx}`} className="divide-x divide-slate-800">
                          <td className="px-3 py-2 text-slate-500 font-mono">{t.date}</td>
                          <td className="px-3 py-2 text-slate-900 font-medium">Payment Received ({t.paymentMode}): {t.description}</td>
                          <td className="px-3 py-2 text-right text-slate-650 font-mono">₹0.00</td>
                          <td className="px-3 py-2 text-right text-emerald-700 font-bold font-mono">₹{t.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-t-slate-800 font-bold bg-slate-50" style={{ borderBottom: '2px solid #000' }}>
                        <td colSpan={2} className="px-3 py-2 text-right uppercase tracking-widest text-[9px] text-slate-600 border-r border-slate-800">Summary Totals</td>
                        <td className="px-3 py-2 text-right text-rose-700 font-mono border-r border-slate-800">₹{(selectedClientForStatement.totalBilled || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="px-3 py-2 text-right text-emerald-700 font-mono">₹{(selectedClientForStatement.totalPaid || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Signatory Footer */}
              <div className="pt-8 border-t border-slate-200 mt-8 text-[11px] text-slate-550 relative z-10 bg-white font-sans space-y-4">
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-1">
                    <p className="font-bold text-slate-800">Payment Collection Details</p>
                    <p className="text-slate-600 font-medium">Bank: {bankNameVal} | A/c Name: {activeCompany?.name || 'RMK SRS & ASSOCIATES'}</p>
                    <p className="text-slate-655 font-mono text-[10px]">A/c No: {bankAccNoVal} | IFSC: {bankIfscVal} | Branch: {bankBranchVal}</p>
                  </div>
                  <div className="text-right flex flex-col items-end justify-end">
                    <p className="font-bold text-slate-900">For {activeCompany?.name || mockFirmSettings.name}</p>
                    <div className="w-36 border-b border-slate-400 mt-6"></div>
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider mt-1">Authorised Signatory</p>
                  </div>
                </div>
                <div className="text-[9px] text-slate-400 pt-2 border-t border-slate-100 text-center">
                  This is a computer generated account statement. No physical signature required.
                </div>
              </div>
            </div>

            {/* Print Controls */}
            <div className="p-6 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button 
                className="flex items-center gap-2 px-6 py-3 bg-[#215893] text-white rounded-md font-bold text-xs uppercase tracking-widest hover:bg-slate-900 transition-all shadow-xl shadow-blue-100/30 cursor-pointer"
                onClick={() => {
                  const printElement = document.getElementById('ledger-printable');
                  if (!printElement) return;

                  let iframe = document.getElementById('print-iframe') as HTMLIFrameElement;
                  if (!iframe) {
                    iframe = document.createElement('iframe');
                    iframe.id = 'print-iframe';
                    iframe.style.position = 'fixed';
                    iframe.style.right = '0';
                    iframe.style.bottom = '0';
                    iframe.style.width = '0';
                    iframe.style.height = '0';
                    iframe.style.border = '0';
                    document.body.appendChild(iframe);
                  }

                  const doc = iframe.contentDocument || iframe.contentWindow?.document;
                  if (doc) {
                    doc.open();
                    const styleTags = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
                      .map(el => el.outerHTML)
                      .join('\n');

                    doc.write(`
                      <!DOCTYPE html>
                      <html>
                        <head>
                          <title>Statement - ${selectedClientForStatement.name}</title>
                          ${styleTags}
                          <style>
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
                              font-family: ${activeCompany?.templateFontFamily || 'Inter, -apple-system, sans-serif'} !important;
                            }
                            #ledger-printable {
                              width: 100% !important;
                              max-width: 100% !important;
                              margin: 0 !important;
                              padding: 0 !important;
                              border: none !important;
                              box-shadow: none !important;
                              background: white !important;
                            }
                            .no-print {
                              display: none !important;
                            }
                          </style>
                        </head>
                        <body>
                          <div id="ledger-printable">
                            ${printElement.innerHTML}
                          </div>
                        </body>
                      </html>
                    `);
                    doc.close();

                    setTimeout(() => {
                      iframe.contentWindow?.focus();
                      iframe.contentWindow?.print();
                    }, 400);
                  }
                }}
              >
                <Printer className="w-4 h-4" />
                Print Statement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* D. CONFIRM ACTIONS DIALOG */}
      <ConfirmDialog 
        isOpen={confirm.isOpen}
        onClose={() => setConfirm({ ...confirm, isOpen: false })}
        onConfirm={() => {
          if (confirm.type === 'all-invoices') {
            handleClearAllInvoices();
          } else {
            handleDeleteInvoice(confirm.id);
          }
          setConfirm({ ...confirm, isOpen: false });
        }}
        title={confirm.type === 'all-invoices' ? "Clear All Invoices?" : "Delete Invoice?"}
        message={confirm.type === 'all-invoices' ? "DANGER: This will permanently delete all invoicing history. This cannot be undone." : "Remove this invoice from the system? The financial records will be updated."}
        confirmLabel={confirm.type === 'all-invoices' ? "Clear All" : "Delete Invoice"}
      />
    </div>
  );
}

// ── Shared Sub-Components ───────────────────────────────────────────────────

function SummaryCard({ label, value, subText, color, icon: Icon }: { label: string; value: string; subText: string; color: string; icon?: React.ComponentType<any> }) {
  const bgHeaderMap: any = {
    blue: 'bg-sky-500',
    emerald: 'bg-emerald-500',
    indigo: 'bg-[#215893]',
    amber: 'bg-amber-500'
  };

  const textColors: any = {
    blue: 'text-sky-500',
    emerald: 'text-emerald-500',
    indigo: 'text-[#215893]',
    amber: 'text-amber-500'
  };

  return (
    <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all">
      <div className={cn("h-3 w-full shrink-0", bgHeaderMap[color])} />
      <div className="p-5 pt-4 flex items-center justify-between flex-1">
        <div className="space-y-1 text-left">
          <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">{label}</p>
          <h4 className="text-2xl font-black text-slate-900 font-display tracking-tight">{value}</h4>
          <p className="text-[10px] text-slate-400 font-bold uppercase">{subText}</p>
        </div>
        {Icon && <Icon className={cn("w-5 h-5 shrink-0", textColors[color])} />}
      </div>
    </div>
  );
}

// ── Financial Analytics Sub-Component ────────────────────────────────────────

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-slate-900 text-white p-3 rounded-md border border-slate-800 shadow-xl text-xs space-y-1.5 font-bold">
        <p className="text-slate-400 font-extrabold uppercase tracking-wider text-[10px]">{label}</p>
        {payload.map((pld: any, idx: number) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: pld.color }} />
            <span>{pld.name}:</span>
            <span className="text-[#ffd133]">₹{pld.value.toLocaleString()}</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const PIE_COLORS = ['#215893', '#477fb8', '#10b981', '#f59e0b', '#8b5cf6', '#64748b'];

export function BillingAnalytics({ 
  invoices, 
  transactions, 
  clients 
}: { 
  invoices: Invoice[]; 
  transactions: Transaction[]; 
  clients: Client[];
}) {
  const monthlyData = useMemo(() => {
    const months: Record<string, { month: string; monthKey: string; revenue: number; expenses: number }> = {};
    
    transactions.forEach(t => {
      if (!t.date) return;
      const dateObj = new Date(t.date);
      if (isNaN(dateObj.getTime())) return;
      
      const year = dateObj.getFullYear();
      const monthNum = dateObj.getMonth();
      const monthName = dateObj.toLocaleString('default', { month: 'short' });
      const key = `${year}-${String(monthNum + 1).padStart(2, '0')}`;
      const label = `${monthName} ${year}`;
      
      if (!months[key]) {
        months[key] = { month: label, monthKey: key, revenue: 0, expenses: 0 };
      }
      
      if (t.type === 'Credit') {
        months[key].revenue += t.amount;
      } else if (t.type === 'Debit') {
        months[key].expenses += t.amount;
      }
    });
    
    const sorted = Object.values(months).sort((a, b) => a.monthKey.localeCompare(b.monthKey));
    
    if (sorted.length === 0) {
      const today = new Date();
      for (let i = 2; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const label = d.toLocaleString('default', { month: 'short', year: 'numeric' });
        sorted.push({ month: label, monthKey: '', revenue: 0, expenses: 0 });
      }
    }
    
    return sorted;
  }, [transactions]);

  const clientData = useMemo(() => {
    const data = clients
      .map(c => ({
        name: c.name,
        value: c.totalBilled || 0
      }))
      .filter(c => c.value > 0)
      .sort((a, b) => b.value - a.value);
      
    if (data.length === 0) {
      return [{ name: 'No Billed Clients', value: 0 }];
    }
    
    if (data.length <= 5) return data;
    
    const top5 = data.slice(0, 5);
    const othersValue = data.slice(5).reduce((sum, item) => sum + item.value, 0);
    if (othersValue > 0) {
      top5.push({ name: 'Others', value: othersValue });
    }
    return top5;
  }, [clients]);

  const expenseCategoryData = useMemo(() => {
    const categories: Record<string, number> = {
      'Office Rent': 0,
      'Staff Salary': 0,
      'Electricity': 0,
      'Misc': 0
    };
    
    transactions.forEach(t => {
      if (t.type === 'Debit') {
        const cat = t.category || 'Misc';
        categories[cat] = (categories[cat] || 0) + t.amount;
      }
    });
    
    const data = Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .filter(c => c.value > 0);
      
    if (data.length === 0) {
      return [{ name: 'No Expenses logged', value: 0 }];
    }
    return data;
  }, [transactions]);

  const invoiceStats = useMemo(() => {
    const validInvoices = invoices.filter(inv => inv.status !== 'Draft');
    const totalInvoiced = validInvoices.reduce((sum, inv) => sum + inv.amount, 0);
    const totalCollected = invoices.filter(inv => inv.status === 'Paid').reduce((sum, inv) => sum + inv.amount, 0);
    const totalOutstanding = invoices.filter(inv => inv.status === 'Sent' || inv.status === 'Overdue').reduce((sum, inv) => sum + inv.amount, 0);
    const collectionRate = totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 100;
    
    return {
      totalInvoiced,
      totalCollected,
      totalOutstanding,
      collectionRate
    };
  }, [invoices]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-400">
      {/* Upper Grid: Revenue vs Expenses and Collection Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue vs Expenses Chart (lg:col-span-2) */}
        <div className="lg:col-span-2 bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all">
          <div className="h-3 w-full bg-[#215893] shrink-0" />
          <div className="p-6 pt-4 flex-1 flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-widest">Revenue vs Expenses</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Month-on-Month Ledger Comparison</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-bold">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#10b981]" />
                  <span className="text-slate-600">Revenue</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#ef4444]" />
                  <span className="text-slate-600">Expenses</span>
                </div>
              </div>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(val) => `₹${val.toLocaleString()}`} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(226, 232, 240, 0.4)' }} />
                  <Bar dataKey="revenue" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={45} name="Revenue" />
                  <Bar dataKey="expenses" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={45} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Collection Efficiency Stats Card (lg:col-span-1) */}
        <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col justify-between overflow-hidden group hover:shadow-md transition-all">
          <div className="h-3 w-full bg-[#ffd133] shrink-0" />
          <div className="p-6 pt-4 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-widest">Collection Summary</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Invoice-based performance</p>
              </div>
              
              <div className="space-y-3">
                <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-md flex justify-between items-center">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Invoiced</p>
                    <p className="text-xl font-black text-slate-900 mt-1">₹{invoiceStats.totalInvoiced.toLocaleString()}</p>
                  </div>
                  <ArrowUpRight className="w-5 h-5 text-slate-450" />
                </div>

                <div className="p-4 bg-emerald-50/30 border border-emerald-100/50 rounded-md flex justify-between items-center">
                  <div>
                    <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Total Realized</p>
                    <p className="text-xl font-black text-emerald-700 mt-1">₹{invoiceStats.totalCollected.toLocaleString()}</p>
                  </div>
                  <CheckCircle className="w-5 h-5 text-emerald-500" fill="currentColor" stroke="white" strokeWidth={1.5} />
                </div>

                <div className="p-4 bg-rose-50/30 border border-rose-100/50 rounded-md flex justify-between items-center">
                  <div>
                    <p className="text-[9px] font-black text-rose-600 uppercase tracking-widest">Outstanding Balance</p>
                    <p className="text-xl font-black text-rose-700 mt-1">₹{invoiceStats.totalOutstanding.toLocaleString()}</p>
                  </div>
                  <Clock className="w-5 h-5 text-rose-500" fill="currentColor" stroke="white" strokeWidth={1.5} />
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-100 mt-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] font-extrabold text-slate-455 uppercase tracking-wider">Collection Rate</span>
                <span className="text-sm font-black text-[#215893]">{invoiceStats.collectionRate}%</span>
              </div>
              <div className="w-full bg-[#f1f5f9] rounded-full h-2">
                <div 
                  className="bg-[#215893] h-2 rounded-full transition-all duration-500" 
                  style={{ width: `${invoiceStats.collectionRate}%` }} 
                />
              </div>
              <p className="text-[9px] text-slate-400 font-bold uppercase mt-2">Target benchmark is &gt; 90% collection rate.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Lower Grid: Client Share & Expense Category Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Client Billing Share */}
        <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all">
          <div className="h-3 w-full bg-violet-500 shrink-0" />
          <div className="p-6 pt-4 flex-1 flex flex-col">
            <div>
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-widest">Top Client Accounts Share</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Distribution of total billing volume</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 mt-6 flex-1">
              <div className="h-[200px] w-[200px] relative shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={clientData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {clientData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => `₹${value.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                  <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Billed</span>
                  <span className="text-sm font-black text-slate-800">
                    ₹{clientData.reduce((sum, item) => sum + item.value, 0).toLocaleString()}
                  </span>
                </div>
              </div>
              
              <div className="space-y-2.5 flex-1 w-full">
                {clientData.map((item, index) => {
                  const total = clientData.reduce((sum, i) => sum + i.value, 0);
                  const percent = total > 0 ? Math.round((item.value / total) * 100) : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs font-semibold">
                      <div className="flex items-center gap-2 max-w-[70%]">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                        <span className="text-slate-700 truncate">{item.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-900 font-bold">₹{item.value.toLocaleString()}</span>
                        <span className="text-[9px] text-slate-400 font-bold ml-1.5 uppercase">({percent}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Expense Category Breakdown */}
        <div className="bg-white rounded-md border border-slate-100 shadow-sm flex flex-col overflow-hidden group hover:shadow-md transition-all">
          <div className="h-3 w-full bg-emerald-500 shrink-0" />
          <div className="p-6 pt-4 flex-1 flex flex-col">
            <div>
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-widest">Expense Categorization</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Where operational cash is spent</p>
            </div>
            <div className="flex-1 min-h-[220px] w-full mt-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={expenseCategoryData}
                  layout="vertical"
                  margin={{ top: 10, right: 10, left: 10, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(val) => `₹${val.toLocaleString()}`} />
                  <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={10} tickLine={false} width={80} />
                  <Tooltip formatter={(value) => `₹${value.toLocaleString()}`} cursor={{ fill: 'rgba(226, 232, 240, 0.4)' }} />
                  <Bar dataKey="value" fill="#477fb8" radius={[0, 4, 4, 0]} maxBarSize={24} name="Amount Spent" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
