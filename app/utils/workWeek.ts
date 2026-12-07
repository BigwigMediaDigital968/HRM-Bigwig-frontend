import type { WeekDays, WorkWeekDay } from "../types/workWeek";

// Mirrors the backend rules (utils/workWeek.js). Used only for the live
// preview while editing; every real working-day count comes from the API.

export const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Weekday indexes in display order (Monday first). */
export const MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
export const ORDINALS = ["", "1st", "2nd", "3rd", "4th", "5th"];

const W: WorkWeekDay = { type: "WORKING" };
const O: WorkWeekDay = { type: "OFF" };

export const PRESETS: { key: string; label: string; days: WeekDays }[] = [
  { key: "five", label: "5-day", days: [O, W, W, W, W, W, O] },
  { key: "six", label: "6-day", days: [O, W, W, W, W, W, W] },
  { key: "alt", label: "Alternate Sat", days: [O, W, W, W, W, W, { type: "SOME_WEEKS_OFF", offWeeks: [2, 4] }] },
];

const utc = (key: string) => new Date(`${key}T00:00:00Z`);

export const isWorkingDayByRules = (days: WeekDays, key: string) => {
  const date = utc(key);
  const rule = days[date.getUTCDay()];
  if (!rule || rule.type === "OFF") return false;
  if (rule.type === "WORKING") return true;
  return !(rule.offWeeks ?? []).includes(Math.ceil(date.getUTCDate() / 7));
};

/** Every date key of a month ("2026-12") */
export const monthDates = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: last }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
};

export const countMonth = (days: WeekDays, month: string) =>
  monthDates(month).filter((k) => isWorkingDayByRules(days, k)).length;

const joinWords = (w: string[]) => (w.length <= 1 ? w.join("") : `${w.slice(0, -1).join(", ")} & ${w[w.length - 1]}`);

/** "Mon–Fri", "Mon–Sat · 2nd & 4th Sat off" (same output as the API's `label`) */
export const describeWeek = (days: WeekDays) => {
  const on = MON_FIRST.filter((d) => days[d]?.type !== "OFF");
  if (!on.length) return "No working days";
  const pos = on.map((d) => MON_FIRST.indexOf(d));
  const contiguous = pos.every((p, i) => i === 0 || p === pos[i - 1] + 1);
  let label =
    on.length === 1
      ? DAY_NAMES[on[0]]
      : contiguous && on.length > 2
        ? `${DAY_NAMES[on[0]]}–${DAY_NAMES[on[on.length - 1]]}`
        : on.map((d) => DAY_NAMES[d]).join(", ");
  for (const d of on) {
    const rule = days[d];
    if (rule.type === "SOME_WEEKS_OFF" && rule.offWeeks?.length) {
      label += ` · ${joinWords([...rule.offWeeks].sort((a, b) => a - b).map((w) => ORDINALS[w]))} ${DAY_NAMES[d]} off`;
    }
  }
  return label;
};

/** Accessible description of one day, e.g. "Saturday: off on 2nd and 4th" */
export const describeDay = (index: number, rule?: WorkWeekDay) => {
  if (!rule || rule.type === "OFF") return `${DAY_FULL[index]}: off`;
  if (rule.type === "WORKING") return `${DAY_FULL[index]}: working`;
  const weeks = (rule.offWeeks ?? []).map((w) => ORDINALS[w]);
  return `${DAY_FULL[index]}: off on ${weeks.join(" and ") || "no weeks"}`;
};

/** Same problems the API would reject, so Save can be disabled with a reason */
export const daysProblem = (days: WeekDays) => {
  for (const [i, r] of days.entries()) {
    if (r.type === "SOME_WEEKS_OFF") {
      if (!r.offWeeks?.length) return `Choose which ${DAY_FULL[i]}s are off`;
      if (r.offWeeks.length === 5) return `${DAY_FULL[i]} is off every week: mark it Off`;
    }
  }
  if (!days.some((r) => r.type !== "OFF")) return "Choose at least one working day";
  return "";
};

export const sameDays = (a: WeekDays, b: WeekDays) => JSON.stringify(a) === JSON.stringify(b);

/** "YYYY-MM-DD" of the 1st of next month, the default start for changes */
export const firstOfNextMonth = () => {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-01`;
};

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const formatKey = (key: string) =>
  utc(key).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const formatMonth = (month: string) =>
  utc(`${month}-01`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
