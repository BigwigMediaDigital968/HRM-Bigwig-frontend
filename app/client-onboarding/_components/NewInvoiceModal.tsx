"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "react-toastify";
import { useObApi, useObInvalidate, useObQuery } from "../_lib/ob";
import type { Client, ClientRow, Invoice, InvoiceKind, Service } from "../_lib/types";
import { addDays, effectiveTax, errorMessage, inr, todayKey, totals } from "../_lib/format";
import { InvoiceTypePicker } from "./InvoiceType";
import { Button, Field, Modal, inputCls } from "./ui";
import ServicesEditor from "./ServicesEditor";

// A one-off invoice outside the monthly cycle (extra work, ad spend, …)
export default function NewInvoiceModal({
  clientId,
  taxPercent = 18,
  invoiceType = "GST",
  paymentTermsDays = 7,
  onClose,
  onCreated,
}: {
  clientId?: string;
  taxPercent?: number;
  invoiceType?: InvoiceKind;
  paymentTermsDays?: number;
  onClose: () => void;
  onCreated?: (inv: Invoice) => void;
}) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const clientsQ = useObQuery<ClientRow[]>(clientId ? null : "/clients");
  const [client, setClient] = useState(clientId ?? "");
  const [lines, setLines] = useState<Service[]>([{ name: "", amount: 0, billing: "ONE_TIME" }]);
  const [kind, setKind] = useState<InvoiceKind>(invoiceType);
  const [tax, setTax] = useState(taxPercent);
  const [issueDate, setIssue] = useState(todayKey());
  const [dueDate, setDue] = useState(addDays(todayKey(), paymentTermsDays));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // The client's own services, offered as one-click lines. Not prefilled: monthly
  // services are already billed each month, so adding them here would bill twice.
  const detailQ = useObQuery<{ client: Client }>(client ? `/clients/${client}` : null);
  const used = new Set(lines.map((l) => l.name.trim().toLowerCase()));
  const suggestions = (detailQ.data?.client.engagement.services ?? []).filter((s) => !used.has(s.name.trim().toLowerCase()));
  const addLine = (s: Service) => {
    const line: Service = { name: s.name, amount: s.amount, billing: "ONE_TIME" };
    const blank = lines.length === 1 && !lines[0].name.trim() && !lines[0].amount;
    setLines(blank ? [line] : [...lines, line]);
  };
  const t = totals(lines, effectiveTax(kind, tax));
  const invalid = !client || !lines.length || lines.some((l) => !l.name.trim()) || t.total <= 0 || dueDate < issueDate;

  const save = async () => {
    setBusy(true);
    try {
      const res = await api<Invoice>("/invoices", {
        method: "POST",
        body: { client, items: lines.map((l) => ({ name: l.name.trim(), amount: l.amount })), kind, taxPercent: tax, issueDate, dueDate, note: note || undefined },
      });
      toast.success(res.message);
      invalidate("/invoices", "/clients", "/overview", "/calendar", "/activity");
      onCreated?.(res.data);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      wide
      title="New one-off invoice"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={save} disabled={busy || invalid}>
            {busy ? "Creating…" : `Create · ${inr(t.total)}`}
          </Button>
        </>
      }
    >
      {!clientId && (
        <Field label="Client *" htmlFor="n-client" className="mb-5">
          <select
            id="n-client"
            value={client}
            onChange={(e) => {
              setClient(e.target.value);
              // Start from that client's usual invoice type
              const picked = clientsQ.data?.find((c) => c._id === e.target.value);
              if (picked?.invoiceType) setKind(picked.invoiceType);
            }}
            className={inputCls}
          >
            <option value="">Pick a client…</option>
            {(clientsQ.data ?? []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.companyName} ({c.clientCode})
              </option>
            ))}
          </select>
        </Field>
      )}
      {suggestions.length > 0 && (
        <div className="mb-4">
          <p className="mb-2 text-xs font-medium text-gray-500">Add from this client&apos;s services</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => addLine(s)}
                className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:border-gray-900 hover:bg-gray-50"
              >
                <Plus size={13} className="text-gray-400" />
                {s.name}
                <span className="tabular-nums text-gray-400">{inr(s.amount)}{s.billing === "MONTHLY" ? "/mo" : ""}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <ServicesEditor value={lines} onChange={setLines} amountLabel="Amount (₹)" />
      <div className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-3">
        <Field label="Invoice type" htmlFor="n-kind" className="sm:col-span-2">
          <InvoiceTypePicker id="n-kind" value={kind} onChange={setKind} />
        </Field>
        {kind === "GST" ? (
          <Field label="GST %" htmlFor="n-tax" hint="Charged as IGST">
            <input id="n-tax" type="number" min={0} max={100} value={tax} onChange={(e) => setTax(Math.min(100, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
          </Field>
        ) : (
          <div />
        )}
        <Field label="Invoice date" htmlFor="n-issue">
          <input id="n-issue" type="date" value={issueDate} onChange={(e) => setIssue(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Due date" htmlFor="n-due" error={dueDate < issueDate ? "Before the invoice date" : undefined}>
          <input id="n-due" type="date" value={dueDate} min={issueDate} onChange={(e) => setDue(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Note on invoice" htmlFor="n-note" className="sm:col-span-3">
          <input id="n-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} placeholder="Defaults to the note in Settings" />
        </Field>
      </div>
    </Modal>
  );
}
