"use client";

import type { InvoiceKind } from "../_lib/types";

const OPTIONS: { value: InvoiceKind; label: string; hint: string }[] = [
  { value: "GST", label: "GST invoice", hint: "With IGST" },
  { value: "CASH", label: "Cash invoice", hint: "No GST" },
];

// Two-way switch between a GST invoice and a cash invoice
export function InvoiceTypePicker({ value, onChange, id }: { value: InvoiceKind; onChange: (v: InvoiceKind) => void; id?: string }) {
  return (
    <div id={id} role="radiogroup" aria-label="Invoice type" className="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1">
      {OPTIONS.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`rounded-lg px-3 py-1.5 text-left transition ${on ? "bg-white shadow-sm ring-1 ring-gray-200" : "text-gray-500 hover:text-gray-800"}`}
          >
            <span className={`block text-sm font-medium ${on ? "text-gray-900" : ""}`}>{o.label}</span>
            <span className="block text-[11px] text-gray-500">{o.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

export function KindBadge({ kind }: { kind?: InvoiceKind }) {
  return kind === "CASH" ? (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600 ring-1 ring-gray-200">Cash</span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-200">GST</span>
  );
}
