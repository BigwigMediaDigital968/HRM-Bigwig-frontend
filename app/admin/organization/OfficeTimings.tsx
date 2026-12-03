"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Clock, Save } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useApi } from "@/app/Hooks/useApi";
import { errorMessage } from "@/app/utils/format";
import OfficeLocation from "./OfficeLocations";

interface Timings {
  startTime: string;
  endTime: string;
  graceMinutes: number;
  minWorkMinutes: number;
  lateAfter: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

interface Form {
  startTime: string;
  endTime: string;
  graceMinutes: string;
  minHours: string;
  minMins: string;
}

const inputCls =
  "w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white";

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

const formatClock = (mins: number) => {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

const toForm = (t: Timings): Form => ({
  startTime: t.startTime,
  endTime: t.endTime,
  graceMinutes: String(t.graceMinutes),
  minHours: String(Math.floor(t.minWorkMinutes / 60)),
  minMins: String(t.minWorkMinutes % 60),
});

export default function OfficeTimings() {
  const { token } = useAuth();
  const api = useApi();

  const [saved, setSaved] = useState<Timings | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api("/api/attendance/timings");
      setSaved(data.data);
      setForm(toForm(data.data));
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [api]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  if (error) {
    return (
      <div className="py-16 text-center text-sm text-red-600">
        {error}{" "}
        <button onClick={load} className="underline cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  if (!form || !saved) {
    return (
      <div className="py-16 text-center text-sm text-gray-400">
        Loading timings…
      </div>
    );
  }

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const grace = Number(form.graceMinutes) || 0;
  const minWorkMinutes = (Number(form.minHours) || 0) * 60 + (Number(form.minMins) || 0);
  const validTimes = /^\d{2}:\d{2}$/.test(form.startTime) && /^\d{2}:\d{2}$/.test(form.endTime);
  const dayLength = validTimes ? toMinutes(form.endTime) - toMinutes(form.startTime) : 0;

  const problem = !validTimes
    ? "Enter both office times"
    : dayLength <= 0
      ? "Office end time must be after the start time"
      : grace < 0 || grace > 240
        ? "Buffer must be between 0 and 240 minutes"
        : grace >= dayLength
          ? "Buffer must be shorter than the office day"
          : minWorkMinutes < 30 || minWorkMinutes > 16 * 60
            ? "Minimum working time must be between 30 minutes and 16 hours"
            : "";

  const changed =
    form.startTime !== saved.startTime ||
    form.endTime !== saved.endTime ||
    grace !== saved.graceMinutes ||
    minWorkMinutes !== saved.minWorkMinutes;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) return toast.error(problem);
    setSaving(true);
    try {
      const data = await api("/api/attendance/admin/timings", {
        method: "PUT",
        body: JSON.stringify({
          startTime: form.startTime,
          endTime: form.endTime,
          graceMinutes: grace,
          minWorkMinutes,
        }),
      });
      setSaved(data.data);
      setForm(toForm(data.data));
      toast.success("Office timings updated");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <form onSubmit={save}>
      <div className="px-5 pt-5 pb-4 border-b border-gray-100 flex items-center gap-2">
        <Clock className="w-4 h-4 text-blue-600" />
        <div>
          <h2 className="text-base font-semibold text-gray-900">Office Timings</h2>
          <span className="text-xs text-gray-400">Used for late check-in and early checkout</span>
        </div>
      </div>

      <div className="p-5 space-y-5 max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Office start time</label>
            <input type="time" value={form.startTime} onChange={set("startTime")} className={inputCls} required />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Office end time</label>
            <input type="time" value={form.endTime} onChange={set("endTime")} className={inputCls} required />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Late buffer (minutes)</label>
            <input
              type="number"
              min={0}
              max={240}
              value={form.graceMinutes}
              onChange={set("graceMinutes")}
              className={inputCls}
              required
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Check-in after start time + buffer is marked late
            </p>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Minimum working time</label>
            <div className="flex items-center gap-2">
              <input type="number" min={0} max={16} value={form.minHours} onChange={set("minHours")} className={inputCls} />
              <span className="text-xs text-gray-400">h</span>
              <input type="number" min={0} max={59} value={form.minMins} onChange={set("minMins")} className={inputCls} />
              <span className="text-xs text-gray-400">m</span>
            </div>
            <p className="text-[11px] text-gray-400 mt-1">
              Checking out earlier needs a reason and your approval
            </p>
          </div>
        </div>

        {/* plain-language preview */}
        <div className={`rounded-xl p-4 text-sm ${problem ? "bg-red-50 text-red-700" : "bg-blue-50 text-blue-900"}`}>
          {problem || (
            <ul className="space-y-1">
              <li>
                Office hours <strong>{formatClock(toMinutes(form.startTime))} – {formatClock(toMinutes(form.endTime))}</strong>
              </li>
              <li>
                Check-in after <strong>{formatClock(toMinutes(form.startTime) + grace)}</strong> is late
              </li>
              <li>
                Checkout before <strong>{Math.floor(minWorkMinutes / 60)}h {minWorkMinutes % 60}m</strong> of work is an early checkout
              </li>
            </ul>
          )}
        </div>

        <p className="text-xs text-gray-400">
          Changes apply from the next check-in. Days already recorded keep the timings they were recorded with.
          {saved.updatedBy && saved.updatedAt && (
            <> Last changed by {saved.updatedBy} on {new Date(saved.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.</>
          )}
        </p>
      </div>

      <div className="px-5 py-4 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setForm(toForm(saved))}
          disabled={!changed || saving}
          className="px-4 py-2 text-sm rounded-lg text-gray-500 hover:bg-gray-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Reset
        </button>
        <button
          type="submit"
          disabled={!changed || !!problem || saving}
          className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2 rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "Saving…" : "Save timings"}
        </button>
      </div>
    </form>
    <OfficeLocation />
    </>
  );
}
