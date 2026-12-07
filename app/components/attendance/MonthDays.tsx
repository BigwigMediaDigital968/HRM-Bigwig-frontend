"use client";

import type { CalendarDay, DayStatus } from "@/app/types/attendance";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

// Leave colours are set as values: the theme mutes light violets to grey
const PAID = "#8b5cf6";
const UNPAID = "#ddd6fe";

const STYLE: Record<DayStatus, string> = {
  PRESENT: "bg-emerald-500 text-white",
  ABSENT: "bg-red-100 text-red-700",
  LEAVE: "bg-[#8b5cf6] text-white",
  // Half violet, half the rest of the day (set below)
  HALF_DAY_LEAVE: "text-[#2e1065] ring-1 ring-inset ring-[#ddd6fe]",
  HOLIDAY: "bg-amber-100 text-amber-800",
  WEEK_OFF: "bg-gray-50 text-gray-300",
  UPCOMING: "border border-gray-200 text-gray-500",
  NOT_JOINED: "text-gray-200",
};

const LEGEND: { status: DayStatus; label: string }[] = [
  { status: "PRESENT", label: "Present" },
  { status: "LEAVE", label: "Paid leave" },
  { status: "ABSENT", label: "Absent" },
  { status: "HOLIDAY", label: "Holiday" },
  { status: "WEEK_OFF", label: "Week-off" },
];

const fmt = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

// What a day was, in words (tooltip and screen readers)
export function describeDay(d: CalendarDay) {
  const unpaid = d.unpaidLeave > 0 ? (d.paidLeave > 0 ? " (part unpaid)" : " (unpaid)") : "";
  switch (d.status) {
    case "PRESENT":
      return `Present${d.workMode ? ` · ${d.workMode}` : ""}${d.late ? " · late" : ""}`;
    case "ABSENT":
      return "Absent";
    case "LEAVE":
      return `On leave${unpaid}${d.worked ? " · also checked in" : ""}`;
    case "HALF_DAY_LEAVE":
      return `Half-day leave, ${d.session === "SECOND" ? "second" : "first"} half${unpaid} · ${
        d.present ? "worked the other half" : d.absent ? "absent the other half" : "other half to work"
      }`;
    case "HOLIDAY":
      return `Holiday: ${d.holiday}${d.worked ? " · worked" : ""}`;
    case "WEEK_OFF":
      return `Week-off${d.worked ? " · worked" : ""}`;
    case "UPCOMING":
      return "Upcoming";
    default:
      return "Before joining";
  }
}

const halfStyle = (d: CalendarDay) => {
  // The leave half is violet; the other half shows what happened
  const other = d.present ? "#10b981" : d.absent ? "#fee2e2" : "#ffffff";
  const leave = d.paidLeave > 0 ? PAID : UNPAID;
  const [a, b] = d.session === "SECOND" ? [other, leave] : [leave, other];
  return { background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` };
};

/** Month grid, Monday first, one colour per day. */
export default function MonthDays({ days }: { days: CalendarDay[] }) {
  if (!days.length) return null;
  const lead = (new Date(`${days[0].date}T00:00:00Z`).getUTCDay() + 6) % 7;

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="pb-1 font-medium text-gray-400">
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {days.map((d) => {
          const label = `${fmt(d.date)}: ${describeDay(d)}`;
          return (
            <span
              key={d.date}
              title={label}
              aria-label={label}
              role="img"
              style={d.status === "HALF_DAY_LEAVE" ? halfStyle(d) : undefined}
              className={`relative rounded-lg py-1.5 tabular-nums font-medium ${
                // Fully unpaid leave is a lighter violet
                d.status === "LEAVE" && d.paidLeave === 0 ? "bg-[#ddd6fe] text-[#4c1d95]" : STYLE[d.status]
              }`}
            >
              {Number(d.date.slice(8))}
              {d.worked && (
                <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-1 ring-white" />
              )}
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-gray-500">
        {LEGEND.map(({ status, label }) => (
          <span key={status} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${STYLE[status]}`} />
            {label}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: UNPAID }} />
          Unpaid leave
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: `linear-gradient(135deg,${PAID} 50%,#10b981 50%)` }} />
          Half-day leave
        </span>
      </div>
    </div>
  );
}

/** The days worth a second look: leave, holidays, absences, work on a day off. */
export function NotableDays({ days }: { days: CalendarDay[] }) {
  const notable = days.filter(
    (d) => ["LEAVE", "HALF_DAY_LEAVE", "HOLIDAY", "ABSENT"].includes(d.status) || d.worked,
  );
  if (!notable.length) {
    return <p className="text-sm text-gray-400">Nothing to note this month.</p>;
  }
  return (
    <ul className="divide-y divide-gray-100 text-sm">
      {notable.map((d) => (
        <li key={d.date} className="flex items-baseline gap-3 py-2">
          <span className="w-24 shrink-0 tabular-nums text-gray-500">{fmt(d.date)}</span>
          <span className="text-gray-800">{describeDay(d)}</span>
        </li>
      ))}
    </ul>
  );
}
