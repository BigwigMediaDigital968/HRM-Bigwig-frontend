export interface PayslipLine {
  name: string;
  monthly?: number; // full-month amount
  calculated?: number; // what the rules give, before an admin change
  amount: number;
  edited?: boolean;
  ytd: number; // this financial year (Apr–Mar), including this slip
}

export interface Payslip {
  _id: string;
  payout?: string;
  month: string; // YYYY-MM the period ends in
  status: "DRAFT" | "FINAL";
  company: { name: string; address: string };
  person: {
    employeeId: string;
    name: string;
    designation: string;
    department: string;
    joiningDate: string;
    pan: string;
    aadhaar: string; // masked
  };
  payPeriod: { from: string; to: string };
  payDate?: string;
  daysInMonth: number;
  periodDays?: number;
  employedDays: number;
  monthsWorth?: number;
  lopDays: number;
  paidDays: number;
  lopBreakdown: { absent: number; unpaidLeave: number };
  lopManual?: { days: number; reason: string } | null;
  attendance?: {
    workingDays: number;
    presentDays: number;
    paidLeaveDays: number;
    unpaidLeaveDays: number;
    absentDays: number;
    holidays: number;
    weekOffs: number;
  };
  overrides?: PayslipOverride[];
  overrideReason?: string;
  earnings: PayslipLine[];
  deductions: PayslipLine[];
  reimbursements: PayslipLine[];
  grossEarnings: number;
  totalDeductions: number;
  totalReimbursements: number;
  netPay: number;
  netPayWords: string;
  note?: string;
  finalizedBy?: string;
  finalizedAt?: string;
}

export interface PayslipOverride {
  kind: "EARNING" | "DEDUCTION";
  name: string;
  amount: number;
}

export interface PayoutTotals {
  employees: number;
  grossEarnings: number;
  totalDeductions: number;
  totalReimbursements: number;
  netPay: number;
  edited?: number;
}

export interface Payout {
  _id: string;
  from: string;
  to: string;
  status: "DRAFT" | "FINAL";
  payDate?: string;
  note?: string;
  skipped: { employee: string; employeeId: string; name: string; reason: string }[];
  createdBy?: string;
  finalizedBy?: string;
  finalizedAt?: string;
  createdAt: string;
  totals: PayoutTotals;
}

export interface PayoutDetail extends Payout {
  slips: Payslip[];
}
