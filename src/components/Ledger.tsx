import React, { useState, useEffect, useMemo } from 'react';
import { 
  ArrowUpRight, ArrowDownRight, Printer, Search, Filter, 
  Calendar, Download, CreditCard, Wallet, Banknote, MapPin, Hash, User, X, Plus, Trash2, Sparkles,
  Minimize2, Maximize2, ExternalLink
} from 'lucide-react';
import { mockFirmSettings } from '../mockData';
import { cn, exportToCSV } from '../lib/utils';
import { Transaction, Client, UserRole, Company } from '../types/task';
import ConfirmDialog from './ui/ConfirmDialog';
import { useExcelTableFilter, ExcelTableHeader } from '../hooks/useExcelTableFilter';

interface LedgerProps {
  transactions: Transaction[];
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  userRole: UserRole;
  filterQuery?: string;
  companies?: Company[];
  activeCompanyId?: string;
}

export default function Ledger({ 
  transactions, 
  setTransactions, 
  clients, 
  setClients, 
  userRole, 
  filterQuery,
  companies,
  activeCompanyId
}: LedgerProps) {
  const [searchTerm, setSearchTerm] = useState(filterQuery || '');
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  useEffect(() => {
    if (filterQuery !== undefined) {
      setSearchTerm(filterQuery);
    }
  }, [filterQuery]);

  const [showAddTransaction, setShowAddTransaction] = useState(false);
  const [confirm, setConfirm] = useState<{ isOpen: boolean; type: 'single' | 'all'; id: string }>({ 
    isOpen: false, 
    type: 'single', 
    id: '' 
  });
  
  const isAdmin = userRole === 'Admin';

  // ── New Transaction State ──────────────────────────────────────────────────
  const [newTx, setNewTx] = useState({
    description: '',
    amount: 0,
    type: 'Credit' as 'Credit' | 'Debit',
    category: 'Service Fee' as Transaction['category'],
    paymentMode: 'Bank' as Transaction['paymentMode'],
    clientId: ''
  });

  // ── Financial metrics ─────────────────────────────────────────────────────
  const ledgerMetrics = useMemo(() => {
    const bankBalance = transactions
      .filter(t => t.paymentMode === 'Bank')
      .reduce((acc, curr) => acc + (curr.type === 'Credit' ? curr.amount : -curr.amount), 0);

    const upiBalance = transactions
      .filter(t => t.paymentMode === 'UPI')
      .reduce((acc, curr) => acc + (curr.type === 'Credit' ? curr.amount : -curr.amount), 0);

    const cashBalance = transactions
      .filter(t => t.paymentMode === 'Cash')
      .reduce((acc, curr) => acc + (curr.type === 'Credit' ? curr.amount : -curr.amount), 0);

    const totalReceived = transactions
      .filter(t => t.type === 'Credit')
      .reduce((acc, curr) => acc + curr.amount, 0);

    const totalSpent = transactions
      .filter(t => t.type === 'Debit')
      .reduce((acc, curr) => acc + curr.amount, 0);

    const netBalance = totalReceived - totalSpent;
    const liquidityScore = totalReceived > 0 ? Math.min(100, Math.max(0, (netBalance / totalReceived) * 100)) : 100;

    return {
      bank: bankBalance,
      upi: upiBalance,
      cash: cashBalance,
      liquidity: Math.round(liquidityScore)
    };
  }, [transactions]);

  const handleAddTransaction = () => {
    if (!newTx.description || newTx.amount <= 0) return;

    const tx: Transaction = {
      id: `tx-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      description: newTx.description,
      amount: newTx.amount,
      type: newTx.type,
      category: newTx.category,
      paymentMode: newTx.paymentMode,
      clientId: newTx.type === 'Credit' && newTx.clientId ? newTx.clientId : undefined
    };

    setTransactions([tx, ...transactions]);

    // Update client balance if it is a payment receipt (Credit)
    if (tx.type === 'Credit' && tx.clientId) {
      setClients(prev => prev.map(c => {
        if (c.id === tx.clientId) {
          const paid = (c.totalPaid || 0) + tx.amount;
          const billed = c.totalBilled || 0;
          return { ...c, totalPaid: paid, balance: billed - paid };
        }
        return c;
      }));
    }

    setShowAddTransaction(false);
    setNewTx({ 
      description: '', 
      amount: 0, 
      type: 'Credit', 
      category: 'Service Fee', 
      paymentMode: 'Bank', 
      clientId: '' 
    });
  };

  const handleDeleteTransaction = (id: string) => {
    const txToDelete = transactions.find(t => t.id === id);
    if (txToDelete && txToDelete.type === 'Credit' && txToDelete.clientId) {
      // Revert payment from client balance
      setClients(prev => prev.map(c => {
        if (c.id === txToDelete.clientId) {
          const paid = Math.max(0, (c.totalPaid || 0) - txToDelete.amount);
          const billed = c.totalBilled || 0;
          return { ...c, totalPaid: paid, balance: billed - paid };
        }
        return c;
      }));
    }
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  const handleClearAllHistory = () => {
    // Reset all client payment collections to 0 (billed amounts stay intact)
    setClients(prev => prev.map(c => ({ 
      ...c, 
      totalPaid: 0, 
      balance: c.totalBilled || 0 
    })));
    setTransactions([]);
  };

  const exportToTallyXML = () => {
    const activeCompany = companies?.find(c => c.id === activeCompanyId);
    const companyName = activeCompany?.name || mockFirmSettings.name || 'Office Boy Operations';

    const formatTallyDate = (dateStr: string) => {
      return dateStr.replace(/-/g, '');
    };

    const escapeXML = (str: string) => {
      return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
    };

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<ENVELOPE>\n`;
    xml += `  <HEADER>\n`;
    xml += `    <TALLYREQUEST>Import Data</TALLYREQUEST>\n`;
    xml += `  </HEADER>\n`;
    xml += `  <BODY>\n`;
    xml += `    <IMPORTDATA>\n`;
    xml += `      <REQUESTDESC>\n`;
    xml += `        <REPORTNAME>Vouchers</REPORTNAME>\n`;
    xml += `        <STATICVARIABLES>\n`;
    xml += `          <SVCURRENTCOMPANY>${escapeXML(companyName)}</SVCURRENTCOMPANY>\n`;
    xml += `        </STATICVARIABLES>\n`;
    xml += `      </REQUESTDESC>\n`;
    xml += `      <REQUESTDATA>\n`;

    excelFilteredTransactions.forEach(tx => {
      const dateVal = formatTallyDate(tx.date);
      const narration = escapeXML(tx.description || `${tx.type} transaction - ${tx.category}`);
      const amountVal = tx.amount.toFixed(2);

      let paymentLedger = '';
      if (tx.paymentMode === 'Bank') {
        paymentLedger = activeCompany?.ledgerBankName || 'HDFC Bank Account';
      } else if (tx.paymentMode === 'UPI') {
        paymentLedger = activeCompany?.ledgerUpiName || 'UPI Wallet Ledger';
      } else {
        paymentLedger = activeCompany?.ledgerCashName || 'Cash in Hand';
      }

      let categoryLedger = '';
      if (tx.type === 'Credit') {
        categoryLedger = activeCompany?.ledgerIncomeName || 'Service Income';
      } else {
        if (tx.category === 'Office Rent') {
          categoryLedger = activeCompany?.ledgerRentName || 'Office Rent Expenses';
        } else if (tx.category === 'Staff Salary') {
          categoryLedger = activeCompany?.ledgerSalaryName || 'Staff Salary Expenses';
        } else if (tx.category === 'Electricity') {
          categoryLedger = activeCompany?.ledgerElectricityName || 'Electricity Charges';
        } else {
          categoryLedger = activeCompany?.ledgerMiscName || 'Miscellaneous Expenses';
        }
      }

      const vchType = tx.type === 'Credit' ? 'Receipt' : 'Payment';

      xml += `        <TALLYMESSAGE xmlns:UDF="TallyUDF">\n`;
      xml += `          <VOUCHER VCHTYPE="${vchType}" ACTION="Create" OBJVIEW="Accounting Voucher">\n`;
      xml += `            <DATE>${dateVal}</DATE>\n`;
      xml += `            <EFFECTIVEDATE>${dateVal}</EFFECTIVEDATE>\n`;
      xml += `            <VOUCHERTYPENAME>${vchType}</VOUCHERTYPENAME>\n`;
      xml += `            <PARTYLEDGERNAME>${escapeXML(vchType === 'Receipt' ? paymentLedger : categoryLedger)}</PARTYLEDGERNAME>\n`;
      xml += `            <NARRATION>${narration}</NARRATION>\n`;

      if (vchType === 'Receipt') {
        xml += `            <ALLLEDGERENTRIES.LIST>\n`;
        xml += `              <LEDGERNAME>${escapeXML(paymentLedger)}</LEDGERNAME>\n`;
        xml += `              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>\n`;
        xml += `              <AMOUNT>-${amountVal}</AMOUNT>\n`;
        xml += `            </ALLLEDGERENTRIES.LIST>\n`;

        xml += `            <ALLLEDGERENTRIES.LIST>\n`;
        xml += `              <LEDGERNAME>${escapeXML(categoryLedger)}</LEDGERNAME>\n`;
        xml += `              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>\n`;
        xml += `              <AMOUNT>${amountVal}</AMOUNT>\n`;
        xml += `            </ALLLEDGERENTRIES.LIST>\n`;
      } else {
        xml += `            <ALLLEDGERENTRIES.LIST>\n`;
        xml += `              <LEDGERNAME>${escapeXML(categoryLedger)}</LEDGERNAME>\n`;
        xml += `              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>\n`;
        xml += `              <AMOUNT>-${amountVal}</AMOUNT>\n`;
        xml += `            </ALLLEDGERENTRIES.LIST>\n`;

        xml += `            <ALLLEDGERENTRIES.LIST>\n`;
        xml += `              <LEDGERNAME>${escapeXML(paymentLedger)}</LEDGERNAME>\n`;
        xml += `              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>\n`;
        xml += `              <AMOUNT>${amountVal}</AMOUNT>\n`;
        xml += `            </ALLLEDGERENTRIES.LIST>\n`;
      }

      xml += `          </VOUCHER>\n`;
      xml += `        </TALLYMESSAGE>\n`;
    });

    xml += `      </REQUESTDATA>\n`;
    xml += `    </IMPORTDATA>\n`;
    xml += `  </BODY>\n`;
    xml += `</ENVELOPE>\n`;

    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tally_import_${new Date().toISOString().split('T')[0]}.xml`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportToZohoCSV = () => {
    const activeCompany = companies?.find(c => c.id === activeCompanyId);
    
    const headers = [
      'Transaction Date',
      'Description',
      'Amount',
      'Transaction Type',
      'Account Name',
      'Reference Number',
      'Contact Name'
    ];

    const rows = excelFilteredTransactions.map(tx => {
      let accountName = '';
      if (tx.type === 'Credit') {
        accountName = activeCompany?.ledgerIncomeName || 'Service Income';
      } else {
        if (tx.category === 'Office Rent') {
          accountName = activeCompany?.ledgerRentName || 'Office Rent Expenses';
        } else if (tx.category === 'Staff Salary') {
          accountName = activeCompany?.ledgerSalaryName || 'Staff Salary Expenses';
        } else if (tx.category === 'Electricity') {
          accountName = activeCompany?.ledgerElectricityName || 'Electricity Charges';
        } else {
          accountName = activeCompany?.ledgerMiscName || 'Miscellaneous Expenses';
        }
      }

      const clientObj = clients.find(c => String(c.id) === String(tx.clientId));
      const contactName = clientObj ? clientObj.name : '';

      const formatCSVCell = (val: any) => {
        const str = String(val === null || val === undefined ? '' : val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const dateStr = tx.date;
      const descStr = tx.description || `${tx.type} transaction - ${tx.category}`;
      const amountStr = tx.amount.toFixed(2);
      const typeStr = tx.type === 'Credit' ? 'deposit' : 'expense';
      const refStr = tx.id;

      return [
        formatCSVCell(dateStr),
        formatCSVCell(descStr),
        formatCSVCell(amountStr),
        formatCSVCell(typeStr),
        formatCSVCell(accountName),
        formatCSVCell(refStr),
        formatCSVCell(contactName)
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zoho_books_import_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const searchFilteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const client = clients.find(c => c.id === t.clientId);
      const clientName = client ? client.name.toLowerCase() : '';
      return t.description.toLowerCase().includes(searchTerm.toLowerCase()) || clientName.includes(searchTerm.toLowerCase());
    });
  }, [transactions, clients, searchTerm]);

  const columnConfigs = useMemo(() => [
    {
      key: 'type',
      label: 'Flow',
      getValue: (t) => t.type,
      getFilterValue: (t) => t.type === 'Credit' ? 'Receipts' : 'Expenses'
    },
    {
      key: 'description',
      label: 'Narration Details',
      getValue: (t) => {
        const client = clients.find(c => c.id === t.clientId);
        return t.description + (client ? ` - Linked Client: ${client.name}` : '');
      },
      getFilterValue: (t) => {
        const client = clients.find(c => c.id === t.clientId);
        return t.description + (client ? ` (${client.name})` : '');
      }
    },
    {
      key: 'paymentMode',
      label: 'Payment Mode',
      getValue: (t) => t.paymentMode
    },
    {
      key: 'category',
      label: 'Category',
      getValue: (t) => t.category
    },
    {
      key: 'date',
      label: 'Date',
      getValue: (t) => t.date
    },
    {
      key: 'amount',
      label: 'Amount',
      getValue: (t) => t.amount,
      sortFn: (a, b, direction) => {
        return direction === 'asc' ? a.amount - b.amount : b.amount - a.amount;
      }
    }
  ], [clients]);

  const {
    filteredData: excelFilteredTransactions,
    getFilterProps,
    clearFilters,
    activeFilters
  } = useExcelTableFilter(searchFilteredTransactions, columnConfigs);

  return (
    <div className="space-y-6">
      {/* ── Payment Channels balances ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <ChannelCard 
          label="Bank Account" 
          value={`₹${ledgerMetrics.bank.toLocaleString()}`} 
          icon={<CreditCard className="w-5 h-5 text-sky-600" />}
          color="blue"
        />
        <ChannelCard 
          label="UPI Wallet" 
          value={`₹${ledgerMetrics.upi.toLocaleString()}`} 
          icon={<Wallet className="w-5 h-5 text-violet-600" />}
          color="indigo"
        />
        <ChannelCard 
          label="Petty Cash Box" 
          value={`₹${ledgerMetrics.cash.toLocaleString()}`} 
          icon={<Banknote className="w-5 h-5 text-emerald-600" />}
          color="emerald"
        />
        <ChannelCard 
          label="Liquidity Index" 
          value={`${ledgerMetrics.liquidity}%`} 
          icon={<Sparkles className="w-5 h-5 text-amber-600" />}
          color="amber"
        />
      </div>

      {/* ── Toolbar ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search narration or client..."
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
            {Object.keys(activeFilters).length > 0 && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1.5 px-4 py-2.5 border border-dashed border-[#215893] text-[#215893] bg-blue-50/50 rounded-md hover:bg-blue-55 transition-all text-xs font-bold uppercase cursor-pointer"
              >
                Clear Filters ({Object.keys(activeFilters).length})
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {excelFilteredTransactions.length > 0 && (
            <>
              <button 
                type="button"
                onClick={() => exportToCSV(excelFilteredTransactions, columnConfigs, 'transactions_ledger')}
                className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white rounded-md hover:bg-slate-50 transition-all text-xs font-bold uppercase tracking-wider text-slate-700 shadow-sm active:scale-95 cursor-pointer animate-in fade-in"
                title="Export transactions ledger to CSV spreadsheet"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button 
                type="button"
                onClick={exportToTallyXML}
                className="flex items-center gap-1.5 px-3 py-2 border border-emerald-250 bg-emerald-50 text-emerald-700 rounded-md hover:bg-emerald-100 transition-all text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer animate-in fade-in"
                title="Export vouchers mapped to Tally ERP xml import schema"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Tally</span>
              </button>
              <button 
                type="button"
                onClick={exportToZohoCSV}
                className="flex items-center gap-1.5 px-3 py-2 border border-blue-200 bg-blue-50 text-blue-700 rounded-md hover:bg-blue-100 transition-all text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer animate-in fade-in"
                title="Export transactions mapped to Zoho Books CSV layout"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Zoho</span>
              </button>
            </>
          )}
          {!window.location.hash.startsWith('#floating-') && (
            <>
              <button 
                type="button"
                onClick={() => setIsFullscreen(!isFullscreen)}
                className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer"
                title={isFullscreen ? "Exit Full Screen" : "Toggle Full Screen"}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button 
                type="button"
                onClick={() => window.electronAPI?.openWindow('floating-table?type=ledger', { width: 1100, height: 750, title: 'Ledger Transactions Table' })}
                className="p-2 bg-white hover:bg-slate-50 text-slate-600 rounded-md border border-slate-200 transition-all cursor-pointer"
                title="Open in Separate Window"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {isAdmin && (
            <button 
              onClick={() => setConfirm({ isOpen: true, type: 'all', id: '' })}
              className="flex items-center gap-1.5 px-3 py-2 border border-rose-100 bg-rose-50 text-rose-600 rounded-md hover:bg-rose-100 transition-all text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer"
              title="Clear all transaction history"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
          <button 
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white rounded-md hover:bg-slate-50 transition-all text-xs font-bold uppercase tracking-wider text-slate-600 shadow-sm active:scale-95 cursor-pointer"
            title="Print entire cash flow ledger statement"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button 
            type="button"
            onClick={() => setShowAddTransaction(true)}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#215893] text-white rounded-md hover:bg-slate-900 transition-all text-xs font-bold uppercase tracking-wider shadow-lg shadow-[#215893]/15 active:scale-95 cursor-pointer"
            title="Add a new debit or credit transaction entry"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>

      {/* ── Transaction Log ────────────────────────────────────────────────────── */}
      <div className={cn("bg-white rounded-md border border-slate-200 shadow-sm overflow-hidden text-slate-900", isFullscreen ? "fixed inset-0 z-50 p-8 overflow-auto bg-white" : "")}>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-100 text-slate-700 text-[9px] uppercase tracking-widest font-black border-b border-slate-200">
              <tr className="divide-x divide-slate-200">
                <ExcelTableHeader label="Flow" columnKey="type" className="px-6 py-4" {...getFilterProps('type')} />
                <ExcelTableHeader label="Narration Details" columnKey="description" className="px-6 py-4" {...getFilterProps('description')} />
                <ExcelTableHeader label="Payment Mode" columnKey="paymentMode" className="px-6 py-4" {...getFilterProps('paymentMode')} />
                <ExcelTableHeader label="Category" columnKey="category" className="px-6 py-4" {...getFilterProps('category')} />
                <ExcelTableHeader label="Date" columnKey="date" className="px-6 py-4" {...getFilterProps('date')} />
                <ExcelTableHeader label="Amount" columnKey="amount" className="px-6 py-4" alignRight {...getFilterProps('amount')} />
                {isAdmin && <th className="px-6 py-4 text-right font-bold border-b border-slate-200">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {excelFilteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-6 py-12 text-center text-slate-400 font-medium">
                    No transactions found in cash book.
                  </td>
                </tr>
              ) : (
                excelFilteredTransactions.map((t) => {
                  const client = clients.find(c => c.id === t.clientId);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/30 transition-all font-semibold divide-x divide-slate-200">
                      <td className="px-6 py-4">
                        <span className={cn(
                          "w-7 h-7 rounded-lg flex items-center justify-center border",
                          t.type === 'Credit' ? "bg-emerald-50 border-emerald-100 text-emerald-600" : "bg-rose-50 border-rose-100 text-rose-600"
                        )}>
                          {t.type === 'Credit' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="text-slate-800 font-extrabold">{t.description}</span>
                          {client && <span className="text-[9px] text-[#215893] font-bold uppercase tracking-wider mt-0.5">Linked Client: {client.name}</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                        {t.paymentMode}
                      </td>
                      <td className="px-6 py-4 text-slate-500 font-bold uppercase text-[9px] tracking-widest">
                        {t.category}
                      </td>
                      <td className="px-6 py-4 text-slate-400 text-xs">
                        {t.date}
                      </td>
                      <td className={cn(
                        "px-6 py-4 text-right font-black text-sm",
                        t.type === 'Credit' ? "text-emerald-600" : "text-rose-600"
                      )}>
                        {t.type === 'Credit' ? '+' : '-'} ₹{t.amount.toLocaleString()}
                      </td>
                      {isAdmin && (
                        <td className="px-6 py-4 text-right">
                          <button 
                            onClick={() => setConfirm({ isOpen: true, type: 'single', id: t.id })}
                            className="p-1.5 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all cursor-pointer"
                            title="Delete Entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Add Transaction Modal ─────────────────────────────────────────────── */}
      {showAddTransaction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="bg-white w-full max-w-md rounded-md border border-slate-100 shadow-2xl p-8 space-y-6 animate-in zoom-in duration-200 text-slate-800">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Add Financial Ledger Entry</h3>
                <p className="text-[9px] font-extrabold text-[#215893] uppercase tracking-widest mt-0.5">Posts to Cash flow history</p>
              </div>
              <button onClick={() => setShowAddTransaction(false)} className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl border border-slate-200/50">
                <button 
                  onClick={() => setNewTx({ ...newTx, type: 'Credit', category: 'Service Fee' })}
                  className={cn(
                    "flex-1 py-2 rounded-md text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer", 
                    newTx.type === 'Credit' ? "bg-white text-emerald-600 shadow-sm" : "text-slate-500"
                  )}
                >
                  Receipt / Incoming
                </button>
                <button 
                  onClick={() => setNewTx({ ...newTx, type: 'Debit', category: 'Misc' })}
                  className={cn(
                    "flex-1 py-2 rounded-md text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer", 
                    newTx.type === 'Debit' ? "bg-white text-rose-600 shadow-sm" : "text-slate-500"
                  )}
                >
                  Expense / Outgoing
                </button>
              </div>

              <div>
                <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Narration / Description</label>
                <input 
                  type="text" 
                  placeholder="e.g. Audit fee receipt or Office rent payment" 
                  value={newTx.description}
                  onChange={(e) => setNewTx({ ...newTx, description: e.target.value })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all" 
                />
              </div>

              {newTx.type === 'Credit' && (
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Select Client (Optional)</label>
                  <select 
                    value={newTx.clientId}
                    onChange={(e) => setNewTx({ ...newTx, clientId: e.target.value })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all" 
                  >
                    <option value="">Choose a client...</option>
                    {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Amount (₹)</label>
                  <input 
                    type="number" 
                    value={newTx.amount || ''}
                    onChange={(e) => setNewTx({ ...newTx, amount: parseInt(e.target.value) || 0 })}
                    placeholder="Enter Amount"
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all" 
                  />
                </div>
                <div>
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Payment Mode</label>
                  <select 
                    value={newTx.paymentMode}
                    onChange={(e) => setNewTx({ ...newTx, paymentMode: e.target.value as Transaction['paymentMode'] })}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all" 
                  >
                    <option value="Bank">Bank Transfer</option>
                    <option value="UPI">UPI Wallet</option>
                    <option value="Cash">Petty Cash</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-extrabold text-slate-400 uppercase mb-1.5 block tracking-wider">Category</label>
                <select 
                  value={newTx.category}
                  onChange={(e) => setNewTx({ ...newTx, category: e.target.value as Transaction['category'] })}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold outline-none focus:ring-4 focus:ring-[#215893]/5 focus:border-[#215893] text-slate-900 transition-all" 
                >
                  {newTx.type === 'Credit' ? (
                    <>
                      <option value="Service Fee">Service Fee Income</option>
                      <option value="Misc">Other Receipts</option>
                    </>
                  ) : (
                    <>
                      <option value="Office Rent">Office Rent</option>
                      <option value="Staff Salary">Staff Salary</option>
                      <option value="Electricity">Electricity & Power</option>
                      <option value="Misc">Miscellaneous Expenses</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <button 
              onClick={handleAddTransaction}
              disabled={!newTx.description || newTx.amount <= 0}
              className={cn(
                "w-full py-3 text-white rounded-2xl font-bold text-xs uppercase tracking-widest transition-all active:scale-98 shadow-md disabled:opacity-50 disabled:cursor-not-allowed",
                newTx.type === 'Credit' 
                  ? "bg-emerald-600 shadow-emerald-600/10 hover:bg-emerald-700" 
                  : "bg-rose-600 shadow-rose-600/10 hover:bg-rose-700"
              )}
            >
              Post Ledger Entry
            </button>
          </div>
        </div>
      )}

      {/* ── Confirmation Dialog ── */}
      <ConfirmDialog 
        isOpen={confirm.isOpen}
        onClose={() => setConfirm({ ...confirm, isOpen: false })}
        onConfirm={() => {
          if (confirm.type === 'all') {
            handleClearAllHistory();
          } else {
            handleDeleteTransaction(confirm.id);
          }
          setConfirm({ ...confirm, isOpen: false });
        }}
        title={confirm.type === 'all' ? "Clear Complete Cash Flow History?" : "Remove Transaction?"}
        message={confirm.type === 'all' ? "DANGER: This will delete ALL transactions and reset cash flow history. Client collected totals will be reset to zero. This cannot be undone." : "Delete this specific transaction entry from the ledger?"}
        confirmLabel={confirm.type === 'all' ? "Clear All History" : "Remove Entry"}
      />
    </div>
  );
}

// ── Shared ChannelCard Sub-Component ───────────────────────────────────────────

function ChannelCard({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) {
  const borderMap: any = {
    blue: 'border-l-4 border-l-sky-500',
    indigo: 'border-l-4 border-l-violet-500',
    emerald: 'border-l-4 border-l-emerald-500',
    amber: 'border-l-4 border-l-amber-500'
  };

  const bgIconMap: any = {
    blue: 'bg-sky-50 border border-sky-100',
    indigo: 'bg-violet-50 border border-violet-100',
    emerald: 'bg-emerald-50 border border-emerald-100',
    amber: 'bg-amber-50 border border-amber-100'
  };

  return (
    <div className={cn(
      "bg-white p-5 rounded-md border border-slate-100 shadow-sm flex items-center justify-between group hover:shadow-md transition-all",
      borderMap[color]
    )}>
      <div className="space-y-1">
        <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">{label}</p>
        <h4 className="text-xl font-black text-slate-900 tracking-tight">{value}</h4>
      </div>
      <div className={cn("p-2.5 rounded-md transition-transform group-hover:scale-110 shrink-0", bgIconMap[color])}>
        {icon}
      </div>
    </div>
  );
}
