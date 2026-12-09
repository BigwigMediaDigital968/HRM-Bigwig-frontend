"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ArrowLeft, ChevronDown, FileText, Lock, Pencil, RefreshCw, Trash2, Undo2 } from "lucide-react";
import { useApi } from "@/app/Hooks/useApi";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { errorMessage, formatDate, formatINR, todayKey } from "@/app/utils/format";
import SlipDrawer from "@/app/components/payroll/SlipDrawer";
import type { PayoutDetail } from "@/app/types/payroll";

const days = (n?: number) => (n === undefined ? "—" : Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function PayoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const api = useApi();
  const router = useRouter();
  const invalidate = useInvalidate();
  const queryClient = useQueryClient();
  const path = `/api/payroll/payouts/${id}`;
  const { data: payout, isPending, error } = useApiQuery<PayoutDetail>(path);
  const [opened, setOpened] = useState<{ id: string; mode: "edit" | "view" } | null>(null);
  const [payDate, setPayDate] = useState(todayKey());
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = () => invalidate("/api/payroll");

  const run = async (name: string, fn: () => Promise<{ message: string }>, after?: () => void) => {
    setBusy(name);
    try {
      const res = await fn();
      toast.success(res.message);
      await refresh();
      after?.();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  if (isPending)
    return (
      <div className="px-4 pb-8 pt-2 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-2xl bg-gray-100" />
      </div>
    );
  if (error || !payout)
    return <p className="px-4 pt-2 text-sm text-red-600 sm:px-6 lg:px-8">{error?.message || "Payout not found"}</p>;

  const draft = payout.status === "DRAFT";
  const open = payout.slips.find((s) => s._id === opened?.id) ?? null;
  const t = payout.totals;

  return (
    <div className="space-y-6 px-4 pb-8 pt-2 sm:px-6 lg:px-8">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/admin/payroll/payouts" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-900">
            <ArrowLeft className="h-3.5 w-3.5" /> All payouts
          </Link>
          <h2 className="mt-1 flex items-center gap-3 text-lg font-semibold text-gray-900">
            Payout {formatDate(payout.from)} – {formatDate(payout.to)}
            {draft ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                Draft preview
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <Lock className="h-3 w-3" /> Generated · pay date {formatDate(payout.payDate)}
              </span>
            )}
          </h2>
          <p className="mt-0.5 text-sm text-gray-500">
            {draft
              ? "Check each employee, use Edit to correct their pay (the slip updates), then generate the payout."
              : "This payout is locked. Reopen it to make corrections."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {draft ? (
            <>
              <button
                onClick={() => run("refresh", () => api(`${path}/refresh`, { method: "POST" }))}
                disabled={!!busy}
                className="flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${busy === "refresh" ? "animate-spin" : ""}`} /> Recalculate
              </button>
              <button
                onClick={async () => {
                  if (!window.confirm("Delete this draft payout and all its slips?")) return;
                  setBusy("delete");
                  try {
                    const res = await api(path, { method: "DELETE" });
                    toast.success(res.message);
                    // Leave first, so the deleted payout isn't fetched again
                    router.replace("/admin/payroll/payouts");
                    queryClient.invalidateQueries({ queryKey: ["/api/payroll/payouts"], exact: true });
                  } catch (err) {
                    toast.error(errorMessage(err));
                    setBusy(null);
                  }
                }}
                disabled={!!busy}
                className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" /> Delete draft
              </button>
            </>
          ) : (
            <button
              onClick={() =>
                window.confirm("Reopen this payout as a draft? Its payslips go back to draft until you generate it again.") &&
                run("reopen", () => api(`${path}/reopen`, { method: "POST" }))
              }
              disabled={!!busy}
              className="flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              <Undo2 className="h-4 w-4" /> Reopen to correct
            </button>
          )}
        </div>
      </div>

      {/* totals */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {[
          { label: "Employees", value: t.employees },
          { label: "Gross earnings", value: formatINR(t.grossEarnings) },
          { label: "Deductions", value: formatINR(t.totalDeductions) },
          { label: "Reimbursements", value: formatINR(t.totalReimbursements) },
          { label: "Net payable", value: formatINR(t.netPay) },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-white p-4">
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-gray-900">{s.value}</p>
          </div>
        ))}
      </div>

      {/* left out */}
      {payout.skipped.length > 0 && (
        <details className="group rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden">
            <span>
              {payout.skipped.length} employee{payout.skipped.length === 1 ? "" : "s"} not in this payout
            </span>
            <span className="flex items-center gap-1 text-xs font-normal text-amber-700">
              <span className="group-open:hidden">Show</span>
              <span className="hidden group-open:inline">Hide</span>
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <ul className="mt-2 space-y-0.5 text-xs">
            {payout.skipped.map((s) => (
              <li key={s.employeeId} className="flex flex-wrap items-center gap-2">
                <span>
                  {s.name || s.employeeId} ({s.employeeId}): {s.reason}
                </span>
                {draft && s.reason === "Left out of this payout" && (
                  <button
                    onClick={() =>
                      run("include", () =>
                        api(`${path}/include`, { method: "POST", body: JSON.stringify({ employee: s.employee }) }),
                      )
                    }
                    disabled={!!busy}
                    className="font-semibold underline"
                  >
                    Add back
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* preview */}
      <div className="overflow-hidden rounded-2xl border bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-3 py-3 text-right" title="Scheduled working days in the period">Working days</th>
                <th className="px-3 py-3 text-right">Present</th>
                <th className="px-3 py-3 text-right">Paid leave</th>
                <th className="px-3 py-3 text-right">Unpaid leave</th>
                <th className="px-3 py-3 text-right">Absent</th>
                <th className="px-3 py-3 text-right">LOP</th>
                <th className="px-3 py-3 text-right">Paid days</th>
                <th className="px-3 py-3 text-right">Gross</th>
                <th className="px-3 py-3 text-right">Deductions</th>
                <th className="px-3 py-3 text-right">Reimb.</th>
                <th className="px-3 py-3 text-right">Net pay</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {payout.slips.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-5 py-14 text-center text-gray-400">
                    Nobody to pay for this period.
                  </td>
                </tr>
              ) : (
                payout.slips.map((s) => {
                  const edited = !!s.lopManual || !!s.overrides?.length;
                  return (
                    <tr key={s._id} className="hover:bg-gray-50/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{s.person.name}</p>
                        <p className="text-xs text-gray-500">
                          {s.person.employeeId}
                          {s.person.designation && ` · ${s.person.designation}`}
                        </p>
                        {edited && <span className="text-[11px] font-medium text-amber-700">corrected</span>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{days(s.attendance?.workingDays)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{days(s.attendance?.presentDays)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{days(s.attendance?.paidLeaveDays)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{days(s.lopBreakdown.unpaidLeave)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{days(s.lopBreakdown.absent)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <span className={s.lopDays > 0 ? "font-semibold text-red-600" : "text-gray-500"}>{days(s.lopDays)}</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {days(s.paidDays)}
                        <span className="text-gray-400"> / {s.employedDays}</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatINR(s.grossEarnings)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-gray-600">{formatINR(s.totalDeductions)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-gray-600">{formatINR(s.totalReimbursements)}</td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-gray-900">{formatINR(s.netPay)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {draft && (
                            <button
                              onClick={() => setOpened({ id: s._id, mode: "edit" })}
                              aria-label={`Edit pay for ${s.person.name}`}
                              className="flex items-center gap-1 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </button>
                          )}
                          <button
                            onClick={() => setOpened({ id: s._id, mode: "view" })}
                            aria-label={`View slip for ${s.person.name}`}
                            className="flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium hover:bg-gray-50"
                          >
                            <FileText className="h-3.5 w-3.5" /> View slip
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {payout.slips.length > 0 && (
              <tfoot className="border-t bg-gray-50 font-semibold">
                <tr>
                  <td className="px-4 py-3" colSpan={8}>Total</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatINR(t.grossEarnings)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatINR(t.totalDeductions)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatINR(t.totalReimbursements)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatINR(t.netPay)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* generate */}
        {draft && payout.slips.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-gray-50 px-5 py-3">
            <p className="text-sm text-gray-600">
              Generating locks {payout.slips.length} payslip{payout.slips.length === 1 ? "" : "s"} totalling{" "}
              <span className="font-semibold">{formatINR(t.netPay)}</span>.
            </p>
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-500" htmlFor="pay-date">Pay date</label>
              <input
                id="pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="rounded-lg border bg-white px-2.5 py-1.5 text-sm"
              />
              <button
                onClick={() =>
                  window.confirm(
                    `Generate the payout for ${formatDate(payout.from)} – ${formatDate(payout.to)}? ${payout.slips.length} payslip(s), net ${formatINR(t.netPay)}.`,
                  ) &&
                  run("finalize", () =>
                    api(`${path}/finalize`, { method: "POST", body: JSON.stringify({ payDate }) }),
                  )
                }
                disabled={!!busy || !payDate}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy === "finalize" ? "Generating…" : "Generate payout"}
              </button>
            </div>
          </div>
        )}
      </div>

      {payout.note && (
        <details className="group rounded-xl border bg-white px-4 py-3 text-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-gray-700 [&::-webkit-details-marker]:hidden">
            <span>Calculation notes</span>
            <span className="flex items-center gap-1 text-xs font-normal text-gray-500">
              <span className="group-open:hidden">Show</span>
              <span className="hidden group-open:inline">Hide</span>
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <p className="mt-2 whitespace-pre-line text-xs text-gray-500">{payout.note}</p>
        </details>
      )}

      {open && opened && <SlipDrawer slip={open} mode={opened.mode} onClose={() => setOpened(null)} onChanged={refresh} />}
    </div>
  );
}
