"use client";

import { useApiQuery } from "@/app/Hooks/useApiQuery";
import type { WorkWeekSummary } from "@/app/types/workWeek";
import { formatKey } from "@/app/utils/workWeek";
import WeekStrip from "./WeekStrip";

/** The signed-in employee's work week, so their attendance numbers make sense. */
export default function MyWorkWeekCard() {
  const { data, isPending } = useApiQuery<WorkWeekSummary>("/api/work-weeks/me", { staleTime: 5 * 60_000 });

  return (
    <div className="card bg-gray-50 border-none">
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">My Work Week</h3>
      {isPending ? (
        <div className="h-14 animate-pulse rounded-lg bg-gray-100" aria-busy="true" />
      ) : data ? (
        <div className="space-y-2">
          <WeekStrip days={data.days} />
          <p className="text-sm font-medium text-gray-900">{data.label}</p>
          <p className="text-xs text-gray-500">
            {data.name}
            {data.effectiveFrom && ` · since ${formatKey(data.effectiveFrom)}`}
          </p>
        </div>
      ) : (
        <p className="text-sm text-gray-500">Not available right now.</p>
      )}
    </div>
  );
}
