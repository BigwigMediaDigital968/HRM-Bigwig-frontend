"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { useApi } from "@/app/Hooks/useApi";
import { useInvalidateWorkWeeks, useWorkWeeks } from "@/app/Hooks/useWorkWeeks";
import type { WorkWeek } from "@/app/types/workWeek";
import { formatKey } from "@/app/utils/workWeek";
import WeekStrip from "@/app/components/work-week/WeekStrip";
import WorkWeekEditor from "@/app/components/work-week/WorkWeekEditor";
import AssignWorkWeekDialog from "@/app/components/work-week/AssignWorkWeekDialog";

/**
 * Organization → Work Weeks. Admins define a few named weekly patterns here
 * and assign them to people; attendance and leave follow each person's week.
 */
export default function WorkWeeks() {
  const api = useApi();
  const refresh = useInvalidateWorkWeeks();
  const { data: weeks = [], isPending, error, refetch } = useWorkWeeks();

  // undefined = closed, null = new, WorkWeek = editing
  const [editing, setEditing] = useState<WorkWeek | null | undefined>(undefined);
  const [assigning, setAssigning] = useState<WorkWeek | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const run = async (w: WorkWeek, path: string, method: "POST" | "DELETE", confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusyId(w._id);
    try {
      const res = await api(path, { method });
      await refresh();
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 pb-4 pt-5">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Work Weeks</h2>
          <p className="text-xs text-gray-400">Which days people work. Attendance and leave follow each person&apos;s work week.</p>
        </div>
        <button
          onClick={() => setEditing(null)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          <Plus size={15} /> New work week
        </button>
      </div>

      {isPending ? (
        <div className="space-y-3 p-5" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="h-[92px] animate-pulse rounded-xl bg-gray-100" />
          ))}
        </div>
      ) : error ? (
        <div className="py-16 text-center text-sm text-red-600">
          {error.message}{" "}
          <button onClick={() => refetch()} className="underline">
            Retry
          </button>
        </div>
      ) : (
        <ul className="space-y-3 p-5">
          {weeks.map((w) => {
            const deleteBlock = w.isDefault
              ? "The default work week can't be deleted"
              : w.inUse
                ? "Assigned to people (now or in the past). Move them first."
                : "";
            return (
              <li key={w._id} className="rounded-xl p-4 ring-1 ring-gray-200 transition hover:ring-gray-300">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-900">
                      {w.name}
                      {w.isDefault && (
                        <span
                          className="rounded-md bg-[#121415] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
                          title="Pre-selected for new employees"
                        >
                          Default
                        </span>
                      )}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <WeekStrip days={w.days} />
                      <span className="text-sm text-gray-600">{w.label}</span>
                    </div>
                    {w.nextChange && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
                        <CalendarClock size={13} />
                        Changes to {w.nextChange.label} from {formatKey(w.nextChange.effectiveFrom)}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <Link
                      href={`/admin/employee-management/employees?workWeek=${w._id}`}
                      className="text-sm font-medium text-blue-600 hover:text-blue-700"
                    >
                      {w.employeeCount} {w.employeeCount === 1 ? "person" : "people"}
                    </Link>
                    <p className="text-xs text-gray-400">{w.workingDaysThisMonth} working days this month</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                  <button onClick={() => setEditing(w)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-gray-50">
                    Edit
                  </button>
                  <button onClick={() => setAssigning(w)} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-gray-50">
                    Assign people
                  </button>
                  {!w.isDefault && (
                    <button
                      onClick={() => run(w, `/api/work-weeks/${w._id}/default`, "POST")}
                      disabled={busyId === w._id}
                      title="New employees get this work week unless you choose another"
                      className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
                    >
                      Make default
                    </button>
                  )}
                  <button
                    onClick={() => run(w, `/api/work-weeks/${w._id}`, "DELETE", `Delete "${w.name}"?`)}
                    disabled={!!deleteBlock || busyId === w._id}
                    title={deleteBlock || undefined}
                    className="ml-auto rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing !== undefined && <WorkWeekEditor week={editing} onClose={() => setEditing(undefined)} />}
      {assigning && (
        <AssignWorkWeekDialog workWeekId={assigning._id} onClose={() => setAssigning(null)} />
      )}
    </>
  );
}
