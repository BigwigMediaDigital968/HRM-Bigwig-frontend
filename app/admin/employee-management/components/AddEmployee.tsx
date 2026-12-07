"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import { useApi } from "@/app/Hooks/useApi";
import { EMPLOYMENT_TYPES, todayKey } from "@/app/utils/format";
import { useWorkWeeks } from "@/app/Hooks/useWorkWeeks";
import WeekStrip from "@/app/components/work-week/WeekStrip";

type NewEmployeeRole = "EMPLOYEE" | "HR" | "MANAGER";

export default function AddEmployee({ onSuccess, employees, designations, departments, isOpen,
    onClose }: { onSuccess?: () => void; employees: any[], designations: any[], departments: any[], isOpen: boolean, onClose: () => void }) {
    const api = useApi();

    const [email, setEmail] = useState("");
    const [newEmpRole, setNewEmpRole] = useState<NewEmployeeRole>("EMPLOYEE");
    const [newDesignation, setNewDesignation] = useState("");
    const [newDepartment, setNewDepartment] = useState("");
    const [newReportingManager, setNewReportingManager] = useState("");
    const [joiningDate, setJoiningDate] = useState(todayKey());
    const [employmentType, setEmploymentType] = useState("FULL_TIME");
    // "" = the default work week (the server picks it)
    const [workWeek, setWorkWeek] = useState("");
    const { data: workWeeks = [] } = useWorkWeeks();
    const chosenWeek = workWeeks.find((w) => (workWeek ? w._id === workWeek : w.isDefault));

    const [loading, setLoading] = useState(false);
    const [createdEmployee, setCreatedEmployee] = useState<any>(null);


    /* ── create employee ── */
    const handleAddEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setCreatedEmployee(null);
        try {
            const data = await api("/api/admin/create-employee", {
                method: "POST",
                body: JSON.stringify({
                    email,
                    role: newEmpRole,
                    designation: newDesignation || undefined,
                    department: newDepartment || undefined,
                    reportingManager: newReportingManager || undefined,
                    joiningDate,
                    employmentType,
                    workWeek: workWeek || undefined,
                }),
            });
            setCreatedEmployee(data.data);
            setEmail("");
            setNewEmpRole("EMPLOYEE");
            setNewDesignation("");
            setNewDepartment("");
            setNewReportingManager("");
            setJoiningDate(todayKey());
            setEmploymentType("FULL_TIME");
            setWorkWeek("");
            onSuccess?.();
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };


    if (!isOpen) return null;

    // console.log("designations", designations);
    // console.log("departments", departments);
    // console.log("employees", employees);

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl">
                {/* Header */}
                <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4">
                    <h2 className="text-base font-semibold text-gray-900">
                        Add Employee
                    </h2>

                    <button
                        onClick={onClose}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
                    >
                        ✕
                    </button>
                </div>

                {/* Existing Content */}
                <div className="p-6">
                    <form onSubmit={handleAddEmployee} className="space-y-4">
                        {/* email */}
                        <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                Email
                            </label>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                placeholder="employee@company.com"
                                className="mt-1.5 w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            />
                        </div>

                        {/* role */}
                        <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                Role
                            </label>
                            <select
                                value={newEmpRole}
                                onChange={(e) =>
                                    setNewEmpRole(e.target.value as NewEmployeeRole)
                                }
                                className="mt-1.5 w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                                <option value="EMPLOYEE">Employee</option>
                                <option value="HR">HR</option>
                                <option value="MANAGER">Manager</option>
                            </select>
                        </div>

                        {/* joining date + employment type */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="joining-date" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Joining Date
                                </label>
                                <input
                                    id="joining-date"
                                    type="date"
                                    value={joiningDate}
                                    onChange={(e) => setJoiningDate(e.target.value)}
                                    required
                                    className="mt-1.5 w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                />
                            </div>
                            <div>
                                <label htmlFor="employment-type" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                    Employment Type
                                </label>
                                <select
                                    id="employment-type"
                                    value={employmentType}
                                    onChange={(e) => setEmploymentType(e.target.value)}
                                    className="mt-1.5 w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                >
                                    {EMPLOYMENT_TYPES.map((t) => (
                                        <option key={t.value} value={t.value}>{t.label}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* work week (from the joining date) */}
                        <div>
                            <label htmlFor="work-week" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                Work Week
                            </label>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3">
                                <select
                                    id="work-week"
                                    value={workWeek}
                                    onChange={(e) => setWorkWeek(e.target.value)}
                                    className="min-w-0 flex-1 text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                >
                                    {workWeeks.map((w) => (
                                        <option key={w._id} value={w.isDefault ? "" : w._id}>
                                            {w.name} · {w.label}{w.isDefault ? " (default)" : ""}
                                        </option>
                                    ))}
                                </select>
                                {chosenWeek && <WeekStrip days={chosenWeek.days} size="sm" />}
                            </div>
                        </div>

                        {/* designation */}
                        <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                Designation
                            </label>
                            <select
                                value={newDesignation}
                                onChange={(e) => setNewDesignation(e.target.value)}
                                className="mt-1.5 w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                                <option value="">— Select —</option>
                                {designations.map((d) => (
                                    <option key={d._id} value={d._id}>
                                        {d.title}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* department */}
                        <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                Department
                            </label>
                            <select
                                value={newDepartment}
                                onChange={(e) => setNewDepartment(e.target.value)}
                                className="mt-1.5 w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                                <option value="">— Select —</option>
                                {departments.map((d) => (
                                    <option key={d._id} value={d._id}>
                                        {d.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* reporting manager */}
                        <div>
                            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                                Reporting Manager
                            </label>
                            <select
                                value={newReportingManager}
                                onChange={(e) =>
                                    setNewReportingManager(e.target.value)
                                }
                                className="mt-1.5 w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                                <option value="">— None —</option>
                                {employees
                                    .map((e) => (
                                        <option key={e._id} value={e._id}>
                                            {e.employeeDetails?.name ||
                                                e.employeeId}{" "}
                                            ({e.role})
                                        </option>
                                    ))}
                            </select>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-lg transition"
                        >
                            {loading ? "Creating…" : "Create Account"}
                        </button>
                    </form>

                    {createdEmployee && (
                        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/60 p-4">
                        <div className="w-full max-w-md rounded-2xl bg-white p-6 text-sm space-y-1 shadow-2xl">
                            <p className="text-base font-semibold text-emerald-700 mb-1">
                                ✓ Employee created
                            </p>
                            <p className="text-xs text-gray-400 mb-3">
                                Share these login details with the employee.
                            </p>
                            <p className="text-gray-600">
                                <span className="text-gray-400">ID:</span>{" "}
                                {createdEmployee.employeeId}
                            </p>
                            <p className="text-gray-600">
                                <span className="text-gray-400">Email:</span>{" "}
                                {createdEmployee.email}
                            </p>

                            <p className="text-gray-600">
                                <span className="text-gray-400">Role:</span>{" "}
                                {createdEmployee.role}
                            </p>

                            {createdEmployee.designation && (
                                <p className="text-gray-600">
                                    <span className="text-gray-400">
                                        Designation:
                                    </span>{" "}
                                    {designations.find((d) => d._id === createdEmployee.designation)?.title ?? createdEmployee.designation}
                                </p>
                            )}

                            {createdEmployee.department && (
                                <p className="text-gray-600">
                                    <span className="text-gray-400">
                                        Department:
                                    </span>{" "}
                                    {departments.find((d) => d._id === createdEmployee.department)?.name ?? createdEmployee.department}
                                </p>
                            )}

                            <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                                <p className="text-xs text-amber-600 font-medium mb-0.5">
                                    Password
                                </p>
                                <p className="font-mono text-amber-800 font-semibold">
                                    {createdEmployee.password ?? createdEmployee.temporaryPassword}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={async () => {
                                    const text = [
                                        "Hello,",
                                        "",
                                        "Your employee account has been created on the BigWig Media Digital HRM portal.",
                                        "",
                                        "Login details:",
                                        `Employee ID: ${createdEmployee.employeeId}`,
                                        `Email: ${createdEmployee.email}`,
                                        `Password: ${createdEmployee.password ?? createdEmployee.temporaryPassword}`,
                                        "",
                                        "Login here: https://admin.bigwigmediadigital.com/employee/login",
                                        "",
                                        "Next steps: please log in and upload your documents so your profile can be verified.",
                                        "",
                                        "Regards,",
                                        "BigWig Media Digital",
                                    ].join("\n");
                                    try {
                                        await navigator.clipboard.writeText(text);
                                        toast.success("Message copied");
                                    } catch {
                                        toast.error("Could not copy");
                                    }
                                }}
                                className="mt-2 w-full rounded-lg border border-emerald-300 bg-white py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                            >
                                Copy message with login details
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setCreatedEmployee(null);
                                    onClose();
                                }}
                                className="mt-2 w-full rounded-lg bg-blue-600 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
                            >
                                Done
                            </button>
                        </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}