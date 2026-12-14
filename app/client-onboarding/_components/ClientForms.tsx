"use client";

import { Plus, Star, Trash2 } from "lucide-react";
import type { Address, Contact } from "../_lib/types";
import { INDUSTRIES } from "../_lib/format";
import { Field, inputCls } from "./ui";
import Combobox from "./Combobox";

export type Details = {
  companyName: string;
  legalName: string;
  industry: string;
  website: string;
  gstin: string;
  pan: string;
  address: Address;
  notes: string;
};

export const emptyDetails = (): Details => ({
  companyName: "",
  legalName: "",
  industry: "",
  website: "",
  gstin: "",
  pan: "",
  address: { line1: "", line2: "", city: "", state: "", pincode: "", country: "India" },
  notes: "",
});

// Same checks as the API, so mistakes show while typing
export const detailErrors = (d: Details) => {
  const e: Partial<Record<"companyName" | "gstin" | "pan", string>> = {};
  if (!d.companyName.trim()) e.companyName = "Company name is required";
  if (d.gstin && !/^[0-9A-Z]{15}$/.test(d.gstin.trim().toUpperCase())) e.gstin = "15 letters and digits";
  if (d.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(d.pan.trim().toUpperCase())) e.pan = "Like ABCDE1234F";
  return e;
};

export const contactErrors = (contacts: Contact[]) =>
  contacts.map((c) => {
    if (!c.name?.trim()) return "Name is required";
    if (c.email && !/^\S+@\S+\.\S+$/.test(c.email.trim())) return "Email isn't valid";
    if (c.phone && !/^[+\d][\d\s-]{5,19}$/.test(c.phone.trim())) return "Phone isn't valid";
    return "";
  });

export function DetailsFields({ value, onChange, showErrors }: { value: Details; onChange: (d: Details) => void; showErrors?: boolean }) {
  const set = (patch: Partial<Details>) => onChange({ ...value, ...patch });
  const setAddr = (patch: Partial<Address>) => onChange({ ...value, address: { ...value.address, ...patch } });
  const err = showErrors ? detailErrors(value) : {};

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name *" htmlFor="d-company" error={err.companyName} className="sm:col-span-2">
          <input id="d-company" value={value.companyName} onChange={(e) => set({ companyName: e.target.value })} className={inputCls} placeholder="e.g. Acme Foods" autoFocus />
        </Field>
        <Field label="Industry" htmlFor="d-industry">
          <Combobox id="d-industry" value={value.industry} onChange={(industry) => set({ industry })} options={INDUSTRIES} placeholder="Search or type" />
        </Field>
        <Field label="Website" htmlFor="d-website">
          <input id="d-website" value={value.website} onChange={(e) => set({ website: e.target.value })} className={inputCls} placeholder="acme.com" />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Tax &amp; legal (optional)</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Legal / registered name" htmlFor="d-legal" className="sm:col-span-3">
            <input id="d-legal" value={value.legalName} onChange={(e) => set({ legalName: e.target.value })} className={inputCls} placeholder="If different from the company name" />
          </Field>
          <Field label="GSTIN" htmlFor="d-gst" error={err.gstin}>
            <input id="d-gst" value={value.gstin} onChange={(e) => set({ gstin: e.target.value.toUpperCase() })} className={`${inputCls} uppercase`} maxLength={15} placeholder="22AAAAA0000A1Z5" />
          </Field>
          <Field label="PAN" htmlFor="d-pan" error={err.pan}>
            <input id="d-pan" value={value.pan} onChange={(e) => set({ pan: e.target.value.toUpperCase() })} className={`${inputCls} uppercase`} maxLength={10} placeholder="ABCDE1234F" />
          </Field>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Address (optional)</p>
        <div className="grid gap-4 sm:grid-cols-6">
          <Field label="Address line 1" htmlFor="d-l1" className="sm:col-span-6">
            <input id="d-l1" value={value.address.line1 ?? ""} onChange={(e) => setAddr({ line1: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Address line 2" htmlFor="d-l2" className="sm:col-span-6">
            <input id="d-l2" value={value.address.line2 ?? ""} onChange={(e) => setAddr({ line2: e.target.value })} className={inputCls} />
          </Field>
          <Field label="City" htmlFor="d-city" className="sm:col-span-2">
            <input id="d-city" value={value.address.city ?? ""} onChange={(e) => setAddr({ city: e.target.value })} className={inputCls} />
          </Field>
          <Field label="State" htmlFor="d-state" className="sm:col-span-2">
            <input id="d-state" value={value.address.state ?? ""} onChange={(e) => setAddr({ state: e.target.value })} className={inputCls} />
          </Field>
          <Field label="PIN code" htmlFor="d-pin" className="sm:col-span-2">
            <input id="d-pin" value={value.address.pincode ?? ""} onChange={(e) => setAddr({ pincode: e.target.value })} className={inputCls} inputMode="numeric" maxLength={12} />
          </Field>
        </div>
      </div>

      <Field label="Notes (optional)" htmlFor="d-notes">
        <textarea id="d-notes" value={value.notes} onChange={(e) => set({ notes: e.target.value })} rows={3} className={`${inputCls} h-auto py-2`} placeholder="Anything the team should know" />
      </Field>
    </div>
  );
}

export function ContactsEditor({ value, onChange, showErrors }: { value: Contact[]; onChange: (c: Contact[]) => void; showErrors?: boolean }) {
  const set = (i: number, patch: Partial<Contact>) => onChange(value.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const makePrimary = (i: number) => onChange(value.map((c, j) => ({ ...c, isPrimary: j === i })));
  const remove = (i: number) => {
    const next = value.filter((_, j) => j !== i);
    if (next.length && !next.some((c) => c.isPrimary)) next[0] = { ...next[0], isPrimary: true };
    onChange(next);
  };
  const add = () => onChange([...value, { name: "", designation: "", email: "", phone: "", isPrimary: value.length === 0 }]);
  const errors = showErrors ? contactErrors(value) : [];

  return (
    <div className="space-y-3">
      {value.length === 0 && (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-gray-500">
          No contacts yet. Add one to send emails and WhatsApp messages to the client.
        </p>
      )}
      {value.map((c, i) => (
        <div key={i} className={`rounded-2xl border p-4 ${c.isPrimary ? "border-gray-900" : ""}`}>
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => makePrimary(i)}
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${c.isPrimary ? "text-gray-900" : "text-gray-400 hover:text-gray-700"}`}
              aria-pressed={!!c.isPrimary}
            >
              <Star size={14} className={c.isPrimary ? "fill-current" : ""} /> {c.isPrimary ? "Primary contact" : "Make primary"}
            </button>
            <button type="button" onClick={() => remove(i)} className="grid h-8 w-8 place-items-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${c.name || "contact"}`}>
              <Trash2 size={15} />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name *" htmlFor={`c-name-${i}`}>
              <input id={`c-name-${i}`} value={c.name} onChange={(e) => set(i, { name: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Designation" htmlFor={`c-role-${i}`}>
              <input id={`c-role-${i}`} value={c.designation ?? ""} onChange={(e) => set(i, { designation: e.target.value })} className={inputCls} placeholder="e.g. Marketing Head" />
            </Field>
            <Field label="Email" htmlFor={`c-email-${i}`}>
              <input id={`c-email-${i}`} type="email" value={c.email ?? ""} onChange={(e) => set(i, { email: e.target.value })} className={inputCls} />
            </Field>
            <Field label="Phone / WhatsApp" htmlFor={`c-phone-${i}`}>
              <input id={`c-phone-${i}`} type="tel" value={c.phone ?? ""} onChange={(e) => set(i, { phone: e.target.value })} className={inputCls} placeholder="98765 43210" />
            </Field>
          </div>
          {errors[i] && <p className="mt-2 text-xs text-red-600">{errors[i]}</p>}
        </div>
      ))}
      <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-medium text-blue-600 hover:bg-gray-50">
        <Plus size={16} /> Add contact
      </button>
    </div>
  );
}

// Strip empty strings so the API stores only what was filled in
export const cleanDetails = (d: Details) => ({
  ...d,
  companyName: d.companyName.trim(),
  gstin: d.gstin.trim().toUpperCase(),
  pan: d.pan.trim().toUpperCase(),
});

export const cleanContacts = (cs: Contact[]) =>
  cs.map((c) => ({
    name: c.name.trim(),
    designation: c.designation?.trim() ?? "",
    email: c.email?.trim() ?? "",
    phone: c.phone?.trim() ?? "",
    isPrimary: !!c.isPrimary,
  }));
