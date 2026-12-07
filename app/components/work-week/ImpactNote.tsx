import { AlertTriangle, Info, Loader2 } from "lucide-react";
import type { WorkWeekImpact } from "@/app/types/workWeek";
import { formatKey, formatMonth } from "@/app/utils/workWeek";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const range = (r: { min: number; max: number }) => (r.min === r.max ? `${r.min}` : `${r.min}–${r.max}`);

/** Plain-language consequences of a work-week change, shown before saving. */
export default function ImpactNote({
  impact,
  loading,
  effectiveFrom,
}: {
  impact?: WorkWeekImpact;
  loading: boolean;
  effectiveFrom: string;
}) {
  if (!impact) {
    return loading ? (
      <p className="flex items-center gap-2 text-xs text-gray-500">
        <Loader2 size={13} className="animate-spin" /> Checking what changes…
      </p>
    ) : null;
  }

  const { people, monthDays, affectedLeaves, pastDates } = impact;
  const warn = pastDates || affectedLeaves.length > 0;

  return (
    <div
      className={`rounded-xl p-3.5 text-sm ${warn ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200" : "bg-gray-50 text-gray-700 ring-1 ring-gray-200"}`}
      aria-live="polite"
    >
      <p className="flex items-start gap-2 font-medium">
        {warn ? <AlertTriangle size={15} className="mt-0.5 shrink-0" /> : <Info size={15} className="mt-0.5 shrink-0" />}
        <span>
          {plural(people, "person", "people")} · from {formatKey(effectiveFrom)}
          {loading && <Loader2 size={13} className="ml-2 inline animate-spin" />}
        </span>
      </p>
      <ul className="mt-1.5 space-y-1 pl-6 text-[13px]">
        {monthDays && monthDays.changing > 0 && monthDays.before && monthDays.after && (
          <li>
            {monthDays.changing < people && `${monthDays.changing} of ${people}: `}
            {formatMonth(monthDays.month)} has <strong>{range(monthDays.after)}</strong> working days (was {range(monthDays.before)})
          </li>
        )}
        {monthDays && monthDays.changing === 0 && <li>Working days in {formatMonth(monthDays.month)} stay the same</li>}
        {pastDates && <li>The date is in the past: attendance from that date will be recounted.</li>}
        <li>Earlier dates keep the current pattern.</li>
        {affectedLeaves.length > 0 && (
          <li>
            {plural(affectedLeaves.length, "leave")} will be recounted:
            <ul className="mt-1 space-y-0.5">
              {affectedLeaves.slice(0, 5).map((l) => (
                <li key={l.leaveId} className="tabular-nums">
                  {l.employeeId} · {formatKey(l.fromDate)}
                  {l.toDate !== l.fromDate && ` – ${formatKey(l.toDate)}`} · {l.oldDays} → {l.newDays} days
                  {l.status === "APPROVED" && " (balance adjusted)"}
                </li>
              ))}
              {affectedLeaves.length > 5 && <li>+ {affectedLeaves.length - 5} more</li>}
            </ul>
          </li>
        )}
      </ul>
    </div>
  );
}
