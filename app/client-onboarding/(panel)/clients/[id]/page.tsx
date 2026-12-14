"use client";

import Link from "next/link";
import { use, useState } from "react";
import { toast } from "react-toastify";
import { ArrowLeft, Mail, MapPin, Pause, Pencil, Phone, Play, Plus, Send, Square, Star } from "lucide-react";
import { useHref, useObApi, useObInvalidate, useObQuery } from "../../../_lib/ob";
import type { AuditRow, Channels, Client, Contact, Invoice, InvoiceKind, NotificationLogRow, NotificationResult, Service, Timeline, Totals } from "../../../_lib/types";
import { addDays, addMonths, effectiveTax, errorMessage, fmtDate, fmtDateTime, inr, round2 } from "../../../_lib/format";
import { Button, Card, ClientStatusBadge, Field, Modal, Skeleton, Stat, inputCls } from "../../../_components/ui";
import ServicesEditor from "../../../_components/ServicesEditor";
import Receipt from "../../../_components/Receipt";
import InvoiceDrawer from "../../../_components/InvoiceDrawer";
import NewInvoiceModal from "../../../_components/NewInvoiceModal";
import InvoiceList from "../../../_components/InvoiceList";
import { InvoiceTypePicker } from "../../../_components/InvoiceType";
import { ClientCalendar } from "../../../_components/BillingCalendar";
import { ChannelPicker, NotificationResults } from "../../../_components/Notify";
import { ContactsEditor, DetailsFields, cleanContacts, cleanDetails, contactErrors, detailErrors, emptyDetails, type Details } from "../../../_components/ClientForms";

type Data = {
  client: Client;
  invoices: Invoice[];
  timeline: Timeline;
  notifications: NotificationLogRow[];
  nextInvoice: (Totals & { from: string; to: string }) | null;
};

const TABS = ["Overview", "Services & billing", "Invoices", "Messages", "Activity"] as const;
type Tab = (typeof TABS)[number];
const REFRESH = ["/clients", "/invoices", "/overview", "/calendar", "/activity"];

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const href = useHref();
  const api = useObApi();
  const invalidate = useObInvalidate();
  const q = useObQuery<Data>(`/clients/${id}`);
  const [tab, setTab] = useState<Tab>("Overview");
  const [modal, setModal] = useState<null | "edit" | "welcome" | "invoice" | "PAUSED" | "ENDED">(null);
  const [openInvoice, setOpenInvoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (q.isError) {
    return (
      <div className="py-20 text-center">
        <p className="text-gray-500">{errorMessage(q.error)}</p>
        <Link href={href("/clients")} className="mt-3 inline-block text-sm text-blue-600 hover:underline">
          Back to clients
        </Link>
      </div>
    );
  }
  if (!q.data) return <Skeleton rows={8} />;

  const { client, invoices, timeline, notifications, nextInvoice } = q.data;
  const open = invoices.filter((i) => i.status === "UNPAID" || i.status === "PARTIAL");
  const outstanding = round2(open.reduce((t, i) => t + i.balance, 0));
  const overdue = open.filter((i) => i.overdue).length;
  const monthly = round2(client.engagement.services.filter((s) => s.billing === "MONTHLY").reduce((t, s) => t + s.amount, 0));

  const setStatus = async (status: Client["status"]) => {
    setBusy(true);
    try {
      const res = await api(`/clients/${id}/status`, { method: "POST", body: { status } });
      toast.success(res.message);
      invalidate(...REFRESH);
      setModal(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link href={href("/clients")} className="mb-3 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900">
        <ArrowLeft size={15} /> Clients
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold text-gray-900">{client.companyName}</h1>
            <ClientStatusBadge status={client.status} />
          </div>
          <p className="mt-0.5 text-sm text-gray-500">
            {client.clientCode}
            {client.industry && ` · ${client.industry}`} · since {fmtDate(client.engagement.startDate)}
            {client.engagement.endDate && ` until ${fmtDate(client.engagement.endDate)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setModal("welcome")}>
            <Send size={15} /> Send welcome
          </Button>
          {client.status === "ACTIVE" ? (
            <>
              <Button onClick={() => setModal("PAUSED")}>
                <Pause size={15} /> Pause
              </Button>
              <Button tone="ghost" onClick={() => setModal("ENDED")}>
                <Square size={14} /> End
              </Button>
            </>
          ) : (
            <Button tone="primary" onClick={() => setStatus("ACTIVE")} disabled={busy}>
              <Play size={15} /> Resume billing
            </Button>
          )}
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Monthly" value={monthly ? inr(monthly) : "—"} sub="Before GST" />
        <Stat label="Outstanding" value={inr(outstanding)} sub={overdue ? `${overdue} overdue` : `${open.length} open invoice${open.length === 1 ? "" : "s"}`} tone={overdue ? "danger" : undefined} />
        <Stat
          label="Next invoice"
          value={nextInvoice ? fmtDate(nextInvoice.from) : "—"}
          sub={nextInvoice ? inr(nextInvoice.total) : client.status === "ACTIVE" ? "Nothing left to bill" : "Billing is off"}
        />
        <Stat label="Billed so far" value={inr(round2(invoices.filter((i) => i.status !== "VOID").reduce((t, i) => t + i.total, 0)))} sub={`${invoices.length} invoice${invoices.length === 1 ? "" : "s"}`} />
      </div>

      <div className="mb-5 flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_rgb(229_231_235)] [scrollbar-width:none]" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`whitespace-nowrap border-b-2 px-3 pb-2.5 text-sm font-medium transition ${tab === t ? "border-gray-900 text-gray-900" : "border-transparent text-gray-500 hover:text-gray-900"}`}
          >
            {t}
            {t === "Invoices" && invoices.length > 0 && <span className="ml-1.5 text-xs text-gray-400">{invoices.length}</span>}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="space-y-6">
          <Card title="Billing calendar">
            <ClientCalendar timeline={timeline} onOpen={setOpenInvoice} />
          </Card>
          <OverviewTab client={client} onEdit={() => setModal("edit")} />
        </div>
      )}
      {tab === "Services & billing" && <BillingTab key={client.updatedAt} client={client} nextInvoice={nextInvoice} />}
      {tab === "Invoices" && (
        <Card
          title="Invoices"
          actions={
            <Button onClick={() => setModal("invoice")} className="h-8 px-3 text-xs">
              <Plus size={14} /> One-off invoice
            </Button>
          }
        >
          <InvoiceList invoices={invoices} onOpen={setOpenInvoice} />
        </Card>
      )}
      {tab === "Messages" && <MessagesTab rows={notifications} />}
      {tab === "Activity" && <ActivityTab clientId={id} />}

      {modal === "edit" && <EditDetailsModal client={client} onClose={() => setModal(null)} />}
      {modal === "welcome" && <WelcomeModal client={client} onClose={() => setModal(null)} />}
      {modal === "invoice" && (
        <NewInvoiceModal
          clientId={id}
          taxPercent={client.engagement.taxPercent}
          invoiceType={client.engagement.invoiceType ?? "GST"}
          paymentTermsDays={client.engagement.paymentTermsDays}
          onClose={() => setModal(null)}
          onCreated={(inv) => setOpenInvoice(inv._id)}
        />
      )}
      {(modal === "PAUSED" || modal === "ENDED") && (
        <Modal
          title={modal === "PAUSED" ? `Pause ${client.companyName}?` : `End work with ${client.companyName}?`}
          onClose={() => setModal(null)}
          footer={
            <>
              <Button onClick={() => setModal(null)}>Cancel</Button>
              <Button tone={modal === "ENDED" ? "danger" : "primary"} onClick={() => setStatus(modal)} disabled={busy}>
                {busy ? "Saving…" : modal === "PAUSED" ? "Pause billing" : "Mark as ended"}
              </Button>
            </>
          }
        >
          <p className="text-sm text-gray-600">
            No new invoices will be raised {modal === "PAUSED" ? "while paused" : "from now on"}. Existing invoices and payments stay as they are.
            {" "}If you resume later, billing restarts with the month running then; months that ended in between aren&apos;t billed.
          </p>
        </Modal>
      )}
      {openInvoice && <InvoiceDrawer id={openInvoice} onClose={() => setOpenInvoice(null)} />}
    </>
  );
}

/* ───────── overview ───────── */

function OverviewTab({ client, onEdit }: { client: Client; onEdit: () => void }) {
  const a = client.address;
  const address = a ? [a.line1, a.line2, a.city, [a.state, a.pincode].filter(Boolean).join(" "), a.country].filter(Boolean).join(", ") : "";
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card
        title="Company"
        actions={
          <Button tone="ghost" onClick={onEdit} className="h-8 px-2.5 text-xs">
            <Pencil size={14} /> Edit
          </Button>
        }
      >
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <Item label="Legal name" value={client.legalName} />
          <Item label="Industry" value={client.industry} />
          <Item label="GSTIN" value={client.gstin} mono />
          <Item label="PAN" value={client.pan} mono />
          <Item label="Website" value={client.website} />
          <Item label="Onboarded" value={`${fmtDate(client.createdAt)}${client.onboardedBy ? ` by ${client.onboardedBy}` : ""}`} />
          <div className="sm:col-span-2">
            <dt className="text-xs text-gray-500">Address</dt>
            <dd className={`mt-0.5 flex items-start gap-1.5 ${address ? "text-gray-900" : "text-gray-400"}`}>
              {address && <MapPin size={14} className="mt-0.5 shrink-0 text-gray-400" />}
              {address || "Not given"}
            </dd>
          </div>
          {client.notes && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-gray-500">Notes</dt>
              <dd className="mt-0.5 whitespace-pre-line text-gray-900">{client.notes}</dd>
            </div>
          )}
        </dl>
      </Card>

      <Card
        title="Contacts"
        actions={
          <Button tone="ghost" onClick={onEdit} className="h-8 px-2.5 text-xs">
            <Pencil size={14} /> Edit
          </Button>
        }
      >
        {client.contacts.length === 0 ? (
          <p className="text-sm text-gray-400">No contacts yet. Add one to email or WhatsApp this client.</p>
        ) : (
          <ul className="space-y-3">
            {client.contacts.map((c) => (
              <li key={c._id} className="rounded-xl border p-3.5 text-sm">
                <p className="flex items-center gap-1.5 font-medium text-gray-900">
                  {c.name}
                  {c.isPrimary && <Star size={13} className="fill-current text-gray-900" aria-label="Primary contact" />}
                  {c.designation && <span className="font-normal text-gray-500">· {c.designation}</span>}
                </p>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-gray-600">
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 hover:text-gray-900">
                      <Mail size={13} /> {c.email}
                    </a>
                  )}
                  {c.phone && (
                    <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 hover:text-gray-900">
                      <Phone size={13} /> {c.phone}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Item({ label, value, mono }: { label: string; value?: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className={`mt-0.5 ${value ? "text-gray-900" : "text-gray-400"} ${mono && value ? "font-mono text-[13px]" : ""}`}>{value || "Not given"}</dd>
    </div>
  );
}

/* ───────── services & billing ───────── */

function BillingTab({ client, nextInvoice }: { client: Client; nextInvoice: Data["nextInvoice"] }) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const e = client.engagement;
  const billedAny = e.periodsBilled > 0 || e.oneTimeBilled;
  const [services, setServices] = useState<Service[]>(e.services.map(({ name, amount, billing, description }) => ({ name, amount, billing, description })));
  const [startDate, setStart] = useState(e.startDate);
  const [endDate, setEnd] = useState(e.endDate ?? "");
  const [ongoing, setOngoing] = useState(!e.endDate);
  const [invoiceType, setInvoiceType] = useState<InvoiceKind>(e.invoiceType ?? "GST");
  const [taxPercent, setTax] = useState(e.taxPercent);
  const [terms, setTerms] = useState(e.paymentTermsDays);
  const [notify, setNotify] = useState<Channels>(client.notify);
  const [busy, setBusy] = useState(false);

  const end = ongoing ? null : endDate || null;
  const error = !services.length
    ? "Add at least one service"
    : services.some((s) => !s.name.trim())
      ? "Every service needs a name"
      : end && end < startDate
        ? "The end date must be after the start date"
        : "";

  const save = async () => {
    setBusy(true);
    try {
      const res = await api(`/clients/${client._id}/engagement`, {
        method: "PUT",
        body: {
          services: services.map((s) => ({ ...s, name: s.name.trim(), description: s.description || "" })),
          ...(billedAny ? {} : { startDate }),
          endDate: end,
          invoiceType,
          taxPercent,
          paymentTermsDays: terms,
          notify,
        },
      });
      toast.success(res.message);
      invalidate(...REFRESH);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0 space-y-6">
        <Card title="Contract period">
          <div className="flex flex-wrap items-end gap-4">
            <Field label="From" htmlFor="b-from" hint={billedAny ? "Fixed once invoices are raised" : undefined}>
              <input id="b-from" type="date" value={startDate} disabled={billedAny} onChange={(ev) => setStart(ev.target.value)} className={inputCls} />
            </Field>
            <Field label="To" htmlFor="b-to">
              <input id="b-to" type="date" value={ongoing ? "" : endDate} min={startDate} disabled={ongoing} onChange={(ev) => setEnd(ev.target.value)} className={inputCls} />
            </Field>
            <div className="flex flex-wrap gap-1.5 pb-0.5">
              {[3, 6, 12].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setOngoing(false);
                    setEnd(addDays(addMonths(end ?? startDate, end ? n : n), end ? 0 : -1));
                  }}
                  className="h-9 rounded-lg border px-3 text-xs font-medium text-gray-600 hover:bg-gray-50"
                  title={end ? `Extend the end date by ${n} months` : `End ${n} months after the start`}
                >
                  {end ? `+${n} months` : `${n} months`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOngoing(!ongoing)}
                className={`h-9 rounded-lg border px-3 text-xs font-medium ${ongoing ? "border-gray-900 bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50"}`}
              >
                Ongoing
              </button>
            </div>
          </div>
        </Card>

        <Card title="Services & pricing">
          <ServicesEditor value={services} onChange={setServices} />
          <div className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2">
            <Field label="Invoices" htmlFor="b-kind" className="sm:col-span-2" hint="The default for new invoices. Any single invoice can still be switched.">
              <InvoiceTypePicker id="b-kind" value={invoiceType} onChange={setInvoiceType} />
            </Field>
            {invoiceType === "GST" && (
              <Field label="GST %" htmlFor="b-tax" hint="Charged as IGST">
                <input id="b-tax" type="number" min={0} max={100} step="0.01" value={taxPercent} onChange={(ev) => setTax(Math.min(100, Math.max(0, Number(ev.target.value) || 0)))} className={inputCls} />
              </Field>
            )}
            <Field label="Payment due within (days)" htmlFor="b-terms">
              <input id="b-terms" type="number" min={0} max={120} value={terms} onChange={(ev) => setTerms(Math.min(120, Math.max(0, Math.round(Number(ev.target.value) || 0))))} className={inputCls} />
            </Field>
          </div>
          <p className="mt-4 text-xs text-gray-500">
            Changes apply from the next invoice. Invoices already raised keep their amounts; edit those from the Invoices tab.
            {e.oneTimeBilled && " One-time services have already been billed and won't be billed again."}
          </p>
        </Card>

        <Card title="Send invoices automatically by">
          <ChannelPicker value={notify} onChange={setNotify} contacts={client.contacts} emailHint="Each new invoice" />
          <p className="mt-3 text-xs text-gray-500">WhatsApp needs a person to press send, so new invoices only go out automatically by email.</p>
        </Card>

        <div className="flex items-center justify-end gap-3">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button tone="primary" onClick={save} disabled={busy || !!error}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Receipt companyName={client.companyName} services={services} startDate={startDate} endDate={end} taxPercent={effectiveTax(invoiceType, taxPercent)} paymentTermsDays={terms} />
        {nextInvoice && (
          <p className="px-1 text-xs text-gray-500">
            Next invoice on {fmtDate(nextInvoice.from)} for {fmtDate(nextInvoice.from)} – {fmtDate(nextInvoice.to)}: {inr(nextInvoice.total)} (as currently saved).
          </p>
        )}
      </aside>
    </div>
  );
}

/* ───────── messages & activity ───────── */

const KIND = { WELCOME: "Welcome", INVOICE: "Invoice", REMINDER: "Reminder", RECEIPT: "Receipt" };
const STATUS = { SENT: "Sent", FAILED: "Failed", SKIPPED: "Not sent", LINK: "Link opened for staff" };

function MessagesTab({ rows }: { rows: NotificationLogRow[] }) {
  return (
    <Card title="Messages to the client">
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">Nothing sent yet.</p>
      ) : (
        <ul className="-my-2 divide-y text-sm">
          {rows.map((r) => (
            <li key={r._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="min-w-0">
                <span className="font-medium">{KIND[r.kind]}</span>
                <span className="text-gray-500">
                  {" "}
                  · {r.channel === "EMAIL" ? "Email" : "WhatsApp"}
                  {r.to && ` to ${r.to}`}
                </span>
                {r.detail && r.status !== "SENT" && <span className="block text-xs text-gray-500">{r.detail}</span>}
              </span>
              <span className="flex items-center gap-3 text-xs">
                <span className={r.status === "FAILED" ? "text-red-600" : r.status === "SENT" ? "text-emerald-700" : "text-gray-500"}>{STATUS[r.status]}</span>
                <span className="text-gray-400">{fmtDateTime(r.at)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function ActivityTab({ clientId }: { clientId: string }) {
  const q = useObQuery<AuditRow[]>(`/activity?client=${clientId}`);
  return (
    <Card title="Activity">
      {!q.data ? (
        <Skeleton />
      ) : q.data.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">No activity yet.</p>
      ) : (
        <ul className="-my-2 divide-y text-sm">
          {q.data.map((r) => (
            <li key={r._id} className="flex flex-wrap justify-between gap-2 py-2.5">
              <span>{r.summary}</span>
              <span className="text-xs text-gray-400">
                {r.actor.employeeId === "system" || !r.actor.employeeId ? "Automatic" : r.actor.employeeId} · {fmtDateTime(r.at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ───────── modals ───────── */

function EditDetailsModal({ client, onClose }: { client: Client; onClose: () => void }) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const [details, setDetails] = useState<Details>(() => ({
    ...emptyDetails(),
    companyName: client.companyName,
    legalName: client.legalName ?? "",
    industry: client.industry ?? "",
    website: client.website ?? "",
    gstin: client.gstin ?? "",
    pan: client.pan ?? "",
    address: { ...emptyDetails().address, ...client.address },
    notes: client.notes ?? "",
  }));
  const [contacts, setContacts] = useState<Contact[]>(client.contacts);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (Object.keys(detailErrors(details)).length || contactErrors(contacts).some(Boolean)) return setShowErrors(true);
    setBusy(true);
    try {
      const res = await api(`/clients/${client._id}`, { method: "PUT", body: { ...cleanDetails(details), contacts: cleanContacts(contacts) } });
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
      title="Edit client"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <DetailsFields value={details} onChange={setDetails} showErrors={showErrors} />
      <h3 className="mb-3 mt-8 text-sm font-semibold text-gray-900">Contacts</h3>
      <ContactsEditor value={contacts} onChange={setContacts} showErrors={showErrors} />
    </Modal>
  );
}

function WelcomeModal({ client, onClose }: { client: Client; onClose: () => void }) {
  const api = useObApi();
  const invalidate = useObInvalidate();
  const hasEmail = client.contacts.some((c) => c.email);
  const hasPhone = client.contacts.some((c) => c.phone);
  const [channels, setChannelsState] = useState<Channels>({ email: hasEmail, whatsapp: false });
  const [results, setResults] = useState<NotificationResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const effective = { email: channels.email && hasEmail, whatsapp: channels.whatsapp && hasPhone };

  const setChannels = (c: Channels) => {
    setChannelsState(c);
    setResults(null);
  };

  const send = async () => {
    setBusy(true);
    try {
      const res = await api<NotificationResult[]>(`/clients/${client._id}/welcome`, { method: "POST", body: { channels: effective } });
      setResults(res.data);
      invalidate(`/clients/${client._id}`, "/activity");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Send welcome message"
      onClose={onClose}
      footer={
        results ? (
          <Button tone="primary" onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button tone="primary" onClick={send} disabled={busy || !(effective.email || effective.whatsapp)}>
              {busy ? "Sending…" : "Send"}
            </Button>
          </>
        )
      }
    >
      {results ? (
        <NotificationResults results={results} />
      ) : (
        <>
          <p className="mb-4 text-sm text-gray-600">A welcome note with the agreed services, prices and contract period.</p>
          <ChannelPicker value={channels} onChange={setChannels} contacts={client.contacts} emailHint="Welcome message" />
        </>
      )}
    </Modal>
  );
}
