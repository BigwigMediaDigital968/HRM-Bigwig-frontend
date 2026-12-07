"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { useApi } from "@/app/Hooks/useApi";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";

interface LeaveBalance {
  totalLeaves: number;
  usedLeaves: number;
  availableLeaves: number;
  negativeLeaves: number;
}

export default function ApplyLeavePage() {
  const api = useApi();
  const invalidate = useInvalidate();

  // The form shows right away; only the balance cards wait for data
  const { data: balance, isPending: loading } = useApiQuery<LeaveBalance>("/api/leave/balance");
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    fromDate: "",
    toDate: "",
    reason: "",
    isHalfDay: false,
  });
  const singleDay = !!formData.fromDate && formData.fromDate === formData.toDate;

  /* ================= HANDLE SUBMIT ================= */

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSubmitting(true);

      const data = await api("/api/leave/request", {
        method: "POST",
        body: JSON.stringify({ ...formData, isHalfDay: singleDay && formData.isHalfDay }),
      });

      const days = data.data?.totalDays;
      toast.success(
        days !== undefined
          ? `Leave request for ${days} working day${days === 1 ? "" : "s"} submitted`
          : "Leave request submitted successfully",
      );
      setFormData({ fromDate: "", toDate: "", reason: "", isHalfDay: false });
      invalidate("/api/leave"); // balance, my leaves and dashboard
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* ================= LEAVE BALANCE CARDS ================= */}

      <div className="grid md:grid-cols-4 gap-6">
        <BalanceCard title="Total Leaves" value={balance?.totalLeaves} loading={loading} />
        <BalanceCard title="Used Leaves" value={balance?.usedLeaves} loading={loading} />
        <BalanceCard title="Available Leaves" value={balance?.availableLeaves} loading={loading} />
        <BalanceCard title="Negative Leaves" value={balance?.negativeLeaves} loading={loading} />
      </div>

      {/* ================= FORM ================= */}

      <div className="bg-white rounded-2xl shadow-sm border p-8 max-w-3xl">
        <h3 className="text-lg font-semibold mb-6">Apply for Leave</h3>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <input
              type="date"
              value={formData.fromDate}
              onChange={(e) =>
                setFormData({ ...formData, fromDate: e.target.value })
              }
              required
              className="input-field"
            />

            <input
              type="date"
              value={formData.toDate}
              onChange={(e) =>
                setFormData({ ...formData, toDate: e.target.value })
              }
              required
              min={formData.fromDate || undefined}
              className="input-field"
            />
          </div>

          {singleDay && (
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={formData.isHalfDay}
                onChange={(e) => setFormData({ ...formData, isHalfDay: e.target.checked })}
              />
              Half day
            </label>
          )}

          <p className="text-xs text-gray-500">
            Only working days are counted. Sundays and company holidays are skipped. If your
            balance runs out, the extra days are unpaid.
          </p>

          <textarea
            placeholder="Reason for leave"
            value={formData.reason}
            onChange={(e) =>
              setFormData({ ...formData, reason: e.target.value })
            }
            required
            className="input-field h-32"
          />

          <button
            type="submit"
            disabled={submitting}
            className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-lg transition"
          >
            {submitting ? "Submitting..." : "Submit Leave Request"}
          </button>
        </form>
      </div>
    </div>
  );
}

/* ================= BALANCE CARD COMPONENT ================= */

function BalanceCard({ title, value, loading }: { title: string; value?: number; loading: boolean }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border p-6">
      <p className="text-sm text-gray-500">{title}</p>
      {loading ? (
        <div className="mt-2 h-8 w-12 animate-pulse rounded bg-gray-100" />
      ) : (
        <p className="text-2xl font-semibold mt-2 text-slate-900">{value ?? "—"}</p>
      )}
    </div>
  );
}
