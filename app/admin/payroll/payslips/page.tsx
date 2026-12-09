"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Lock, Printer } from "lucide-react";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { formatDate, formatINR, todayKey } from "@/app/utils/format";
import SlipDrawer from "@/app/components/payroll/SlipDrawer";
import type { Payslip } from "@/app/types/payroll";

const monthTitle = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Every payslip whose period ends in a month, from any payout. */
export default function PayslipsPage() {
  const invalidate = useInvalidate();
  const thisMonth = todayKey().slice(0, 7);
  const [month, setMonth] = useState(() => {
    const [y, m] = thisMonth.split("-").map(Number);
    return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  });
  const [openId, setOpenId] = useState<string | null>(null);

  const slipsQ = useApiQuery<Payslip[]>(`/api/payroll/payslips?month=${month}`);
  const slips = useMemo(() => slipsQ.data ?? [], [slipsQ.data]);
  const issued = slips.filter((s) => s.status === "FINAL");
  const open = slips.find((s) => s._id === openId) ?? null;

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Payslips</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Slips from every payout whose period ends in the month. To make or correct slips, use{" "}
            <Link href="/admin/payroll/payouts" className="text-blue-600 hover:underline">
              Payouts →
            </Link>
          </p>
        </div>
        <div>
          <label className="sr-only" htmlFor="payslip-month">Month</label>
          <input
            id="payslip-month"
            type="month"
            value={month}
            max={thisMonth}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {[
          { label: "Payslips", value: slips.length },
          { label: "Generated", value: issued.length },
          { label: "Net paid (generated)", value: formatINR(issued.reduce((t, s) => t + s.netPay, 0)) },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-white p-4">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="px-5 py-3">Employee</th>
                <th className="px-5 py-3">Period</th>
                <th className="px-5 py-3 text-right">Paid days</th>
                <th className="px-5 py-3 text-right">LOP</th>
                <th className="px-5 py-3 text-right">Gross</th>
                <th className="px-5 py-3 text-right">Net pay</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {slipsQ.isPending ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i}>
                    <td colSpan={8} className="px-5 py-4">
                      <div className="h-5 animate-pulse rounded bg-gray-100" />
                    </td>
                  </tr>
                ))
              ) : slips.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-14 text-center text-gray-400">
                    <FileText className="mx-auto mb-2 h-8 w-8 text-gray-200" />
                    No payslips for {monthTitle(month)}.
                  </td>
                </tr>
              ) : (
                slips.map((s) => (
                  <tr key={s._id} className="hover:bg-gray-50/60">
                    <td className="px-5 py-3">
                      <p className="font-medium text-gray-900">{s.person.name}</p>
                      <p className="text-xs text-gray-500">{s.person.employeeId}</p>
                    </td>
                    <td className="px-5 py-3 text-gray-600">
                      {formatDate(s.payPeriod.from)} – {formatDate(s.payPeriod.to)}
                      {s.payout && (
                        <Link href={`/admin/payroll/payouts/${s.payout}`} className="block text-xs text-blue-600 hover:underline">
                          Payout →
                        </Link>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {days(s.paidDays)}
                      <span className="text-gray-400"> / {s.employedDays}</span>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">{days(s.lopDays)}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{formatINR(s.grossEarnings)}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">{formatINR(s.netPay)}</td>
                    <td className="px-5 py-3">
                      {s.status === "FINAL" ? (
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
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setOpenId(s._id)}
                          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium hover:bg-gray-50"
                        >
                          View
                        </button>
                        <Link
                          href={`/admin/payslip/${s._id}`}
                          target="_blank"
                          aria-label={`Print payslip for ${s.person.name}`}
                          className="rounded-lg border border-gray-200 px-2 py-1.5 text-gray-600 hover:bg-gray-50"
                        >
                          <Printer className="h-4 w-4" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {open && <SlipDrawer slip={open} mode="view" onClose={() => setOpenId(null)} onChanged={() => invalidate("/api/payroll")} />}
    </div>
  );
}
