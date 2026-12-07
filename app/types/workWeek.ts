export type DayType = "WORKING" | "OFF" | "SOME_WEEKS_OFF";

/** One weekday's rule. `offWeeks` (1–5) only for SOME_WEEKS_OFF. */
export interface WorkWeekDay {
  type: DayType;
  offWeeks?: number[];
}

/** 7 rules, index 0 = Sunday … 6 = Saturday (same as the API). */
export type WeekDays = WorkWeekDay[];

/** A work week as listed in Organization → Work Weeks. */
export interface WorkWeek {
  _id: string;
  name: string;
  isDefault: boolean;
  days: WeekDays;
  label: string;
  employeeCount: number;
  inUse: boolean;
  workingDaysThisMonth: number;
  nextChange: { effectiveFrom: string; days: WeekDays; label: string } | null;
}

/** An employee's work week on a date (employee list/detail, /me, /today). */
export interface WorkWeekSummary {
  _id: string;
  name: string;
  label: string;
  days: WeekDays;
  effectiveFrom: string | null;
}

export interface WorkWeekHistoryEntry {
  workWeek: string;
  name: string;
  label: string;
  effectiveFrom: string;
  by: string | null;
}

/** Answer of POST /api/work-weeks/impact */
export interface WorkWeekImpact {
  people: number;
  pastDates: boolean;
  /** People whose working days in that month change, with before/after ranges */
  monthDays: {
    month: string;
    changing: number;
    before: { min: number; max: number } | null;
    after: { min: number; max: number } | null;
  } | null;
  affectedLeaves: {
    leaveId: string;
    employeeId: string;
    fromDate: string;
    toDate: string;
    status: "PENDING" | "APPROVED";
    oldDays: number;
    newDays: number;
  }[];
}
