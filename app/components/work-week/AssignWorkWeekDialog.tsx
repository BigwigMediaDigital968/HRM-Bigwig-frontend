"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "react-toastify";
import { useApi } from "@/app/Hooks/useApi";
import { useApiQuery } from "@/app/Hooks/useApiQuery";
import { useInvalidateWorkWeeks, useWorkWeekImpact, useWorkWeeks } from "@/app/Hooks/useWorkWeeks";
import type { WorkWeekSummary } from "@/app/types/workWeek";
import { firstOfNextMonth, formatKey, todayKey } from "@/app/utils/workWeek";
import WeekStrip from "./WeekStrip";
import ImpactNote from "./ImpactNote";

interface PersonRow {
  employeeId: string;
  email: string;
  role: string;
  isActive: boolean;
  employeeDetails?: { name?: string } | null;
  workWeek?: WorkWeekSummary;
}

/**
 * Give people a work week from a date.
 *  - from the directory: `employeeIds` fixed, pick the work week
 *  - from a work-week card: `workWeekId` fixed, pick the people
 */
export default function AssignWorkWeekDialog({
  employeeIds: fixedPeople,
  workWeekId: fixedWeek,
  title,
  onClose,
  onDone,
}: {
  employeeIds?: string[];
  workWeekId?: string;
  title?: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const api = useApi();
  const refresh = useInvalidateWorkWeeks();
  const { data: weeks = [] } = useWorkWeeks();

  const [weekId, setWeekId] = useState(fixedWeek ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [effectiveFrom, setEffectiveFrom] = useState(firstOfNextMonth());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const people = fixedPeople ?? picked;
  const week = weeks.find((w) => w._id === weekId);
  const ready = !!weekId && people.length > 0 && !!effectiveFrom;

  const impact = useWorkWeekImpact(ready ? { workWeekId: weekId, employeeIds: people, effectiveFrom } : null);

  const save = async () => {
    if (!ready) return;
    setSaving(true);
    try {
      const res = await api(`/api/work-weeks/${weekId}/assign`, {
        method: "POST",
        body: JSON.stringify({ employeeIds: people, effectiveFrom }),
      });
      await refresh();
      toast.success(res.message);
      onDone?.();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not assign");
    } finally {
      setSaving(false);
    }
  };

  const quickDates = [
    { label: "1st of next month", value: firstOfNextMonth() },
    { label: "Today", value: todayKey() },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 px-4 py-10"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ww-assign-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b px-6 py-4">
          <div>
            <h3 id="ww-assign-title" className="font-semibold text-gray-900">
              {fixedWeek ? `Assign ${week?.name ?? "work week"}` : "Change work week"}
            </h3>
            <p className="mt-0.5 text-xs text-gray-500">
              {title ?? (fixedPeople ? `${fixedPeople.length} selected` : "Choose who moves to this work week")}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-gray-400 hover:text-gray-700">
            <X size={20} />
          </button>
        </header>

        <div className="space-y-5 px-6 py-5">
          {fixedWeek ? (
            <PeoplePicker weekId={fixedWeek} picked={picked} onChange={setPicked} />
          ) : (
            <fieldset>
              <legend className="text-xs font-semibold uppercase tracking-wide text-gray-500">Work week</legend>
              <div role="radiogroup" className="mt-2 space-y-2">
                {weeks.map((w) => (
                  <button
                    key={w._id}
                    type="button"
                    role="radio"
                    aria-checked={weekId === w._id}
                    onClick={() => setWeekId(w._id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-left ring-1 transition ${
                      weekId === w._id ? "bg-blue-50/50 ring-2 ring-blue-500" : "ring-gray-200 hover:ring-gray-300"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-gray-900">
                        {w.name}
                        {w.isDefault && <span className="ml-2 text-[11px] font-semibold uppercase text-gray-400">Default</span>}
                      </span>
                      <span className="block truncate text-xs text-gray-500">{w.label}</span>
                    </span>
                    <WeekStrip days={w.days} size="sm" />
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <div>
            <label htmlFor="ww-assign-from" className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Applies from
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                id="ww-assign-from"
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {quickDates.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => setEffectiveFrom(q.value)}
                  aria-pressed={effectiveFrom === q.value}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    effectiveFrom === q.value ? "bg-[#121415] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {ready && <ImpactNote impact={impact.data} loading={impact.isFetching} effectiveFrom={effectiveFrom} />}
        </div>

        <footer className="flex justify-end gap-2 border-t px-6 py-4">
          <button onClick={onClose} className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50">
            Cancel
          </button>
          <button
            onClick={save}
            disabled={!ready || saving}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : `Apply from ${effectiveFrom ? formatKey(effectiveFrom) : "…"}`}
          </button>
        </footer>
      </div>
    </div>
  );
}

/** Searchable checklist of active employees, showing each one's current work week. */
function PeoplePicker({
  weekId,
  picked,
  onChange,
}: {
  weekId: string;
  picked: string[];
  onChange: (ids: string[]) => void;
}) {
  const { data = [], isPending } = useApiQuery<PersonRow[]>("/api/admin/employees");
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return data
      .filter((e) => e.isActive && e.role !== "ADMIN")
      .filter(
        (e) =>
          !query ||
          [e.employeeId, e.email, e.employeeDetails?.name].some((v) => v?.toLowerCase().includes(query)),
      );
  }, [data, q]);

  const toggle = (id: string) => onChange(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
  const movable = rows.filter((r) => r.workWeek?._id !== weekId).map((r) => r.employeeId);

  return (
    <fieldset>
      <div className="flex items-center justify-between">
        <legend className="text-xs font-semibold uppercase tracking-wide text-gray-500">People</legend>
        {movable.length > 0 && (
          <button
            type="button"
            onClick={() => onChange(picked.length === movable.length ? [] : movable)}
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            {picked.length === movable.length ? "Clear" : "Select everyone not on it"}
          </button>
        )}
      </div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search name, ID or email"
        aria-label="Search employees"
        className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <ul className="mt-2 max-h-64 divide-y divide-gray-50 overflow-y-auto rounded-xl ring-1 ring-gray-200">
        {isPending ? (
          <li className="px-3 py-6 text-center text-sm text-gray-400">Loading people…</li>
        ) : rows.length === 0 ? (
          <li className="px-3 py-6 text-center text-sm text-gray-400">No one matches.</li>
        ) : (
          rows.map((e) => {
            const already = e.workWeek?._id === weekId;
            const on = picked.includes(e.employeeId);
            return (
              <li key={e.employeeId}>
                <button
                  type="button"
                  disabled={already}
                  onClick={() => toggle(e.employeeId)}
                  aria-pressed={on}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-gray-50 disabled:cursor-default disabled:opacity-60 disabled:hover:bg-transparent"
                >
                  <span
                    className={`grid h-4 w-4 shrink-0 place-items-center rounded ring-1 ${on ? "bg-blue-600 text-white ring-blue-600" : "ring-gray-300"}`}
                    aria-hidden
                  >
                    {on && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-gray-900">
                      {e.employeeDetails?.name || e.email}
                    </span>
                    <span className="block truncate text-xs text-gray-500">
                      {e.employeeId} · {already ? "Already on this work week" : e.workWeek?.name ?? "—"}
                    </span>
                  </span>
                  {e.workWeek && <WeekStrip days={e.workWeek.days} size="sm" />}
                </button>
              </li>
            );
          })
        )}
      </ul>
      <p className="mt-1.5 text-xs text-gray-500">{picked.length} selected</p>
    </fieldset>
  );
}
