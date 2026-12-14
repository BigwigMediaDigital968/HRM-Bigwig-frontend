export type Billing = "MONTHLY" | "ONE_TIME";
export type ClientStatus = "ACTIVE" | "PAUSED" | "ENDED";
export type InvoiceStatus = "UNPAID" | "PARTIAL" | "PAID" | "VOID";
// GST invoice (tax, FP/039/26-27) or cash invoice (no tax, BW/2026/001)
export type InvoiceKind = "GST" | "CASH";
export type Channels = { email: boolean; whatsapp: boolean };

export interface ObUser {
  id: string;
  employeeId: string;
  email: string;
  name: string;
  permissions: string[];
}

export interface Service {
  name: string;
  description?: string;
  amount: number;
  billing: Billing;
}

export interface Contact {
  _id?: string;
  name: string;
  designation?: string;
  email?: string;
  phone?: string;
  isPrimary?: boolean;
}

export interface Address {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
}

export interface Engagement {
  services: Service[];
  startDate: string;
  endDate: string | null;
  invoiceType?: InvoiceKind;
  taxPercent: number;
  paymentTermsDays: number;
  periodsBilled: number;
  oneTimeBilled: boolean;
  nextPeriodStart: string | null;
}

export interface Client {
  _id: string;
  clientCode: string;
  companyName: string;
  legalName?: string;
  industry?: string;
  website?: string;
  gstin?: string;
  pan?: string;
  address?: Address;
  notes?: string;
  contacts: Contact[];
  status: ClientStatus;
  engagement: Engagement;
  notify: Channels;
  onboardedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientRow {
  _id: string;
  clientCode: string;
  companyName: string;
  industry?: string;
  status: ClientStatus;
  primaryContact: Contact | null;
  services: string[];
  monthlyValue: number;
  invoiceType?: InvoiceKind;
  startDate: string;
  endDate: string | null;
  nextInvoice: string | null;
  outstanding: number;
  overdueCount: number;
  createdAt: string;
}

export interface Payment {
  _id: string;
  amount: number;
  date: string;
  method: string;
  reference?: string;
  note?: string;
  recordedBy?: string;
  recordedAt: string;
}

export interface InvoiceLine {
  name: string;
  description?: string;
  billing?: Billing;
  amount: number;
}

export interface Invoice {
  _id: string;
  number: string;
  kind?: InvoiceKind;
  client: string;
  clientSnapshot: {
    companyName?: string;
    legalName?: string;
    gstin?: string;
    pan?: string;
    address?: string;
    state?: string;
    contactName?: string;
    email?: string;
    phone?: string;
  };
  source: "AUTO" | "MANUAL";
  periodIndex: number | null;
  periodFrom: string | null;
  periodTo: string | null;
  issueDate: string;
  dueDate: string;
  items: InvoiceLine[];
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
  payments: Payment[];
  amountPaid: number;
  balance: number;
  overdue: boolean;
  status: InvoiceStatus;
  note?: string;
  voidReason?: string;
  emailedAt?: string | null;
  createdBy?: string;
  createdAt: string;
}

export interface Totals {
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  total: number;
}

export interface NotificationResult {
  channel: "EMAIL" | "WHATSAPP";
  to?: string | null;
  status: "SENT" | "FAILED" | "SKIPPED" | "LINK";
  detail?: string;
  link?: string | null;
}

export interface NotificationLogRow extends NotificationResult {
  _id: string;
  at: string;
  kind: "WELCOME" | "INVOICE" | "REMINDER" | "RECEIPT";
  by?: string;
}

export interface Settings {
  company: { name: string; address: string; stateName: string; stateCode: string; gstin: string; pan: string; email: string; phone: string; website: string };
  bank: { accountName: string; accountNumber: string; ifsc: string; bankName: string; branch: string; swift: string; upiId: string };
  signatory: { name: string; title: string; image: string };
  series: { gstPrefix: string; cashPrefix: string };
  // The number the next invoice dated today gets
  nextNumbers: Record<InvoiceKind, number>;
  defaultInvoiceType: InvoiceKind;
  sacCode: string;
  invoicePrefix: string;
  defaultTaxPercent: number;
  defaultPaymentTermsDays: number;
  invoiceNote: string;
  services: Service[];
}

export interface AuditRow {
  _id: string;
  at: string;
  actor: { employeeId?: string; email?: string };
  action: string;
  client?: string;
  entity?: string;
  summary: string;
  ip?: string;
}

export interface Overview {
  clients: { total: number; active: number; paused: number; ended: number };
  monthlyValue: number;
  outstanding: number;
  overdue: { count: number; amount: number };
  collectedThisMonth: number;
  upcoming: (Totals & { _id: string; companyName: string; date: string })[];
  recent: Invoice[];
  emailConfigured: boolean;
}

/* ───────── billing calendar ───────── */

export type PeriodState =
  | "PAID"
  | "PARTIAL"
  | "UNPAID"
  | "OVERDUE"
  | "VOID"
  | "NOT_BILLED"
  | "DUE"
  | "SCHEDULED"
  | "NO_CHARGE"
  | "PAUSED"
  | "STOPPED";

export interface InvoiceRef {
  _id: string;
  number: string;
  status: InvoiceStatus;
  total: number;
  amountPaid: number;
  balance: number;
  dueDate: string;
  overdue: boolean;
}

export interface TimelinePeriod {
  index: number;
  from: string;
  to: string;
  when: "PAST" | "CURRENT" | "FUTURE";
  state: PeriodState;
  amount: number;
  invoice: InvoiceRef | null;
  extras: InvoiceRef[];
}

export interface Timeline {
  periods: TimelinePeriod[];
  summary: {
    totalPeriods: number | null;
    served: number;
    currentIndex: number | null;
    paidMonths: number;
    billed: number;
    collected: number;
    outstanding: number;
    overdue: number;
  };
}

export interface CalendarData {
  today: string;
  months: string[];
  rows: { _id: string; companyName: string; clientCode: string; status: ClientStatus; cells: Record<string, TimelinePeriod>; outstanding: number; overdueCount: number }[];
  totals: Record<string, { billed: number; collected: number; outstanding: number; expected: number }>;
}
