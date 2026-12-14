"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { Ban, Bell, Pencil, Printer, Send, Trash2, X } from "lucide-react";
import { useHref, useObApi, useObInvalidate, useObQuery } from "../_lib/ob";
import type { Channels, Invoice, InvoiceKind, NotificationResult, Service, Settings } from "../_lib/types";
import { PAYMENT_METHODS, effectiveTax, errorMessage, fmtDate, fmtDateTime, inr, methodLabel, todayKey, totals } from "../_lib/format";
import { InvoiceTypePicker, KindBadge } from "./InvoiceType";
import { Button, Field, InvoiceStatusBadge, Modal, Skeleton, inputCls } from "./ui";
import { ChannelPicker, NotificationResults } from "./Notify";
import ServicesEditor from "./ServicesEditor";

type Detail = { invoice: Invoice; company: Settings["company"]; bank: Settings["bank"]; clientTaxPercent?: number };

const REFRESH = ["/invoices", "/clients", "/overview", "/calendar", "/activity"];

export default function InvoiceDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useObQuery<Detail>(`/invoices/${id}`);
  const api = useObApi();
  const invalidate = useObInvalidate();
  const href = useHref();
  const [modal, setModal] = useState<null | "pay" | "send" | "remind" | "edit" | "void">(null);
  const [results, setResults] = useState<NotificationResult[]>([]);

  const inv = q.data?.invoice;
  const contacts = inv
    ? [{ name: inv.clientSnapshot.contactName || "", email: inv.clientSnapshot.email, phone: inv.clientSnapshot.phone, isPrimary: true }]
    : [];

  const removePayment = async (paymentId: string) => {
    if (!confirm("Remove this payment? The invoice balance goes back up.")) return;
    try {
      const res = await api(`/invoices/${id}/payments/${paymentId}`, { method: "DELETE" });
      toast.success(res.message);
      invalidate(...REFRESH);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Invoice"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            {inv ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-semibold text-gray-900">{inv.number}</h2>
                  <InvoiceStatusBadge invoice={inv} />
                  <KindBadge kind={inv.kind} />
                  {inv.source === "MANUAL" && <span className="text-xs text-gray-400">One-off</span>}
                </div>
                <p className="mt-0.5 truncate text-sm text-gray-500">{inv.clientSnapshot.companyName}</p>
              </>
            ) : (
              <h2 className="font-semibold">Invoice</h2>
            )}
          </div>
          <button onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-900" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {!inv ? (
            q.isError ? <p className="text-sm text-red-600">{errorMessage(q.error)}</p> : <Skeleton rows={6} />
          ) : (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <Info label="Invoice date" value={fmtDate(inv.issueDate)} />
                <Info label="Due" value={fmtDate(inv.dueDate)} danger={inv.overdue} />
                {inv.periodFrom && <Info label="Period" value={`${fmtDate(inv.periodFrom)} – ${fmtDate(inv.periodTo)}`} />}
              </dl>

              <div className="rounded-xl border">
                <ul className="divide-y text-sm">
                  {inv.items.map((l, i) => (
                    <li key={i} className="flex justify-between gap-3 px-4 py-2.5">
                      <span className="min-w-0">
                        {l.name}
                        {l.billing === "MONTHLY" && <span className="text-gray-400"> · monthly</span>}
                      </span>
                      <span className="tabular-nums">{inr(l.amount)}</span>
                    </li>
                  ))}
                </ul>
                <div className="space-y-1 border-t bg-gray-50 px-4 py-3 text-sm">
                  <Line label="Subtotal" value={inr(inv.subtotal)} />
                  {inv.taxPercent > 0 ? <Line label={`IGST ${inv.taxPercent}%`} value={inr(inv.taxAmount)} /> : <Line label="No GST" value="—" />}
                  <Line label="Total" value={inr(inv.total)} strong />
                  {inv.amountPaid > 0 && <Line label="Paid" value={`− ${inr(inv.amountPaid)}`} />}
                  {inv.status !== "VOID" && <Line label="Balance" value={inr(inv.balance)} strong danger={inv.overdue} />}
                </div>
              </div>

              {inv.status === "VOID" && (
                <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600">Voided: {inv.voidReason}</p>
              )}

              <div className="flex flex-wrap gap-2">
                {inv.status !== "VOID" && inv.balance > 0 && (
                  <Button tone="primary" onClick={() => setModal("pay")}>
                    Record payment
                  </Button>
                )}
                <a href={href(`/print/invoice/${id}`)} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 px-4 text-sm font-medium hover:bg-gray-50">
                  <Printer size={16} /> Print / PDF
                </a>
                {inv.status !== "VOID" && (
                  <Button onClick={() => setModal("send")}>
                    <Send size={16} /> Send
                  </Button>
                )}
                {inv.status !== "VOID" && inv.balance > 0 && (
                  <Button onClick={() => setModal("remind")}>
                    <Bell size={16} /> Reminder
                  </Button>
                )}
                {inv.status !== "VOID" && inv.payments.length === 0 && (
                  <>
                    <Button tone="ghost" onClick={() => setModal("edit")}>
                      <Pencil size={15} /> Edit
                    </Button>
                    <Button tone="ghost" onClick={() => setModal("void")} className="text-red-600 hover:bg-red-50 hover:text-red-700">
                      <Ban size={15} /> Void
                    </Button>
                  </>
                )}
              </div>

              <NotificationResults results={results} />

              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Payments</h3>
                {inv.payments.length === 0 ? (
                  <p className="text-sm text-gray-500">No payments recorded yet.</p>
                ) : (
                  <ul className="divide-y rounded-xl border text-sm">
                    {inv.payments.map((p) => (
                      <li key={p._id} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="font-medium tabular-nums">{inr(p.amount)}</p>
                          <p className="truncate text-xs text-gray-500">
                            {fmtDate(p.date)} · {methodLabel(p.method)}
                            {p.reference && ` · ${p.reference}`}
                            {p.recordedBy && ` · by ${p.recordedBy}`}
                          </p>
                          {p.note && <p className="mt-0.5 text-xs text-gray-500">{p.note}</p>}
                        </div>
                        <button onClick={() => removePayment(p._id)} className="grid h-8 w-8 place-items-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove payment">
                          <Trash2 size={15} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {inv.note && <p className="text-sm text-gray-500">{inv.note}</p>}
              <p className="text-xs text-gray-400">
                Created {fmtDateTime(inv.createdAt)} by {inv.createdBy === "system" ? "automatic billing" : inv.createdBy}
                {inv.emailedAt && ` · emailed ${fmtDateTime(inv.emailedAt)}`}
              </p>
            </div>
          )}
        </div>
      </aside>

      {inv && modal === "pay" && (
        <PaymentModal invoice={inv} contacts={contacts} onClose={() => setModal(null)} onDone={(r) => { setResults(r); setModal(null); }} />
      )}
      {inv && (modal === "send" || modal === "remind") && (
        <SendModal invoice={inv} kind={modal === "send" ? "INVOICE" : "REMINDER"} contacts={contacts} onClose={() => setModal(null)} onDone={(r) => { setResults(r); setModal(null); }} />
      )}
      {inv && modal === "edit" && <EditModal invoice={inv} clientTaxPercent={q.data?.clientTaxPercent} onClose={() => setModal(null)} />}
      {inv && modal === "void" && <VoidModal invoice={inv} onClose={() => setModal(null)} />}
    </div>
  );
}

function Info({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className={`font-medium ${danger ? "text-red-600" : "text-gray-900"}`}>{value}</dd>
    </div>
  );
}

function Line({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <div className={`flex justify-between ${strong ? "font-semibold" : "text-gray-600"} ${danger ? "text-red-600" : ""}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

type ContactLike = { name: string; email?: string; phone?: string; isPrimary: boolean };

function PaymentModal({ invoice, contacts, onClose, onDone }: { invoice: Invoice; contacts: ContactLike[]; onClose: () => void; onDone: (r: NotificationResult[]) => void }) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const [form, setForm] = useState({ amount: invoice.balance, date: todayKey(), method: "BANK_TRANSFER", reference: "", note: "" });
  const [receipt, setReceipt] = useState<Channels>({ email: false, whatsapp: false });
  const [busy, setBusy] = useState(false);
  const tooMuch = form.amount > invoice.balance + 0.005;

  const save = async () => {
    setBusy(true);
    try {
      const res = await api<{ results: NotificationResult[] }>(`/invoices/${invoice._id}/payments`, { method: "POST", body: { ...form, sendReceipt: receipt } });
      toast.success(res.message);
      invalidate(...REFRESH);
      onDone(res.data.results);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Record payment · ${invoice.number}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={save} disabled={busy || !(form.amount > 0) || tooMuch || !form.date}>
            {busy ? "Saving…" : `Record ${inr(form.amount || 0)}`}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount (₹)" htmlFor="p-amt" error={tooMuch ? `More than the balance of ${inr(invoice.balance)}` : undefined} hint={`Balance ${inr(invoice.balance)}`}>
          <input id="p-amt" type="number" min={0} step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className={`${inputCls} tabular-nums`} />
        </Field>
        <Field label="Received on" htmlFor="p-date">
          <input id="p-date" type="date" value={form.date} max={todayKey()} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Method" htmlFor="p-method">
          <select id="p-method" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className={inputCls}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Reference" htmlFor="p-ref" hint="UTR, cheque no. …">
          <input id="p-ref" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className={inputCls} />
        </Field>
        <Field label="Note" htmlFor="p-note" className="sm:col-span-2">
          <input id="p-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputCls} />
        </Field>
      </div>
      <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-gray-400">Send a receipt (optional)</p>
      <ChannelPicker value={receipt} onChange={setReceipt} contacts={contacts} emailHint="Payment confirmation" />
    </Modal>
  );
}

function SendModal({ invoice, kind, contacts, onClose, onDone }: { invoice: Invoice; kind: "INVOICE" | "REMINDER"; contacts: ContactLike[]; onClose: () => void; onDone: (r: NotificationResult[]) => void }) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const [channels, setChannels] = useState<Channels>({ email: !!invoice.clientSnapshot.email, whatsapp: false });
  const [busy, setBusy] = useState(false);
  const effective = { email: channels.email && !!invoice.clientSnapshot.email, whatsapp: channels.whatsapp && !!invoice.clientSnapshot.phone };

  const send = async () => {
    setBusy(true);
    try {
      const res = await api<NotificationResult[]>(`/invoices/${invoice._id}/send`, { method: "POST", body: { kind, channels: effective } });
      invalidate("/activity", `/invoices/${invoice._id}`, "/clients");
      onDone(res.data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={kind === "INVOICE" ? `Send ${invoice.number}` : `Payment reminder · ${invoice.number}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={send} disabled={busy || !(effective.email || effective.whatsapp)}>
            {busy ? "Sending…" : "Send"}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-gray-600">
        {kind === "INVOICE"
          ? `The invoice details, ${inr(invoice.total)} due ${fmtDate(invoice.dueDate)}, with your payment details.`
          : `A friendly reminder that ${inr(invoice.balance)} is due${invoice.overdue ? " and overdue" : ""}.`}
      </p>
      <ChannelPicker value={channels} onChange={setChannels} contacts={contacts} emailHint={kind === "INVOICE" ? "Invoice" : "Reminder"} />
    </Modal>
  );
}

function EditModal({ invoice, clientTaxPercent = 18, onClose }: { invoice: Invoice; clientTaxPercent?: number; onClose: () => void }) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const [lines, setLines] = useState<Service[]>(invoice.items.map((l) => ({ name: l.name, amount: l.amount, billing: l.billing ?? "ONE_TIME" })));
  const wasKind: InvoiceKind = invoice.kind ?? "GST";
  const [kind, setKind] = useState<InvoiceKind>(wasKind);
  // A cash invoice has no rate of its own; switching it to GST starts from the client's
  const [taxPercent, setTax] = useState(wasKind === "CASH" ? clientTaxPercent : invoice.taxPercent);
  const [issueDate, setIssue] = useState(invoice.issueDate);
  const [dueDate, setDue] = useState(invoice.dueDate);
  const [note, setNote] = useState(invoice.note ?? "");
  const [busy, setBusy] = useState(false);
  const t = totals(lines, effectiveTax(kind, taxPercent));
  const invalid = !lines.length || lines.some((l) => !l.name.trim()) || dueDate < issueDate;
  const renumbered = kind !== wasKind;

  const save = async () => {
    setBusy(true);
    try {
      const res = await api(`/invoices/${invoice._id}`, { method: "PUT", body: { items: lines.map((l) => ({ ...l, name: l.name.trim() })), kind, taxPercent, issueDate, dueDate, note } });
      toast.success(res.message);
      invalidate(...REFRESH);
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
      title={`Edit ${invoice.number}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={save} disabled={busy || invalid}>
            {busy ? "Saving…" : `Save · ${inr(t.total)}`}
          </Button>
        </>
      }
    >
      <ServicesEditor value={lines} onChange={setLines} amountLabel="Amount (₹)" />
      <div className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-3">
        <Field label="Invoice type" htmlFor="i-kind" className="sm:col-span-2">
          <InvoiceTypePicker id="i-kind" value={kind} onChange={setKind} />
        </Field>
        {kind === "GST" ? (
          <Field label="GST %" htmlFor="i-tax" hint="Charged as IGST">
            <input id="i-tax" type="number" min={0} max={100} value={taxPercent} onChange={(e) => setTax(Math.min(100, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
          </Field>
        ) : (
          <div />
        )}
        {renumbered && (
          <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900 sm:col-span-3">
            As a {kind === "CASH" ? "cash" : "GST"} invoice this gets the next number in the {kind === "CASH" ? "cash (BW)" : "GST (FP)"} series. {invoice.number} won&apos;t be used again.
          </p>
        )}
        <Field label="Invoice date" htmlFor="i-issue">
          <input id="i-issue" type="date" value={issueDate} onChange={(e) => setIssue(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Due date" htmlFor="i-due" error={dueDate < issueDate ? "Before the invoice date" : undefined}>
          <input id="i-due" type="date" value={dueDate} min={issueDate} onChange={(e) => setDue(e.target.value)} className={inputCls} />
        </Field>
        <Field label="Note on invoice" htmlFor="i-note" className="sm:col-span-3">
          <input id="i-note" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
        </Field>
      </div>
    </Modal>
  );
}

function VoidModal({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const res = await api(`/invoices/${invoice._id}/void`, { method: "POST", body: { reason } });
      toast.success(res.message);
      invalidate(...REFRESH);
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Void ${invoice.number}?`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="danger" onClick={save} disabled={busy || reason.trim().length < 3}>
            {busy ? "Voiding…" : "Void invoice"}
          </Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-gray-600">
        A void invoice stays on record with its number but no longer counts as owed. Automatic billing won&apos;t raise this period again;
        create a one-off invoice if it needs re-billing.
      </p>
      <Field label="Reason *" htmlFor="v-reason">
        <input id="v-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} placeholder="e.g. Wrong amount, re-issued" autoFocus />
      </Field>
    </Modal>
  );
}
