export type TaskStatus = 'Pending' | 'In Progress' | 'Review' | 'Completed';
export type DocumentStatus = 'Not Received' | 'Received' | 'Processing' | 'Delivered';
export type UserRole = 'Admin' | 'Staff' | 'Team Lead' | string;

export interface StaffPermissions {
  dashboard: boolean;
  tasks: boolean;
  calendar?: boolean;
  clients: boolean;
  billing: boolean;
  documents: boolean;
  team: boolean;
}

export interface User {
  id: string;
  name: string;
  username: string;
  password?: string;
  pin?: string;
  role: UserRole;
  salary?: number;
  permissions?: StaffPermissions;
  email?: string;
  isSuperAdmin?: boolean;
  isPendingInvitation?: boolean;
  companyId?: string;
  photoURL?: string;
  isArchived?: boolean;
}

export interface Staff extends User {
  specialization: string;
}

export interface Attendance {
  sessions?: {start:string;end?:string}[];
  id: string;
  staffId: string;
  date: string;
  status: 'Present' | 'Absent' | 'Half Day';
  checkInTime?: string;
  checkOutTime?: string;
  companyId?: string;
}

export interface WorkdeskTaskSummary {
  id: string;
  title: string;
  status: TaskStatus;
  dueDate: string;
  clientName: string;
  openTickets: number;
  recentChat: { senderName: string; text: string; timestamp: string }[];
  allChat: { id: string; senderId: string; senderName: string; text: string; timestamp: string; flagged?: boolean; flagReason?: string }[];
  subTasks: { id: string; title: string; status: Ticket['status']; priority: TicketPriority }[];
}

export type WorkdeskLayout = 'collapsed' | 'bar' | 'panel';

export interface WorkdeskState {
  userId: string | null;
  userName: string;
  userRole?: UserRole;
  isLoggedIn: boolean;
  isPunchedIn: boolean;
  isPunchedOut: boolean;
  checkInTime?: string;
  checkOutTime?: string;
  tasks: WorkdeskTaskSummary[];
}

export interface DailyReport {
  id: string;
  staffId: string;
  date: string;
  workDone: string;
  plannedWork: string;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  gstNumber: string;
  panNumber: string;
  type: 'Individual' | 'Company' | 'Firm';
  createdAt: string;
  address?: string;
  totalBilled?: number;
  totalPaid?: number;
  balance?: number;
}

export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface Ticket {
  id: string;
  title: string;
  status: 'Open' | 'In Progress' | 'Resolved' | 'Blocked';
  priority: TicketPriority;
  assignedTo?: string;   // staff id
  dueDate?: string;
  notes?: string;
  createdAt: string;
  linkedDocId?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  type?: 'Digital' | 'Physical' | 'Link' | 'Image' | string;
  filePath?: string;
  googleDriveLink?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  recipientIds?: string[]; // 'all' or specific user ids
  flagged?: boolean;
  flagReason?: string;
  replyTo?: { id: string; senderName: string; text: string };
  reactions?: Record<string, string[]>; // emoji key -> array of senderIds
  attachments?: ChatAttachment[];
  isSystemMessage?: boolean;
  editedAt?: string;
}

export type TaskType = 'Statutory' | 'Internal' | 'GST' | 'Tax' | 'Tally Entry' | 'TDS' | 'MCA/ROC' | 'Payroll' | 'Audit' | 'Consulting';

export interface Task {
  id: string;
  clientId: string;
  title: string;
  type: TaskType;
  status: TaskStatus;
  priority: TicketPriority;
  docStatus: DocumentStatus;
  dueDate: string;
  assignedStaffId: string;
  assignedStaffIds?: string[];
  verificationCheckerId?: string;
  verificationStatus?: 'Pending' | 'In Progress' | 'Completed';
  progress: number;
  // Compliance tracking
  gstr1Date?: string;
  gstr3bDate?: string;
  docReceivedDate?: string;
  docDeliveredDate?: string;
  // Document Movement Logistics
  receivedByStaffId?: string;
  deliveredByStaffId?: string;
  tdsQuarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  tdsSection?: string; // 24Q, 26Q, etc
  month?: string;
  year?: string;
  branchId?: string;
  costCenterId?: string;
  tickets?: Ticket[];
  chat?: ChatMessage[];
  clientQueries?: ClientQuery[];
  auditLogs?: TaskAuditLog[];
}

export type ClientQueryStatus = 'Draft' | 'Sent to Client' | 'Client Responded' | 'Resolved' | 'Waived';
export type ClientQueryCategory = 'Missing Document' | 'Ledger Mismatch' | 'Bank Clarification' | 'Tax Discrepancy' | 'Statutory Inquiry' | 'General';

export interface ClientQuery {
  id: string;
  queryNo?: string;
  category: ClientQueryCategory;
  question: string;
  referenceDoc?: string;
  amountInvolved?: number;
  status: ClientQueryStatus;
  raisedBy: string;
  raisedAt: string;
  clientResponse?: string;
  respondedAt?: string;
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
}

export type TaskAuditAction = 
  | 'Status Change'
  | 'Assignee Update'
  | 'Priority Change'
  | 'Due Date Change'
  | 'Verification Update'
  | 'Subtask Logged'
  | 'Subtask Resolved'
  | 'Query Raised'
  | 'Query Responded'
  | 'Query Resolved'
  | 'Field Edit'
  | 'Audit Note';

export interface TaskAuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole?: string;
  action: TaskAuditAction;
  description: string;
  previousValue?: string;
  newValue?: string;
}

export interface InvoiceItem {
  description: string;
  month?: string;
  year?: string;
  qty?: number;
  rate?: number;
  unit?: string;
  amount: number;
}

export interface Invoice {
  postedToClient?: boolean;
  id: string;
  invoiceNumber: string;
  clientId: string;
  amount: number; // Total amount including GST if applicable
  baseAmount: number;
  gstAmount: number;
  gstRate: number; // e.g. 18 for 18%
  status: 'Draft' | 'Sent' | 'Paid' | 'Overdue';
  date: string;
  dueDate: string;
  terms?: string;
  items: InvoiceItem[];
  clientAddress?: string;
  clientGst?: string;
  branchId?: string;
  costCenterId?: string;
}

export interface FirmSettings {
  name: string;
  address: string;
  gstNo?: string;
  hasGst: boolean;
}

export interface Transaction {
  invoiceId?: string;
  id: string;
  date: string;
  clientId?: string; 
  type: 'Credit' | 'Debit'; 
  category: 'Service Fee' | 'Office Rent' | 'Staff Salary' | 'Electricity' | 'Misc';
  amount: number;
  description: string;
  paymentMode: 'Cash' | 'Bank' | 'UPI';
  branchId?: string;
  costCenterId?: string;
}

export interface DashboardStats {
  activeTasks: number;
  totalClients: number;
  pendingInvoices: number;
  revenueThisMonth: number;
}

export interface Company {
  modules?: Partial<Record<'mayoori' | 'news' | 'ledger' | 'payroll', boolean>>;
  id: string;
  name: string;
  gstNumber?: string;
  hasGst?: boolean;
  address?: string;
  phone?: string;
  email?: string;
  panNumber?: string;
  createdAt: string;
  ownerEmail?: string;
  activationKey?: string;
  invitedEmails?: string[];
  geminiApiKey?: string;
  upiId?: string;
  upiName?: string;
  // Template customizations
  logoUrl?: string;
  themeColor?: string;
  signatoryTitle?: string;
  bankName?: string;
  bankAccNo?: string;
  bankIfsc?: string;
  bankBranch?: string;
  invoiceTerms?: string;
  templateBorderColor?: string;
  templateBorderStyle?: 'solid' | 'subtle';
  templateFontFamily?: string;
  templateShowHsn?: boolean;
  templateShowPo?: boolean;
  templateShowReverseCharge?: boolean;
  templateShowQr?: boolean;
  templateShowWords?: boolean;
  templateShowSignatory?: boolean;
  templateLogoHeight?: number;
  templateDocTitle?: string;
  templateDeclaration?: string;
  templatePayslipNote?: string;
  // Ledger mappings for ERP exports
  ledgerBankName?: string;
  ledgerCashName?: string;
  ledgerUpiName?: string;
  ledgerIncomeName?: string;
  ledgerRentName?: string;
  ledgerSalaryName?: string;
  ledgerElectricityName?: string;
  ledgerMiscName?: string;
}

export type PhysicalCustodyStatus = 'In Office' | 'With Accountant' | 'Ready to Return' | 'Returned';

export interface AppDocument {
  id: string;
  name: string;
  type: 'Physical' | 'Digital';
  filePath?: string;
  clientId: string;
  clientName: string;
  category: 'GST' | 'Tax' | 'Tally Entry' | 'Firm Document' | 'Other';
  status: 'Pending Review' | 'Verified' | 'Submitted' | 'Rejected';
  addedDate: string;
  size: string;
  uploadedBy: string;
  notes?: string;
  receivedById: string;
  receivedByName: string;
  purpose: 'Shelf' | 'Ready to Work';
  deadline?: string;
  linkedTaskId?: string;
  givenBy?: string;      // Who gave the document (client side)
  returnedTo?: string;   // Who received the document when completed/returned
  returnedDate?: string;
  returnedProofImageUrl?: string;
  googleDriveSyncStatus?: 'syncing' | 'synced' | 'failed';
  googleDriveLink?: string;
  googleDriveFileId?: string;
  sharedStaffEmails?: string[];

  // ── Physical Document Bag & Cover Tracking (Mobile Runner App) ──
  bagImageUrl?: string;          // Photo of outer bag / box / folder
  coverPageImageUrl?: string;    // Photo of first page / cover challan
  bagTokenNumber?: string;       // e.g. "BAG-2026-0042"
  rackLocation?: string;         // e.g. "Rack 2 - Shelf B"
  physicalStatus?: PhysicalCustodyStatus; // Current physical lifecycle
  bagNotes?: string;             // Condition / details of bag/bundle
  receivedAtGeo?: string;        // Optional GPS tag
  companyId?: string;            // Multi-tenant company isolation
}

export interface TimesheetEntry {
  id: string;
  staffId: string;
  staffName: string;
  date: string; // YYYY-MM-DD
  taskId?: string; // Optional linked task ID
  taskTitle?: string; // Optional linked task title
  hours: number;
  description: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  approvedBy?: string; // Admin staff ID
  companyId?: string;
}

export interface WorkflowStage {
  id: string;
  name: string;
  status: TaskStatus;
  position: { x: number; y: number };
}

export type WorkflowConditionType = 'document_upload' | 'ticket_resolved' | 'verification_completed';

export interface WorkflowCondition {
  id: string;
  type: WorkflowConditionType;
  description: string;
  docCategory?: 'GST' | 'Tax' | 'Tally Entry' | 'Firm Document' | 'Other';
  docNameKeyword?: string;
  ticketTitleKeyword?: string;
}

export interface WorkflowConnection {
  fromStageId: string;
  toStageId: string;
  conditions: WorkflowCondition[];
}

export interface Workflow {
  id: string;
  name: string;
  associatedTaskType: Task['type'];
  stages: WorkflowStage[];
  connections: WorkflowConnection[];
  isActive: boolean;
}

export interface PayrollRecord {
  id: string;
  staffId: string;
  staffName: string;
  month: number; // 1 to 12
  year: number;
  baseSalary: number;
  attendanceRate: number; // e.g. 92%
  absentDays: number;
  halfDays: number;
  deductions: number; // calculated attendance deductions
  bonus: number; // performance bonus
  adjustments: number; // manual deduction adjustments
  netSalary: number; // baseSalary - deductions - adjustments + bonus
  status: 'Pending' | 'Paid';
  paidAt?: string;
  companyId: string;
}

// ── Compliance Calendar & Penalty Calculator Types ──
export type ComplianceCategory = 'GST' | 'Income Tax' | 'TDS' | 'MCA' | 'PF/ESI' | 'Custom';

export interface ComplianceEvent {
  id: string;
  title: string;
  category: ComplianceCategory;
  dueDate: string; // YYYY-MM-DD
  frequency: 'Monthly' | 'Quarterly' | 'Annual' | 'Event-based';
  description: string;
  applicableSection?: string;
  standardPenaltyDescription?: string;
  isStatutory: boolean;
  companyId?: string;
}

export interface PenaltyCalculationRequest {
  type: 'GST' | 'INCOME_TAX' | 'TDS' | 'MCA';
  dueDate: string;
  filingDate: string;
  delayDays: number;
  taxLiability: number;
  isNilReturn?: boolean;
  annualTaxableIncome?: number; // For 234F threshold (≤ ₹5L or > ₹5L)
  tdsDeductionDate?: string;
}

export interface PenaltyCalculationResult {
  lateFee: number;
  interest: number;
  totalPenalty: number;
  breakdown: string[];
  applicableSections: string[];
}

// ── Multi-Branch Cost Center & Partner Profit Share Types ──
export interface Branch {
  id: string;
  companyId: string;
  code: string;
  name: string;
  city: string;
  address?: string;
  gstNumber?: string;
  managerStaffId?: string;
  isHeadOffice?: boolean;
  createdAt: string;
}

export interface CostCenter {
  id: string;
  companyId: string;
  branchId: string;
  code: string;
  name: string;
  budget?: number;
  description?: string;
}

export interface Partner {
  id: string;
  companyId: string;
  name: string;
  staffId?: string;
  email?: string;
  phone?: string;
  profitSharePercentage: number; // e.g. 50 for 50%
  capitalBalance: number; // Opening Capital
  salaryAllowance: number; // Partner remuneration/salary
  drawings: number; // Drawings during the period
  notes?: string;
}

export interface PartnerAllocationItem {
  partnerId: string;
  partnerName: string;
  psr: number;
  openingCapital: number;
  salaryAllowance: number;
  profitShare: number;
  drawings: number;
  closingCapital: number;
}

export interface PartnerAllocationStatement {
  id: string;
  companyId: string;
  fiscalYear: string;
  generatedDate: string;
  totalRevenue: number;
  totalExpenses: number;
  netFirmProfit: number;
  totalSalaryAllocated: number;
  distributableProfit: number;
  allocations: PartnerAllocationItem[];
}

