"use client";

import { Plus, Trash2 } from "lucide-react";
import type { Billing, Service } from "../_lib/types";
import { inputCls } from "./ui";

/**
 * Editable service lines: rename, re-price, switch monthly / one-time,
 * remove or add. Used by the onboarding form, a client's billing and settings.
 */
export default function ServicesEditor({
  value,
  onChange,
  disabled,
  amountLabel = "Price (₹, before GST)",
}: {
  value: Service[];
  onChange: (next: Service[]) => void;
  disabled?: boolean;
  amountLabel?: string;
}) {
  const set = (i: number, patch: Partial<Service>) => onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const remove = (i: number) => onChange(value.filter((_, j) => j !== i));
  const add = () => onChange([...value, { name: "", amount: 0, billing: "MONTHLY" }]);

  return (
    <div>
      {value.length > 0 && (
        <div className="hidden grid-cols-[1fr_140px_150px_40px] gap-2 px-1 pb-1.5 text-xs font-medium text-gray-500 sm:grid">
          <span>Service</span>
          <span>Billing</span>
          <span>{amountLabel}</span>
          <span />
        </div>
      )}
      <ul className="space-y-2">
        {value.map((s, i) => (
          <li key={i} className="grid grid-cols-[1fr_40px] gap-2 rounded-xl bg-gray-50 p-2 sm:grid-cols-[1fr_140px_150px_40px] sm:bg-transparent sm:p-0">
            <input
              aria-label={`Service ${i + 1} name`}
              value={s.name}
              onChange={(e) => set(i, { name: e.target.value })}
              placeholder="Service name"
              disabled={disabled}
              className={`${inputCls} col-span-1`}
            />
            <button
              type="button"
              onClick={() => remove(i)}
              disabled={disabled}
              aria-label={`Remove ${s.name || "service"}`}
              className="grid h-10 w-10 place-items-center rounded-xl text-gray-400 hover:bg-red-50 hover:text-red-600 sm:order-last"
            >
              <Trash2 size={16} />
            </button>
            <select
              aria-label={`Service ${i + 1} billing`}
              value={s.billing}
              onChange={(e) => set(i, { billing: e.target.value as Billing })}
              disabled={disabled}
              className={inputCls}
            >
              <option value="MONTHLY">Monthly</option>
              <option value="ONE_TIME">One-time</option>
            </select>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">₹</span>
              <input
                aria-label={`Service ${i + 1} price`}
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={Number.isFinite(s.amount) ? s.amount : ""}
                onChange={(e) => set(i, { amount: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)) })}
                onFocus={(e) => e.target.select()}
                disabled={disabled}
                className={`${inputCls} pl-7 text-right tabular-nums`}
              />
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={add}
        disabled={disabled}
        className="mt-3 inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-medium text-blue-600 hover:bg-gray-50"
      >
        <Plus size={16} /> Add service
      </button>
    </div>
  );
}
