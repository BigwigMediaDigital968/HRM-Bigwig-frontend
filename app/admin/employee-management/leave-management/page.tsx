"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { useApi } from "@/app/Hooks/useApi";
import { errorMessage, formatDate, formatDays } from "@/app/utils/format";

/* ───────────────────────── types ───────────────────────── */

type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

interface LeaveRow {
  _id: string;
  employee: { _id: string; employeeId: string; email: string } | null;
  employeeName: string | null;
  availableLeaves: number | null;
  fromDate: string;
  toDate: string;
  isHalfDay?: boolean;
  halfDaySession?: "FIRST" | "SECOND";
  changes?: { at: string; oldDays: number; newDays: number; reason: string }[];
  totalDays: number;
  paidDays?: number;
  unpaidDays?: number;
  reason: string;
  status: LeaveStatus;
  cancellationStatus: "NONE" | "REQUESTED" | "APPROVED" | "REJECTED";
  adminRemarks?: string;
  createdAt: string;
}

interface BalanceRow {
  employee: { _id: string; employeeId: string; email: string; name: string | null; joiningDate: string | null };
  totalLeaves: number;
  usedLeaves: number;
  availableLeaves: number;
  adjustments: { delta: number; reason: string; by: string; at: string }[];
}

const FILTERS = [
  { key: "PENDING", label: "Pending", query: "?status=PENDING" },
  { key: "CANCEL", label: "Cancel requests", query: "?cancellation=REQUESTED" },
  { key: "ALL", label: "All", query: "" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-600 ring-1 ring-red-200",
  CANCELLED: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

const inputCls =
  "w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none";

/* ───────────────────────── page ───────────────────────── */

export default function AdminLeaveManagement() {
  const [tab, setTab] = useState<"requests" | "balances">("requests");

  return (
    <div className="space-y-4 px-4 pb-8 pt-2 sm:px-6 lg:px-8">
      <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
        {(["requests", "balances"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition ${
              tab === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t === "requests" ? "Leave Requests" : "Leave Balances"}
          </button>
        ))}
      </div>

      {tab === "requests" ? <RequestsTab /> : <BalancesTab />}
    </div>
  );
}

/* ───────────────────────── requests ───────────────────────── */

function RequestsTab() {
  const api = useApi();
  const invalidate = useInvalidate();

  const [filter, setFilter] = useState<FilterKey>("PENDING");
  const query = FILTERS.find((f) => f.key === filter)!.query;
  const leavesQ = useApiQuery<LeaveRow[]>(`/api/leave/admin/all${query}`);
  const leaves = leavesQ.data ?? [];
  const loading = leavesQ.isPending;
  const error = leavesQ.error ? errorMessage(leavesQ.error) : "";

  const [reviewing, setReviewing] = useState<LeaveRow | null>(null);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  const openReview = (leave: LeaveRow) => {
    setReviewing(leave);
    setRemarks("");
  };

  const run = async (path: string, body: object, successMsg: string) => {
    setBusy(true);
    try {
      await api(path, { method: "PUT", body: JSON.stringify(body) });
      toast.success(successMsg);
      setReviewing(null);
      invalidate("/api/leave"); // requests, balances and dashboard
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const isCancelReview = reviewing?.cancellationStatus === "REQUESTED";

  // What approval would do, given the current balance
  const preview = (() => {
    if (!reviewing || isCancelReview) return null;
    const available = Math.max(0, reviewing.availableLeaves ?? 0);
    const paid = Math.min(reviewing.totalDays, available);
    return { available: reviewing.availableLeaves ?? 0, paid, unpaid: reviewing.totalDays - paid };
  })();

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={`px-3 py-1.5 text-sm rounded-full border transition ${
              filter === f.key
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl shadow-sm border overflow-x-auto">
        <table className="w-full text-left min-w-[760px]">
          <thead className="bg-gray-50 border-b">
            <tr className="text-xs uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 sm:px-6 font-semibold">Employee</th>
              <th className="px-4 py-3 sm:px-6 font-semibold">Dates</th>
              <th className="px-4 py-3 sm:px-6 font-semibold">Days</th>
              <th className="px-4 py-3 sm:px-6 font-semibold">Status</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading ? (
              <tr><td colSpan={5} className="px-6 py-10 text-center text-sm text-gray-500">Loading leave requests…</td></tr>
            ) : error ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-sm">
                  <p className="text-red-600">{error}</p>
                  <button onClick={() => leavesQ.refetch()} className="mt-2 text-blue-600 hover:underline">Try again</button>
                </td>
              </tr>
            ) : leaves.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-sm text-gray-500">
                  {filter === "PENDING" ? "No pending leave requests." : filter === "CANCEL" ? "No cancellation requests." : "No leave requests yet."}
                </td>
              </tr>
            ) : (
              leaves.map((leave) => (
                <tr key={leave._id} className="hover:bg-gray-50 text-sm">
                  <td className="px-4 py-3 sm:px-6">
                    <p className="font-medium text-gray-900">{leave.employeeName || leave.employee?.email || "—"}</p>
                    <p className="text-xs text-gray-500">{leave.employee?.employeeId}</p>
                  </td>
                  <td className="px-4 py-3 sm:px-6 whitespace-nowrap">
                    {formatDate(leave.fromDate)}
                    {leave.fromDate !== leave.toDate && <> – {formatDate(leave.toDate)}</>}
                    {leave.isHalfDay && (
                      <span className="ml-2 text-xs text-blue-600">
                        Half day · {leave.halfDaySession === "SECOND" ? "2nd" : "1st"} half
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 sm:px-6">
                    <p className="font-medium">{formatDays(leave.totalDays)}</p>
                    {leave.changes?.length ? (
                      <p className="text-xs text-blue-700" title={leave.changes.map((c) => c.reason).join(" · ")}>
                        Recounted (was {formatDays(leave.changes[0].oldDays)})
                      </p>
                    ) : null}
                    {leave.status === "APPROVED" && leave.unpaidDays !== undefined && (
                      <p className="text-xs text-gray-500">
                        {leave.paidDays} paid{leave.unpaidDays ? <span className="text-red-600"> · {leave.unpaidDays} unpaid</span> : null}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 sm:px-6">
                    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[leave.status]}`}>
                      {leave.status}
                    </span>
                    {leave.cancellationStatus === "REQUESTED" && (
                      <span className="ml-2 inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 ring-1 ring-orange-200">
                        Cancel requested
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 sm:px-6 text-right">
                    {(leave.status === "PENDING" || leave.cancellationStatus === "REQUESTED") && (
                      <button
                        onClick={() => openReview(leave)}
                        className="px-4 py-2 text-sm bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition"
                      >
                        Review
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {reviewing && (
        <Modal title={isCancelReview ? "Review Cancellation Request" : "Review Leave Request"} onClose={() => setReviewing(null)}>
          <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-sm mb-5">
            <dt className="text-gray-500">Employee</dt>
            <dd className="font-medium">{reviewing.employeeName || reviewing.employee?.email} ({reviewing.employee?.employeeId})</dd>
            <dt className="text-gray-500">Dates</dt>
            <dd>
              {formatDate(reviewing.fromDate)}
              {reviewing.fromDate !== reviewing.toDate && <> – {formatDate(reviewing.toDate)}</>}
              {reviewing.isHalfDay && ` (half day, ${reviewing.halfDaySession === "SECOND" ? "second" : "first"} half)`}
            </dd>
            <dt className="text-gray-500">Working days</dt>
            <dd>{formatDays(reviewing.totalDays)}</dd>
            <dt className="text-gray-500">Reason</dt>
            <dd className="whitespace-pre-wrap break-words">{reviewing.reason}</dd>
          </dl>

          {preview && (
            <div className={`rounded-lg px-4 py-3 text-sm mb-5 ${preview.unpaid ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
              Available balance: <strong>{preview.available}</strong>. If approved:{" "}
              <strong>{preview.paid} paid</strong>
              {preview.unpaid > 0 && <> and <strong>{preview.unpaid} unpaid (loss of pay)</strong></>}.
            </div>
          )}

          {isCancelReview && (
            <div className="rounded-lg px-4 py-3 text-sm mb-5 bg-blue-50 text-blue-800">
              Approving returns{" "}
              <strong>{reviewing.paidDays ?? reviewing.totalDays} paid day(s)</strong> to the employee&apos;s balance.
            </div>
          )}

          <label htmlFor="review-remarks" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
            Remarks (optional)
          </label>
          <textarea
            id="review-remarks"
            value={remarks}
            maxLength={500}
            onChange={(e) => setRemarks(e.target.value)}
            className={`${inputCls} mt-1.5 mb-6 h-20`}
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button onClick={() => setReviewing(null)} className="px-4 py-2 text-sm bg-gray-100 rounded-lg hover:bg-gray-200">
              Close
            </button>
            {isCancelReview ? (
              <>
                <button
                  disabled={busy}
                  onClick={() => run(`/api/leave/admin/${reviewing._id}/cancel-reject`, { remarks }, "Cancellation rejected")}
                  className="px-4 py-2 text-sm bg-red-50 text-red-600 rounded-lg hover:bg-red-100 disabled:opacity-50"
                >
                  Keep Leave
                </button>
                <button
                  disabled={busy}
                  onClick={() => run(`/api/leave/admin/${reviewing._id}/cancel-approve`, { remarks }, "Leave cancelled and balance restored")}
                  className="px-4 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy ? "Saving…" : "Approve Cancellation"}
                </button>
              </>
            ) : (
              <>
                <button
                  disabled={busy}
                  onClick={() => run(`/api/leave/admin/${reviewing._id}/action`, { status: "REJECTED", remarks }, "Leave rejected")}
                  className="px-4 py-2 text-sm bg-red-50 text-red-600 rounded-lg hover:bg-red-100 disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  disabled={busy}
                  onClick={() => run(`/api/leave/admin/${reviewing._id}/action`, { status: "APPROVED", remarks }, "Leave approved")}
                  className="px-4 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy ? "Saving…" : "Approve"}
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

/* ───────────────────────── balances ───────────────────────── */

function BalancesTab() {
  const api = useApi();
  const invalidate = useInvalidate();

  const balancesQ = useApiQuery<BalanceRow[]>("/api/leave/admin/balances");
  const rows = balancesQ.data ?? [];
  const loading = balancesQ.isPending;
  const error = balancesQ.error ? errorMessage(balancesQ.error) : "";
  const [search, setSearch] = useState("");

  const [adjusting, setAdjusting] = useState<BalanceRow | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    setBusy(true);
    try {
      await api(`/api/leave/admin/balances/${adjusting.employee.employeeId}/adjust`, {
        method: "POST",
        body: JSON.stringify({ delta: Number(delta), reason }),
      });
      toast.success("Leave balance updated");
      setAdjusting(null);
      invalidate("/api/leave/admin/balances");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const q = search.trim().toLowerCase();
  const visible = rows.filter(
    (r) =>
      !q ||
      r.employee.employeeId.toLowerCase().includes(q) ||
      r.employee.email.toLowerCase().includes(q) ||
      r.employee.name?.toLowerCase().includes(q),
  );

  return (
    <>
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name, ID or email"
        aria-label="Search employees"
        className={`${inputCls} max-w-sm bg-white`}
      />

      <div className="bg-white rounded-2xl shadow-sm border overflow-x-auto">
        <table className="w-full text-left min-w-[680px]">
          <thead className="bg-gray-50 border-b">
            <tr className="text-xs uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 sm:px-6 font-semibold">Employee</th>
              <th className="px-4 py-3 sm:px-6 font-semibold">Joined</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Credited</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Used</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Available</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y text-sm">
            {loading ? (
              <tr><td colSpan={6} className="px-6 py-10 text-center text-gray-500">Loading balances…</td></tr>
            ) : error ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center">
                  <p className="text-red-600">{error}</p>
                  <button onClick={() => balancesQ.refetch()} className="mt-2 text-blue-600 hover:underline">Try again</button>
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-10 text-center text-gray-500">{q ? "No employees match your search." : "No active employees."}</td></tr>
            ) : (
              visible.map((r) => (
                <tr key={r.employee._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 sm:px-6">
                    <p className="font-medium text-gray-900">{r.employee.name || r.employee.email}</p>
                    <p className="text-xs text-gray-500">{r.employee.employeeId}</p>
                  </td>
                  <td className="px-4 py-3 sm:px-6 whitespace-nowrap">
                    {r.employee.joiningDate ? formatDate(r.employee.joiningDate) : <span className="text-amber-600">Not set</span>}
                  </td>
                  <td className="px-4 py-3 sm:px-6 text-right tabular-nums">{r.totalLeaves}</td>
                  <td className="px-4 py-3 sm:px-6 text-right tabular-nums">{r.usedLeaves}</td>
                  <td className={`px-4 py-3 sm:px-6 text-right tabular-nums font-semibold ${r.availableLeaves < 0 ? "text-red-600" : ""}`}>
                    {r.availableLeaves}
                  </td>
                  <td className="px-4 py-3 sm:px-6 text-right">
                    <button
                      onClick={() => { setAdjusting(r); setDelta(""); setReason(""); }}
                      className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      Adjust
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-500">
        Leaves are credited automatically every month from the joining date. Use Adjust for opening balances, comp-offs or corrections.
      </p>

      {adjusting && (
        <Modal title={`Adjust balance: ${adjusting.employee.name || adjusting.employee.employeeId}`} onClose={() => setAdjusting(null)}>
          <form onSubmit={submitAdjustment} className="space-y-4">
            <p className="text-sm text-gray-600">
              Available now: <strong>{adjusting.availableLeaves}</strong>
            </p>
            <div>
              <label htmlFor="adjust-delta" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Days to add (use a minus sign to deduct)
              </label>
              <input
                id="adjust-delta"
                type="number"
                step="0.5"
                min="-365"
                max="365"
                required
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
                placeholder="e.g. 2 or -1.5"
                className={`${inputCls} mt-1.5`}
              />
            </div>
            <div>
              <label htmlFor="adjust-reason" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Reason</label>
              <input
                id="adjust-reason"
                required
                minLength={3}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Opening balance from old system"
                className={`${inputCls} mt-1.5`}
              />
            </div>

            {adjusting.adjustments.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Previous adjustments</p>
                <ul className="max-h-32 overflow-y-auto space-y-1 text-xs text-gray-600">
                  {[...adjusting.adjustments].reverse().map((a, i) => (
                    <li key={i}>
                      <span className={a.delta > 0 ? "text-emerald-700" : "text-red-600"}>{a.delta > 0 ? "+" : ""}{a.delta}</span>{" "}
                      · {a.reason} · {a.by} · {new Date(a.at).toLocaleDateString("en-IN")}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjusting(null)} className="px-4 py-2 text-sm bg-gray-100 rounded-lg hover:bg-gray-200">
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !delta || Number(delta) === 0}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save Adjustment"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

/* ───────────────────────── shared ───────────────────────── */

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-5 gap-4">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-700 text-xl leading-none">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
