"use client";

import React, { useState } from "react";
import {
  CalendarDays,
  CheckCircle,
  XCircle,
  Clock,
  Monitor,
  Home,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Timer,
  MapPin,
  LogOut,
  Plane,
  PartyPopper,
} from "lucide-react";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import type { WorkWeekSummary } from "@/app/types/workWeek";
import { keepPreviousData } from "@tanstack/react-query";
import MarkAttendanceButton from "./MarkAttendanceButton";
import MonthDays, { NotableDays } from "@/app/components/attendance/MonthDays";
import type { MyMonthSummary } from "@/app/types/attendance";


/* ─────────────── types ─────────────── */

type DelayStatus = "PENDING" | "APPROVED" | "REJECTED";
type EarlyCheckoutStatus = "PENDING" | "APPROVED" | "REJECTED" | "NOT_APPLICABLE";

interface AttendanceRecord {
  _id: string;
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  workMode?: "WFO" | "WFH";
  markedLate: boolean;
  delayReason?: string;
  delayStatus?: DelayStatus;
  adminRemarks?: string;
  status: "PRESENT" | "ABSENT";

  isEarlyCheckout?: boolean;
  earlyCheckoutReason?: string;
  earlyCheckoutStatus?: EarlyCheckoutStatus;
  earlyCheckoutRemarks?: string;
  workingHours?: number;
}

type AttendanceSummary = MyMonthSummary & { earlyCheckoutDays?: number };

/* ─────────────── helpers ─────────────── */

const formatTime = (iso?: string) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const calcWorkingHours = (checkIn?: string, checkOut?: string): string => {
  if (!checkIn) return "—";
  const start = new Date(checkIn).getTime();
  const end = checkOut ? new Date(checkOut).getTime() : Date.now();
  const diffMs = end - start;
  if (diffMs <= 0) return "—";
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs}h ${mins.toString().padStart(2, "0")}m`;
};

const DELAY_STYLES: Record<DelayStatus, string> = {
  PENDING: "bg-amber-100 text-amber-700 border border-amber-200",
  APPROVED: "bg-blue-100 text-blue-700 border border-blue-200",
  REJECTED: "bg-red-100 text-red-700 border border-red-200",
};

const DELAY_LABEL: Record<DelayStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const EARLY_CHECKOUT_STYLES: Record<
  Exclude<EarlyCheckoutStatus, "NOT_APPLICABLE">,
  string
> = {
  PENDING: "bg-orange-100 text-orange-700 border border-orange-200",
  APPROVED: "bg-blue-100 text-blue-700 border border-blue-200",
  REJECTED: "bg-red-100 text-red-700 border border-red-200",
};

const EARLY_CHECKOUT_LABEL: Record<
  Exclude<EarlyCheckoutStatus, "NOT_APPLICABLE">,
  string
> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

/* ─────────────── summary card ─────────────── */

interface SummaryCardProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  iconBg: string;
  valueColor?: string;
}

function SummaryCard({
  label,
  value,
  icon,
  iconBg,
  valueColor = "text-gray-900",
  hint,
}: SummaryCardProps & { hint?: string }) {
  return (
    <div className="bg-white flex gap-2 items-center md:block rounded-2xl border shadow-sm p-2 sm:p-4 hover:shadow-md transition-shadow cursor-default">
      <div
        className={`w-12 md:w-9 aspect-square rounded-xl flex items-center justify-center mb-0 md:mb-3 ${iconBg}`}
      >
        {icon}
      </div>
      <div className="flex flex-col item-end">
        <p className={`text-sm md:text-2xl font-bold tabular-nums ${valueColor}`}>{value}</p>
        <p className="text-xs text-gray-400 mt-0.5">{label}</p>
        {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
      </div>
    </div>
  );
}

/* ─────────────── main component ─────────────── */

export default function AttendancePage() {
  const invalidate = useInvalidate();
  // Shown under "Working Days" so the number makes sense
  const { data: myWeek } = useApiQuery<WorkWeekSummary>("/api/work-weeks/me", { staleTime: 5 * 60_000 });
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7),
  );

  /* fetch — keep showing the previous month while a new one loads */
  const keepPrevious = { placeholderData: keepPreviousData };
  const summaryQ = useApiQuery<AttendanceSummary>(
    `/api/attendance/my-attendance/summary?month=${selectedMonth}`,
    keepPrevious,
  );
  const recordsQ = useApiQuery<AttendanceRecord[]>(
    `/api/attendance/my-attendance?month=${selectedMonth}`,
    keepPrevious,
  );

  const summary = summaryQ.data ?? null;
  const records = recordsQ.data ?? [];
  const loading = summaryQ.isPending || recordsQ.isPending;
  const refreshing = summaryQ.isFetching || recordsQ.isFetching;

  // Also refreshes today's status on the dashboard
  const handleRefresh = () => invalidate("/api/attendance");

  /* ─── loading skeleton ─── */
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex justify-between">
          <div className="space-y-2">
            <div className="h-5 w-40 bg-gray-100 rounded" />
            <div className="h-3 w-56 bg-gray-100 rounded" />
          </div>
          <div className="h-10 w-32 bg-gray-100 rounded-xl" />
        </div>
        <div className="h-32 bg-gray-100 rounded-2xl" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 rounded-2xl" />
          ))}
        </div>
        <div className="h-64 bg-gray-100 rounded-2xl" />
      </div>
    );
  }

  /* ─── render ─── */
  return (
    <div className="space-y-6">
      {/* page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">My Attendance</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            Track your daily check-ins and monthly summary
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="month"
            value={selectedMonth}
            max={new Date().toISOString().slice(0, 7)}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="border rounded-xl px-3 py-2 text-sm text-gray-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400 hover:border-blue-300 transition-colors"
          />
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 border rounded-xl px-3 py-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-50 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* mark attendance button */}
      <MarkAttendanceButton onAttendanceChange={handleRefresh} />

      {/* summary cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <SummaryCard
            label="Working Days"
            hint={myWeek?.label}
            value={summary.totalWorkingDays}
            icon={<CalendarDays className="w-4 h-4 text-blue-600" />}
            iconBg="bg-blue-50"
          />
          <SummaryCard
            label="Present"
            value={summary.presentDays}
            icon={<CheckCircle className="w-4 h-4 text-emerald-600" />}
            iconBg="bg-emerald-50"
            valueColor="text-emerald-700"
          />
          <SummaryCard
            label="On Leave"
            hint={summary.unpaidLeaveDays > 0 ? `${summary.unpaidLeaveDays} unpaid` : undefined}
            value={summary.leaveDays}
            icon={<Plane className="w-4 h-4 text-violet-600" />}
            iconBg="bg-violet-50"
            valueColor={summary.leaveDays > 0 ? "text-violet-700" : "text-gray-900"}
          />
          <SummaryCard
            label="Absent"
            value={summary.absentDays}
            icon={<XCircle className="w-4 h-4 text-red-500" />}
            iconBg="bg-red-50"
            valueColor={
              summary.absentDays > 0 ? "text-red-600" : "text-gray-900"
            }
          />
          <SummaryCard
            label="Holidays"
            value={summary.holidays}
            icon={<PartyPopper className="w-4 h-4 text-amber-500" />}
            iconBg="bg-amber-50"
          />
          <SummaryCard
            label="Late Days"
            value={summary.lateDays ?? 0}
            icon={<Clock className="w-4 h-4 text-amber-500" />}
            iconBg="bg-amber-50"
            valueColor={
              (summary.lateDays ?? 0) > 0 ? "text-amber-600" : "text-gray-900"
            }
          />
        </div>
      )}

      {/* the month, one colour per day */}
      {summary?.days?.length ? (
        <div className="bg-white rounded-2xl border shadow-sm p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold text-gray-900">
              {new Date(selectedMonth + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </h3>
            <p className="text-xs text-gray-400">Hover a day to see what it counted as</p>
          </div>
          <div className="grid gap-6 md:grid-cols-[minmax(0,28rem)_1fr]">
            <MonthDays days={summary.days} />
            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">Days to note</p>
              <div className="max-h-72 overflow-y-auto pr-1">
                <NotableDays days={summary.days} />
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* records table */}
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">Attendance Records</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              {selectedMonth} —{" "}
              <span className="font-medium text-gray-600">
                {records.length}
              </span>{" "}
              {records.length === 1 ? "entry" : "entries"}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-400 tracking-wider">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Check In</th>
                <th className="px-6 py-3">Check Out</th>
                <th className="px-6 py-3">Working Hours</th>
                <th className="px-6 py-3">Mode</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {records.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-12 text-center text-gray-300 text-sm"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <CalendarDays className="w-8 h-8 text-gray-100" />
                      No records found for{" "}
                      {new Date(selectedMonth + "-01").toLocaleDateString(
                        "en-IN",
                        { month: "long", year: "numeric" },
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                records.map((record) => {
                  const isExpanded = expandedRow === record._id;
                  const workHrs = calcWorkingHours(
                    record.checkInTime,
                    record.checkOutTime,
                  );
                  const isActive = !!record.checkInTime && !record.checkOutTime;
                  const hasExpandableDetail =
                    record.markedLate || record.isEarlyCheckout;

                  return (
                    <React.Fragment key={record._id}>
                      <tr
                        className={`hover:bg-gray-50/70 transition-colors ${hasExpandableDetail
                          ? "cursor-pointer"
                          : "cursor-default"
                          }`}
                        onClick={() => {
                          if (hasExpandableDetail)
                            setExpandedRow(isExpanded ? null : record._id);
                        }}
                      >
                        {/* date */}
                        <td className="px-6 py-4 font-medium text-gray-800">
                          {formatDate(record.date)}
                        </td>

                        {/* check in */}
                        <td className="px-6 py-4">
                          <span className="text-gray-700 tabular-nums">
                            {formatTime(record.checkInTime)}
                          </span>
                        </td>

                        {/* check out */}
                        <td className="px-6 py-4">
                          <span className="text-gray-500 tabular-nums">
                            {record.checkOutTime ? (
                              formatTime(record.checkOutTime)
                            ) : isActive ? (
                              <span className="text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                                Active
                              </span>
                            ) : (
                              "—"
                            )}
                          </span>
                        </td>

                        {/* working hours */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5">
                            <Timer
                              className={`w-3.5 h-3.5 ${isActive
                                ? "text-blue-400 animate-pulse"
                                : "text-gray-300"
                                }`}
                            />
                            <span
                              className={`text-sm font-medium tabular-nums ${isActive ? "text-blue-600" : "text-gray-600"
                                }`}
                            >
                              {workHrs}
                            </span>
                          </div>
                        </td>

                        {/* mode */}
                        <td className="px-6 py-4">
                          {record.workMode ? (
                            <span className="flex items-center gap-1 text-xs font-medium text-gray-600">
                              {record.workMode === "WFH" ? (
                                <Home className="w-3.5 h-3.5 text-violet-500" />
                              ) : (
                                <MapPin className="w-3.5 h-3.5 text-blue-500" />
                              )}
                              {record.workMode}
                            </span>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>

                        {/* status badge(s) */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            {record.markedLate && (
                              <span
                                className={`w-fit px-2.5 py-1 rounded-full text-xs font-semibold ${DELAY_STYLES[record.delayStatus ?? "PENDING"]
                                  }`}
                              >
                                Late ·{" "}
                                {DELAY_LABEL[record.delayStatus ?? "PENDING"]}
                              </span>
                            )}
                            {record.isEarlyCheckout && (
                              <span
                                className={`w-fit px-2.5 py-1 rounded-full text-xs font-semibold ${
                                  EARLY_CHECKOUT_STYLES[
                                    (record.earlyCheckoutStatus ??
                                      "PENDING") as Exclude<
                                      EarlyCheckoutStatus,
                                      "NOT_APPLICABLE"
                                    >
                                  ]
                                }`}
                              >
                                Early Out ·{" "}
                                {
                                  EARLY_CHECKOUT_LABEL[
                                    (record.earlyCheckoutStatus ??
                                      "PENDING") as Exclude<
                                      EarlyCheckoutStatus,
                                      "NOT_APPLICABLE"
                                    >
                                  ]
                                }
                              </span>
                            )}
                            {!record.markedLate && !record.isEarlyCheckout && (
                              <span className="w-fit px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full text-xs font-semibold">
                                On Time
                              </span>
                            )}
                          </div>
                        </td>

                        {/* expand icon */}
                        <td className="px-4 py-4">
                          {hasExpandableDetail && (
                            <div className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-gray-200 transition cursor-pointer">
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-gray-600" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-gray-600" />
                              )}
                            </div>
                          )}
                        </td>
                      </tr>

                      {/* expanded detail(s) */}
                      {isExpanded && hasExpandableDetail && (
                        <tr className="bg-amber-50/60 border-l-2 border-amber-300">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="max-w-xl space-y-5">
                              {/* ── Late check-in detail ── */}
                              {record.markedLate && (
                                <div className="space-y-3">
                                  <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5" />
                                    Late Check-in Details
                                  </p>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="bg-white rounded-xl border border-amber-100 px-3 py-2.5">
                                      <p className="text-xs text-gray-400 mb-1">
                                        Your Reason
                                      </p>
                                      <p className="text-sm text-gray-700">
                                        {record.delayReason?.trim() || (
                                          <span className="italic text-gray-300">
                                            No reason provided
                                          </span>
                                        )}
                                      </p>
                                    </div>

                                    <div className="bg-white rounded-xl border border-amber-100 px-3 py-2.5">
                                      <p className="text-xs text-gray-400 mb-1">
                                        Manager Remarks
                                      </p>
                                      <p className="text-sm text-gray-700">
                                        {record.adminRemarks?.trim() || (
                                          <span className="italic text-gray-300">
                                            {record.delayStatus === "PENDING"
                                              ? "Awaiting review"
                                              : "No remarks added"}
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  {record.delayStatus === "PENDING" && (
                                    <p className="text-xs text-amber-600/80">
                                      ⏳ Your late check-in is pending approval
                                      from your manager.
                                    </p>
                                  )}
                                  {record.delayStatus === "APPROVED" && (
                                    <p className="text-xs text-blue-600/80">
                                      ✅ Your late check-in has been approved.
                                    </p>
                                  )}
                                  {record.delayStatus === "REJECTED" && (
                                    <p className="text-xs text-red-600/80">
                                      ❌ Your late check-in was not approved.
                                      This may affect your attendance record.
                                    </p>
                                  )}
                                </div>
                              )}

                              {/* Divider only when both details are present */}
                              {record.markedLate && record.isEarlyCheckout && (
                                <div className="border-t border-amber-200" />
                              )}

                              {/* ── Early checkout detail ── */}
                              {record.isEarlyCheckout && (
                                <div className="space-y-3">
                                  <p className="text-xs font-semibold text-orange-700 uppercase tracking-wider flex items-center gap-1.5">
                                    <LogOut className="w-3.5 h-3.5" />
                                    Early Checkout Details
                                  </p>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="bg-white rounded-xl border border-orange-100 px-3 py-2.5">
                                      <p className="text-xs text-gray-400 mb-1">
                                        Your Reason
                                      </p>
                                      <p className="text-sm text-gray-700">
                                        {record.earlyCheckoutReason?.trim() || (
                                          <span className="italic text-gray-300">
                                            No reason provided
                                          </span>
                                        )}
                                      </p>
                                    </div>

                                    <div className="bg-white rounded-xl border border-orange-100 px-3 py-2.5">
                                      <p className="text-xs text-gray-400 mb-1">
                                        Manager Remarks
                                      </p>
                                      <p className="text-sm text-gray-700">
                                        {record.earlyCheckoutRemarks?.trim() || (
                                          <span className="italic text-gray-300">
                                            {record.earlyCheckoutStatus ===
                                            "PENDING"
                                              ? "Awaiting review"
                                              : "No remarks added"}
                                          </span>
                                        )}
                                      </p>
                                    </div>
                                  </div>

                                  {record.earlyCheckoutStatus === "PENDING" && (
                                    <p className="text-xs text-orange-600/80">
                                      ⏳ Your early checkout is pending approval
                                      from your manager.
                                    </p>
                                  )}
                                  {record.earlyCheckoutStatus === "APPROVED" && (
                                    <p className="text-xs text-blue-600/80">
                                      ✅ Your early checkout has been approved.
                                    </p>
                                  )}
                                  {record.earlyCheckoutStatus === "REJECTED" && (
                                    <p className="text-xs text-red-600/80">
                                      ❌ Your early checkout was not approved.
                                      This may affect your attendance record.
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* footer */}
        {records.length > 0 && summary && (
          <div className="px-6 py-3 bg-gray-50 border-t flex flex-wrap gap-4 text-xs text-gray-400">
            <span>
              Attendance Rate:{" "}
              <strong className="text-gray-700">
                {summary.attendancePct}%
              </strong>
            </span>
            <span>
              WFH:{" "}
              <strong className="text-gray-700">{summary.wfhDays ?? 0}</strong>{" "}
              days
            </span>
            <span>
              WFO:{" "}
              <strong className="text-gray-700">{summary.wfoDays ?? 0}</strong>{" "}
              days
            </span>
            <span className="text-amber-500">
              Late: <strong>{summary?.lateDays ?? 0}</strong> day
              {(summary?.lateDays ?? 0) > 1 ? "s" : ""}
            </span>
            <span className="text-orange-500">
              Early Out: <strong>{summary?.earlyCheckoutDays ?? 0}</strong> day
              {(summary?.earlyCheckoutDays ?? 0) > 1 ? "s" : ""}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}