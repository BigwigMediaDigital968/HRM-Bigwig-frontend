"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { ArrowLeft, ArrowRight, Check, FileText, PartyPopper } from "lucide-react";
import { useHref, useObApi, useObInvalidate, useObQuery } from "../../_lib/ob";
import type { Channels, Client, Contact, Invoice, InvoiceKind, NotificationResult, Service, Settings } from "../../_lib/types";
import { addDays, addMonths, effectiveTax, endedPeriods, errorMessage, fmtDate, inr, kindLabel, todayKey } from "../../_lib/format";
import { Button, Card, Checkbox, Field, PageHeader, Skeleton, inputCls } from "../../_components/ui";
import ServicesEditor from "../../_components/ServicesEditor";
import Receipt from "../../_components/Receipt";
import { InvoiceTypePicker } from "../../_components/InvoiceType";
import { ChannelPicker, NotificationResults } from "../../_components/Notify";
import {
  ContactsEditor,
  DetailsFields,
  cleanContacts,
  cleanDetails,
  contactErrors,
  detailErrors,
  emptyDetails,
  type Details,
} from "../../_components/ClientForms";

const STEPS = ["Client", "Contacts", "Services & pricing", "Notify & confirm"];
const DRAFT_KEY = "ob-onboard-draft";

type Draft = {
  step: number;
  details: Details;
  contacts: Contact[];
  startDate: string;
  endDate: string;
  ongoing: boolean;
  services: Service[];
  invoiceType?: InvoiceKind; // missing in drafts saved before it existed
  taxPercent: number;
  paymentTermsDays: number;
  notify: Channels;
  billPast: boolean;
};

type Done = { client: Client; invoices: Invoice[]; notifications: NotificationResult[] };

const freshDraft = (s?: Settings): Draft => ({
  step: 0,
  details: emptyDetails(),
  contacts: [],
  startDate: todayKey(),
  endDate: addDays(addMonths(todayKey(), 12), -1),
  ongoing: false,
  services: (s?.services ?? []).map((x) => ({ name: x.name, amount: x.amount, billing: x.billing })),
  invoiceType: s?.defaultInvoiceType ?? "GST",
  taxPercent: s?.defaultTaxPercent ?? 18,
  paymentTermsDays: s?.defaultPaymentTermsDays ?? 7,
  notify: { email: true, whatsapp: false },
  billPast: false,
});

export default function OnboardPage() {
  const settingsQ = useObQuery<Settings>("/settings");
  // A saved draft survives a reload; without one, start from the settings' defaults
  const [saved, setDraft] = useState<Draft | null>(() => {
    try {
      const raw = typeof window !== "undefined" ? sessionStorage.getItem(DRAFT_KEY) : null;
      return raw ? (JSON.parse(raw) as Draft) : null;
    } catch {
      return null;
    }
  });
  const draft = useMemo(() => saved ?? (settingsQ.data ? freshDraft(settingsQ.data) : null), [saved, settingsQ.data]);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const api = useObApi();
  const invalidate = useObInvalidate();
  const href = useHref();
  const router = useRouter();

  useEffect(() => {
    if (saved && !done) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(saved));
  }, [saved, done]);

  const today = todayKey();
  const endDate = draft && !draft.ongoing ? draft.endDate : null;
  const pastPeriods = useMemo(
    () => (draft && draft.startDate < today ? endedPeriods(draft.startDate, endDate, today) : 0),
    [draft, endDate, today],
  );

  if (!draft) {
    return (
      <>
        <PageHeader title="Onboard a client" />
        <Skeleton rows={6} />
      </>
    );
  }

  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  const serviceError = (() => {
    if (!draft.services.length) return "Add at least one service";
    if (draft.services.some((s) => !s.name.trim())) return "Every service needs a name";
    return "";
  })();
  const dateError = !draft.startDate
    ? "Pick a start date"
    : endDate && endDate < draft.startDate
      ? "The end date must be after the start date"
      : "";

  const stepErrors = [
    Object.keys(detailErrors(draft.details)).length > 0,
    contactErrors(draft.contacts).some(Boolean),
    !!serviceError || !!dateError,
    false,
  ];

  const next = () => {
    if (stepErrors[draft.step]) return setShowErrors(true);
    setShowErrors(false);
    set({ step: draft.step + 1 });
    document.querySelector("main")?.scrollTo({ top: 0 });
  };
  const goTo = (i: number) => {
    // Forward only through steps that are complete
    if (i > draft.step && stepErrors.slice(0, i).some(Boolean)) return setShowErrors(true);
    setShowErrors(false);
    set({ step: i });
  };

  const submit = async () => {
    const bad = stepErrors.findIndex(Boolean);
    if (bad !== -1) {
      setShowErrors(true);
      return set({ step: bad });
    }
    setBusy(true);
    try {
      const res = await api<Done>("/clients", {
        method: "POST",
        body: {
          ...cleanDetails(draft.details),
          contacts: cleanContacts(draft.contacts),
          engagement: {
            services: draft.services.map((s) => ({ ...s, name: s.name.trim() })),
            startDate: draft.startDate,
            endDate,
            invoiceType: draft.invoiceType ?? "GST",
            taxPercent: draft.taxPercent,
            paymentTermsDays: draft.paymentTermsDays,
          },
          // Only channels the client can actually be reached on
          notify: {
            email: draft.notify.email && draft.contacts.some((c) => c.email?.trim()),
            whatsapp: draft.notify.whatsapp && draft.contacts.some((c) => c.phone?.trim()),
          },
          billPastPeriods: draft.billPast,
        },
      });
      sessionStorage.removeItem(DRAFT_KEY);
      setDone(res.data);
      invalidate("/clients", "/invoices", "/overview", "/calendar", "/activity");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const startOver = () => {
    sessionStorage.removeItem(DRAFT_KEY);
    setDone(null);
    setShowErrors(false);
    setDraft(freshDraft(settingsQ.data));
  };

  /* ───────── done ───────── */

  if (done) {
    return (
      <div className="mx-auto max-w-2xl">
        <div className="rise rounded-2xl border bg-white p-6 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <PartyPopper size={22} />
          </span>
          <h1 className="mt-4 text-xl font-semibold">{done.client.companyName} is onboarded</h1>
          <p className="mt-1 text-sm text-gray-500">
            Client code {done.client.clientCode}.{" "}
            {done.invoices.length
              ? `${done.invoices.length === 1 ? "The first invoice was" : `${done.invoices.length} invoices were`} raised.`
              : done.client.engagement.nextPeriodStart
                ? `The first invoice will be raised on ${fmtDate(done.client.engagement.nextPeriodStart)}.`
                : "Nothing to invoice yet."}
          </p>

          {done.invoices.length > 0 && (
            <ul className="mt-5 divide-y rounded-xl border">
              {done.invoices.map((inv) => (
                <li key={inv._id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="flex items-center gap-2">
                    <FileText size={16} className="text-gray-400" />
                    <span className="font-medium">{inv.number}</span>
                    <span className="text-gray-500">
                      {fmtDate(inv.periodFrom)} – {fmtDate(inv.periodTo)}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{inr(inv.total)}</span>
                </li>
              ))}
            </ul>
          )}

          {done.notifications.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Welcome message</p>
              <NotificationResults results={done.notifications} />
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <Button tone="primary" onClick={() => router.push(href(`/clients/${done.client._id}`))}>
              Open client
            </Button>
            <Button onClick={startOver}>Onboard another</Button>
          </div>
        </div>
      </div>
    );
  }

  /* ───────── steps ───────── */

  return (
    <>
      <PageHeader
        title="Onboard a client"
        sub="Only the company name, a start date and the services are needed. Everything else can be added later."
        actions={
          <Button tone="ghost" onClick={startOver}>
            Clear form
          </Button>
        }
      />

      <ol className="mb-6 grid grid-cols-4 gap-2">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button
              type="button"
              onClick={() => goTo(i)}
              aria-current={draft.step === i ? "step" : undefined}
              className="group w-full text-left"
            >
              <span className={`block h-1 rounded-full transition ${i <= draft.step ? "bg-gray-900" : "bg-gray-200"}`} />
              <span className={`mt-2 flex items-center gap-1.5 text-xs font-medium ${i === draft.step ? "text-gray-900" : "text-gray-400 group-hover:text-gray-600"}`}>
                {i < draft.step && <Check size={13} />}
                <span className="hidden sm:inline">{label}</span>
                <span className="sm:hidden">{i + 1}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className={`grid gap-6 ${draft.step >= 2 ? "lg:grid-cols-[1fr_340px]" : ""}`}>
        <div className="min-w-0">
          {draft.step === 0 && (
            <Card title="Client details">
              <DetailsFields value={draft.details} onChange={(details) => set({ details })} showErrors={showErrors} />
            </Card>
          )}

          {draft.step === 1 && (
            <Card title="Contacts at the client">
              <ContactsEditor value={draft.contacts} onChange={(contacts) => set({ contacts })} showErrors={showErrors} />
            </Card>
          )}

          {draft.step === 2 && (
            <div className="space-y-6">
              <Card title="Contract period">
                <div className="flex flex-wrap items-end gap-4">
                  <Field label="From *" htmlFor="e-from">
                    <input
                      id="e-from"
                      type="date"
                      value={draft.startDate}
                      onChange={(e) => {
                        const startDate = e.target.value;
                        // A preset length (3/6/12 months) moves with the start date; a hand-picked end date stays put
                        const n = draft.startDate && [3, 6, 12].find((m) => draft.endDate === addDays(addMonths(draft.startDate, m), -1));
                        set(n && startDate ? { startDate, endDate: addDays(addMonths(startDate, n), -1) } : { startDate });
                      }}
                      className={inputCls}
                    />
                  </Field>
                  <Field label="To" htmlFor="e-to">
                    <input
                      id="e-to"
                      type="date"
                      value={draft.ongoing ? "" : draft.endDate}
                      min={draft.startDate}
                      disabled={draft.ongoing}
                      onChange={(e) => set({ endDate: e.target.value })}
                      className={inputCls}
                    />
                  </Field>
                  <div className="flex flex-wrap gap-1.5 pb-0.5">
                    {[3, 6, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => set({ ongoing: false, endDate: addDays(addMonths(draft.startDate, n), -1) })}
                        className="h-9 rounded-lg border px-3 text-xs font-medium text-gray-600 hover:bg-gray-50"
                      >
                        {n} months
                      </button>
                    ))}
                    <button
                      type="button"
                      data-active={draft.ongoing}
                      onClick={() => set({ ongoing: !draft.ongoing })}
                      className={`h-9 rounded-lg border px-3 text-xs font-medium ${draft.ongoing ? "border-gray-900 bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-50"}`}
                    >
                      Ongoing
                    </button>
                  </div>
                </div>
                {showErrors && dateError && <p className="mt-2 text-xs text-red-600">{dateError}</p>}

                {pastPeriods > 0 && (
                  <div className="mt-4">
                    <Checkbox
                      checked={draft.billPast}
                      onChange={(billPast) => set({ billPast })}
                      label={`Also invoice the ${pastPeriods} month${pastPeriods === 1 ? "" : "s"} that already ended`}
                      hint="Off: billing starts with the month running today. Use this only if those months haven't been billed elsewhere."
                    />
                  </div>
                )}
              </Card>

              <Card title="Services & pricing">
                <ServicesEditor value={draft.services} onChange={(services) => set({ services })} />
                {showErrors && serviceError && <p className="mt-2 text-xs text-red-600">{serviceError}</p>}
                <p className="mt-3 text-xs text-gray-400">Services left at ₹0 are kept on the client but not invoiced.</p>

                <div className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2">
                  <Field label="Invoices" htmlFor="e-kind" className="sm:col-span-2" hint="The default for this client. Any single invoice can still be switched.">
                    <InvoiceTypePicker id="e-kind" value={draft.invoiceType ?? "GST"} onChange={(invoiceType) => set({ invoiceType })} />
                  </Field>
                  {(draft.invoiceType ?? "GST") === "GST" && (
                  <Field label="GST %" htmlFor="e-tax" hint="Charged as IGST">
                    <input
                      id="e-tax"
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={draft.taxPercent}
                      onChange={(e) => set({ taxPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                      className={inputCls}
                    />
                  </Field>
                  )}
                  <Field label="Payment due within (days)" htmlFor="e-terms">
                    <input
                      id="e-terms"
                      type="number"
                      min={0}
                      max={120}
                      value={draft.paymentTermsDays}
                      onChange={(e) => set({ paymentTermsDays: Math.min(120, Math.max(0, Math.round(Number(e.target.value) || 0))) })}
                      className={inputCls}
                    />
                  </Field>
                </div>
              </Card>
            </div>
          )}

          {draft.step === 3 && (
            <div className="space-y-6">
              <Card title="Notify the client">
                <ChannelPicker value={draft.notify} onChange={(notify) => set({ notify })} contacts={draft.contacts} />
                <p className="mt-3 text-xs text-gray-500">
                  Untick both to onboard without sending anything. You can send the welcome message later from the client&apos;s page.
                </p>
              </Card>

              <Card title="Check before you confirm">
                <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  <Summary label="Company" value={draft.details.companyName} onEdit={() => goTo(0)} />
                  <Summary label="Industry" value={draft.details.industry} onEdit={() => goTo(0)} />
                  <Summary label="GSTIN" value={draft.details.gstin} onEdit={() => goTo(0)} />
                  <Summary label="PAN" value={draft.details.pan} onEdit={() => goTo(0)} />
                  <Summary
                    label="Primary contact"
                    value={(() => {
                      const c = draft.contacts.find((x) => x.isPrimary) || draft.contacts[0];
                      return c ? [c.name, c.email, c.phone].filter(Boolean).join(" · ") : "";
                    })()}
                    onEdit={() => goTo(1)}
                  />
                  <Summary label="Invoices" value={kindLabel(draft.invoiceType)} onEdit={() => goTo(2)} />
                  <Summary label="Services" value={`${draft.services.length} service${draft.services.length === 1 ? "" : "s"}`} onEdit={() => goTo(2)} />
                </dl>
              </Card>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-3">
            <Button onClick={() => set({ step: draft.step - 1 })} disabled={draft.step === 0} tone="ghost">
              <ArrowLeft size={16} /> Back
            </Button>
            {draft.step < STEPS.length - 1 ? (
              <Button tone="primary" onClick={next}>
                Continue <ArrowRight size={16} />
              </Button>
            ) : (
              <Button tone="primary" onClick={submit} disabled={busy} className="px-6">
                {busy ? "Onboarding…" : "Onboard client"}
              </Button>
            )}
          </div>
        </div>

        {draft.step >= 2 && (
          <aside className="lg:sticky lg:top-6 lg:self-start">
            <Receipt
              companyName={draft.details.companyName}
              services={draft.services}
              startDate={draft.startDate}
              endDate={endDate}
              taxPercent={effectiveTax(draft.invoiceType, draft.taxPercent)}
              paymentTermsDays={draft.paymentTermsDays}
            />
            {draft.startDate <= today && (
              <p className="mt-3 px-1 text-xs text-gray-500">The first invoice is raised as soon as you confirm.</p>
            )}
          </aside>
        )}
      </div>

      <p className="mt-10 text-xs text-gray-400">
        Need to change the starting services list? <Link href={href("/settings")} className="text-blue-600 hover:underline">Settings</Link>
      </p>
    </>
  );
}

function Summary({ label, value, onEdit }: { label: string; value?: string; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b pb-2.5">
      <div className="min-w-0">
        <dt className="text-xs text-gray-500">{label}</dt>
        <dd className={`truncate ${value ? "text-gray-900" : "text-gray-400"}`}>{value || "Not given"}</dd>
      </div>
      <button type="button" onClick={onEdit} className="shrink-0 text-xs font-medium text-blue-600 hover:underline">
        Edit
      </button>
    </div>
  );
}
