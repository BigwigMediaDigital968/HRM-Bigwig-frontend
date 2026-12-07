// One status per day, decided on the server (see backend utils/calendar.js)
export type DayStatus =
  | "NOT_JOINED"
  | "WEEK_OFF"
  | "HOLIDAY"
  | "LEAVE"
  | "HALF_DAY_LEAVE"
  | "PRESENT"
  | "ABSENT"
  | "UPCOMING";

export interface CalendarDay {
  date: string; // YYYY-MM-DD
  status: DayStatus;
  present: number;
  absent: number;
  paidLeave: number;
  unpaidLeave: number;
  holiday?: string;
  session?: "FIRST" | "SECOND" | null;
  worked?: boolean; // checked in on a week-off, holiday or leave day
  late?: boolean;
  workMode?: "WFO" | "WFH" | null;
}

// Totals; fractional where half-day leave is involved
export interface DayTotals {
  scheduledDays: number; // working days in the whole period
  workingDays: number; // days counted so far: present + leave + absent
  presentDays: number;
  absentDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  leaveDays: number;
  holidays: number;
  weekOffs: number;
  extraDays: number;
  lateDays: number;
  wfhDays: number;
  wfoDays: number;
  attendancePct: number; // paid leave counts as attended
}

export interface MyMonthSummary extends DayTotals {
  month: string;
  totalDays: number;
  totalWorkingDays: number;
  days: CalendarDay[];
}
