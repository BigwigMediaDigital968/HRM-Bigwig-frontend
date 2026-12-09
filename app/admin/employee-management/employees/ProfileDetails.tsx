"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { IdCard } from "lucide-react";
import { useApi } from "@/app/Hooks/useApi";

// Every detail an admin can edit. Keys match the API.
export interface ProfileFields {
  name?: string;
  contact?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  panNumber?: string;
  aadhaarNumber?: string;
  uan?: string;
  bankAccountName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  ifsc?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}
type Key = keyof ProfileFields;

interface Field {
  key: Key;
  label: string;
  placeholder?: string;
  type?: "text" | "date" | "gender" | "textarea";
  mono?: boolean;
  upper?: boolean;
  digits?: boolean; // keep digits (and spaces) only
  max?: number;
  check?: (v: string) => string; // error message or ""
  show?: (v: string) => string; // how it reads in view mode
  wide?: boolean;
}

const last4 = (v: string) => (v ? `XXXX XXXX ${v.slice(-4)}` : "");
const GENDERS: Record<string, string> = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Personal",
    fields: [
      { key: "name", label: "Full name", check: (v) => (v && v.trim().length < 2 ? "At least 2 letters" : "") },
      { key: "contact", label: "Phone", digits: true, max: 15, check: (v) => (!v || /^\d{10,15}$/.test(v) ? "" : "10 to 15 digits") },
      { key: "dateOfBirth", label: "Date of birth", type: "date", show: (v) => fmtKey(v) },
      { key: "gender", label: "Gender", type: "gender", show: (v) => GENDERS[v] ?? "" },
      { key: "address", label: "Address", type: "textarea", wide: true, max: 300 },
    ],
  },
  {
    title: "ID numbers",
    fields: [
      { key: "panNumber", label: "PAN", placeholder: "ABCDE1234F", mono: true, upper: true, max: 10, check: (v) => (!v || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v) ? "" : "Looks like ABCDE1234F") },
      { key: "aadhaarNumber", label: "Aadhaar", placeholder: "1234 5678 9012", mono: true, digits: true, max: 14, check: (v) => (!v || /^\d{12}$/.test(v.replace(/\s/g, "")) ? "" : "12 digits"), show: last4 },
      { key: "uan", label: "UAN (PF)", placeholder: "12 digits", mono: true, digits: true, max: 12, check: (v) => (!v || /^\d{12}$/.test(v) ? "" : "12 digits") },
    ],
  },
  {
    title: "Salary account",
    fields: [
      { key: "bankAccountName", label: "Account holder", max: 100 },
      { key: "bankName", label: "Bank", max: 100 },
      { key: "bankAccountNumber", label: "Account number", mono: true, digits: true, max: 18, check: (v) => (!v || /^\d{9,18}$/.test(v) ? "" : "9 to 18 digits"), show: (v) => (v ? `XXXX${v.slice(-4)}` : "") },
      { key: "ifsc", label: "IFSC", placeholder: "SBIN0001234", mono: true, upper: true, max: 11, check: (v) => (!v || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v) ? "" : "Looks like SBIN0001234") },
    ],
  },
  {
    title: "Emergency contact",
    fields: [
      { key: "emergencyContactName", label: "Contact name", max: 100 },
      { key: "emergencyContactPhone", label: "Contact phone", digits: true, max: 15, check: (v) => (!v || /^\d{10,15}$/.test(v) ? "" : "10 to 15 digits") },
    ],
  },
];
const ALL = SECTIONS.flatMap((s) => s.fields);

function fmtKey(key: string) {
  return key
    ? new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    : "";
}

const clean = (f: Field, v: string) => {
  let out = v.trim();
  if (f.key === "aadhaarNumber") out = out.replace(/\s/g, "");
  if (f.upper) out = out.toUpperCase();
  return out;
};

/** Everything about the person, viewable and editable by an admin. */
export default function ProfileDetails({
  employeeId,
  details,
  onSaved,
}: {
  employeeId: string;
  details: ProfileFields;
  onSaved: (saved: ProfileFields) => void;
}) {
  const api = useApi();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<Key, string>>({} as Record<Key, string>);
  const [saving, setSaving] = useState(false);

  const value = (k: Key) => (details[k] ?? "") as string;
  const errors = Object.fromEntries(ALL.map((f) => [f.key, f.check ? f.check(clean(f, form[f.key] ?? "")) : ""])) as Record<Key, string>;
  const invalid = ALL.some((f) => errors[f.key]);
  const filled = ALL.filter((f) => value(f.key)).length;

  const start = () => {
    setForm(Object.fromEntries(ALL.map((f) => [f.key, value(f.key)])) as Record<Key, string>);
    setEditing(true);
  };

  const save = async () => {
    // Send only what changed
    const changes: ProfileFields = {};
    for (const f of ALL) {
      const next = clean(f, form[f.key] ?? "");
      if (next !== value(f.key)) changes[f.key] = next;
    }
    if (!Object.keys(changes).length) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      const res = await api(`/api/admin/employee/${employeeId}/details`, { method: "PUT", body: JSON.stringify(changes) });
      toast.success(res.message);
      // Every key, so a cleared field clears on screen too
      onSaved(Object.fromEntries(ALL.map((f) => [f.key, res.data?.[f.key] ?? ""])) as ProfileFields);
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const input =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10";

  return (
    <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100">
            <IdCard className="h-4 w-4 text-blue-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900">Profile details</p>
            <p className="text-xs text-gray-500">
              Personal, ID, bank and emergency details · {filled} of {ALL.length} filled. PAN and Aadhaar print on payslips.
            </p>
          </div>
        </div>
        {!editing && (
          <button onClick={start} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium transition hover:bg-gray-50">
            Edit
          </button>
        )}
      </div>

      <div className="mt-3 space-y-4">
        {SECTIONS.map((section) => (
          <fieldset key={section.title}>
            <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">{section.title}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {section.fields.map((f) =>
                editing ? (
                  <label key={f.key} className={`text-xs font-medium text-gray-600 ${f.wide ? "sm:col-span-2" : ""}`}>
                    {f.label}
                    {f.type === "gender" ? (
                      <select aria-label={f.label} value={form[f.key] ?? ""} onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))} className={`${input} mt-1`}>
                        <option value="">Not set</option>
                        {Object.entries(GENDERS).map(([k, l]) => (
                          <option key={k} value={k}>{l}</option>
                        ))}
                      </select>
                    ) : f.type === "textarea" ? (
                      <textarea
                        aria-label={f.label}
                        rows={2}
                        maxLength={f.max}
                        value={form[f.key] ?? ""}
                        onChange={(e) => setForm((p) => ({ ...p, [f.key]: e.target.value }))}
                        className={`${input} mt-1`}
                      />
                    ) : (
                      <input
                        aria-label={f.label}
                        type={f.type === "date" ? "date" : "text"}
                        inputMode={f.digits ? "numeric" : undefined}
                        maxLength={f.max}
                        placeholder={f.placeholder}
                        value={form[f.key] ?? ""}
                        onChange={(e) => {
                          let v = e.target.value;
                          if (f.digits) v = v.replace(f.key === "aadhaarNumber" ? /[^\d\s]/g : /\D/g, "");
                          if (f.upper) v = v.toUpperCase();
                          setForm((p) => ({ ...p, [f.key]: v }));
                        }}
                        aria-invalid={!!errors[f.key]}
                        className={`${input} mt-1 ${f.mono ? "font-mono" : ""}`}
                      />
                    )}
                    {errors[f.key] && <span className="mt-1 block font-normal text-red-600">{errors[f.key]}</span>}
                  </label>
                ) : (
                  <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
                    <p className="text-xs text-gray-400">{f.label}</p>
                    <p className={`text-sm text-gray-900 ${f.mono ? "font-mono" : ""} whitespace-pre-line`}>
                      {(f.show ? f.show(value(f.key)) : value(f.key)) || <span className="font-sans text-gray-400">Not added</span>}
                    </p>
                  </div>
                ),
              )}
            </div>
          </fieldset>
        ))}
      </div>

      {editing && (
        <div className="mt-4 flex gap-2">
          <button
            onClick={save}
            disabled={saving || invalid}
            className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save details"}
          </button>
          <button onClick={() => setEditing(false)} className="rounded-lg px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
