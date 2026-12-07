"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  Calendar,
  Clock,
  TrendingUp,
  ArrowUpRight,
  CheckCircle2,
  UserPlus,
  Building2,
  Briefcase,
  FileText,
  Activity,
  RefreshCw,
  ArrowRight,
} from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL;

/* ─── Types ─────────────────────────────────────────────────────────────── */

interface Employee {
  _id: string;
  employeeId: string;
  name: string;
  email: string;
  role: "ADMIN" | "EMPLOYEE";
  status: string;
  isActive: boolean;
}

interface LeaveRequest {
  _id: string;
  employee: {
    employeeId: string;
    name: string;
    email: string;
  };
  fromDate: string;
  toDate: string;
  totalDays: number;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  cancellationStatus?: string;
}

interface AttendanceRecord {
  _id: string;
  employee: {
    employeeId: string;
    name: string;
    email: string;
  };
  date: string;
  checkInTime?: string;
  checkOutTime?: string;
  workMode?: "WFO" | "WFH";
  markedLate: boolean;
  delayStatus?: "PENDING" | "APPROVED" | "REJECTED";
}

interface DashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  departments: number;
  designations: number;
}

/* ─── Helpers ─────────────────────────────────────────────────────────── */

const fmtDay = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

function buildMonths(leaves: LeaveRequest[]) {
  const now = new Date();
  const out = Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    return {
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      total: 0,
      approved: 0,
    };
  });
  for (const l of leaves) {
    const d = new Date(l.fromDate);
    const m = out.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (!m) continue;
    m.total++;
    if (l.status === "APPROVED") m.approved++;
  }
  return out;
}

function buildStatusMix(leaves: LeaveRequest[]) {
  const defs = [
    { label: "Approved", key: "APPROVED", shade: "#121415" },
    { label: "Pending", key: "PENDING", shade: "#676c74" },
    { label: "Rejected", key: "REJECTED", shade: "#aeb1b6" },
    { label: "Cancelled", key: "CANCELLED", shade: "#dfdfdf" },
  ];
  const total = leaves.length || 1;
  return defs
    .map((d) => {
      const count = leaves.filter((l) => l.status === d.key).length;
      return { ...d, count, pct: Math.round((count / total) * 100) };
    })
    .sort((a, b) => b.count - a.count);
}

/** Round up to a multiple of 4 so the four gridlines land on whole numbers. */
function niceMax(n: number) {
  return Math.max(4, Math.ceil(n / 4) * 4);
}

function IconTile({ children }: { children: React.ReactNode }) {
  return <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gray-50 text-gray-700 shadow-[0_0_0_1px_rgb(18_20_21/0.06)]">{children}</span>;
}

function Kpi({
  i,
  title,
  value,
  href,
  icon: Icon,
  chip,
  chipLabel,
}: {
  i: number;
  title: string;
  value: number | string;
  href: string;
  icon: React.ElementType;
  chip?: string;
  chipLabel?: string;
}) {
  return (
    <Link
      href={href}
      className="surface-glass rise group block p-2 transition-transform duration-200 hover:-translate-y-0.5"
      style={{ animationDelay: `${i * 50}ms` }}
    >
      <div className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgb(18_20_21/0.04)]">
        <div className="flex items-start justify-between">
          <p className="flex items-center gap-2 text-sm text-gray-500">
            <Icon size={15} strokeWidth={1.8} />
            {title}
          </p>
          <span className="chip-btn h-9 w-9 text-gray-700 transition-transform duration-200 group-hover:rotate-12" aria-hidden>
            <ArrowUpRight size={15} />
          </span>
        </div>
        <p className="mt-3 text-[34px] font-semibold leading-none tracking-tight tabular-nums">{value}</p>
        <div className="mt-3 flex h-6 items-center gap-2 text-sm text-gray-500">
          {chip ? (
            <>
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">{chip}</span>
              {chipLabel}
            </>
          ) : (
            <span className="text-xs">View details</span>
          )}
        </div>
      </div>
    </Link>
  );
}

function AttentionRow({
  show, icon: Icon, title, detail, href, cta,
}: { show: boolean; icon: React.ElementType; title: string; detail: string; href: string; cta: string }) {
  if (!show) return null;
  return (
    <li>
      <Link href={href} className="group -mx-2 flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-gray-50">
        <IconTile><Icon size={17} strokeWidth={1.8} /></IconTile>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-gray-500">{detail}</p>
        </div>
        <span className="link-btn h-7 px-2.5 text-xs">
          {cta}
          <ArrowRight size={13} />
        </span>
      </Link>
    </li>
  );
}

function PendingList({
  title, href, rows, total, empty, delay,
}: {
  title: string; href: string; total: number; empty: string; delay: number;
  rows: { id: string; name?: string; meta: string }[];
}) {
  return (
    <section className="surface rise p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          {title}
          {total > 0 && <span className="rounded-md bg-[#121415] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">{total}</span>}
        </h2>
        <Link href={href} className="text-xs font-medium text-blue-600 hover:text-blue-700">View all</Link>
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-gray-500">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-gray-100">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gray-100 text-xs font-semibold text-gray-700">
                {r.name?.[0]?.toUpperCase() ?? "?"}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{r.name}</p>
                <p className="truncate text-xs text-gray-500">{r.meta}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {total > rows.length && <p className="mt-2 text-xs text-gray-500">+ {total - rows.length} more</p>}
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4 px-4 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-[132px] animate-pulse rounded-3xl bg-gray-100" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="h-96 animate-pulse rounded-[1.25rem] bg-gray-100 xl:col-span-2" />
        <div className="h-96 animate-pulse rounded-[1.25rem] bg-gray-100" />
      </div>
    </div>
  );
}

/* ─── Main Dashboard Component ────────────────────────────────────────── */

export default function AdminDashboard() {
  const { token, loading: authLoading } = useAuth();
  const router = useRouter();

  const [stats, setStats] = useState<DashboardStats>({
    totalEmployees: 0,
    activeEmployees: 0,
    departments: 0,
    designations: 0,
  });
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [allLeaves, setAllLeaves] = useState<LeaveRequest[]>([]);
  const [lateApprovals, setLateApprovals] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardData = useCallback(async (authToken: string) => {
    try {
      setLoading(true);

      // Fetch employees
      const employeesRes = await fetch(`${API}/api/admin/employees`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const employeesData = await employeesRes.json();

      // Fetch leaves
      const leavesRes = await fetch(`${API}/api/leave/admin/all`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const leavesData = await leavesRes.json();

      // Fetch attendance with late only filter
      const attendanceRes = await fetch(`${API}/api/attendance/admin/all?lateOnly=true`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const attendanceData = await attendanceRes.json();

      // Fetch departments
      const deptRes = await fetch(`${API}/api/admin/departments`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const deptData = await deptRes.json();

      // Fetch designations
      const desigRes = await fetch(`${API}/api/admin/designations`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const desigData = await desigRes.json();

      // Process employees
      const allEmployees = employeesData.data || [];
      const totalEmployees = allEmployees.length;
      const activeEmployees = allEmployees.filter((e: Employee) => e.isActive === true).length;

      // Process leaves - get pending
      const allLeaves = leavesData.data || [];
      const pendingLeaves = allLeaves.filter(
        (l: LeaveRequest) => l.status === "PENDING"
      );

      // Process attendance - get pending late approvals
      const allAttendance = attendanceData.data || [];
      const pendingLateApprovals = allAttendance.filter(
        (a: AttendanceRecord) => a.markedLate && a.delayStatus === "PENDING"
      );

      setStats({
        totalEmployees,
        activeEmployees,
        departments: deptData.data?.length || 0,
        designations: desigData.data?.length || 0,
      });

      setLeaves(pendingLeaves);
      setAllLeaves(allLeaves);
      setLateApprovals(pendingLateApprovals);
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      router.push("/");
      return;
    }
    fetchDashboardData(token);
  }, [token, authLoading, router, fetchDashboardData]);

  const handleRefresh = () => {
    setRefreshing(true);
    if (token) fetchDashboardData(token);
  };

  const pendingLeaveCount = leaves.length;
  const pendingLateCount = lateApprovals.length;
  const totalPendingApprovals = pendingLeaveCount + pendingLateCount;

  const months = useMemo(() => buildMonths(allLeaves), [allLeaves]);
  const statusMix = useMemo(() => buildStatusMix(allLeaves), [allLeaves]);
  const activeRate = stats.totalEmployees
    ? Math.round((stats.activeEmployees / stats.totalEmployees) * 100)
    : 0;

  if (loading) return <DashboardSkeleton />;

  const chartMax = niceMax(Math.max(1, ...months.map((m) => m.total)));
  const ticks = [chartMax, (chartMax * 3) / 4, chartMax / 2, chartMax / 4, 0];
  const lastTwo = months.slice(-2);
  const trend =
    lastTwo.length === 2 && lastTwo[0].total > 0
      ? Math.round(((lastTwo[1].total - lastTwo[0].total) / lastTwo[0].total) * 100)
      : null;

  return (
    <div className="space-y-4 px-4 pb-8 sm:px-6 lg:px-8">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          {totalPendingApprovals > 0
            ? `${totalPendingApprovals} item${totalPendingApprovals > 1 ? "s" : ""} waiting on you`
            : "Nothing is waiting on you"}
        </p>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="chip-btn h-10 gap-2 px-3.5 text-sm font-medium disabled:opacity-60"
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
          {refreshing ? "Refreshing" : "Refresh"}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} title="Total employees" value={stats.totalEmployees} href="/admin/employee-management/employees" icon={Users} />
        <Kpi
          i={1}
          title="Active employees"
          value={stats.activeEmployees}
          href="/admin/employee-management/employees"
          icon={Activity}
          chip={`${activeRate}%`}
          chipLabel="of workforce"
        />
        <Kpi i={2} title="Departments" value={stats.departments} href="/admin/organization" icon={Building2} />
        <Kpi i={3} title="Designations" value={stats.designations} href="/admin/organization" icon={Briefcase} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {/* Leave activity chart */}
          <section className="surface rise p-5 sm:p-6" style={{ animationDelay: "120ms" }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold">Leave activity</h2>
                <div className="mt-2 flex items-center gap-4 text-xs text-gray-500">
                  <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[#121415]" />Requested</span>
                  <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-[3px] bg-[#dfdfdf]" />Approved</span>
                </div>
              </div>
              <span className="rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-600 shadow-[0_0_0_1px_rgb(18_20_21/0.06)]">
                Last 6 months
              </span>
            </div>

            <div
              role="img"
              aria-label={`Leave requests per month: ${months.map((m) => `${m.label} ${m.total} requested, ${m.approved} approved`).join("; ")}`}
              className="mt-5 flex h-56 gap-3"
            >
              <div className="flex flex-col justify-between pb-6 text-[11px] tabular-nums text-gray-400">
                {ticks.map((t, idx) => <span key={idx}>{t}</span>)}
              </div>
              <div className="relative flex-1">
                <div className="absolute inset-x-0 top-1.5 bottom-6 flex flex-col justify-between" aria-hidden>
                  {ticks.map((_, idx) => <div key={idx} className="h-px bg-gray-100" />)}
                </div>
                <div className="relative flex h-full items-end justify-between gap-2 pb-6 pt-1.5">
                  {months.map((m, idx) => (
                    <div key={m.key} className="group relative flex h-full flex-1 flex-col justify-end">
                      <div className="flex h-full items-end justify-center gap-1">
                        <div
                          className="bar-y w-full max-w-[22px] rounded-md bg-[#121415]"
                          style={{ height: `${(m.total / chartMax) * 100}%`, minHeight: m.total ? 4 : 0, animationDelay: `${idx * 60}ms` }}
                        />
                        <div
                          className="bar-y w-full max-w-[22px] rounded-md bg-[#dfdfdf]"
                          style={{ height: `${(m.approved / chartMax) * 100}%`, minHeight: m.approved ? 4 : 0, animationDelay: `${idx * 60 + 40}ms` }}
                        />
                      </div>
                      <span className="absolute -bottom-6 left-0 right-0 text-center text-[11px] text-gray-400">{m.label}</span>
                      <div className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-[#121415] px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                        {m.total} requested · {m.approved} approved
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-4">
              <p className="flex items-center gap-1.5 text-sm font-medium">
                {trend === null
                  ? "Not enough history to show a trend yet"
                  : trend === 0
                  ? "Leave volume is flat this month"
                  : `Leave volume ${trend > 0 ? "up" : "down"} ${Math.abs(trend)}% this month`}
                {trend !== null && trend !== 0 && <TrendingUp size={14} className={trend < 0 ? "-scale-y-100" : ""} />}
              </p>
              <p className="mt-0.5 text-xs text-gray-500">Requests by start date, with how many were approved.</p>
            </div>
          </section>

          {/* Status mix */}
          <section className="surface rise p-5 sm:p-6" style={{ animationDelay: "180ms" }}>
            <h2 className="text-[15px] font-semibold">Leave outcomes</h2>
            {allLeaves.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">No leave requests have been filed yet.</p>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                  {statusMix.map((s, idx) => (
                    <div key={s.label}>
                      <p className="text-xs text-gray-500">{s.label}</p>
                      <p className="mt-1 text-[15px] font-medium tabular-nums">{s.pct}%</p>
                      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-gray-100">
                        <div
                          className="bar-x h-full rounded-full"
                          style={{ width: `${s.pct}%`, background: s.shade, animationDelay: `${idx * 80}ms` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 border-t border-gray-100 pt-4">
                  <p className="text-sm font-medium">
                    {statusMix[0].count > 0 ? `${statusMix[0].label} leads at ${statusMix[0].pct}% of ${allLeaves.length} requests` : `${allLeaves.length} requests on record`}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">Share of all leave requests by current status.</p>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          <section className="surface rise p-5 sm:p-6" style={{ animationDelay: "150ms" }}>
            <h2 className="text-[15px] font-semibold">Needs attention</h2>
            {totalPendingApprovals === 0 ? (
              <div className="mt-5 flex items-start gap-3">
                <IconTile><CheckCircle2 size={17} /></IconTile>
                <div>
                  <p className="text-sm font-medium">All caught up</p>
                  <p className="mt-0.5 text-xs text-gray-500">No pending leave or late-arrival approvals.</p>
                </div>
              </div>
            ) : (
              <ul className="mt-4 space-y-1">
                <AttentionRow
                  show={pendingLeaveCount > 0}
                  icon={Calendar}
                  title="Leave requests"
                  detail={`${pendingLeaveCount} awaiting approval`}
                  href="/admin/employee-management/leave-management"
                  cta="Review"
                />
                <AttentionRow
                  show={pendingLateCount > 0}
                  icon={Clock}
                  title="Late arrivals"
                  detail={`${pendingLateCount} awaiting approval`}
                  href="/admin/attendance-management?tab=pending"
                  cta="Review"
                />
              </ul>
            )}
          </section>

          <PendingList
            delay={210}
            title="Pending leaves"
            href="/admin/employee-management/leave-management"
            empty="No pending leave requests"
            total={pendingLeaveCount}
            rows={leaves.slice(0, 4).map((l) => ({
              id: l._id,
              name: l.employee?.name || l.employee?.employeeId,
              meta: `${fmtDay(l.fromDate)} – ${fmtDay(l.toDate)} · ${l.totalDays}d`,
            }))}
          />
          <PendingList
            delay={260}
            title="Pending late approvals"
            href="/admin/attendance-management?tab=pending"
            empty="No pending late approvals"
            total={pendingLateCount}
            rows={lateApprovals.slice(0, 4).map((r) => ({
              id: r._id,
              name: r.employee?.name || r.employee?.employeeId,
              meta: `${fmtDay(r.date)}${r.checkInTime ? ` · ${new Date(r.checkInTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`,
            }))}
          />

          <section className="surface rise p-5" style={{ animationDelay: "300ms" }}>
            <h2 className="text-[15px] font-semibold">Shortcuts</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                { t: "Add employee", i: UserPlus, h: "/admin/employee-management/employees" },
                { t: "Attendance", i: Clock, h: "/admin/attendance-management" },
                { t: "Organization", i: Building2, h: "/admin/organization" },
                { t: "Reports", i: FileText, h: "/admin/attendance-management?tab=summary" },
              ].map((a) => (
                <Link key={a.t} href={a.h} className="chip-btn !justify-start h-11 gap-2.5 px-3 text-[13px] font-medium">
                  <a.i size={16} strokeWidth={1.8} className="shrink-0 text-gray-500" />
                  <span className="truncate">{a.t}</span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
