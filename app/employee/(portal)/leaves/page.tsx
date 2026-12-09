"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { CalendarPlus } from "lucide-react";
import { useApi } from "@/app/Hooks/useApi";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { formatDate, formatDays } from "@/app/utils/format";

type Status = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

const FILTERS: { key: "ALL" | Status; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default function MyLeavesPage() {
  const api = useApi();
  const invalidate = useInvalidate();
  const { data: leaves = [], isPending: loading } = useApiQuery<any[]>("/api/leave/my");
  const [filter, setFilter] = useState<"ALL" | Status>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: leaves.length };
    for (const l of leaves) c[l.status] = (c[l.status] || 0) + 1;
    return c;
  }, [leaves]);

  const visible = filter === "ALL" ? leaves : leaves.filter((l) => l.status === filter);

  const handleCancelRequest = async (leave: any) => {
    const question =
      leave.status === "PENDING"
        ? "Withdraw this leave request?"
        : "Ask the admin to cancel this approved leave?";
    if (!window.confirm(question)) return;

    setBusyId(leave._id);
    try {
      const data = await api(`/api/leave/${leave._id}/cancel-request`, { method: "PUT" });
      toast.success(data.message || "Cancellation request sent successfully");
      invalidate("/api/leave"); // refresh list, balance and dashboard
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border p-8 space-y-4" aria-busy="true">
        <div className="h-5 w-48 animate-pulse rounded bg-gray-100" />
        {[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-gray-100" />)}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h3 className="text-lg font-semibold">My Leave Requests</h3>
          <p className="text-sm text-gray-500">
            Every leave you have applied for, with its status. Withdraw a pending request or ask to cancel an approved one.
          </p>
        </div>
        <Link
          href="/employee/leaves/apply"
          className="shrink-0 inline-flex items-center gap-2 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
        >
          <CalendarPlus className="w-4 h-4" />
          Apply Leave
        </Link>
      </div>

      {/* Status filter */}
      <div className="flex flex-wrap gap-2 mb-6" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 text-sm rounded-full border transition ${
              filter === f.key
                ? "bg-gray-900 text-white border-gray-900"
                : "bg-white text-gray-600 hover:bg-gray-50"
            }`}
          >
            {f.label}
            <span className={`ml-1.5 text-xs ${filter === f.key ? "text-gray-300" : "text-gray-400"}`}>
              {counts[f.key] || 0}
            </span>
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {leaves.length === 0 && (
          <p className="text-sm text-gray-500">You haven&apos;t applied for any leave yet.</p>
        )}
        {leaves.length > 0 && visible.length === 0 && (
          <p className="text-sm text-gray-500">No {filter.toLowerCase()} leave requests.</p>
        )}
        {visible.map((leave) => (
          <div
            key={leave._id}
            className="border rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
          >
            <div className="min-w-0 space-y-1">
              <p className="font-medium">
                {formatDate(leave.fromDate)}
                {leave.fromDate !== leave.toDate && <> – {formatDate(leave.toDate)}</>}
                {leave.isHalfDay && ` (half day, ${leave.halfDaySession === "SECOND" ? "second" : "first"} half off)`}
              </p>
              <p className="text-sm text-gray-500 break-words">
                {formatDays(leave.totalDays)} • {leave.reason}
              </p>
              <p className="text-xs text-gray-400">
                Applied on {formatDate(leave.createdAt)}
                {leave.actionAt && leave.status !== "PENDING" && <> • Updated {formatDate(leave.actionAt)}</>}
              </p>
              {leave.status === "APPROVED" && leave.unpaidDays > 0 && (
                <p className="text-sm text-amber-700">
                  {leave.paidDays} paid, {leave.unpaidDays} unpaid (not enough balance)
                </p>
              )}
              {/* Day count changed later (work week or holiday change) */}
              {leave.changes?.map((c: { at: string; oldDays: number; newDays: number; reason: string }) => (
                <p key={c.at} className="text-xs text-blue-700">
                  Recounted {formatDays(c.oldDays)} → {formatDays(c.newDays)}: {c.reason}
                </p>
              ))}
              {leave.cancelledBy === "SYSTEM" && leave.cancellationRemarks && (
                <p className="text-xs text-gray-500">Cancelled automatically. {leave.cancellationRemarks}</p>
              )}
              {leave.adminRemarks && (
                <p className="text-sm text-gray-500">Admin: {leave.adminRemarks}</p>
              )}
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={leave.status} />
                {leave.cancellationStatus === "REQUESTED" && (
                  <span className="inline-block mt-2 px-3 py-1 text-xs rounded-full font-medium bg-orange-100 text-orange-700">
                    Cancellation pending
                  </span>
                )}
                {leave.cancellationStatus === "REJECTED" && (
                  <span className="inline-block mt-2 px-3 py-1 text-xs rounded-full font-medium bg-red-50 text-red-600">
                    Cancellation declined{leave.cancellationRemarks ? `: ${leave.cancellationRemarks}` : ""}
                  </span>
                )}
              </div>
            </div>

            {leave.status === "PENDING" && (
              <button
                disabled={busyId === leave._id}
                onClick={() => handleCancelRequest(leave)}
                className="shrink-0 px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition disabled:opacity-50"
              >
                Withdraw
              </button>
            )}
            {leave.status === "APPROVED" && leave.cancellationStatus !== "REQUESTED" && (
              <button
                disabled={busyId === leave._id}
                onClick={() => handleCancelRequest(leave)}
                className="shrink-0 px-4 py-2 text-sm bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition disabled:opacity-50"
              >
                Request Cancel
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: Status }) {
  const colors: Record<Status, string> = {
    PENDING: "bg-yellow-100 text-yellow-700",
    APPROVED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
    CANCELLED: "bg-gray-200 text-gray-700",
  };

  return (
    <span className={`inline-block mt-2 px-3 py-1 text-xs rounded-full font-medium ${colors[status]}`}>
      {status}
    </span>
  );
}
