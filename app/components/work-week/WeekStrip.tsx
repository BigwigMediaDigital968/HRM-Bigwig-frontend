import type { WeekDays } from "@/app/types/workWeek";
import { DAY_NAMES, MON_FIRST, describeDay, describeWeek } from "@/app/utils/workWeek";

const SIZES = {
  sm: "h-5 w-5 text-[10px] rounded-md",
  md: "h-7 w-7 text-xs rounded-lg",
};

// Filled = working, faint = off, striped outline = off on some weeks.
// Each chip also carries a text description, so colour is never the only signal.
const CHIP = {
  WORKING: "bg-[#121415] text-white",
  OFF: "bg-gray-100 text-gray-400",
  SOME_WEEKS_OFF:
    "text-gray-900 ring-1 ring-inset ring-gray-900 bg-[repeating-linear-gradient(135deg,#e5e7eb_0_2px,#fff_2px_5px)]",
};

/** Seven day chips, Monday first. The whole strip reads as its label for screen readers. */
export default function WeekStrip({ days, size = "md" }: { days: WeekDays; size?: "sm" | "md" }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`Work week: ${describeWeek(days)}`}>
      {MON_FIRST.map((d) => {
        const rule = days[d] ?? { type: "OFF" as const };
        return (
          <span
            key={d}
            title={describeDay(d, rule)}
            aria-hidden
            className={`grid shrink-0 place-items-center font-semibold ${SIZES[size]} ${CHIP[rule.type]}`}
          >
            {DAY_NAMES[d][0]}
          </span>
        );
      })}
    </span>
  );
}
