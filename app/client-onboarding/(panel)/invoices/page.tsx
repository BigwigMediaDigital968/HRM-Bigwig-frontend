"use client";

import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import { useObQuery } from "../../_lib/ob";
import type { Invoice } from "../../_lib/types";
import { inr, round2 } from "../../_lib/format";
import { Button, PageHeader, Skeleton, inputCls } from "../../_components/ui";
import InvoiceDrawer from "../../_components/InvoiceDrawer";
import InvoiceList from "../../_components/InvoiceList";
import NewInvoiceModal from "../../_components/NewInvoiceModal";

const FILTERS = [
  { value: "OPEN", label: "Open" },
  { value: "OVERDUE", label: "Overdue" },
  { value: "PAID", label: "Paid" },
  { value: "VOID", label: "Void" },
  { value: "", label: "All" },
];

export default function InvoicesPage() {
  const [status, setStatus] = useState("OPEN");
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (debounced) params.set("search", debounced);
  const q = useObQuery<Invoice[]>(`/invoices${params.size ? `?${params}` : ""}`, { placeholderData: (prev) => prev });
  const rows = q.data ?? [];
  const balance = round2(rows.reduce((t, i) => t + (i.status === "VOID" ? 0 : i.balance), 0));

  return (
    <>
      <PageHeader
        title="Invoices"
        sub="Monthly invoices are raised automatically on each client's billing day."
        actions={
          <Button tone="primary" onClick={() => setCreating(true)}>
            <Plus size={16} /> One-off invoice
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Invoice number or client" className={`${inputCls} pl-9`} aria-label="Search invoices" />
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
        {rows.length > 0 && (status === "OPEN" || status === "OVERDUE") && (
          <p className="ml-auto text-sm text-gray-500">
            {rows.length} invoice{rows.length === 1 ? "" : "s"} · <span className="font-semibold text-gray-900">{inr(balance)}</span> due
          </p>
        )}
      </div>

      <div className="rounded-2xl border bg-white p-5">
        {q.isPending ? <Skeleton rows={5} /> : <InvoiceList invoices={rows} onOpen={setOpen} showClient />}
      </div>

      {open && <InvoiceDrawer id={open} onClose={() => setOpen(null)} />}
      {creating && <NewInvoiceModal onClose={() => setCreating(false)} onCreated={(inv) => setOpen(inv._id)} />}
    </>
  );
}
