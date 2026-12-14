"use client";

import type { Service } from "../_lib/types";
import { billable, fmtDate, inr, periodCount, round2, totals } from "../_lib/format";

/**
 * The agreed services and prices, laid out like a receipt: what's billed
 * monthly, what's billed once, the first invoice and the contract's value.
 */
export default function Receipt({
  companyName,
  services,
  startDate,
  endDate,
  taxPercent,
  paymentTermsDays,
}: {
  companyName?: string;
  services: Service[];
  startDate: string;
  endDate: string | null;
  taxPercent: number;
  paymentTermsDays: number;
}) {
  const monthly = billable(services, "MONTHLY");
  const oneTime = billable(services, "ONE_TIME");
  const m = totals(monthly, taxPercent);
  const o = totals(oneTime, taxPercent);
  const first = totals([...monthly, ...oneTime], taxPercent);
  const months = periodCount(startDate, endDate);
  const contractValue = months !== null ? round2(m.total * months + o.total) : null;
  const empty = monthly.length + oneTime.length === 0;

  return (
    <div className="rounded-2xl border bg-white text-sm">
      <div className="border-b border-dashed px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Summary</p>
        <p className="mt-1 truncate font-semibold text-gray-900">{companyName || "New client"}</p>
        <p className="text-xs text-gray-500">
          {startDate ? fmtDate(startDate) : "—"} → {endDate ? fmtDate(endDate) : "ongoing"}
          {months !== null && ` · ${months} month${months === 1 ? "" : "s"}`}
        </p>
      </div>

      {empty ? (
        <p className="px-5 py-8 text-center text-gray-400">Add a price to at least one service</p>
      ) : (
        <div className="px-5 py-3">
          {monthly.length > 0 && (
            <>
              <p className="pb-1 pt-1 text-xs font-medium text-gray-400">Monthly</p>
              {monthly.map((s, i) => <Row key={`m${i}`} label={s.name || "Untitled"} value={inr(s.amount)} />)}
            </>
          )}
          {oneTime.length > 0 && (
            <>
              <p className="pb-1 pt-3 text-xs font-medium text-gray-400">One-time</p>
              {oneTime.map((s, i) => <Row key={`o${i}`} label={s.name || "Untitled"} value={inr(s.amount)} />)}
            </>
          )}

          <div className="mt-3 border-t border-dashed pt-3">
            <Row label="Subtotal" value={inr(first.subtotal)} muted />
            {taxPercent > 0 ? <Row label={`IGST ${taxPercent}%`} value={inr(first.taxAmount)} muted /> : <Row label="No GST" value="—" muted />}
            <Row label="First invoice" value={inr(first.total)} strong />
            {monthly.length > 0 && oneTime.length > 0 && <Row label="Then every month" value={inr(m.total)} />}
            {monthly.length > 0 && oneTime.length === 0 && <Row label="Every month" value={inr(m.total)} />}
          </div>

          {contractValue !== null && (
            <div className="-mx-5 mt-3 flex justify-between bg-gray-50 px-5 py-3 font-semibold">
              <span>Contract value</span>
              <span className="tabular-nums">{inr(contractValue)}</span>
            </div>
          )}
          <p className="pt-3 text-xs text-gray-500">
            Invoiced on the {startDate ? ordinal(Number(startDate.slice(8, 10))) : "start day"} of each month, due within {paymentTermsDays}{" "}
            day{paymentTermsDays === 1 ? "" : "s"}.
          </p>
        </div>
      )}
    </div>
  );
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

function Row({ label, value, strong, muted }: { label: React.ReactNode; value: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 py-1 ${strong ? "font-semibold text-gray-900" : muted ? "text-gray-500" : "text-gray-700"}`}>
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}
