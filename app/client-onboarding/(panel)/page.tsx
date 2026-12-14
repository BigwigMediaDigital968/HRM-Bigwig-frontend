"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, ArrowRight, CalendarClock, Plus } from "lucide-react";
import { useHref, useOb, useObQuery } from "../_lib/ob";
import type { CalendarData, Overview } from "../_lib/types";
import { addMonths, fmtDate, inr, todayKey } from "../_lib/format";
import { Card, InvoiceStatusBadge, PageHeader, Skeleton, Stat } from "../_components/ui";
import InvoiceDrawer from "../_components/InvoiceDrawer";
import { MonthsAtAGlance } from "../_components/BillingCalendar";

export default function OverviewPage() {
  const { user } = useOb();
  const href = useHref();
  const q = useObQuery<Overview>("/overview");
  const [open, setOpen] = useState<string | null>(null);
  const cal = useObQuery<CalendarData>(`/calendar?from=${addMonths(`${todayKey().slice(0, 7)}-01`, -1).slice(0, 7)}&months=3`);
  const d = q.data;

  return (
    <>
      <PageHeader
        title={`Hello, ${user?.name?.split(" ")[0] ?? ""}`}
        sub="Clients, billing and what's coming up."
        actions={
          <Link href={href("/onboard")} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#121415] px-4 text-sm font-semibold text-white hover:bg-[#25282b]">
            <Plus size={16} /> Onboard client
          </Link>
        }
      />

      {!d ? (
        <Skeleton rows={5} />
      ) : (
        <div className="space-y-6">
          {!d.emailConfigured && (
            <p className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              Email isn&apos;t set up on the server yet, so welcome messages and invoices aren&apos;t emailed. Everything else works; ask
              whoever manages the server to add the SMTP settings.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Active clients" value={d.clients.active} sub={`${d.clients.total} in total${d.clients.paused ? ` · ${d.clients.paused} paused` : ""}`} />
            <Stat label="Monthly billing" value={inr(d.monthlyValue)} sub="Recurring, before GST" />
            <Stat label="Outstanding" value={inr(d.outstanding)} sub={d.overdue.count ? `${inr(d.overdue.amount)} overdue` : "Nothing overdue"} tone={d.overdue.count ? "danger" : undefined} />
            <Stat label="Collected this month" value={inr(d.collectedThisMonth)} />
          </div>

          <Card title="Billing at a glance">
            <MonthsAtAGlance data={cal.data} onOpen={setOpen} />
          </Card>

          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <Card
              title="Latest invoices"
              actions={
                <Link href={href("/invoices")} className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                  All invoices <ArrowRight size={13} />
                </Link>
              }
              className="min-w-0"
            >
              {d.recent.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">No invoices yet. They appear here once a client is onboarded.</p>
              ) : (
                <ul className="-my-2 divide-y">
                  {d.recent.map((inv) => (
                    <li key={inv._id}>
                      <button onClick={() => setOpen(inv._id)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm hover:opacity-80">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{inv.clientSnapshot.companyName}</span>
                          <span className="text-xs text-gray-500">
                            {inv.number} · due {fmtDate(inv.dueDate)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-3">
                          <span className="font-semibold tabular-nums">{inr(inv.total)}</span>
                          <InvoiceStatusBadge invoice={inv} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title={<span className="flex items-center gap-2"><CalendarClock size={16} /> Invoices in the next 7 days</span>}>
              {d.upcoming.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">Nothing due to be raised this week.</p>
              ) : (
                <ul className="-my-2 divide-y">
                  {d.upcoming.map((u) => (
                    <li key={u._id}>
                      <Link href={href(`/clients/${u._id}`)} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:opacity-80">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{u.companyName}</span>
                          <span className="text-xs text-gray-500">{fmtDate(u.date)}</span>
                        </span>
                        <span className="font-semibold tabular-nums">{inr(u.total)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {open && <InvoiceDrawer id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
