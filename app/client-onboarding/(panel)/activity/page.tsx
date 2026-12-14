"use client";

import Link from "next/link";
import { useHref, useObQuery } from "../../_lib/ob";
import type { AuditRow } from "../../_lib/types";
import { fmtDateTime } from "../../_lib/format";
import { PageHeader, Skeleton } from "../../_components/ui";

export default function ActivityPage() {
  const q = useObQuery<AuditRow[]>("/activity");
  const href = useHref();

  return (
    <>
      <PageHeader title="Activity" sub="Every change made here, newest first. This log can't be edited." />
      <div className="overflow-x-auto rounded-2xl border bg-white">
        {!q.data ? (
          <div className="p-5"><Skeleton rows={6} /></div>
        ) : q.data.length === 0 ? (
          <p className="px-5 py-14 text-center text-sm text-gray-400">Nothing yet.</p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="px-5 py-3">When</th>
                <th className="px-5 py-3">Who</th>
                <th className="px-5 py-3">What</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {q.data.map((r) => (
                <tr key={r._id}>
                  <td className="whitespace-nowrap px-5 py-2.5 text-gray-500">{fmtDateTime(r.at)}</td>
                  <td className="whitespace-nowrap px-5 py-2.5">
                    {r.actor.employeeId && r.actor.employeeId !== "system" ? r.actor.employeeId : "Automatic"}
                    {r.ip && <span className="block text-xs text-gray-400">{r.ip}</span>}
                  </td>
                  <td className="px-5 py-2.5">
                    {r.client ? (
                      <Link href={href(`/clients/${r.client}`)} className="hover:underline">
                        {r.summary}
                      </Link>
                    ) : (
                      r.summary
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
