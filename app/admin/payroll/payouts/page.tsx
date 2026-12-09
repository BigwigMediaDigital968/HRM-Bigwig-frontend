"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { Calculator, ChevronRight, Lock, Wallet } from "lucide-react";
import { useApi } from "@/app/Hooks/useApi";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { errorMessage, formatDate, formatINR, todayKey } from "@/app/utils/format";
import type { Payout } from "@/app/types/payroll";

const MAX_DAYS = 31;

const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Last month, start to end: the usual payout
const lastMonthRange = () => {
  const [y, m] = todayKey().split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10);
  return { from: first, to: last };
};

const spanDays = (from: string, to: string) =>
  Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400000) + 1;

export default function PayoutsPage() {
  const api = useApi();
  const router = useRouter();
  const invalidate = useInvalidate();
  const yesterday = addDays(todayKey(), -1);
  const [range, setRange] = useState(lastMonthRange);
  const [creating, setCreating] = useState(false);

  const payoutsQ = useApiQuery<Payout[]>("/api/payroll/payouts");
  const payouts = payoutsQ.data ?? [];

  const span = range.from && range.to ? spanDays(range.from, range.to) : 0;
  const rangeError = !range.from || !range.to
    ? "Pick both dates"
    : range.from > range.to
      ? "The start date must be on or before the end date"
      : range.to > yesterday
        ? "The period must be over: end it before today"
        : span > MAX_DAYS
          ? `At most ${MAX_DAYS} days`
          : "";

  const create = async () => {
    setCreating(true);
    try {
      const res = await api("/api/payroll/payouts", { method: "POST", body: JSON.stringify(range) });
      toast.success(res.message);
      await invalidate("/api/payroll");
      router.push(`/admin/payroll/payouts/${res.data._id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6 lg:px-8">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Payouts</h2>
        <p className="mt-0.5 text-sm text-gray-500">
          Pick a period to calculate everyone&apos;s pay from attendance, leave and salary. Review and correct the
          preview, then generate the payout.{" "}
          <Link href="/admin/payroll/salary" className="text-blue-600 hover:underline">
            Salary structures →
          </Link>
        </p>
      </div>

      {/* new payout */}
      <div className="rounded-2xl border bg-white p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <Calculator className="h-4 w-4" /> New payout
        </h3>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="payout-from" className="block text-xs text-gray-500">From</label>
            <input
              id="payout-from"
              type="date"
              value={range.from}
              max={yesterday}
              onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
              className="mt-1 rounded-xl border px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="payout-to" className="block text-xs text-gray-500">To</label>
            <input
              id="payout-to"
              type="date"
              value={range.to}
              min={range.from}
              max={yesterday}
              onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
              className="mt-1 rounded-xl border px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={create}
            disabled={creating || !!rangeError}
            className="flex items-center gap-2 rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Calculator className={`h-4 w-4 ${creating ? "animate-pulse" : ""}`} />
            {creating ? "Calculating…" : "Calculate payout"}
          </button>
          <p className={`pb-2 text-xs ${rangeError ? "text-red-600" : "text-gray-500"}`}>
            {rangeError || `${span} day${span === 1 ? "" : "s"}`}
          </p>
        </div>
      </div>

      {/* history */}
      <div className="overflow-hidden rounded-2xl border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
            <tr>
              <th className="px-5 py-3">Period</th>
              <th className="px-5 py-3 text-right">Employees</th>
              <th className="px-5 py-3 text-right">Gross</th>
              <th className="px-5 py-3 text-right">Deductions</th>
              <th className="px-5 py-3 text-right">Net payable</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {payoutsQ.isPending ? (
              [...Array(3)].map((_, i) => (
                <tr key={i}>
                  <td colSpan={7} className="px-5 py-4">
                    <div className="h-5 animate-pulse rounded bg-gray-100" />
                  </td>
                </tr>
              ))
            ) : payouts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center text-gray-400">
                  <Wallet className="mx-auto mb-2 h-8 w-8 text-gray-200" />
                  No payouts yet. Calculate one above.
                </td>
              </tr>
            ) : (
              payouts.map((p) => (
                <tr
                  key={p._id}
                  onClick={() => router.push(`/admin/payroll/payouts/${p._id}`)}
                  className="cursor-pointer hover:bg-gray-50/60"
                >
                  <td className="px-5 py-3">
                    <p className="font-medium text-gray-900">
                      {formatDate(p.from)} – {formatDate(p.to)}
                    </p>
                    <p className="text-xs text-gray-500">
                      {p.status === "FINAL" ? `Pay date ${formatDate(p.payDate)}` : `Created by ${p.createdBy}`}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">{p.totals.employees}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{formatINR(p.totals.grossEarnings)}</td>
                  <td className="px-5 py-3 text-right tabular-nums text-gray-600">{formatINR(p.totals.totalDeductions)}</td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(p.totals.netPay)}</td>
                  <td className="px-5 py-3">
                    {p.status === "FINAL" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <Lock className="h-3 w-3" /> Generated
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                        Draft
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/admin/payroll/payouts/${p._id}`}
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Open payout ${p.from} to ${p.to}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900"
                    >
                      Open <ChevronRight className="h-4 w-4" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
