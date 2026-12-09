"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import PasswordManager from "./PasswordManager";
import DocumentCard from "@/app/components/DocumentPreview";
import ConfirmDialog from "@/app/components/ConfirmDialog";

import ProfileDetails, { type ProfileFields } from "./ProfileDetails";
import AddEmployee from "../components/AddEmployee";
import { useApi } from "@/app/Hooks/useApi";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import { CalendarDays, ChevronDown, Eye, FileText, UserCheck, UserX, X } from "lucide-react";
import { useWorkWeeks } from "@/app/Hooks/useWorkWeeks";
import type { WorkWeekHistoryEntry, WorkWeekSummary } from "@/app/types/workWeek";
import { formatKey } from "@/app/utils/workWeek";
import WeekStrip from "@/app/components/work-week/WeekStrip";
import AssignWorkWeekDialog from "@/app/components/work-week/AssignWorkWeekDialog";
import { toast } from "react-toastify";
import { EMPLOYMENT_TYPES, employmentTypeLabel, formatDate, toDateInput } from "@/app/utils/format";

const DOCUMENTS = [
  { key: "photo", label: "Profile photo" },
  { key: "aadhaar", label: "Aadhaar card" },
  { key: "pan", label: "PAN card" },
] as const;

/* ─────────────────────────── types ─────────────────────────── */
interface EmployeeDetailsRecord extends ProfileFields {
  photo?: { url: string };
  aadhaar?: { url: string };
  pan?: { url: string };
}

export interface Employee {
  _id: string;
  employeeId: string;
  email: string;
  role: string;
  isActive: boolean;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  joiningDate?: string | null;
  employmentType?: string;
  password: string;
  designation?: { _id?: string; name?: string; title?: string } | null;
  department?: { _id?: string; name?: string; title?: string } | null;
  reportingManager?: {
    _id?: string;
    employeeId?: string;
    email?: string;
    employeeDetails?: { name?: string } | null;
    details?: { name?: string } | null;
  } | null;
  employeeDetails?: EmployeeDetailsRecord | null;
  details?: EmployeeDetailsRecord | null;
  workWeek?: WorkWeekSummary;
  workWeekHistory?: WorkWeekHistoryEntry[];
}

interface RefData {
  _id: string;
  name: string;
}

interface DesignationRef {
  _id: string;
  title: string;
}

const normalizeEmployee = (employee: Partial<Employee> | null | undefined): Employee => {
  if (!employee) return {} as Employee;

  const details = employee.employeeDetails ?? employee.details ?? null;

  return {
    ...employee,
    employeeDetails: details,
    designation: employee.designation
      ? {
          ...employee.designation,
          name: employee.designation.name ?? employee.designation.title ?? "",
        }
      : null,
    department: employee.department
      ? {
          ...employee.department,
          name: employee.department.name ?? employee.department.title ?? "",
        }
      : null,
    reportingManager: employee.reportingManager
      ? {
          ...employee.reportingManager,
          employeeDetails:
            employee.reportingManager.employeeDetails ??
            employee.reportingManager.details ??
            null,
        }
      : null,
  } as Employee;
};

/* ─────────────────────────── helpers ─────────────────────────── */
const STATUS_STYLES: Record<string, string> = {
  APPROVED: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-600 ring-1 ring-red-200",
  PENDING: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
};

const ROLE_STYLES: Record<string, string> = {
  ADMIN: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
  HR: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  MANAGER: "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200",
  EMPLOYEE: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};

// Icon button with a tooltip on hover and keyboard focus
function IconAction({
  label,
  onClick,
  disabled,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <span className="group/tip relative inline-flex">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        className={`grid h-8 w-8 place-items-center rounded-lg transition-colors disabled:opacity-40 ${className}`}
      >
        {children}
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full right-0 z-20 mb-1.5 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow transition-opacity delay-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

function Badge({ label, className }: { label: string; className: string }) {
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold tracking-wide ${className}`}>
      {label}
    </span>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value?: string;
}) {
  return (
    <div className="flex text-sm">
      <span className="w-28 font-medium text-gray-400">
        {label}:
      </span>
      <span className="font-medium text-gray-800">
        {value || "—"}
      </span>
    </div>
  );
}


/* ═══════════════════════════════════════════════════════════════ */
// useSearchParams needs a Suspense boundary in the App Router
export default function EmployeeManagementPage() {
  return (
    <Suspense>
      <EmployeeManagement />
    </Suspense>
  );
}

function EmployeeManagement() {
  const api = useApi();
  const invalidate = useInvalidate();

  /* ── data ── */
  const employeesQ = useApiQuery<Partial<Employee>[]>("/api/admin/employees");
  const { data: designations = [] } = useApiQuery<DesignationRef[]>("/api/admin/designations");
  const { data: departments = [] } = useApiQuery<RefData[]>("/api/admin/departments");
  const employees = useMemo(() => (employeesQ.data ?? []).map(normalizeEmployee), [employeesQ.data]);
  const empLoading = employeesQ.isPending;
  const fetchEmployees = () => invalidate("/api/admin/employees");

  /* ── state ── */

  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  // Activate / deactivate waits for this confirmation
  const [confirmToggle, setConfirmToggle] = useState<{ employeeId: string; name: string; isActive: boolean } | null>(null);
  const [passwordLoading, setPasswordLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  // Opened from Organization → Work Weeks with ?workWeek=<id>
  const searchParams = useSearchParams();
  const [filterWorkWeek, setFilterWorkWeek] = useState(() => searchParams.get("workWeek") || "ALL");
  const { data: workWeeks = [] } = useWorkWeeks();

  /* ── bulk selection (work-week assignment) ── */
  const [selected, setSelected] = useState<string[]>([]);
  // Who the work-week dialog is for: a selection, or the employee in the modal
  const [workWeekFor, setWorkWeekFor] = useState<{ ids: string[]; title?: string } | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);




  const [isEditing, setIsEditing] = useState(false);

  const [editForm, setEditForm] = useState({
    role: "",
    designation: "",
    department: "",
    reportingManager: "",
    joiningDate: "",
    employmentType: "FULL_TIME",
  });

  const [dropdowns, setDropdowns] = useState({
    department: false,
    info: false,
    documents: false,
    passwordLoading: false,
  });

  /* ── derived ── */
  const filtered = employees.filter((emp) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      emp.employeeId.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      emp.employeeDetails?.name?.toLowerCase().includes(q) ||
      emp.designation?.name?.toLowerCase().includes(q) ||
      emp.department?.name?.toLowerCase().includes(q);
    const matchesRole = filterRole === "ALL" || emp.role === filterRole;
    const matchesWorkWeek = filterWorkWeek === "ALL" || emp.workWeek?._id === filterWorkWeek;
    const matchesStatus =
      filterStatus === "ACTIVE" ? emp.isActive : !emp.isActive;
    return matchesSearch && matchesRole && matchesStatus && matchesWorkWeek;
  });

  const selectable = filtered.filter((e) => e.role !== "ADMIN").map((e) => e.employeeId);
  const allSelected = selectable.length > 0 && selectable.every((id) => selected.includes(id));
  const toggleOne = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleAll = () =>
    setSelected(allSelected ? selected.filter((id) => !selectable.includes(id)) : [...new Set([...selected, ...selectable])]);


  /* ── view details ── */
  const handleViewDetails = async (employeeId: string) => {
    try {
      const data = await api(`/api/admin/employee/${employeeId}`);
      const rawEmployee = data?.data?.employee ?? data?.data ?? data;
      const normalizedEmployee = normalizeEmployee(rawEmployee);

      setSelectedEmployee(normalizedEmployee);
      setEditForm({
        role: rawEmployee.role || "",
        designation: rawEmployee.designation?._id || "",
        department: rawEmployee.department?._id || "",
        reportingManager: rawEmployee.reportingManager?._id || "",
        joiningDate: toDateInput(rawEmployee.joiningDate),
        employmentType: rawEmployee.employmentType || "FULL_TIME",
      });
      setIsEditing(false);
      setModalOpen(true);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleUpdateAssignment = async () => {
    if (!selectedEmployee) return;

    try {
      setActionLoading(true);
      // console.log("Updating assignment with", editForm);

      // Don't send an empty joining date (older employees may not have one yet)
      const { joiningDate, ...rest } = editForm;
      await api(
        `/api/admin/employee/${selectedEmployee.employeeId}/assignment`,
        {
          method: "PUT",
          body: JSON.stringify(joiningDate ? editForm : rest),
        }
      );

      const updated = await api(
        `/api/admin/employee/${selectedEmployee.employeeId}`
      );
      const rawUpdated = updated?.data?.employee ?? updated?.data ?? updated;

      setSelectedEmployee(normalizeEmployee(rawUpdated));

      await fetchEmployees();

      setIsEditing(false);
      toast.success("Employee updated");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setActionLoading(false);
    }
  };

  /* ── verify ── */
  const handleVerification = async (employeeId: string, status: "APPROVED" | "REJECTED") => {
    try {
      setActionLoading(true);
      await api(`/api/admin/employee/${employeeId}/verify`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      await fetchEmployees();
      setModalOpen(false);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(false);
    }
  };

  /* ── toggle active ── */
  const handleToggleActive = async (employeeId: string, currentStatus: boolean) => {
    try {
      setActionLoading(true);
      const res = await api(`/api/admin/employee/${employeeId}/toggle-status`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !currentStatus }),
      });
      await fetchEmployees();
      toast.success(res?.message || (currentStatus ? "Employee deactivated" : "Employee activated"));
      setConfirmToggle(null);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setActionLoading(false);
    }
  };

  /* ── update password ── */
  const handleUpdatePassword = async (newPassword: string) => {
    if (!selectedEmployee) return;
    try {
      setPasswordLoading(true);
      await api(`/api/admin/employee/${selectedEmployee.employeeId}/update-password`, {
        method: "PUT",
        body: JSON.stringify({ password: newPassword }),
      });
      toast.success("Password updated");
      setModalOpen(false);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setPasswordLoading(false);
    }
  };

  // console.log("selectedEmployee", selectedEmployee);
  /* ═══════════════════════════ render ═══════════════════════════ */
  return (
    <>
      <AddEmployee onSuccess={fetchEmployees} employees={employees} designations={designations} departments={departments} isOpen={addModalOpen} onClose={() => setAddModalOpen(false)} />
      <div className="space-y-4 px-4 pb-8 pt-2 sm:px-6 lg:px-8">

        {/* ── summary strip ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total", value: employees.length, color: "bg-slate-50 border-slate-200" },
            { label: "Active", value: employees.filter(e => e.isActive).length, color: "bg-emerald-50 border-emerald-200" },
            { label: "Pending", value: employees.filter(e => e.verificationStatus === "PENDING").length, color: "bg-amber-50 border-amber-200" },
            { label: "Approved", value: employees.filter(e => e.verificationStatus === "APPROVED").length, color: "bg-sky-50 border-sky-200" },
          ].map(({ label, value, color }) => (
            <div key={label} className={`rounded-xl border px-4 py-3 ${color}`}>
              <p className="text-xs text-gray-500 font-medium mb-0.5">{label}</p>
              <p className="text-2xl font-semibold text-gray-800">{value}</p>
            </div>
          ))}
        </div>

        {/* ── main grid ── */}
        <div className=" gap-6 items-start">

          {/* ════════ DIRECTORY ════════ */}
          <div className=" bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

            {/* header + filters */}
            <div className="border-b border-gray-100 pt-5">
              <div className="flex items-center justify-between px-5">
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Employee Directory</h2>
                  <span className="text-xs text-gray-400">
                    {filtered.length} {filterStatus === "ACTIVE" ? "active" : "inactive"} of {employees.length}
                  </span>
                </div>
                <div>
                  <button
                    onClick={() => setAddModalOpen(true)}
                    className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                  >
                    Add Employee
                  </button>
                </div>
              </div>

              {/* active / inactive tabs */}
              <div className="mt-4 flex gap-6 border-b border-gray-100 px-5" role="tablist">
                {([
                  { key: "ACTIVE", label: "Active", count: employees.filter((e) => e.isActive).length },
                  { key: "INACTIVE", label: "Inactive", count: employees.filter((e) => !e.isActive).length },
                ] as const).map((tab) => (
                  <button
                    key={tab.key}
                    role="tab"
                    aria-selected={filterStatus === tab.key}
                    onClick={() => setFilterStatus(tab.key)}
                    className={`-mb-px flex items-center py-3 text-sm font-medium border-b-2 transition-colors ${
                      filterStatus === tab.key
                        ? "border-blue-600 text-blue-600"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                        filterStatus === tab.key ? "bg-blue-50 text-blue-600" : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 px-5 py-4">
                {/* search */}
                <div className="relative flex-1 min-w-[160px]">
                  <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, email, ID…"
                    className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* role filter */}
                <select
                  value={filterRole}
                  onChange={(e) => setFilterRole(e.target.value)}
                  className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {["ALL", "EMPLOYEE", "HR", "MANAGER", "ADMIN"].map(r => (
                    <option key={r} value={r}>{r === "ALL" ? "All roles" : r}</option>
                  ))}
                </select>

                {/* work week filter */}
                <select
                  value={filterWorkWeek}
                  onChange={(e) => setFilterWorkWeek(e.target.value)}
                  aria-label="Filter by work week"
                  className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ALL">All work weeks</option>
                  {workWeeks.map((w) => (
                    <option key={w._id} value={w._id}>{w.name} ({w.label})</option>
                  ))}
                </select>
              </div>
            </div>

            {/* table */}
            {empLoading ? (
              <div className="py-16 text-center text-gray-400 text-sm">Loading employees…</div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center text-gray-400 text-sm">{filterStatus === "ACTIVE" ? "No active employees match your filters." : "No inactive employees match your filters."}</div>
            ) : (
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-xs font-semibold text-gray-400 uppercase tracking-wide">
                      <th className="w-10 py-3 pl-5">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={toggleAll}
                          disabled={!selectable.length}
                          aria-label="Select all shown employees"
                          className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                        />
                      </th>
                      <th className="px-5 py-3 text-left">Employee</th>
                      <th className="px-5 py-3 text-left">Role</th>
                      <th className="px-5 py-3 text-left">Designation</th>
                      <th className="px-5 py-3 text-left">Work week</th>
                      <th className="px-5 py-3 text-left">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filtered.map((emp) => (
                      <tr key={emp._id} className={`transition-colors ${selected.includes(emp.employeeId) ? "bg-blue-50/40" : "hover:bg-gray-50/60"}`}>
                        <td className="py-3.5 pl-5">
                          {emp.role !== "ADMIN" && (
                            <input
                              type="checkbox"
                              checked={selected.includes(emp.employeeId)}
                              onChange={() => toggleOne(emp.employeeId)}
                              aria-label={`Select ${emp.employeeDetails?.name || emp.employeeId}`}
                              className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                            />
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-gray-900">{emp.employeeDetails?.name || emp.email || "—"}</p>
                          <p className="text-xs text-gray-500">{emp.employeeId}</p>
                          {emp.email && (
                            <p className="max-w-[240px] truncate text-xs text-gray-400" title={emp.email}>
                              {emp.email}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-3.5">
                          <Badge label={emp.role} className={ROLE_STYLES[emp.role] ?? ROLE_STYLES.EMPLOYEE} />

                        </td>
                        <td className="px-5 py-3.5">
                          {(() => {
                            const designation = emp.designation?.title || emp.designation?.name;
                            const department = emp.department?.name;
                            if (!designation && !department) return <span className="text-xs text-gray-300">Not assigned</span>;
                            return (
                              <>
                                <p className={designation ? "font-medium text-gray-900" : "text-gray-300"}>
                                  {designation || "—"}
                                </p>
                                <p className="text-xs text-gray-500">{department || "No department"}</p>
                              </>
                            );
                          })()}
                        </td>

                        <td className="px-5 py-3.5">
                          {emp.workWeek ? (
                            <div title={emp.workWeek.name}>
                              <p className="whitespace-nowrap text-gray-900">{emp.workWeek.label}</p>
                              {emp.workWeek.name !== emp.workWeek.label && (
                                <p className="text-xs text-gray-500">{emp.workWeek.name}</p>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex flex-col gap-1">
                            <Badge
                              label={emp.isActive ? "Active" : "Inactive"}
                              className={emp.isActive ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-600 ring-1 ring-red-200"}
                            />
                            <Badge
                              label={emp.verificationStatus ?? "PENDING"}
                              className={STATUS_STYLES[emp.verificationStatus] ?? STATUS_STYLES.PENDING}
                            />
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-1">
                            <IconAction
                              label="View details"
                              onClick={() => handleViewDetails(emp.employeeId)}
                              className="bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-700"
                            >
                              <Eye className="h-4 w-4" />
                            </IconAction>
                            {emp.role !== "ADMIN" && (
                              <IconAction
                                label={emp.isActive ? "Deactivate" : "Activate"}
                                onClick={() =>
                                  setConfirmToggle({
                                    employeeId: emp.employeeId,
                                    name: emp.employeeDetails?.name || emp.email || emp.employeeId,
                                    isActive: emp.isActive,
                                  })
                                }
                                disabled={actionLoading}
                                className={
                                  emp.isActive
                                    ? "bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
                                    : "bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700"
                                }
                              >
                                {emp.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                              </IconAction>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ════════════════ DETAIL MODAL ════════════════ */}
        {modalOpen && selectedEmployee && (
          <div
            className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center px-4 py-10 overflow-y-auto"
            onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}
          >
            <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden">

              {/* modal header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <div>
                  <h3 className="font-semibold text-gray-900">Employee Details</h3>
                  <p className="text-xs text-gray-400 mt-0.5">{selectedEmployee.employeeId}</p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition text-gray-400"
                >
                  ✕
                </button>
              </div>

              <div className="px-6 py-5 space-y-6">

                {/* status badges row */}
                <div className="flex flex-wrap gap-2">
                  <Badge label={selectedEmployee.role} className={ROLE_STYLES[selectedEmployee.role] ?? ROLE_STYLES.EMPLOYEE} />
                  <Badge
                    label={selectedEmployee.isActive ? "Active" : "Inactive"}
                    className={selectedEmployee.isActive ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-red-50 text-red-600 ring-1 ring-red-200"}
                  />
                  <Badge
                    label={selectedEmployee.verificationStatus ?? "PENDING"}
                    className={STATUS_STYLES[selectedEmployee.verificationStatus] ?? STATUS_STYLES.PENDING}
                  />
                </div>

                {/* core info grid */}
                <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-4">

                  <div className="flex flex-col gap-4">
                    <InfoRow label="Email" value={selectedEmployee.email} />
                    <InfoRow label="Full Name" value={selectedEmployee.employeeDetails?.name} />
                    <InfoRow label="Contact" value={selectedEmployee.employeeDetails?.contact} />
                  </div>
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                  <button
                    onClick={() =>
                      setDropdowns((prev) => ({
                        ...prev,
                        department: !prev.department,
                      }))
                    }
                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-100 transition-colors"
                  >
                    <div className="text-left">
                      <p className="text-sm font-semibold text-gray-900">
                        Designation & Department
                      </p>
                      <p className="text-xs text-gray-500">
                        Role, designation, department & reporting manager
                      </p>
                    </div>

                    <ChevronDown
                      className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${dropdowns.department ? "rotate-180" : ""
                        }`}
                    />
                  </button>

                  {dropdowns.department && (
                    <div className="border-t border-gray-200 p-4">


                      {!isEditing ? (
                        <div className="flex flex-col gap-4">
                          <InfoRow label="Role" value={selectedEmployee.role} />
                          <InfoRow label="Joining Date" value={selectedEmployee.joiningDate ? formatDate(selectedEmployee.joiningDate) : undefined} />
                          <InfoRow label="Type" value={employmentTypeLabel(selectedEmployee.employmentType)} />
                          <InfoRow
                            label="Designation"
                            value={selectedEmployee.designation?.title ?? selectedEmployee.designation?.name}
                          />
                          <InfoRow
                            label="Department"
                            value={selectedEmployee.department?.name ?? selectedEmployee.department?.title}
                          />
                          <InfoRow
                            label="Reporting Manager"
                            value={
                              selectedEmployee.reportingManager
                                ? selectedEmployee.reportingManager.employeeDetails?.name ||
                                  selectedEmployee.reportingManager.details?.name ||
                                  selectedEmployee.reportingManager.employeeId
                                : undefined
                            }
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Your existing Role / Department / Designation / Manager fields */}
                          {/* Role */} <div>
                            <label className="block text-sm font-medium mb-1"> Role </label>
                            <select value={editForm.role} onChange={(e) => setEditForm((prev) => ({ ...prev, role: e.target.value, }))} className="w-full border rounded-lg px-3 py-2" >
                              <option value="EMPLOYEE">Employee</option>
                              <option value="HR">HR</option>
                              <option value="MANAGER">Manager</option>
                              <option value="ADMIN">Admin</option>
                            </select>

                          </div> {/* Department */}
                          <div>
                            <label className="block text-sm font-medium mb-1"> Department </label>
                            <select value={editForm.department} onChange={(e) => setEditForm((prev) => ({ ...prev, department: e.target.value, }))} className="w-full border rounded-lg px-3 py-2" >
                              <option value="">Select Department</option>
                              {departments.map((dept) => (<option key={dept._id} value={dept._id}> {dept.name} </option>))}
                            </select>
                          </div>
                          {/* Designation */}
                          <div>
                            <label className="block text-sm font-medium mb-1"> Designation </label>
                            <select value={editForm.designation} onChange={(e) => setEditForm((prev) => ({ ...prev, designation: e.target.value, }))} className="w-full border rounded-lg px-3 py-2" >
                              <option value="">Select Designation</option>
                              {designations.map((designation) => (<option key={designation._id} value={designation._id} > {designation.title} </option>))}
                            </select>
                          </div>
                          {/* Reporting Manager */} <div>
                            <label className="block text-sm font-medium mb-1"> Reporting Manager </label>
                            <select value={editForm.reportingManager} onChange={(e) => setEditForm((prev) => ({ ...prev, reportingManager: e.target.value, }))} className="w-full border rounded-lg px-3 py-2" >
                              <option value="">Select Manager</option>
                              {employees.filter((e) => e._id !== selectedEmployee._id).map((emp) => (<option key={emp._id} value={emp._id}> {emp.employeeDetails?.name || emp.email} </option>))}
                            </select>
                          </div>
                          {/* Joining Date */}
                          <div>
                            <label htmlFor="edit-joining-date" className="block text-sm font-medium mb-1"> Joining Date </label>
                            <input id="edit-joining-date" type="date" value={editForm.joiningDate} onChange={(e) => setEditForm((prev) => ({ ...prev, joiningDate: e.target.value }))} className="w-full border rounded-lg px-3 py-2" />
                          </div>
                          {/* Employment Type */}
                          <div>
                            <label htmlFor="edit-employment-type" className="block text-sm font-medium mb-1"> Employment Type </label>
                            <select id="edit-employment-type" value={editForm.employmentType} onChange={(e) => setEditForm((prev) => ({ ...prev, employmentType: e.target.value }))} className="w-full border rounded-lg px-3 py-2" >
                              {EMPLOYMENT_TYPES.map((t) => (<option key={t.value} value={t.value}>{t.label}</option>))}
                            </select>
                          </div>
                        </div>
                      )}

                      <div className="flex justify-end mt-4">
                        {!isEditing ? (
                          <button
                            onClick={() => setIsEditing(true)}
                            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                          >
                            Edit Assignment
                          </button>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              onClick={() => setIsEditing(false)}
                              className="px-4 py-2 text-sm border rounded-lg"
                            >
                              Cancel
                            </button>

                            <button
                              onClick={handleUpdateAssignment}
                              disabled={actionLoading}
                              className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg"
                            >
                              Save Changes
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* work week */}
                {selectedEmployee.workWeek && (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100">
                          <CalendarDays className="h-4 w-4 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">Work week</p>
                          <p className="text-xs text-gray-500">
                            {selectedEmployee.workWeek.name} · {selectedEmployee.workWeek.label}
                            {selectedEmployee.workWeek.effectiveFrom && ` · since ${formatKey(selectedEmployee.workWeek.effectiveFrom)}`}
                          </p>
                          <div className="mt-2">
                            <WeekStrip days={selectedEmployee.workWeek.days} />
                          </div>
                        </div>
                      </div>
                      {selectedEmployee.role !== "ADMIN" && (
                        <button
                          onClick={() =>
                            setWorkWeekFor({
                              ids: [selectedEmployee.employeeId],
                              title: selectedEmployee.employeeDetails?.name || selectedEmployee.employeeId,
                            })
                          }
                          className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-gray-50"
                        >
                          Change
                        </button>
                      )}
                    </div>
                    {(selectedEmployee.workWeekHistory?.length ?? 0) > 1 && (
                      <details className="mt-3 border-t border-gray-200 pt-3 text-xs">
                        <summary className="cursor-pointer font-medium text-gray-600">History</summary>
                        <ol className="mt-2 space-y-1.5">
                          {selectedEmployee.workWeekHistory!.map((h) => (
                            <li key={`${h.workWeek}-${h.effectiveFrom}`} className="flex flex-wrap gap-x-2 text-gray-600">
                              <span className="w-24 shrink-0 tabular-nums text-gray-400">{formatKey(h.effectiveFrom)}</span>
                              <span className="font-medium text-gray-800">{h.name}</span>
                              <span>{h.label}</span>
                              {h.by && <span className="text-gray-400">by {h.by}</span>}
                            </li>
                          ))}
                        </ol>
                      </details>
                    )}
                  </div>
                )}

                {/* everything about the person, editable */}
                {selectedEmployee.role !== "ADMIN" && (
                  <ProfileDetails
                    key={selectedEmployee.employeeId}
                    employeeId={selectedEmployee.employeeId}
                    details={selectedEmployee.employeeDetails ?? {}}
                    onSaved={(saved) => {
                      setSelectedEmployee((prev) =>
                        prev ? { ...prev, employeeDetails: { ...(prev.employeeDetails ?? {}), ...saved } } : prev,
                      );
                      fetchEmployees();
                    }}
                  />
                )}

                {/* documents */}
                {selectedEmployee.employeeDetails && (
                  <div className="rounded-xl border border-gray-200 bg-gray-50 overflow-hidden">
                    <button
                      onClick={() =>
                        setDropdowns((prev) => ({
                          ...prev,
                          documents: !prev.documents,
                        }))
                      }
                      className="w-full flex items-center justify-between rounded-t-xl border border-gray-200 bg-gray-50 px-4 py-3 hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100">
                          <FileText className="h-4 w-4 text-blue-600" />
                        </div>

                        <div className="text-left">
                          <p className="text-sm font-semibold text-gray-900">
                            Documents
                          </p>
                          <p className="text-xs text-gray-500">
                            Aadhaar, PAN & profile photo ·{" "}
                            {DOCUMENTS.filter(({ key }) => selectedEmployee.employeeDetails?.[key]?.url).length} of{" "}
                            {DOCUMENTS.length} uploaded
                          </p>
                        </div>
                      </div>

                      <ChevronDown
                        className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${dropdowns.documents ? "rotate-180" : ""
                          }`}
                      />
                    </button>
                    {
                      dropdowns.documents && (
                        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                          {DOCUMENTS.map(({ key, label }) => (
                            <DocumentCard
                              key={`${key}:${selectedEmployee.employeeDetails?.[key]?.url ?? ""}`}
                              url={selectedEmployee.employeeDetails?.[key]?.url}
                              label={label}
                              fileName={`${selectedEmployee.employeeId}-${key}`}
                            />
                          ))}
                        </div>
                      )
                    }
                  </div>
                )}

                {/* password manager */}
                <div className="rounded-xl border border-gray-100 p-4">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Password</p>
                  <PasswordManager
                    key={selectedEmployee._id}
                    selectedEmployee={selectedEmployee}
                    onSave={handleUpdatePassword}
                    isLoading={passwordLoading}
                  />
                </div>
              </div>

              {/* modal footer */}
              <div className="flex justify-between items-center px-6 py-4 border-t border-gray-100 bg-gray-50/50">
                <button
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm rounded-lg bg-white border border-gray-200 hover:bg-gray-50 transition"
                >
                  Close
                </button>

                {selectedEmployee.verificationStatus !== "APPROVED" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleVerification(selectedEmployee.employeeId, "REJECTED")}
                      disabled={actionLoading}
                      className="px-4 py-2 text-sm font-medium rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition disabled:opacity-40"
                    >
                      {actionLoading ? "Processing…" : "Reject"}
                    </button>
                    <button
                      onClick={() => handleVerification(selectedEmployee.employeeId, "APPROVED")}
                      disabled={actionLoading}
                      className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition disabled:opacity-40"
                    >
                      {actionLoading ? "Processing…" : "Approve"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── bulk action bar ── */}
        {selected.length > 0 && (
          <div
            role="region"
            aria-label="Bulk actions"
            className="sticky bottom-4 z-30 mx-auto flex w-fit items-center gap-3 rounded-full bg-[#121415] py-2 pl-5 pr-2 text-sm text-white shadow-xl"
          >
            <span className="tabular-nums">{selected.length} selected</span>
            <button
              onClick={() => setWorkWeekFor({ ids: selected })}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-medium text-gray-900 transition hover:bg-gray-100"
            >
              <CalendarDays size={14} /> Assign work week
            </button>
            <button onClick={() => setSelected([])} aria-label="Clear selection" className="rounded-full p-1.5 text-gray-300 hover:bg-white/10 hover:text-white">
              <X size={16} />
            </button>
          </div>
        )}
      </div>

      {confirmToggle && (
        <ConfirmDialog
          title={`${confirmToggle.isActive ? "Deactivate" : "Activate"} ${confirmToggle.name}?`}
          confirmLabel={confirmToggle.isActive ? "Deactivate" : "Activate"}
          tone={confirmToggle.isActive ? "danger" : "success"}
          busy={actionLoading}
          onCancel={() => setConfirmToggle(null)}
          onConfirm={() => handleToggleActive(confirmToggle.employeeId, confirmToggle.isActive)}
        >
          {confirmToggle.isActive ? (
            <>
              <p>
                <span className="font-medium text-gray-900">{confirmToggle.employeeId}</span> will be signed out right
                away and won&apos;t be able to log in, mark attendance or apply for leave.
              </p>
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Inactive employees are left out of payroll payouts. If they still need to be paid for days worked,
                generate their final payout first.
              </p>
            </>
          ) : (
            <p>
              <span className="font-medium text-gray-900">{confirmToggle.employeeId}</span> will be able to log in again
              and will be included in payroll payouts.
            </p>
          )}
        </ConfirmDialog>
      )}

      {workWeekFor && (
        <AssignWorkWeekDialog
          employeeIds={workWeekFor.ids}
          title={workWeekFor.title}
          onClose={() => setWorkWeekFor(null)}
          onDone={() => {
            setSelected([]);
            // Show the new work week and history in the open details modal
            if (modalOpen && selectedEmployee && workWeekFor.ids.includes(selectedEmployee.employeeId)) {
              handleViewDetails(selectedEmployee.employeeId);
            }
          }}
        />
      )}
    </>
  );
}