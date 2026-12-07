"use client";

import { toast } from "react-toastify";
import { useApi } from "@/app/Hooks/useApi";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { formatDate, formatDays } from "@/app/utils/format";

export default function CancelLeavePage() {
  const api = useApi();
  const invalidate = useInvalidate();
  const { data: leaves = [], isPending: loading } = useApiQuery<any[]>("/api/leave/my");

  const handleCancelRequest = async (leaveId: string) => {
    try {
      const data = await api(`/api/leave/${leaveId}/cancel-request`, { method: "PUT" });

      toast.success(data.message || "Cancellation request sent successfully");
      invalidate("/api/leave"); // refresh table, balance and dashboard
    } catch (err: any) {
      toast.error(err.message);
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
    <div className="bg-white rounded-2xl shadow-sm border p-8">
      <h3 className="text-lg font-semibold mb-6">My Leave Requests</h3>

      <div className="space-y-4">
        {leaves.length === 0 && (
          <p className="text-sm text-gray-500">You haven&apos;t applied for any leave yet.</p>
        )}
        {leaves.map((leave) => (
          <div
            key={leave._id}
            className="border rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4"
          >
            <div className="min-w-0">
              <p className="font-medium">
                {formatDate(leave.fromDate)}
                {leave.fromDate !== leave.toDate && <> – {formatDate(leave.toDate)}</>}
                {leave.isHalfDay && ` (half day, ${leave.halfDaySession === "SECOND" ? "second" : "first"} half off)`}
              </p>
              <p className="text-sm text-gray-500 break-words">
                {formatDays(leave.totalDays)} • {leave.reason}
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
                onClick={() => handleCancelRequest(leave._id)}
                className="shrink-0 px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
              >
                Withdraw
              </button>
            )}
            {leave.status === "APPROVED" &&
              leave.cancellationStatus !== "REQUESTED" && (
                <button
                  onClick={() => handleCancelRequest(leave._id)}
                  className="shrink-0 px-4 py-2 text-sm bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition"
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

function StatusBadge({ status }: any) {
  const colors: any = {
    PENDING: "bg-yellow-100 text-yellow-700",
    APPROVED: "bg-green-100 text-green-700",
    REJECTED: "bg-red-100 text-red-700",
    CANCELLED: "bg-gray-200 text-gray-700",
  };

  return (
    <span
      className={`inline-block mt-2 px-3 py-1 text-xs rounded-full font-medium ${colors[status]}`}
    >
      {status}
    </span>
  );
}
