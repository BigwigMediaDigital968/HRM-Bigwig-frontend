"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Plus, Trash2, X } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useApi } from "@/app/Hooks/useApi";
import { employmentTypeLabel, errorMessage, formatDate, formatINR, toDateInput, todayKey } from "@/app/utils/format";

/* ───────────────────────── types ───────────────────────── */

type ComponentType = "EARNING" | "DEDUCTION";

interface SalaryComponent {
  name: string;
  type: ComponentType;
  amount: number;
}

interface SalaryRevision {
  _id: string;
  effectiveFrom: string;
  components: SalaryComponent[];
  monthlyGross: number;
  totalDeductions: number;
  netPay: number;
  note?: string;
  createdBy: string;
  createdAt: string;
}

interface EmployeeInfo {
  _id: string;
  employeeId: string;
  email: string;
  name: string | null;
  isActive: boolean;
  joiningDate: string | null;
  employmentType?: string;
  department: string | null;
  designation: string | null;
}

interface SalaryRow {
  employee: EmployeeInfo;
  current: SalaryRevision | null;
  upcoming: SalaryRevision | null;
}

interface FormRow {
  id: number;
  name: string;
  type: ComponentType;
  amount: string;
}

const DEFAULT_ROWS: Omit<FormRow, "id">[] = [
  { name: "Basic", type: "EARNING", amount: "" },
  { name: "HRA", type: "EARNING", amount: "" },
  { name: "Special Allowance", type: "EARNING", amount: "" },
];

const inputCls =
  "w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white";

let rowSeq = 0;
const withIds = (rows: Omit<FormRow, "id">[]): FormRow[] => rows.map((r) => ({ ...r, id: ++rowSeq }));

/* ───────────────────────── page ───────────────────────── */

export default function SalaryPage() {
  const { token } = useAuth();
  const api = useApi();

  const [rows, setRows] = useState<SalaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [openEmployeeId, setOpenEmployeeId] = useState<string | null>(null);

  const fetchRows = useCallback(async () => {
    try {
      const data = await api("/api/salary");
      setRows(data.data ?? []);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (token) fetchRows();
  }, [token, fetchRows]);

  const q = search.trim().toLowerCase();
  const visible = rows.filter((r) => {
    if (!showInactive && !r.employee.isActive) return false;
    if (!q) return true;
    const e = r.employee;
    return [e.employeeId, e.email, e.name, e.department].some((v) => v?.toLowerCase().includes(q));
  });

  const withoutSalary = rows.filter((r) => r.employee.isActive && !r.current && !r.upcoming).length;
  const monthlyTotal = rows
    .filter((r) => r.employee.isActive && r.current)
    .reduce((sum, r) => sum + (r.current?.monthlyGross ?? 0), 0);

  return (
    <div className="space-y-4 px-4 pb-8 pt-2 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Active employees" value={String(rows.filter((r) => r.employee.isActive).length)} />
        <Stat label="Monthly gross (current)" value={formatINR(monthlyTotal)} />
        <Stat label="Without salary" value={String(withoutSalary)} warn={withoutSalary > 0} />
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, ID, email or department"
          aria-label="Search employees"
          className={`${inputCls} sm:max-w-sm`}
        />
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Show inactive
        </label>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border overflow-x-auto">
        <table className="w-full text-left min-w-[760px]">
          <thead className="bg-gray-50 border-b">
            <tr className="text-xs uppercase tracking-wide text-gray-500">
              <th className="px-4 py-3 sm:px-6 font-semibold">Employee</th>
              <th className="px-4 py-3 sm:px-6 font-semibold">Department</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Gross / month</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Net / month</th>
              <th className="px-4 py-3 sm:px-6 font-semibold">Effective from</th>
              <th className="px-4 py-3 sm:px-6 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y text-sm">
            {loading ? (
              <tr><td colSpan={6} className="px-6 py-10 text-center text-gray-500">Loading salaries…</td></tr>
            ) : error ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center">
                  <p className="text-red-600">{error}</p>
                  <button onClick={() => { setLoading(true); fetchRows(); }} className="mt-2 text-blue-600 hover:underline">Try again</button>
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-10 text-center text-gray-500">{q ? "No employees match your search." : "No employees yet."}</td></tr>
            ) : (
              visible.map(({ employee, current, upcoming }) => (
                <tr key={employee._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 sm:px-6">
                    <p className="font-medium text-gray-900">
                      {employee.name || employee.email}
                      {!employee.isActive && <span className="ml-2 text-xs text-gray-400">(inactive)</span>}
                    </p>
                    <p className="text-xs text-gray-500">{employee.employeeId}</p>
                  </td>
                  <td className="px-4 py-3 sm:px-6 text-gray-600">{employee.department || "—"}</td>
                  <td className="px-4 py-3 sm:px-6 text-right tabular-nums font-medium">{current ? formatINR(current.monthlyGross) : "—"}</td>
                  <td className="px-4 py-3 sm:px-6 text-right tabular-nums">{current ? formatINR(current.netPay) : "—"}</td>
                  <td className="px-4 py-3 sm:px-6 whitespace-nowrap">
                    {current ? formatDate(current.effectiveFrom) : <span className="text-amber-600">Not set</span>}
                    {upcoming && (
                      <p className="text-xs text-blue-600">
                        Revision on {formatDate(upcoming.effectiveFrom)}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 sm:px-6 text-right">
                    <button
                      onClick={() => setOpenEmployeeId(employee.employeeId)}
                      className={`px-3 py-1.5 text-sm rounded-lg ${
                        current || upcoming
                          ? "border border-slate-200 hover:bg-slate-50"
                          : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                    >
                      {current || upcoming ? "Manage" : "Set Salary"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {openEmployeeId && (
        <SalaryPanel
          employeeId={openEmployeeId}
          onClose={() => setOpenEmployeeId(null)}
          onChanged={fetchRows}
        />
      )}
    </div>
  );
}

/* ───────────────────────── side panel ───────────────────────── */

function SalaryPanel({ employeeId, onClose, onChanged }: { employeeId: string; onClose: () => void; onChanged: () => void }) {
  const api = useApi();

  const [employee, setEmployee] = useState<EmployeeInfo | null>(null);
  const [history, setHistory] = useState<SalaryRevision[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [effectiveFrom, setEffectiveFrom] = useState(todayKey());
  const [formRows, setFormRows] = useState<FormRow[]>(withIds(DEFAULT_ROWS));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api(`/api/salary/${employeeId}`);
      setEmployee(data.employee);
      setError("");
      setHistory(data.history);
      setCurrentId(data.current?._id ?? null);

      // Start the form from the newest revision, or the default rows
      const latest: SalaryRevision | undefined = data.history[0];
      setFormRows(
        withIds(
          latest
            ? latest.components.map((c: SalaryComponent) => ({ ...c, amount: String(c.amount) }))
            : DEFAULT_ROWS,
        ),
      );
      const joining = toDateInput(data.employee.joiningDate);
      setEffectiveFrom(latest ? todayKey() : joining || todayKey());
      setNote("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [api, employeeId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const totals = useMemo(() => {
    const sum = (type: ComponentType) =>
      formRows.filter((r) => r.type === type).reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const gross = sum("EARNING");
    const deductions = sum("DEDUCTION");
    return { gross, deductions, net: gross - deductions };
  }, [formRows]);

  const updateRow = (id: number, patch: Partial<FormRow>) =>
    setFormRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const removeRow = (id: number) => setFormRows((rows) => rows.filter((r) => r.id !== id));
  const addRow = (type: ComponentType) =>
    setFormRows((rows) => [...rows, ...withIds([{ name: "", type, amount: "" }])]);

  const formError = (() => {
    const filled = formRows.filter((r) => r.name.trim() || r.amount);
    if (filled.some((r) => !r.name.trim())) return "Every component needs a name.";
    if (filled.some((r) => r.amount === "" || !Number.isInteger(Number(r.amount)) || Number(r.amount) < 0)) {
      return "Amounts must be whole rupees (0 or more).";
    }
    const names = filled.map((r) => r.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) return "Component names must be unique.";
    if (totals.gross <= 0) return "Add at least one earning above ₹0.";
    if (totals.net < 0) return "Deductions cannot be more than gross pay.";
    return "";
  })();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formError) return;
    setSaving(true);
    try {
      const components = formRows
        .filter((r) => r.name.trim() || r.amount)
        .map((r) => ({ name: r.name.trim(), type: r.type, amount: Number(r.amount) }));
      await api(`/api/salary/${employeeId}`, {
        method: "POST",
        body: JSON.stringify({ effectiveFrom, components, note }),
      });
      toast.success("Salary saved");
      onChanged();
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deleteLatest = async (rev: SalaryRevision) => {
    if (!window.confirm(`Delete the revision effective ${formatDate(rev.effectiveFrom)}? This cannot be undone.`)) return;
    try {
      await api(`/api/salary/${employeeId}/${rev._id}`, { method: "DELETE" });
      toast.success("Revision deleted");
      onChanged();
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const today = todayKey();

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Salary"
        className="h-full w-full max-w-xl bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b">
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900 truncate">{employee?.name || employee?.email || employeeId}</h3>
            {employee && (
              <p className="text-xs text-gray-500 mt-0.5">
                {employee.employeeId} · {employmentTypeLabel(employee.employmentType)}
                {employee.designation ? ` · ${employee.designation}` : ""} · Joined{" "}
                {employee.joiningDate ? formatDate(employee.joiningDate) : "—"}
              </p>
            )}
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-gray-400 hover:text-gray-700">
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <p className="px-6 py-10 text-center text-sm text-gray-500">Loading…</p>
          ) : error ? (
            <div className="px-6 py-10 text-center text-sm">
              <p className="text-red-600">{error}</p>
              <button onClick={() => { setLoading(true); load(); }} className="mt-2 text-blue-600 hover:underline">Try again</button>
            </div>
          ) : (
            <>
              {/* ── form ── */}
              <form onSubmit={save} className="px-5 sm:px-6 py-5 space-y-4 border-b">
                <div className="flex items-end justify-between gap-4">
                  <h4 className="font-semibold text-gray-900">{history.length ? "New Revision" : "Set Salary"}</h4>
                  <div className="w-44">
                    <label htmlFor="effective-from" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Effective from</label>
                    <input
                      id="effective-from"
                      type="date"
                      required
                      min={toDateInput(employee?.joiningDate) || undefined}
                      value={effectiveFrom}
                      onChange={(e) => setEffectiveFrom(e.target.value)}
                      className={`${inputCls} mt-1.5`}
                    />
                  </div>
                </div>

                {(["EARNING", "DEDUCTION"] as const).map((type) => (
                  <fieldset key={type} className="space-y-2">
                    <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                      {type === "EARNING" ? "Earnings (monthly)" : "Deductions (monthly)"}
                    </legend>
                    {formRows.filter((r) => r.type === type).map((r) => (
                      <div key={r.id} className="flex gap-2">
                        <input
                          aria-label={`${type === "EARNING" ? "Earning" : "Deduction"} name`}
                          value={r.name}
                          maxLength={50}
                          onChange={(e) => updateRow(r.id, { name: e.target.value })}
                          placeholder={type === "EARNING" ? "e.g. Basic" : "e.g. PF"}
                          className={`${inputCls} flex-1`}
                        />
                        <div className="relative w-36">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">₹</span>
                          <input
                            aria-label={`${r.name || "Component"} amount`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            step={1}
                            value={r.amount}
                            onChange={(e) => updateRow(r.id, { amount: e.target.value })}
                            className={`${inputCls} pl-7 text-right tabular-nums`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRow(r.id)}
                          className="p-2 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                          aria-label={`Remove ${r.name || "component"}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => addRow(type)}
                      className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700"
                    >
                      <Plus size={14} /> Add {type === "EARNING" ? "earning" : "deduction"}
                    </button>
                  </fieldset>
                ))}

                <dl className="rounded-xl bg-slate-50 px-4 py-3 text-sm space-y-1">
                  <div className="flex justify-between"><dt className="text-gray-600">Gross</dt><dd className="tabular-nums font-medium">{formatINR(totals.gross)}</dd></div>
                  <div className="flex justify-between"><dt className="text-gray-600">Deductions</dt><dd className="tabular-nums">− {formatINR(totals.deductions)}</dd></div>
                  <div className="flex justify-between border-t pt-1 mt-1"><dt className="font-semibold">Net pay</dt><dd className={`tabular-nums font-semibold ${totals.net < 0 ? "text-red-600" : ""}`}>{formatINR(totals.net)}</dd></div>
                  <div className="flex justify-between text-xs text-gray-500"><dt>Annual gross</dt><dd className="tabular-nums">{formatINR(totals.gross * 12)}</dd></div>
                </dl>

                <div>
                  <label htmlFor="salary-note" className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Note (optional)</label>
                  <input
                    id="salary-note"
                    value={note}
                    maxLength={300}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Annual increment 2027"
                    className={`${inputCls} mt-1.5`}
                  />
                </div>

                {formError && <p className="text-sm text-red-600">{formError}</p>}

                <button
                  type="submit"
                  disabled={saving || !!formError}
                  className="w-full py-2.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save Salary"}
                </button>
                <p className="text-xs text-gray-500">
                  Saving adds a new revision. Earlier revisions are kept as history and never changed.
                </p>
              </form>

              {/* ── history ── */}
              <section className="px-5 sm:px-6 py-5">
                <h4 className="font-semibold text-gray-900 mb-3">History</h4>
                {history.length === 0 ? (
                  <p className="text-sm text-gray-500">No salary set yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {history.map((rev, i) => {
                      const key = toDateInput(rev.effectiveFrom);
                      const label = rev._id === currentId ? "Current" : key > today ? "Upcoming" : "Past";
                      const labelCls =
                        label === "Current" ? "bg-emerald-50 text-emerald-700" : label === "Upcoming" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500";
                      return (
                        <li key={rev._id} className="rounded-xl border">
                          <button
                            type="button"
                            onClick={() => setExpanded(expanded === rev._id ? null : rev._id)}
                            aria-expanded={expanded === rev._id}
                            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
                          >
                            <div>
                              <p className="text-sm font-medium">
                                From {formatDate(rev.effectiveFrom)}
                                <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${labelCls}`}>{label}</span>
                              </p>
                              <p className="text-xs text-gray-500">by {rev.createdBy}{rev.note ? ` · ${rev.note}` : ""}</p>
                            </div>
                            <div className="text-right text-sm tabular-nums">
                              <p className="font-medium">{formatINR(rev.monthlyGross)}</p>
                              <p className="text-xs text-gray-500">net {formatINR(rev.netPay)}</p>
                            </div>
                          </button>
                          {expanded === rev._id && (
                            <div className="border-t px-4 py-3 text-sm space-y-1">
                              {rev.components.map((c) => (
                                <div key={c.name} className="flex justify-between">
                                  <span className="text-gray-600">{c.name}</span>
                                  <span className={`tabular-nums ${c.type === "DEDUCTION" ? "text-red-600" : ""}`}>
                                    {c.type === "DEDUCTION" ? "− " : ""}{formatINR(c.amount)}
                                  </span>
                                </div>
                              ))}
                              {i === 0 && (
                                <button
                                  type="button"
                                  onClick={() => deleteLatest(rev)}
                                  className="mt-2 text-xs text-red-600 hover:underline"
                                >
                                  Delete this revision
                                </button>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="surface-glass rise p-2">
      <div className="rounded-2xl bg-white px-4 py-4 shadow-[0_1px_2px_rgb(18_20_21/0.04)]">
        <p className="text-sm text-gray-500">{label}</p>
        <p className={`mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${warn ? "text-amber-600" : "text-gray-900"}`}>{value}</p>
      </div>
    </div>
  );
}
