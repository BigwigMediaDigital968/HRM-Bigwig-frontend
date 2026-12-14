import type { Billing, InvoiceKind, Service, Totals } from "./types";

const inrFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const inr = (n?: number | null) => (n === null || n === undefined ? "—" : inrFmt.format(n));

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const fmtDate = (key?: string | null) =>
  key
    ? new Date(`${key.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    : "—";

export const fmtDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—";

export const todayKey = () => new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);

export const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Same rule as the API: clamp to the month's last day
export const addMonths = (key: string, n: number) => {
  const [y, m, d] = key.split("-").map(Number);
  const total = m - 1 + n;
  const ty = y + Math.floor(total / 12);
  const tm = ((total % 12) + 12) % 12;
  const td = Math.min(d, new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate());
  return `${ty}-${String(tm + 1).padStart(2, "0")}-${String(td).padStart(2, "0")}`;
};

// Monthly periods from start to end (inclusive); null when ongoing
export const periodCount = (start: string, end: string | null) => {
  if (!start || !end || end < start) return null;
  let i = 0;
  while (addMonths(start, i) <= end && i < 1200) i++;
  return i;
};

// Periods that ended before today (what "bill past months" would add)
export const endedPeriods = (start: string, end: string | null, today = todayKey()) => {
  let i = 0;
  while (i < 1200) {
    const from = addMonths(start, i);
    if (end && from > end) break;
    const to = addDays(addMonths(start, i + 1), -1);
    if (to >= today) break;
    i++;
  }
  return i;
};

export const totals = (lines: { amount: number }[], taxPercent: number): Totals => {
  const subtotal = round2(lines.reduce((t, l) => t + (Number(l.amount) || 0), 0));
  const taxAmount = round2((subtotal * (taxPercent || 0)) / 100);
  return { subtotal, taxPercent: taxPercent || 0, taxAmount, total: round2(subtotal + taxAmount) };
};

export const billable = (services: Service[], billing: Billing) =>
  services.filter((s) => s.billing === billing && Number(s.amount) > 0);

export const BILLING_LABEL: Record<Billing, string> = { MONTHLY: "Monthly", ONE_TIME: "One-time" };

export const PAYMENT_METHODS = [
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "UPI", label: "UPI" },
  { value: "CASH", label: "Cash" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "CARD", label: "Card" },
  { value: "OTHER", label: "Other" },
];
export const methodLabel = (v: string) => PAYMENT_METHODS.find((m) => m.value === v)?.label ?? v;

export const INDUSTRIES = [
  "Real Estate", "Healthcare", "Education", "E-commerce", "Retail", "FMCG", "Hospitality", "Travel & Tourism",
  "Finance & Insurance", "Automobile", "Fashion & Lifestyle", "Food & Beverage", "IT & Software", "Manufacturing",
  "Legal", "Fitness & Wellness", "Media & Entertainment", "Non-profit", "Construction", "Other",
];

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");

// Indian financial year of today, as on invoice numbers: "26-27"
export const financialYearLabel = (key = todayKey()) => {
  const [y, m] = key.split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${String(start % 100).padStart(2, "0")}-${String((start + 1) % 100).padStart(2, "0")}`;
};

// Same rules as the API
export const effectiveTax = (kind: InvoiceKind | undefined, taxPercent: number) => (kind === "CASH" ? 0 : taxPercent || 0);
export const kindLabel = (kind?: InvoiceKind) => (kind === "CASH" ? "Cash invoice" : "GST invoice");
// GST: FP/039/26-27, cash: BW/2026/001
export const invoiceNumberPreview = (kind: InvoiceKind, prefix: string, n: number, key = todayKey()) => {
  const seq = String(n).padStart(3, "0");
  return kind === "CASH" ? `${prefix || "BW"}/${key.slice(0, 4)}/${seq}` : `${prefix || "FP"}/${seq}/${financialYearLabel(key)}`;
};

// Rupees in words, Indian style: 118000 -> "One Lakh Eighteen Thousand Rupees Only"
export const amountInWords = (amount: number) => {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (n: number) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`);
  const three = (n: number) => [n >= 100 ? `${ones[Math.floor(n / 100)]} Hundred` : "", two(n % 100)].filter(Boolean).join(" ");
  const words = (n: number): string => {
    if (n === 0) return "Zero";
    const parts: string[] = [];
    const crore = Math.floor(n / 1e7);
    if (crore) parts.push(`${words(crore)} Crore`);
    const lakh = Math.floor((n % 1e7) / 1e5);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    const thousand = Math.floor((n % 1e5) / 1000);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    const rest = n % 1000;
    if (rest) parts.push(three(rest));
    return parts.join(" ");
  };
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  return `${words(rupees)} Rupees${paise ? ` and ${two(paise)} Paise` : ""} Only`;
};
