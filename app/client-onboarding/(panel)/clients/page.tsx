"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Plus, Search } from "lucide-react";
import { useHref, useObQuery } from "../../_lib/ob";
import type { ClientRow, ClientStatus } from "../../_lib/types";
import { fmtDate, inr } from "../../_lib/format";
import { ClientStatusBadge, PageHeader, inputCls } from "../../_components/ui";

const FILTERS: { value: "" | ClientStatus; label: string }[] = [
  { value: "", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "PAUSED", label: "Paused" },
  { value: "ENDED", label: "Ended" },
];

export default function ClientsPage() {
  const href = useHref();
  const router = useRouter();
  const [status, setStatus] = useState<"" | ClientStatus>("");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (debounced) params.set("search", debounced);
  const q = useObQuery<ClientRow[]>(`/clients${params.size ? `?${params}` : ""}`, { placeholderData: (prev) => prev });
  const rows = q.data ?? [];

  return (
    <>
      <PageHeader
        title="Clients"
        actions={
          <Link href={href("/onboard")} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#121415] px-4 text-sm font-semibold text-white hover:bg-[#25282b]">
            <Plus size={16} /> Onboard client
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, code, contact…" className={`${inputCls} pl-9`} aria-label="Search clients" />
        </div>
        <div className="flex gap-1 rounded-xl bg-gray-100 p-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatus(f.value)}
              className={`h-8 rounded-lg px-3 text-sm font-medium transition ${status === f.value ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-900"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
            <tr>
              <th className="px-5 py-3">Client</th>
              <th className="px-5 py-3">Services</th>
              <th className="px-5 py-3 text-right">Monthly</th>
              <th className="px-5 py-3 text-right">Outstanding</th>
              <th className="px-5 py-3">Next invoice</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {q.isPending ? (
              [...Array(4)].map((_, i) => (
                <tr key={i}>
                  <td colSpan={6} className="px-5 py-4">
                    <div className="h-5 animate-pulse rounded bg-gray-100" />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center text-gray-400">
                  <Building2 className="mx-auto mb-2 h-8 w-8 text-gray-200" />
                  {debounced || status ? "No clients match." : "No clients yet. Onboard your first one."}
                </td>
              </tr>
            ) : (
              rows.map((c) => (
                <tr key={c._id} onClick={() => router.push(href(`/clients/${c._id}`))} className="cursor-pointer hover:bg-gray-50/60">
                  <td className="px-5 py-3">
                    <Link href={href(`/clients/${c._id}`)} onClick={(e) => e.stopPropagation()} className="font-medium text-gray-900 hover:underline">
                      {c.companyName}
                    </Link>
                    <p className="text-xs text-gray-500">
                      {c.clientCode}
                      {c.industry && ` · ${c.industry}`}
                      {c.primaryContact && ` · ${c.primaryContact.name}`}
                    </p>
                  </td>
                  <td className="max-w-[240px] px-5 py-3">
                    <p className="truncate text-gray-600" title={c.services.join(", ")}>
                      {c.services.join(", ") || "—"}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">{c.monthlyValue ? inr(c.monthlyValue) : "—"}</td>
                  <td className={`px-5 py-3 text-right tabular-nums ${c.overdueCount ? "font-semibold text-red-600" : ""}`}>
                    {c.outstanding ? inr(c.outstanding) : "—"}
                  </td>
                  <td className="px-5 py-3 text-gray-600">{c.nextInvoice ? fmtDate(c.nextInvoice) : "—"}</td>
                  <td className="px-5 py-3">
                    <ClientStatusBadge status={c.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
