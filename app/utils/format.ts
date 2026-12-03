// Shared formatting for payroll, leave and employee screens.

export const EMPLOYMENT_TYPES = [
  { value: "FULL_TIME", label: "Full-time" },
  { value: "PROBATION", label: "Probation" },
  { value: "INTERN", label: "Intern" },
  { value: "CONTRACT", label: "Contract" },
] as const;

export const employmentTypeLabel = (value?: string | null) =>
  EMPLOYMENT_TYPES.find((t) => t.value === value)?.label ?? "—";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export const formatINR = (amount?: number | null) =>
  amount === null || amount === undefined ? "—" : inr.format(amount);

// Dates from the API are stored as UTC midnight of a calendar day.
// Format in UTC so the day never shifts.
export const formatDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";

// API date -> "YYYY-MM-DD" for <input type="date">
export const toDateInput = (value?: string | null) =>
  value ? new Date(value).toISOString().slice(0, 10) : "";

// Today in India as "YYYY-MM-DD"
export const todayKey = () =>
  new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);

export const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong";

// Leave days: 1, 1.5, 0.5
export const formatDays = (n?: number | null) =>
  n === null || n === undefined ? "—" : `${n} ${n === 1 ? "day" : "days"}`;
