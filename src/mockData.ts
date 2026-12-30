import { Client, Task, Invoice, Staff, Attendance, DailyReport, User, FirmSettings, Transaction, AppDocument, TimesheetEntry, PayrollRecord, Company } from './types/task';

export const mockUsers: User[] = [];

export const mockFirmSettings: FirmSettings = {
  name: 'RMK SRS & ASSOCIATES',
  address: 'No. 12, Main Road, Auditor Colony, Chennai - 600001',
  gstNo: '33AAAAA0000A1Z5',
  hasGst: true,
};

export const mockStaff: Staff[] = [];

export const mockAttendance: Attendance[] = [];

export const mockDailyReports: DailyReport[] = [];

export const mockClients: Client[] = [];

export const mockTransactions: Transaction[] = [];

export const mockTasks: Task[] = [];

export const mockInvoices: Invoice[] = [];

export const mockDocuments: AppDocument[] = [];

export const DEMO_COMPANIES: Company[] = [
  {
    id: 'comp-demo-guest',
    name: 'Nexus Document Logistics & Advisory (Demo)',
    createdAt: '01/01/2026',
    ownerEmail: 'guest.reviewer@officeboy.nexus',
    invitedEmails: ['guest.runner@officeboy.nexus']
  },
  {
    id: 'comp-demo-apex',
    name: 'Apex Legal & Filing Runners (Demo)',
    createdAt: '15/01/2026',
    ownerEmail: 'guest.reviewer@officeboy.nexus',
    invitedEmails: []
  }
];

export const generateDummyTestingData = (companyId: string) => {
  const nowStr = new Date().toISOString().split('T')[0];
  const stamp = Date.now().toString().slice(-4);
  const nowMonth = new Date().getMonth() + 1;
  const nowYear = new Date().getFullYear();

  const dummyClients: Client[] = [
    {
      id: `client-demo-1-${stamp}`,
      name: "Acme Enterprises Pvt Ltd",
      type: "Company",
      phone: "+91 9876543210",
      email: "finance@acmeenterprises.in",
      gstNumber: "33AAACA1234B1Z9",
      panNumber: "AAACA1234B",
      address: "Suite 402, Trade Tower, Anna Salai, Chennai",
      createdAt: nowStr
    },
    {
      id: `client-demo-2-${stamp}`,
      name: "Vertex Tech Solutions",
      type: "Firm",
      phone: "+91 9123456789",
      email: "accounts@vertextech.io",
      gstNumber: "33AABCV5678C1Z2",
      panNumber: "AABCV5678C",
      address: "Cyber Park, Phase 2, OMR, Chennai",
      createdAt: nowStr
    },
    {
      id: `client-demo-3-${stamp}`,
      name: "Sundaram & Co (Proprietorship)",
      type: "Individual",
      phone: "+91 9988776655",
      email: "sundaram.tax@gmail.com",
      gstNumber: "33ABCPS9988D1Z4",
      panNumber: "ABCPS9988D",
      address: "15, T. Nagar Main Road, Chennai",
      createdAt: nowStr
    }
  ];

  const dummyStaff: Staff[] = [
    {
      id: `staff-demo-1-${stamp}`,
      name: "Kavitha Ramesh",
      username: "kavitha@firm.com",
      email: "kavitha@firm.com",
      role: "Senior Audit Manager",
      specialization: "Statutory Tax Audit & MCA",
      salary: 55000,
      companyId,
      permissions: { dashboard: true, tasks: true, calendar: true, clients: true, billing: true, documents: true, team: true }
    },
    {
      id: `staff-demo-2-${stamp}`,
      name: "Vikram Seth",
      username: "vikram@firm.com",
      email: "vikram@firm.com",
      role: "Tax Consultant",
      specialization: "GST Returns & Income Tax",
      salary: 42000,
      companyId,
      permissions: { dashboard: true, tasks: true, calendar: true, clients: true, billing: true, documents: true, team: true }
    },
    {
      id: `staff-demo-3-${stamp}`,
      name: "Rahul Verma",
      username: "rahul@firm.com",
      email: "rahul@firm.com",
      role: "Articles Assistant",
      specialization: "Tally Data Entry & Verification",
      salary: 18000,
      companyId,
      permissions: { dashboard: true, tasks: true, calendar: true, clients: false, billing: false, documents: true, team: false }
    }
  ];

  const dummyTasks: Task[] = [
    {
      id: `task-demo-1-${stamp}`,
      clientId: dummyClients[0].id,
      title: "Statutory MCA Tax Audit FY 2025-26",
      type: "Statutory",
      status: "In Progress",
      dueDate: "2026-09-30",
      priority: "High",
      progress: 65,
      docStatus: "Received",
      verificationStatus: "In Progress",
      assignedStaffId: dummyStaff[0].id,
      assignedStaffIds: [dummyStaff[0].id, dummyStaff[2].id],
      tickets: [
        { id: `tick-1-${stamp}`, title: "Verify Trial Balance & Ledger Reconciliation", status: "Resolved", priority: "High", createdAt: new Date().toISOString() },
        { id: `tick-2-${stamp}`, title: "Generate Form 3CD & UDIN mandate", status: "In Progress", priority: "Medium", createdAt: new Date().toISOString() }
      ],
      clientQueries: [
        {
          id: `qry-1-${stamp}`,
          queryNo: "PBC-001",
          category: "Bank Clarification",
          question: "Unreconciled bank debit of ₹1,42,500 on 14/08/2026 without corresponding vendor invoice or voucher in books.",
          referenceDoc: "HDFC Current A/c Statement (Line #58)",
          amountInvolved: 142500,
          status: "Sent to Client",
          raisedBy: dummyStaff[0].name,
          raisedAt: new Date(Date.now() - 86400000 * 2).toISOString()
        },
        {
          id: `qry-2-${stamp}`,
          queryNo: "PBC-002",
          category: "Tax Discrepancy",
          question: "TDS deduction mismatch under Sec 194C on contract payments of ₹4,80,000. Required 26AS reflection verification.",
          referenceDoc: "Form 26AS Part A2 vs Expense Ledger",
          amountInvolved: 480000,
          status: "Client Responded",
          raisedBy: dummyStaff[0].name,
          raisedAt: new Date(Date.now() - 86400000 * 4).toISOString(),
          clientResponse: "TDS was deducted and deposited via Challan #44891 on 07/08/2026. Attaching challan copy.",
          respondedAt: new Date(Date.now() - 86400000 * 1).toISOString()
        }
      ],
      auditLogs: [
        {
          id: `log-1-${stamp}`,
          timestamp: new Date(Date.now() - 86400000 * 5).toISOString(),
          userId: dummyStaff[0].id,
          userName: dummyStaff[0].name,
          userRole: "Audit Associate",
          action: "Status Change",
          description: "Initiated engagement and changed status to In Progress",
          previousValue: "Pending",
          newValue: "In Progress"
        },
        {
          id: `log-2-${stamp}`,
          timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
          userId: dummyStaff[0].id,
          userName: dummyStaff[0].name,
          userRole: "Audit Associate",
          action: "Subtask Resolved",
          description: "Marked milestone 'Verify Trial Balance & Ledger Reconciliation' as Resolved",
          newValue: "Resolved"
        },
        {
          id: `log-3-${stamp}`,
          timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
          userId: dummyStaff[0].id,
          userName: dummyStaff[0].name,
          userRole: "Audit Associate",
          action: "Query Raised",
          description: "Raised Query PBC-001 regarding ₹1,42,500 bank debit clarification"
        }
      ],
      chat: []
    },
    {
      id: `task-demo-2-${stamp}`,
      clientId: dummyClients[1].id,
      title: "Monthly GSTR-3B & GSTR-1 Reconciliation",
      type: "GST",
      status: "Pending",
      dueDate: "2026-08-20",
      priority: "Critical",
      progress: 20,
      docStatus: "Processing",
      verificationStatus: "Pending",
      assignedStaffId: dummyStaff[1].id,
      assignedStaffIds: [dummyStaff[1].id],
      tickets: [],
      chat: []
    },
    {
      id: `task-demo-3-${stamp}`,
      clientId: dummyClients[2].id,
      title: "Personal Income Tax Return (ITR-3) Filing",
      type: "Tax",
      status: "Completed",
      dueDate: "2026-07-31",
      priority: "Medium",
      progress: 100,
      docStatus: "Delivered",
      verificationStatus: "Completed",
      assignedStaffId: dummyStaff[1].id,
      tickets: [],
      chat: []
    }
  ];

  const dummyInvoices: Invoice[] = [
    {
      id: `inv-demo-1-${stamp}`,
      invoiceNumber: `INV-2026-101`,
      clientId: dummyClients[0].id,
      date: nowStr,
      dueDate: "2026-08-30",
      baseAmount: 25000,
      gstAmount: 4500,
      gstRate: 18,
      amount: 29500,
      status: "Sent",
      items: [
        { description: "Statutory Tax Audit Professional Fees", month: "July", year: "2026", amount: 25000 }
      ]
    },
    {
      id: `inv-demo-2-${stamp}`,
      invoiceNumber: `INV-2026-102`,
      clientId: dummyClients[1].id,
      date: nowStr,
      dueDate: "2026-08-15",
      baseAmount: 8000,
      gstAmount: 1440,
      gstRate: 18,
      amount: 9440,
      status: "Paid",
      items: [
        { description: "Quarterly GST Filing & Compliance Retainership", month: "July", year: "2026", amount: 8000 }
      ]
    }
  ];

  const dummyTransactions: Transaction[] = [
    {
      id: `tx-demo-1-${stamp}`,
      date: nowStr,
      clientId: dummyClients[1].id,
      type: "Credit",
      category: "Service Fee",
      amount: 9440,
      description: "Payment received via UPI for INV-2026-102 from Vertex Tech",
      paymentMode: "UPI"
    },
    {
      id: `tx-demo-2-${stamp}`,
      date: nowStr,
      type: "Debit",
      category: "Misc",
      amount: 2450,
      description: "Stationery, Audit file folders & Printer Cartridge refill",
      paymentMode: "Cash"
    }
  ];

  const dummyDocuments: AppDocument[] = [
    {
      id: `doc-demo-1-${stamp}`,
      name: "Audited_Balance_Sheet_FY25.pdf",
      size: "2.4 MB",
      type: "Digital",
      status: "Verified",
      purpose: "Shelf",
      category: "Tax",
      clientId: dummyClients[0].id,
      deadline: "2026-09-30",
      addedDate: nowStr,
      clientName: dummyClients[0].name,
      uploadedBy: dummyStaff[0].name,
      receivedById: dummyStaff[0].id,
      receivedByName: dummyStaff[0].name,
      linkedTaskId: dummyTasks[0].id
    },
    {
      id: `doc-demo-2-${stamp}`,
      name: "Q3 Physical Purchase Invoices & Bank Statements",
      size: "Physical Bundle",
      type: "Physical",
      status: "Pending Review",
      purpose: "Ready to Work",
      category: "GST",
      clientId: dummyClients[0].id,
      clientName: dummyClients[0].name,
      deadline: "2026-09-20",
      addedDate: nowStr,
      uploadedBy: dummyStaff[1].name,
      receivedById: dummyStaff[1].id,
      receivedByName: dummyStaff[1].name,
      linkedTaskId: dummyTasks[0].id,
      givenBy: "Ramesh Sharma (Accounts Manager)",
      rackLocation: "Rack B - Shelf 2",
      bagTokenNumber: `BAG-${stamp}-01`,
      physicalStatus: "In Office",
      bagImageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&q=80&w=600",
      coverPageImageUrl: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&q=80&w=600",
      bagNotes: "Received in blue cloth zip bag containing 3 spiral files and cash vouchers."
    },
    {
      id: `doc-demo-3-${stamp}`,
      name: "Original Cheque Leaves & Fixed Asset Registers",
      size: "Physical Box",
      type: "Physical",
      status: "Verified",
      purpose: "Shelf",
      category: "Firm Document",
      clientId: dummyClients[1].id,
      clientName: dummyClients[1].name,
      deadline: "2026-10-15",
      addedDate: nowStr,
      uploadedBy: dummyStaff[2].name,
      receivedById: dummyStaff[2].id,
      receivedByName: dummyStaff[2].name,
      linkedTaskId: dummyTasks[1].id,
      givenBy: "Siddharth (Director)",
      rackLocation: "Almirah 1 - Locker 4",
      bagTokenNumber: `BOX-${stamp}-02`,
      physicalStatus: "Ready to Return",
      bagImageUrl: "https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&q=80&w=600",
      coverPageImageUrl: "https://images.unsplash.com/photo-1607344645866-009c320c5ab8?auto=format&fit=crop&q=80&w=600",
      bagNotes: "Cardboard binder box with client seal. Verification completed, ready for return dispatch."
    },
    {
      id: `doc-demo-4-${stamp}`,
      name: "FY 25-26 Bank Vouchers & TDS Challan File",
      size: "Physical Bundle",
      type: "Physical",
      status: "Pending Review",
      purpose: "Ready to Work",
      category: "Tax",
      clientId: dummyClients[0].id,
      clientName: dummyClients[0].name,
      deadline: "2026-09-25",
      addedDate: nowStr,
      uploadedBy: dummyStaff[0].name,
      receivedById: dummyStaff[0].id,
      receivedByName: dummyStaff[0].name,
      linkedTaskId: dummyTasks[0].id,
      givenBy: "Mahesh Sundaram (Finance Exec)",
      rackLocation: "Desk #4 - Senior Audit Station",
      bagTokenNumber: `BAG-${stamp}-03`,
      physicalStatus: "With Accountant",
      bagImageUrl: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&q=80&w=600",
      coverPageImageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&q=80&w=600",
      bagNotes: "Audit vouching in progress with Kavitha Ramesh at Desk 4."
    },
    {
      id: `doc-demo-5-${stamp}`,
      name: "Statutory Tax Audit Dossier & Filed Challans",
      size: "Physical Bundle",
      type: "Physical",
      status: "Verified",
      purpose: "Shelf",
      category: "Tax",
      clientId: dummyClients[1].id,
      clientName: dummyClients[1].name,
      deadline: "2026-08-30",
      addedDate: nowStr,
      uploadedBy: dummyStaff[1].name,
      receivedById: dummyStaff[1].id,
      receivedByName: dummyStaff[1].name,
      givenBy: "Anand Verma (Courier Runner)",
      returnedTo: "Anand Verma (Accounts Team)",
      returnedDate: nowStr,
      rackLocation: "Dispatched",
      bagTokenNumber: `BAG-${stamp}-04`,
      physicalStatus: "Returned",
      bagImageUrl: "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&q=80&w=600",
      returnedProofImageUrl: "https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&q=80&w=600",
      bagNotes: "Handover completed with physical delivery acknowledgement signature."
    },
    {
      id: `doc-demo-6-${stamp}`,
      name: "Books of Accounts & Original Cheque Counterfoils",
      size: "Physical Bundle",
      type: "Physical",
      status: "Pending Review",
      purpose: "Ready to Work",
      category: "Firm Document",
      clientId: dummyClients[2].id,
      clientName: dummyClients[2].name,
      deadline: "2026-10-05",
      addedDate: nowStr,
      uploadedBy: dummyStaff[2].name,
      receivedById: dummyStaff[2].id,
      receivedByName: dummyStaff[2].name,
      givenBy: "K. Swaminathan (Proprietor)",
      rackLocation: "Rack A - Shelf 1",
      bagTokenNumber: `BAG-${stamp}-05`,
      physicalStatus: "In Office",
      bagImageUrl: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&q=80&w=600",
      bagNotes: "Received in green canvas pouch with wax seal intact."
    }
  ];

  const dummyAttendance: Attendance[] = [
    { id: `att-1-${stamp}`, staffId: dummyStaff[0].id, date: nowStr, status: "Present", checkInTime: "09:15 AM", checkOutTime: "06:30 PM", companyId },
    { id: `att-2-${stamp}`, staffId: dummyStaff[1].id, date: nowStr, status: "Present", checkInTime: "09:30 AM", checkOutTime: "06:15 PM", companyId },
    { id: `att-3-${stamp}`, staffId: dummyStaff[2].id, date: nowStr, status: "Present", checkInTime: "09:00 AM", checkOutTime: "06:00 PM", companyId }
  ];

  const dummyReports: DailyReport[] = [
    { id: `rep-1-${stamp}`, staffId: dummyStaff[0].id, date: nowStr, workDone: "Verified Acme Enterprises Trial balance & ledger schedules.", plannedWork: "Complete 3CD Draft Annexure." },
    { id: `rep-2-${stamp}`, staffId: dummyStaff[1].id, date: nowStr, workDone: "Prepared GSTR-3B computation for Vertex Tech.", plannedWork: "File GST return on portal." }
  ];

  const dummyTimesheets: TimesheetEntry[] = [
    { id: `ts-1-${stamp}`, staffId: dummyStaff[0].id, staffName: dummyStaff[0].name, date: nowStr, taskId: dummyTasks[0].id, taskTitle: dummyTasks[0].title, hours: 6.5, description: "Detailed audit vouching and bank reconciliation.", status: "Approved", companyId },
    { id: `ts-2-${stamp}`, staffId: dummyStaff[1].id, staffName: dummyStaff[1].name, date: nowStr, taskId: dummyTasks[1].id, taskTitle: dummyTasks[1].title, hours: 4.0, description: "GSTR 2B vs Purchase Register matching.", status: "Pending", companyId }
  ];

  const dummyPayroll: PayrollRecord[] = [
    { id: `pay-1-${stamp}`, staffId: dummyStaff[0].id, staffName: dummyStaff[0].name, month: nowMonth, year: nowYear, baseSalary: 55000, attendanceRate: 100, absentDays: 0, halfDays: 0, deductions: 0, bonus: 3000, adjustments: 0, netSalary: 58000, status: "Paid", companyId },
    { id: `pay-2-${stamp}`, staffId: dummyStaff[1].id, staffName: dummyStaff[1].name, month: nowMonth, year: nowYear, baseSalary: 42000, attendanceRate: 96, absentDays: 1, halfDays: 0, deductions: 1400, bonus: 1500, adjustments: 0, netSalary: 42100, status: "Pending", companyId }
  ];

  return {
    clients: dummyClients,
    tasks: dummyTasks,
    invoices: dummyInvoices,
    transactions: dummyTransactions,
    documents: dummyDocuments,
    staffList: dummyStaff,
    attendance: dummyAttendance,
    reports: dummyReports,
    timesheets: dummyTimesheets,
    payroll: dummyPayroll
  };
};
