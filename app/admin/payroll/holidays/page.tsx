"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Trash2 } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useApi } from "@/app/Hooks/useApi";
import { errorMessage, todayKey } from "@/app/utils/format";

interface Holiday {
  _id: string;
  date: string; // YYYY-MM-DD
  name: string;
}

const inputCls =
  "w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white";

const formatKey = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export default function HolidaysPage() {
  const { token } = useAuth();
  const api = useApi();

  const currentYear = Number(todayKey().slice(0, 4));
  const [year, setYear] = useState(currentYear);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [date, setDate] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchHolidays = useCallback(async () => {
    try {
      const data = await api(`/api/holidays?year=${year}`);
      setHolidays(data.data ?? []);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [api, year]);

  useEffect(() => {
    if (token) fetchHolidays();
  }, [token, fetchHolidays]);

  const addHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api("/api/holidays", { method: "POST", body: JSON.stringify({ date, name }) });
      toast.success("Holiday added");
      setDate("");
      setName("");
      const addedYear = Number(date.slice(0, 4));
      if (addedYear !== year) { setLoading(true); setYear(addedYear); }
      else fetchHolidays();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteHoliday = async (h: Holiday) => {
    if (!window.confirm(`Delete "${h.name}" on ${formatKey(h.date)}?`)) return;
    setDeletingId(h._id);
    try {
      await api(`/api/holidays/${h._id}`, { method: "DELETE" });
      toast.success("Holiday deleted");
      fetchHolidays();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const today = todayKey();

  return (
    <div className="p-3 sm:p-4 md:p-6 mt-5 md:mt-8 space-y-6 max-w-4xl">
      <form onSubmit={addHoliday} className="bg-white rounded-2xl border shadow-sm p-5 sm:p-6">
        <h3 className="font-semibold text-gray-900 mb-1">Add Holiday</h3>
        <p className="text-sm text-gray-500 mb-4">
          Holidays are skipped when counting leave days. Sundays are already week-offs.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-3 items-end">
          <div>
            <label htmlFor="holiday-date" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Date</label>
            <input id="holiday-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} mt-1.5`} />
          </div>
          <div>
            <label htmlFor="holiday-name" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Name</label>
            <input
              id="holiday-name"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Diwali"
              className={`${inputCls} mt-1.5`}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-[38px] px-5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Adding…" : "Add"}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border shadow-sm">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b">
          <h3 className="font-semibold text-gray-900">Holidays in {year}</h3>
          <div className="flex items-center gap-1">
            <button onClick={() => { setLoading(true); setYear((y) => y - 1); }} className="px-3 py-1.5 text-sm rounded-lg border hover:bg-gray-50" aria-label="Previous year">‹</button>
            <span className="px-2 text-sm font-medium tabular-nums">{year}</span>
            <button onClick={() => { setLoading(true); setYear((y) => y + 1); }} className="px-3 py-1.5 text-sm rounded-lg border hover:bg-gray-50" aria-label="Next year">›</button>
          </div>
        </div>

        {loading ? (
          <p className="px-6 py-10 text-center text-sm text-gray-500">Loading holidays…</p>
        ) : error ? (
          <div className="px-6 py-10 text-center text-sm">
            <p className="text-red-600">{error}</p>
            <button onClick={() => { setLoading(true); fetchHolidays(); }} className="mt-2 text-blue-600 hover:underline">Try again</button>
          </div>
        ) : holidays.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-gray-500">No holidays added for {year}.</p>
        ) : (
          <ul className="divide-y">
            {holidays.map((h) => (
              <li key={h._id} className={`flex items-center justify-between gap-4 px-5 sm:px-6 py-3 ${h.date < today ? "text-gray-400" : ""}`}>
                <div className="min-w-0">
                  <p className={`font-medium truncate ${h.date < today ? "" : "text-gray-900"}`}>{h.name}</p>
                  <p className="text-sm">{formatKey(h.date)}</p>
                </div>
                <button
                  onClick={() => deleteHoliday(h)}
                  disabled={deletingId === h._id}
                  className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 disabled:opacity-50"
                  aria-label={`Delete ${h.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
