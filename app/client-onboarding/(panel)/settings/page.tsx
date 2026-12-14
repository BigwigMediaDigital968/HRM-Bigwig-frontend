"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { useObApi, useObInvalidate, useObQuery } from "../../_lib/ob";
import type { InvoiceKind, Settings } from "../../_lib/types";
import { errorMessage, invoiceNumberPreview } from "../../_lib/format";
import { InvoiceTypePicker } from "../../_components/InvoiceType";

const MAX_SIGNATURE_BYTES = 250 * 1024;
import { Button, Card, Field, PageHeader, Skeleton, inputCls } from "../../_components/ui";
import ServicesEditor from "../../_components/ServicesEditor";

export default function SettingsPage() {
  const q = useObQuery<Settings>("/settings");
  const api = useObApi();
  const invalidate = useObInvalidate();
  // Unsaved edits; until the first change the loaded settings show
  const [edited, setS] = useState<Settings | null>(null);
  const s = edited ?? q.data ?? null;
  const [busy, setBusy] = useState(false);

  if (!s) return (<><PageHeader title="Settings" /><Skeleton rows={6} /></>);

  const company = (k: keyof Settings["company"]) => ({
    value: s.company[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setS({ ...s, company: { ...s.company, [k]: e.target.value } }),
  });
  const bank = (k: keyof Settings["bank"]) => ({
    value: s.bank[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, bank: { ...s.bank, [k]: e.target.value } }),
  });

  const series = (k: keyof Settings["series"]) => ({
    value: s.series?.[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, series: { ...s.series, [k]: e.target.value.replace(/[^A-Za-z0-9-]/g, "").toUpperCase() } }),
  });
  const signatory = (k: "name" | "title") => ({
    value: s.signatory?.[k] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, signatory: { ...s.signatory, [k]: e.target.value } }),
  });
  const setNext = (kind: InvoiceKind, v: string) =>
    setS({ ...s, nextNumbers: { ...s.nextNumbers, [kind]: Math.max(1, Math.round(Number(v) || 1)) } });

  const pickSignature = (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) return toast.error("Use a PNG or JPEG image");
    if (file.size > MAX_SIGNATURE_BYTES) return toast.error("Keep the image under 250 KB");
    const reader = new FileReader();
    reader.onload = () => setS({ ...s, signatory: { ...s.signatory, image: String(reader.result) } });
    reader.readAsDataURL(file);
  };

  const save = async () => {
    if (s.services.some((x) => !x.name.trim())) return toast.error("Every service needs a name");
    if (!s.series?.gstPrefix || !s.series?.cashPrefix) return toast.error("Both invoice prefixes are needed");
    // Send a next number only when it was changed here
    const loaded = q.data?.nextNumbers;
    const nextNumbers = Object.fromEntries(
      (["GST", "CASH"] as const).filter((k) => s.nextNumbers?.[k] !== loaded?.[k]).map((k) => [k, s.nextNumbers[k]]),
    );
    setBusy(true);
    try {
      const res = await api<Settings>("/settings", {
        method: "PUT",
        body: {
          company: s.company,
          bank: s.bank,
          signatory: s.signatory,
          series: s.series,
          ...(Object.keys(nextNumbers).length ? { nextNumbers } : {}),
          defaultInvoiceType: s.defaultInvoiceType,
          sacCode: s.sacCode,
          defaultTaxPercent: s.defaultTaxPercent,
          defaultPaymentTermsDays: s.defaultPaymentTermsDays,
          invoiceNote: s.invoiceNote,
          services: s.services.map(({ name, amount, billing }) => ({ name: name.trim(), amount, billing })),
        },
      });
      toast.success(res.message);
      setS(res.data);
      invalidate("/settings", "/activity");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Settings"
        sub="Printed on invoices and used as defaults when onboarding."
        actions={
          <Button tone="primary" onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save settings"}
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Your company (on invoices)">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="s-name" className="sm:col-span-2"><input id="s-name" className={inputCls} {...company("name")} /></Field>
            <Field label="Address" htmlFor="s-addr" className="sm:col-span-2"><textarea id="s-addr" rows={3} className={`${inputCls} h-auto py-2`} {...company("address")} /></Field>
            <Field label="State name" htmlFor="s-state"><input id="s-state" className={inputCls} {...company("stateName")} /></Field>
            <Field label="State code" htmlFor="s-scode"><input id="s-scode" className={inputCls} maxLength={4} {...company("stateCode")} /></Field>
            <Field label="GSTIN" htmlFor="s-gst" hint="Printed on GST invoices only"><input id="s-gst" className={`${inputCls} uppercase`} maxLength={15} {...company("gstin")} /></Field>
            <Field label="PAN" htmlFor="s-pan"><input id="s-pan" className={`${inputCls} uppercase`} maxLength={10} {...company("pan")} /></Field>
            <Field label="Email" htmlFor="s-email"><input id="s-email" type="email" className={inputCls} {...company("email")} /></Field>
            <Field label="Phone" htmlFor="s-phone"><input id="s-phone" className={inputCls} {...company("phone")} /></Field>
            <Field label="Website" htmlFor="s-web" className="sm:col-span-2"><input id="s-web" className={inputCls} {...company("website")} /></Field>
          </div>
        </Card>

        <Card title="Payment details (on invoices)">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Account name" htmlFor="s-acn" className="sm:col-span-2"><input id="s-acn" className={inputCls} {...bank("accountName")} /></Field>
            <Field label="Account number" htmlFor="s-acno"><input id="s-acno" className={inputCls} {...bank("accountNumber")} /></Field>
            <Field label="IFSC" htmlFor="s-ifsc"><input id="s-ifsc" className={`${inputCls} uppercase`} {...bank("ifsc")} /></Field>
            <Field label="Bank" htmlFor="s-bank"><input id="s-bank" className={inputCls} {...bank("bankName")} /></Field>
            <Field label="Branch" htmlFor="s-branch"><input id="s-branch" className={inputCls} {...bank("branch")} /></Field>
            <Field label="Swift code" htmlFor="s-swift"><input id="s-swift" className={`${inputCls} uppercase`} {...bank("swift")} /></Field>
            <Field label="UPI ID" htmlFor="s-upi"><input id="s-upi" className={inputCls} {...bank("upiId")} /></Field>
          </div>
        </Card>

        <Card title="Invoices">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="New clients get" htmlFor="s-kind" className="sm:col-span-3">
              <InvoiceTypePicker id="s-kind" value={s.defaultInvoiceType ?? "GST"} onChange={(defaultInvoiceType) => setS({ ...s, defaultInvoiceType })} />
            </Field>

            <div className="grid gap-4 rounded-xl border p-4 sm:col-span-3 sm:grid-cols-2">
              <p className="text-sm font-semibold text-gray-900 sm:col-span-2">Numbering</p>
              <Field label="GST invoice prefix" htmlFor="s-gstp">
                <input id="s-gstp" className={inputCls} maxLength={12} {...series("gstPrefix")} />
              </Field>
              <Field label="Next GST number" htmlFor="s-gstn" hint={`Next: ${invoiceNumberPreview("GST", s.series?.gstPrefix, s.nextNumbers?.GST ?? 1)} · restarts each April`}>
                <input id="s-gstn" type="number" min={1} className={inputCls} value={s.nextNumbers?.GST ?? 1} onChange={(e) => setNext("GST", e.target.value)} />
              </Field>
              <Field label="Cash invoice prefix" htmlFor="s-cashp">
                <input id="s-cashp" className={inputCls} maxLength={12} {...series("cashPrefix")} />
              </Field>
              <Field label="Next cash number" htmlFor="s-cashn" hint={`Next: ${invoiceNumberPreview("CASH", s.series?.cashPrefix, s.nextNumbers?.CASH ?? 1)} · restarts each January`}>
                <input id="s-cashn" type="number" min={1} className={inputCls} value={s.nextNumbers?.CASH ?? 1} onChange={(e) => setNext("CASH", e.target.value)} />
              </Field>
              <p className="text-xs text-gray-500 sm:col-span-2">A number can only move forward, so two invoices never share one.</p>
            </div>

            <Field label="Default GST %" htmlFor="s-tax">
              <input id="s-tax" type="number" min={0} max={100} className={inputCls} value={s.defaultTaxPercent} onChange={(e) => setS({ ...s, defaultTaxPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} />
            </Field>
            <Field label="HSN/SAC code" htmlFor="s-sac" hint="Printed on every line">
              <input id="s-sac" className={inputCls} maxLength={20} value={s.sacCode ?? ""} onChange={(e) => setS({ ...s, sacCode: e.target.value })} />
            </Field>
            <Field label="Default due in (days)" htmlFor="s-terms">
              <input id="s-terms" type="number" min={0} max={120} className={inputCls} value={s.defaultPaymentTermsDays} onChange={(e) => setS({ ...s, defaultPaymentTermsDays: Math.min(120, Math.max(0, Math.round(Number(e.target.value) || 0))) })} />
            </Field>
            <Field label="Note at the bottom of invoices" htmlFor="s-note" className="sm:col-span-3">
              <input id="s-note" className={inputCls} value={s.invoiceNote} onChange={(e) => setS({ ...s, invoiceNote: e.target.value })} />
            </Field>
          </div>
        </Card>

        <Card title="Signature (GST invoices)">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="s-sname"><input id="s-sname" className={inputCls} {...signatory("name")} /></Field>
            <Field label="Title" htmlFor="s-stitle"><input id="s-stitle" className={inputCls} {...signatory("title")} /></Field>
            <div className="sm:col-span-2">
              <p className="mb-1 text-xs font-medium text-gray-600">Signature image (optional)</p>
              <div className="flex items-center gap-4">
                <div className="grid h-20 w-48 place-items-center rounded-xl border border-dashed bg-gray-50">
                  {s.signatory?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.signatory.image} alt="Signature" className="max-h-16 max-w-44 object-contain" />
                  ) : (
                    <span className="text-xs text-gray-400">No image</span>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-xl border border-gray-200 bg-white px-3 text-sm font-medium hover:bg-gray-50">
                    Upload PNG or JPEG
                    <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => pickSignature(e.target.files?.[0])} />
                  </label>
                  {s.signatory?.image && (
                    <Button tone="ghost" className="h-8 text-xs" onClick={() => setS({ ...s, signatory: { ...s.signatory, image: "" } })}>
                      Remove
                    </Button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs text-gray-400">Without an image the box shows the name and title for a hand signature.</p>
            </div>
          </div>
        </Card>

        <Card title="Starting services for new clients">
          <p className="mb-4 text-sm text-gray-500">The onboarding form starts with these. They can be renamed, re-priced or removed for each client.</p>
          <ServicesEditor value={s.services} onChange={(services) => setS({ ...s, services })} amountLabel="Usual price (₹)" />
        </Card>
      </div>
    </>
  );
}
