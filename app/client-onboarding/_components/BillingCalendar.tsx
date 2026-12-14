"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import type { CalendarData, PeriodState, Timeline, TimelinePeriod } from "../_lib/types";
import { inr } from "../_lib/format";
import { useHref } from "../_lib/ob";

/* ───────── shared look ───────── */

// label, tile, dot
const LOOK: Record<PeriodState, [string, string, string]> = {
  PAID: ["Paid", "border-emerald-200 bg-emerald-50", "bg-emerald-500"],
  PARTIAL: ["Part paid", "border-sky-200 bg-sky-50", "bg-sky-500"],
  UNPAID: ["Unpaid", "border-amber-200 bg-amber-50", "bg-amber-500"],
  OVERDUE: ["Overdue", "border-red-200 bg-red-50", "bg-red-500"],
  VOID: ["Void", "border-gray-200 bg-gray-50", "bg-gray-300"],
  DUE: ["To invoice", "border-dashed border-amber-300 bg-white", "bg-amber-300"],
  SCHEDULED: ["Upcoming", "border-dashed border-gray-300 bg-white", "bg-gray-300"],
  NOT_BILLED: ["Not billed", "border-gray-200 bg-gray-50", "bg-gray-200"],
  NO_CHARGE: ["No charge", "border-gray-200 bg-gray-50", "bg-gray-200"],
  PAUSED: ["Paused", "border-dashed border-gray-300 bg-gray-50", "bg-gray-300"],
  STOPPED: ["Ended", "border-gray-200 bg-gray-50", "bg-gray-200"],
};

const LEGEND: PeriodState[] = ["PAID", "PARTIAL", "UNPAID", "OVERDUE", "SCHEDULED", "NOT_BILLED"];

const monthName = (key: string, style: "short" | "long" = "short") =>
  new Date(`${key.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: style, year: "numeric", timeZone: "UTC" });
const dayMonth = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

function Dot({ state, className = "" }: { state: PeriodState; className?: string }) {
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${LOOK[state][2]} ${className}`} />;
}

export function Legend({ states = LEGEND }: { states?: PeriodState[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-500">
      {states.map((s) => (
        <li key={s} className="flex items-center gap-1.5">
          <Dot state={s} /> {LOOK[s][0]}
        </li>
      ))}
    </ul>
  );
}

const paidShare = (p: TimelinePeriod) => (p.invoice && p.invoice.total > 0 ? Math.min(1, p.invoice.amountPaid / p.invoice.total) : 0);
// Part of the invoice paid (also when it's overdue)
const partlyPaid = (p: TimelinePeriod) => paidShare(p) > 0 && paidShare(p) < 1;
const BAR: Partial<Record<PeriodState, [string, string]>> = { OVERDUE: ["bg-red-100", "bg-red-500"] };
const bar = (p: TimelinePeriod) => BAR[p.state] ?? ["bg-sky-100", "bg-sky-500"];

/* ───────── one client ───────── */

export function ClientCalendar({ timeline, onOpen }: { timeline: Timeline; onOpen: (invoiceId: string) => void }) {
  const { periods, summary } = timeline;
  if (periods.length === 0) {
    return <p className="py-6 text-center text-sm text-gray-400">The contract hasn&apos;t started yet.</p>;
  }
  const total = summary.totalPeriods;
  const nowAt = summary.currentIndex;

  return (
    <div className="space-y-5">
      {/* headline numbers */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-2xl font-semibold tabular-nums text-gray-900">
            {nowAt !== null ? `Month ${nowAt + 1}` : summary.served > 0 ? `${summary.served} months served` : "Not started"}
            {total && <span className="text-gray-400"> of {total}</span>}
          </p>
          <p className="mt-0.5 text-sm text-gray-500">
            {summary.served} served · {summary.paidMonths} paid in full
            {summary.overdue > 0 && <span className="text-red-600"> · {summary.overdue} overdue</span>}
          </p>
        </div>
        <dl className="flex gap-6 text-sm">
          <div>
            <dt className="text-xs text-gray-500">Billed</dt>
            <dd className="font-semibold tabular-nums">{inr(summary.billed)}</dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500">Collected</dt>
            <dd className="font-semibold tabular-nums text-emerald-700">{inr(summary.collected)}</dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500">Outstanding</dt>
            <dd className={`font-semibold tabular-nums ${summary.outstanding > 0 ? "text-amber-700" : ""}`}>{inr(summary.outstanding)}</dd>
          </div>
        </dl>
      </div>

      {/* strip: the whole contract at a glance */}
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {periods.map((p) => (
          <span key={p.index} className={`flex-1 ${LOOK[p.state][2]} ${p.when === "FUTURE" ? "opacity-40" : ""}`} />
        ))}
      </div>

      {/* month tiles */}
      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {periods.map((p) => (
          <li key={p.index}>
            <MonthTile p={p} onOpen={onOpen} />
          </li>
        ))}
      </ol>

      <Legend />
    </div>
  );
}

function MonthTile({ p, onOpen }: { p: TimelinePeriod; onOpen: (id: string) => void }) {
  const [label, tile] = LOOK[p.state];
  const current = p.when === "CURRENT";
  const share = paidShare(p);
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className={`text-sm font-semibold ${p.when === "FUTURE" ? "text-gray-500" : "text-gray-900"}`}>{monthName(p.from)}</span>
        {current ? (
          <span className="rounded-full bg-gray-900 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-white">Now</span>
        ) : (
          <span className="text-[11px] tabular-nums text-gray-400">M{p.index + 1}</span>
        )}
      </div>
      <p className="mt-0.5 text-[11px] text-gray-500">
        {dayMonth(p.from)} – {dayMonth(p.to)}
      </p>

      <p className={`mt-3 text-sm font-semibold tabular-nums ${p.invoice ? "text-gray-900" : "text-gray-400"}`}>
        {p.amount > 0 ? inr(p.amount) : "—"}
        {!p.invoice && p.amount > 0 && <span className="ml-1 text-[11px] font-normal">est.</span>}
      </p>

      {partlyPaid(p) && (
        <div className="mt-1.5" title={`${inr(p.invoice!.amountPaid)} paid`}>
          <div className={`h-1 overflow-hidden rounded-full ${bar(p)[0]}`}>
            <div className={`h-full rounded-full ${bar(p)[1]}`} style={{ width: `${Math.round(share * 100)}%` }} />
          </div>
          <p className="mt-1 text-[10px] tabular-nums text-gray-500">{inr(p.invoice!.amountPaid)} paid</p>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-gray-700">
          <Dot state={p.state} /> {label}
        </span>
        {p.invoice && <span className="truncate text-[10px] text-gray-400">{p.invoice.number}</span>}
      </div>

      {p.extras.length > 0 && (
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-gray-500">
          <FileText size={11} /> +{p.extras.length} one-off
        </p>
      )}
    </>
  );

  const cls = `block h-full w-full rounded-xl border p-3 text-left transition ${tile} ${current ? "ring-2 ring-gray-900 ring-offset-1" : ""}`;
  const title = `${dayMonth(p.from)} – ${dayMonth(p.to)}: ${label}${p.invoice ? ` · ${p.invoice.number} · balance ${inr(p.invoice.balance)}` : ""}`;
  const target = p.invoice?._id ?? p.extras[0]?._id;
  return target ? (
    <button onClick={() => onOpen(target)} className={`${cls} hover:-translate-y-px hover:shadow-sm`} title={title}>
      {body}
    </button>
  ) : (
    <div className={cls} title={title}>
      {body}
    </div>
  );
}

/* ───────── all clients: this month and next, in words ───────── */

// Most urgent first
const URGENCY: PeriodState[] = ["OVERDUE", "UNPAID", "PARTIAL", "DUE", "PAID", "SCHEDULED", "PAUSED", "NO_CHARGE", "NOT_BILLED", "STOPPED", "VOID"];
const rank = (p?: TimelinePeriod) => (p ? URGENCY.indexOf(p.state) : URGENCY.length);

// "Overdue · ₹13,600 of ₹23,600 left", "Paid ₹23,600", "Invoice on 1 Jan · ₹23,600"
function describe(p: TimelinePeriod): string {
  const inv = p.invoice;
  switch (p.state) {
    case "PAID":
      return `Paid ${inr(inv!.total)}`;
    case "PARTIAL":
    case "OVERDUE":
    case "UNPAID":
      return `${LOOK[p.state][0]} · ${inv && inv.amountPaid > 0 ? `${inr(inv.balance)} of ${inr(inv.total)} left` : inr(inv?.balance ?? p.amount)}`;
    case "SCHEDULED":
      return `Invoice on ${dayMonth(p.from)} · ${inr(p.amount)}`;
    case "DUE":
      return `To invoice · ${inr(p.amount)}`;
    default:
      return LOOK[p.state][0];
  }
}

function Entry({ p, onOpen }: { p?: TimelinePeriod; onOpen: (invoiceId: string) => void }) {
  if (!p) return <span className="text-gray-300">—</span>;
  const text = (
    <span className="inline-flex items-center gap-1.5">
      <Dot state={p.state} /> {describe(p)}
    </span>
  );
  return p.invoice ? (
    <button onClick={() => onOpen(p.invoice!._id)} className="text-left hover:underline" title={p.invoice.number}>
      {text}
    </button>
  ) : (
    text
  );
}

// The billing month running today, by the client's own dates, and the one after
const nowAndNext = (cells: Record<string, TimelinePeriod>) => {
  const list = Object.values(cells).sort((a, b) => a.index - b.index);
  const now = list.find((p) => p.when === "CURRENT");
  const next = now ? list.find((p) => p.index === now.index + 1) : list.find((p) => p.when === "FUTURE");
  return { now, next };
};

function Period({ p, onOpen }: { p?: TimelinePeriod; onOpen: (invoiceId: string) => void }) {
  if (!p) return <span className="text-gray-300">—</span>;
  return (
    <>
      <Entry p={p} onOpen={onOpen} />
      <span className="mt-0.5 block pl-3.5 text-xs text-gray-400">
        {dayMonth(p.from)} – {dayMonth(p.to)}
      </span>
    </>
  );
}

export function MonthsAtAGlance({ data, onOpen }: { data: CalendarData | undefined; onOpen: (invoiceId: string) => void }) {
  const href = useHref();
  if (!data) return <div className="h-24 animate-pulse rounded-xl bg-gray-100" />;
  const rows = data.rows
    .map((r) => ({ ...r, ...nowAndNext(r.cells) }))
    .filter((r) => r.now || r.next || r.outstanding > 0)
    .sort((a, b) => b.overdueCount - a.overdueCount || rank(a.now) - rank(b.now) || a.companyName.localeCompare(b.companyName));
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-gray-400">No client billing right now.</p>;

  return (
    <div className="-my-2 overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="text-left text-xs text-gray-500">
            <th className="py-2 pr-3 font-medium">Client</th>
            <th className="py-2 pr-3 font-medium">This month</th>
            <th className="py-2 pr-3 font-medium">Next month</th>
            <th className="py-2 text-right font-medium">Outstanding</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r._id} className="align-top">
              <td className="max-w-56 py-2.5 pr-3">
                <Link href={href(`/clients/${r._id}`)} className="block truncate font-medium text-gray-900 hover:underline">
                  {r.companyName}
                </Link>
                {r.status !== "ACTIVE" && <span className="text-xs text-gray-400">{r.status === "PAUSED" ? "Paused" : "Ended"}</span>}
              </td>
              <td className="py-2.5 pr-3 text-gray-700">
                <Period p={r.now} onOpen={onOpen} />
              </td>
              <td className="py-2.5 pr-3 text-gray-500">
                <Period p={r.next} onOpen={onOpen} />
              </td>
              <td className="py-2.5 text-right tabular-nums">
                {r.outstanding > 0 ? (
                  <>
                    <span className={`font-semibold ${r.overdueCount ? "text-red-600" : "text-gray-900"}`}>{inr(r.outstanding)}</span>
                    {r.overdueCount > 0 && (
                      <span className="block text-xs text-red-600">
                        {r.overdueCount} overdue
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-gray-400">Nothing due</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
