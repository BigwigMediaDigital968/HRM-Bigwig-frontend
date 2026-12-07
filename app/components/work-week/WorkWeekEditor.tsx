"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";
import { useApi } from "@/app/Hooks/useApi";
import { useInvalidateWorkWeeks, useWorkWeekImpact } from "@/app/Hooks/useWorkWeeks";
import type { DayType, WeekDays, WorkWeek } from "@/app/types/workWeek";
import {
  DAY_FULL,
  DAY_NAMES,
  MON_FIRST,
  ORDINALS,
  PRESETS,
  countMonth,
  daysProblem,
  describeWeek,
  firstOfNextMonth,
  formatMonth,
  isWorkingDayByRules,
  monthDates,
  sameDays,
} from "@/app/utils/workWeek";
import WeekStrip from "./WeekStrip";
import ImpactNote from "./ImpactNote";

const DAY_TYPES: { type: DayType; label: string }[] = [
  { type: "WORKING", label: "Working" },
  { type: "OFF", label: "Off" },
  { type: "SOME_WEEKS_OFF", label: "Some weeks off" },
];

const inputCls =
  "w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white";

/**
 * Create or edit a work week in a side drawer.
 * `week` null = create. Editing the days of a week in use asks for the date
 * the change applies from and previews what it does before saving.
 */
export default function WorkWeekEditor({ week, onClose }: { week: WorkWeek | null; onClose: () => void }) {
  const api = useApi();
  const refresh = useInvalidateWorkWeeks();

  const [name, setName] = useState(week?.name ?? "");
  const [days, setDays] = useState<WeekDays>(week?.days ?? PRESETS[0].days);
  const [effectiveFrom, setEffectiveFrom] = useState(firstOfNextMonth());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const daysChanged = !week || !sameDays(days, week.days);
  const needsDate = !!week?.inUse && daysChanged;
  const problem = !name.trim() ? "Enter a name" : daysProblem(days);

  const impact = useWorkWeekImpact(
    needsDate && !problem && effectiveFrom ? { workWeekId: week!._id, days, effectiveFrom } : null,
  );

  // Preview the month the change starts in (or this month for a new week)
  const previewMonth = (needsDate ? effectiveFrom : firstOfNextMonth()).slice(0, 7);
  const count = countMonth(days, previewMonth);
  const was = week && daysChanged ? countMonth(week.days, previewMonth) : null;

  const setDay = (index: number, type: DayType) =>
    setDays((prev) =>
      prev.map((r, i) => (i !== index ? r : type === "SOME_WEEKS_OFF" ? { type, offWeeks: r.offWeeks ?? [2, 4] } : { type })),
    );

  const toggleWeek = (index: number, w: number) =>
    setDays((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const set = new Set(r.offWeeks ?? []);
        if (set.has(w)) set.delete(w);
        else set.add(w);
        return { type: "SOME_WEEKS_OFF", offWeeks: [...set].sort() };
      }),
    );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) return toast.error(problem);
    setSaving(true);
    try {
      const body = JSON.stringify({
        name: name.trim(),
        ...(daysChanged ? { days } : {}),
        ...(needsDate ? { effectiveFrom } : {}),
      });
      if (week) await api(`/api/work-weeks/${week._id}`, { method: "PUT", body });
      else await api("/api/work-weeks", { method: "POST", body });
      await refresh();
      toast.success(week ? "Work week saved" : "Work week created");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="ww-editor-title"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between border-b px-5 py-4 sm:px-6">
          <div>
            <h3 id="ww-editor-title" className="font-semibold text-gray-900">
              {week ? "Edit work week" : "New work week"}
            </h3>
            <p className="text-xs text-gray-500">{describeWeek(days)}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-gray-400 hover:text-gray-700">
            <X size={20} />
          </button>
        </header>

        <form onSubmit={save} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
            {/* name */}
            <div>
              <label htmlFor="ww-name" className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Name
              </label>
              <input
                id="ww-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Tech 5-day"
                maxLength={60}
                className={`${inputCls} mt-1.5`}
                autoFocus={!week}
              />
            </div>

            {/* days */}
            <fieldset>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-xs font-semibold uppercase tracking-wide text-gray-500">Working days</legend>
                <div className="flex gap-1.5" aria-label="Quick presets">
                  {PRESETS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setDays(p.days)}
                      aria-pressed={sameDays(days, p.days)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        sameDays(days, p.days) ? "bg-[#121415] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 divide-y divide-gray-100 rounded-xl ring-1 ring-gray-200">
                {MON_FIRST.map((d) => {
                  const rule = days[d];
                  return (
                    <div key={d} className="px-3 py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="w-10 text-sm font-medium text-gray-900">{DAY_NAMES[d]}</span>
                        <div role="radiogroup" aria-label={DAY_FULL[d]} className="flex rounded-lg bg-gray-100 p-0.5">
                          {DAY_TYPES.map((t) => (
                            <button
                              key={t.type}
                              type="button"
                              role="radio"
                              aria-checked={rule.type === t.type}
                              onClick={() => setDay(d, t.type)}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                                rule.type === t.type ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {rule.type === "SOME_WEEKS_OFF" && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-[52px]">
                          <span className="text-xs text-gray-500">Off on:</span>
                          {[1, 2, 3, 4, 5].map((w) => {
                            const on = rule.offWeeks?.includes(w) ?? false;
                            return (
                              <button
                                key={w}
                                type="button"
                                aria-pressed={on}
                                aria-label={`${ORDINALS[w]} ${DAY_FULL[d]} off`}
                                onClick={() => toggleWeek(d, w)}
                                className={`rounded-md px-2 py-0.5 text-xs font-medium ring-1 transition ${
                                  on ? "bg-[#121415] text-white ring-[#121415]" : "bg-white text-gray-600 ring-gray-200 hover:ring-gray-400"
                                }`}
                              >
                                {ORDINALS[w]}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>

            {/* applies from (only when changing the days of a week people use) */}
            {needsDate && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="ww-from" className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Applies from
                  </label>
                  <input
                    id="ww-from"
                    type="date"
                    required
                    value={effectiveFrom}
                    onChange={(e) => setEffectiveFrom(e.target.value)}
                    className={`${inputCls} mt-1.5 max-w-[200px]`}
                  />
                </div>
                <ImpactNote impact={impact.data} loading={impact.isFetching} effectiveFrom={effectiveFrom} />
              </div>
            )}

            {/* preview */}
            <section aria-label="Preview">
              <div className="flex items-baseline justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Preview · {formatMonth(previewMonth)}</p>
                <p className="text-sm text-gray-700">
                  <strong className="tabular-nums">{count}</strong> working days
                  {was !== null && was !== count && <span className="text-gray-400"> (was {was})</span>}
                </p>
              </div>
              <MiniMonth days={days} month={previewMonth} />
              <p className="mt-1.5 text-xs text-gray-400">Before holidays. Holidays are skipped on top of this.</p>
            </section>
          </div>

          <footer className="flex items-center justify-between gap-3 border-t px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <WeekStrip days={days} size="sm" />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50">
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !!problem}
                title={problem || undefined}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving…" : week ? "Save" : "Create"}
              </button>
            </div>
          </footer>
        </form>
      </aside>
    </div>
  );
}

/** Small month calendar: working days dark, off days faint. */
function MiniMonth({ days, month }: { days: WeekDays; month: string }) {
  const dates = monthDates(month);
  // Monday-first offset of the 1st
  const lead = (new Date(`${dates[0]}T00:00:00Z`).getUTCDay() + 6) % 7;
  return (
    <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px]" aria-hidden>
      {MON_FIRST.map((d) => (
        <span key={d} className="pb-0.5 font-medium text-gray-400">
          {DAY_NAMES[d][0]}
        </span>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <span key={`lead-${i}`} />
      ))}
      {dates.map((k) => {
        const on = isWorkingDayByRules(days, k);
        return (
          <span
            key={k}
            className={`rounded-md py-1 tabular-nums ${on ? "bg-[#121415] text-white" : "bg-gray-50 text-gray-300"}`}
          >
            {Number(k.slice(8))}
          </span>
        );
      })}
    </div>
  );
}
