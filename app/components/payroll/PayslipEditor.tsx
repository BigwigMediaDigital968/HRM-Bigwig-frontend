"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { Printer } from "lucide-react";
import { useApi } from "@/app/Hooks/useApi";
import { errorMessage, formatINR } from "@/app/utils/format";
import type { Payslip, PayslipOverride } from "@/app/types/payroll";

// The payslip's fixed rows
const AMOUNT_LINES: { kind: PayslipOverride["kind"]; name: string }[] = [
  { kind: "EARNING", name: "Earning 1" },
  { kind: "EARNING", name: "Earning 2" },
  { kind: "EARNING", name: "Earning 3" },
  { kind: "DEDUCTION", name: "Deduction 1" },
  { kind: "DEDUCTION", name: "Deduction 2" },
  { kind: "DEDUCTION", name: "Deduction 3" },
];
const REIMBURSEMENT_SLOTS = ["Reimbursement 1", "Reimbursement 2"];

const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const input = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10";
const numInput = "w-32 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-gray-900/10";
const heading = "text-xs font-semibold uppercase tracking-wide text-gray-400";

/** The values behind a payslip, and the corrections an admin may make on a draft. Saving recalculates the slip. */
export default function PayslipEditor({
  slip,
  onChanged,
  onRemoved,
}: {
  slip: Payslip;
  onChanged: () => void;
  onRemoved: () => void;
}) {
  const api = useApi();
  const draft = slip.status === "DRAFT";
  const autoLop = slip.lopBreakdown.absent + slip.lopBreakdown.unpaidLeave;
  const lineOf = (kind: string, name: string) =>
    (kind === "EARNING" ? slip.earnings : slip.deductions).find((l) => l.name === name);

  const [manual, setManual] = useState(!!slip.lopManual);
  const [lopDays, setLopDays] = useState(String(slip.lopManual?.days ?? autoLop));
  const [lopReason, setLopReason] = useState(slip.lopManual?.reason ?? "");
  // "" = use the calculated amount
  const [changed, setChanged] = useState<string[]>(() =>
    AMOUNT_LINES.map(({ kind, name }) => {
      const o = slip.overrides?.find((x) => x.kind === kind && x.name === name);
      return o ? String(o.amount) : "";
    }),
  );
  const [changeReason, setChangeReason] = useState(slip.overrideReason ?? "");
  const [reimbursed, setReimbursed] = useState<string[]>(() =>
    REIMBURSEMENT_SLOTS.map((name) => {
      const a = slip.reimbursements.find((r) => r.name === name)?.amount;
      return a ? String(a) : "";
    }),
  );
  const [note, setNote] = useState(slip.note ?? "");
  const [busy, setBusy] = useState(false);

  const lopNumber = Number(lopDays);
  const lopError = manual
    ? !lopDays || Number.isNaN(lopNumber) || lopNumber < 0 || !Number.isInteger(lopNumber * 2)
      ? "Use whole or half days"
      : lopNumber > slip.employedDays
        ? `At most ${slip.employedDays} days`
        : lopReason.trim().length < 3
          ? "Say why the LOP changed"
          : ""
    : "";
  const anyChanged = changed.some((c) => c !== "");
  const amountError = anyChanged && changeReason.trim().length < 3 ? "Say why the amounts changed" : "";

  const run = async (fn: () => Promise<{ message: string }>, after?: () => void) => {
    setBusy(true);
    try {
      const res = await fn();
      toast.success(res.message);
      (after ?? onChanged)();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(() =>
      api(`/api/payroll/payslips/${slip._id}`, {
        method: "PUT",
        body: JSON.stringify({
          lopDays: manual ? lopNumber : null,
          ...(manual ? { lopReason: lopReason.trim() } : {}),
          overrides: AMOUNT_LINES.flatMap((l, i) => (changed[i] === "" ? [] : [{ ...l, amount: Number(changed[i]) }])),
          ...(anyChanged ? { overrideReason: changeReason.trim() } : {}),
          reimbursements: REIMBURSEMENT_SLOTS.map((name, i) => ({ name, amount: Number(reimbursed[i]) || 0 })),
          note,
        }),
      }),
    );

  const a = slip.attendance;
  const dayRows: [string, number | undefined][] = [
    ["Days in period", slip.periodDays ?? slip.daysInMonth],
    ["Employed", slip.employedDays],
    ...(a
      ? ([
          ["Working days", a.workingDays],
          ["Present", a.presentDays],
          ["Paid leave", a.paidLeaveDays],
          ["Holidays", a.holidays],
          ["Week-offs", a.weekOffs],
        ] as [string, number][])
      : []),
    ["Absent", slip.lopBreakdown.absent],
    ["Unpaid leave", slip.lopBreakdown.unpaidLeave],
  ];

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="space-y-5 p-5">
        {/* what the slip comes to now */}
        <section className="grid grid-cols-2 gap-2 rounded-xl bg-gray-50 p-3 text-sm sm:grid-cols-4">
          {[
            ["Gross", slip.grossEarnings],
            ["Deductions", slip.totalDeductions],
            ["Reimbursements", slip.totalReimbursements],
            ["Net pay", slip.netPay],
          ].map(([label, value]) => (
            <div key={label as string}>
              <p className="text-[11px] text-gray-500">{label}</p>
              <p className={`tabular-nums ${label === "Net pay" ? "font-semibold text-gray-900" : ""}`}>{formatINR(value as number)}</p>
            </div>
          ))}
        </section>

        <section>
          <h3 className={heading}>Days</h3>
          <dl className="mt-2 space-y-1 text-sm">
            {dayRows.map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <dt className="text-gray-500">{label}</dt>
                <dd className="tabular-nums">{days(value ?? 0)}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t pt-1">
              <dt className="text-gray-500">LOP</dt>
              <dd className="tabular-nums">{days(slip.lopDays)}</dd>
            </div>
            <div className="flex justify-between font-medium">
              <dt>Paid days</dt>
              <dd className="tabular-nums">{days(slip.paidDays)}</dd>
            </div>
          </dl>

          {draft ? (
            <div className="mt-3 space-y-2">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />
                Correct LOP by hand
              </label>
              {manual && (
                <>
                  <input
                    aria-label="LOP days"
                    type="number"
                    step="0.5"
                    min="0"
                    max={slip.employedDays}
                    value={lopDays}
                    onChange={(e) => setLopDays(e.target.value)}
                    className={input}
                  />
                  <input
                    aria-label="Reason for the LOP change"
                    placeholder="Reason, e.g. worked from client site"
                    value={lopReason}
                    onChange={(e) => setLopReason(e.target.value)}
                    className={input}
                  />
                </>
              )}
              {lopError && <p className="text-xs text-red-600">{lopError}</p>}
            </div>
          ) : (
            slip.lopManual && (
              <p className="mt-2 text-xs text-amber-700">
                LOP set by hand to {days(slip.lopManual.days)}: {slip.lopManual.reason}
              </p>
            )
          )}
        </section>

        <section>
          <h3 className={heading}>Amounts this period</h3>
          <p className="mt-1 text-xs text-gray-500">
            Calculated from the monthly salary and paid days. Type an amount to pay a different figure; clear it to go back to the calculated one.
          </p>
          <table className="mt-2 w-full text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-gray-400">
              <tr>
                <th className="py-1 text-left font-medium">Line</th>
                <th className="py-1 text-right font-medium">Monthly</th>
                <th className="py-1 text-right font-medium">Calculated</th>
                <th className="py-1 pl-3 text-right font-medium">Pay this period</th>
              </tr>
            </thead>
            <tbody>
              {AMOUNT_LINES.map(({ kind, name }, i) => {
                const line = lineOf(kind, name);
                const calculated = line?.calculated ?? line?.amount ?? 0;
                return (
                  <tr key={name} className={i === 3 ? "border-t" : ""}>
                    <td className="py-1.5 text-gray-700">
                      <label htmlFor={`amount-${i}`}>{name}</label>
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-gray-500">{formatINR(line?.monthly ?? 0)}</td>
                    <td className="py-1.5 text-right tabular-nums text-gray-500">{formatINR(calculated)}</td>
                    <td className="py-1.5 pl-3 text-right">
                      {draft ? (
                        <input
                          id={`amount-${i}`}
                          placeholder={String(calculated)}
                          inputMode="numeric"
                          value={changed[i]}
                          onChange={(e) =>
                            setChanged((all) => all.map((c, k) => (k === i ? e.target.value.replace(/\D/g, "") : c)))
                          }
                          className={`${numInput} ${changed[i] !== "" ? "border-amber-400 bg-amber-50" : ""}`}
                        />
                      ) : (
                        <span className={`tabular-nums ${line?.edited ? "font-semibold text-amber-700" : ""}`}>
                          {formatINR(line?.amount ?? 0)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {draft && anyChanged && (
            <input
              aria-label="Reason for the amount change"
              placeholder="Reason, e.g. arrears for October"
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              className={`${input} mt-2`}
            />
          )}
          {draft && amountError && <p className="mt-1 text-xs text-red-600">{amountError}</p>}
          {!draft && slip.overrideReason && <p className="mt-2 text-xs text-amber-700">Changed: {slip.overrideReason}</p>}
        </section>

        <section>
          <h3 className={heading}>Reimbursements</h3>
          <div className="mt-2 space-y-1.5">
            {REIMBURSEMENT_SLOTS.map((name, i) => (
              <div key={name} className="flex items-center gap-2">
                <label htmlFor={`reimb-${i}`} className="flex-1 text-sm text-gray-700">{name}</label>
                {draft ? (
                  <input
                    id={`reimb-${i}`}
                    placeholder="₹0"
                    inputMode="numeric"
                    value={reimbursed[i]}
                    onChange={(e) => setReimbursed((all) => all.map((r, k) => (k === i ? e.target.value.replace(/\D/g, "") : r)))}
                    className={numInput}
                  />
                ) : (
                  <span className="tabular-nums text-sm">{formatINR(Number(reimbursed[i]) || 0)}</span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className={heading}>Note</h3>
          {draft ? (
            <textarea
              aria-label="Note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Internal note (not printed)"
              className={`${input} mt-2`}
            />
          ) : (
            <p className="mt-2 whitespace-pre-line text-sm text-gray-600">{slip.note || "—"}</p>
          )}
        </section>

        <div className="space-y-2 border-t pt-4">
          {draft && (
            <button
              onClick={save}
              disabled={busy || !!lopError || !!amountError}
              className="w-full rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? "Saving…" : "Save changes"}
            </button>
          )}
          <Link
            href={`/admin/payslip/${slip._id}`}
            target="_blank"
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
          >
            <Printer className="h-4 w-4" /> View / print slip
          </Link>
          {draft ? (
            <button
              onClick={() =>
                window.confirm(`Leave ${slip.person.name} out of this payout? You can add them back later.`) &&
                run(() => api(`/api/payroll/payslips/${slip._id}`, { method: "DELETE" }), onRemoved)
              }
              disabled={busy}
              className="w-full rounded-lg px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Leave out of this payout
            </button>
          ) : (
            <p className="text-center text-xs text-gray-400">
              Generated{slip.payDate ? `, pay date ${slip.payDate}` : ""}. Reopen the payout to change it.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
