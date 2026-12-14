"use client";

import { use } from "react";
import { Printer } from "lucide-react";
import { useOb, useObQuery } from "../../../_lib/ob";
import type { Invoice, Settings } from "../../../_lib/types";
import { amountInWords, fmtDate, inr, kindLabel } from "../../../_lib/format";

type Detail = {
  invoice: Invoice;
  company: Settings["company"];
  bank: Settings["bank"];
  signatory?: Settings["signatory"];
  sacCode?: string;
  paymentTermsDays?: number;
};

// Plain amount for the boxes: 1,18,000.00
const num = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// "INR One Lakh Eighteen Thousand Only"
const words = (n: number) => (n > 0 ? `INR ${amountInWords(n).replace(" Rupees", "")}` : "INR Zero Only");

/**
 * A4 invoice in the agency's own layout (the Tally-style boxed form).
 * GST invoices: GSTIN, "Bill To", IGST and the signature box.
 * Cash invoices: no GSTIN, "Consignee (Ship to)", no tax.
 */
export default function PrintInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useOb();
  const q = useObQuery<Detail>(user ? `/invoices/${id}` : null);

  if (!q.data) {
    return <div className="grid min-h-screen place-items-center text-sm text-gray-400">{q.isError ? "Invoice not found" : "Loading…"}</div>;
  }
  const { invoice: inv, company, bank, signatory, sacCode, paymentTermsDays } = q.data;
  const gst = (inv.kind ?? "GST") === "GST";
  const c = inv.clientSnapshot;
  const terms = paymentTermsDays !== undefined ? (paymentTermsDays === 0 ? "Due on receipt" : `Within ${paymentTermsDays} days`) : "";
  const period = inv.periodFrom ? `${fmtDate(inv.periodFrom)} – ${fmtDate(inv.periodTo)}` : "";

  return (
    <div className="min-h-screen bg-gray-100 py-8 print:min-h-0 print:bg-white print:py-0">
      {/* One A4 page, white, no browser margins of its own */}
      <style>{`@page { size: A4; margin: 10mm } @media print { html, body { background: #fff !important } }`}</style>
      <div className="mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-4 print:hidden">
        <p className="text-sm text-gray-600">
          {kindLabel(inv.kind)} · {inv.status === "VOID" ? "Void" : inv.balance > 0 ? `Balance ${inr(inv.balance)}` : "Paid in full"}
        </p>
        <button onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#121415] px-4 text-sm font-semibold text-white">
          <Printer size={16} /> Print / Save as PDF
        </button>
      </div>

      <article className="tally relative mx-auto max-w-[210mm] bg-white p-[10mm] font-[Arial,Helvetica,sans-serif] text-[11.5px] leading-snug text-black shadow-sm print:p-0 print:shadow-none">
        {inv.status === "VOID" && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-[110px] font-bold tracking-widest text-red-500/15">VOID</p>
        )}

        <div className="border border-black">
          {/* ── seller, invoice details ── */}
          <div className="grid grid-cols-[48%_52%] border-b border-black">
            <div className="border-r border-black p-1.5">
              <p className="font-[Times_New_Roman,Times,serif] text-[17px] font-bold">{company.name}</p>
              {company.address && <p className="whitespace-pre-line">{company.address}</p>}
              {(company.stateName || company.stateCode) && (
                <p>
                  State Name: {company.stateName}
                  {company.stateCode && `, Code: ${company.stateCode}`}
                </p>
              )}
              {gst && company.gstin && <p>GSTIN: {company.gstin}</p>}
            </div>
            <Boxes
              rows={[
                [["Invoice No.", inv.number, true], [gst ? "Date:-" : "Dated", fmtDate(inv.issueDate), true]],
                [["Delivery Note", ""], ["Mode/Terms of Payment", terms]],
                [["Reference No.& Date.", ""], ["Other References", period && `Service period ${period}`]],
              ]}
            />
          </div>

          {/* ── buyer, order details ── */}
          <div className="grid grid-cols-[48%_52%] border-b border-black">
            <div className="border-r border-black p-1.5">
              <p>{gst ? "Bill To" : "Consignee(Ship to)"}</p>
              <p className="mt-0.5 font-bold">{c.legalName || c.companyName}</p>
              {c.legalName && c.legalName !== c.companyName && <p>{c.companyName}</p>}
              {c.address && <p>{c.address}</p>}
              {c.gstin && <p>GSTIN: {c.gstin}</p>}
              {c.state && <p>State Name: {c.state}</p>}
            </div>
            <Boxes
              rows={[
                [["Buyer's Order No.", ""], ["Dated", ""]],
                [["Dispatch Doc No.", ""], ["Delivery Note Date", ""]],
                [["Dispatched through", ""], ["Destination", ""]],
              ]}
            />
          </div>
          <div className="grid grid-cols-[48%_52%] border-b border-black">
            <div className="border-r border-black" />
            <div className="min-h-[34px] p-1.5">Terms of Delivery</div>
          </div>

          {/* ── lines ── */}
          <table className="w-full border-collapse">
            <colgroup>
              <col className="w-[6%]" />
              <col className="w-[42%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
              <col className="w-[12%]" />
              <col className="w-[6%]" />
              <col className="w-[14%]" />
            </colgroup>
            <thead>
              <tr className="border-b border-black text-center align-top">
                <Th>Sl No.</Th>
                <Th>Particulars</Th>
                <Th>HSN/SAC</Th>
                <Th>Quantity</Th>
                <Th>Rate (INR)</Th>
                <Th>per</Th>
                <Th last>Amount</Th>
              </tr>
            </thead>
            <tbody className="align-top">
              {inv.items.map((l, i) => (
                <tr key={i}>
                  <Td className="text-center">{i + 1}</Td>
                  <Td>
                    <span className="font-bold">{l.name}</span>
                    {l.description && <span className="block">{l.description}</span>}
                    {l.billing === "MONTHLY" && period && <span className="block italic">For {period}</span>}
                  </Td>
                  <Td className="text-center">{sacCode}</Td>
                  <Td className="text-center">1</Td>
                  <Td className="text-right">{num(l.amount)}</Td>
                  <Td className="text-center">{l.billing === "MONTHLY" ? "Month" : "Nos"}</Td>
                  <Td className="text-right font-bold" last>
                    {num(l.amount)}
                  </Td>
                </tr>
              ))}
              {gst && inv.taxAmount > 0 && (
                <tr>
                  <Td />
                  <Td className="pt-3 text-right font-bold italic">IGST @ {inv.taxPercent}%</Td>
                  <Td />
                  <Td />
                  <Td className="pt-3 text-right">{inv.taxPercent}</Td>
                  <Td className="pt-3 text-center">%</Td>
                  <Td className="pt-3 text-right font-bold" last>
                    {num(inv.taxAmount)}
                  </Td>
                </tr>
              )}
              {/* Fills the body like the paper form */}
              <tr className="h-[200px] print:h-[150px]">
                <Td />
                <Td />
                <Td />
                <Td />
                <Td />
                <Td />
                <Td last />
              </tr>
              <tr className="border-y border-black">
                <Td />
                <Td className="text-right">Total</Td>
                <Td />
                <Td className="text-center">{inv.items.length}</Td>
                <Td />
                <Td />
                <Td className="text-right font-bold" last>
                  {gst ? "INR: " : "₹ "}
                  {num(inv.total)}
                </Td>
              </tr>
            </tbody>
          </table>

          <div className="flex items-start justify-between border-b border-black p-1.5">
            <div>
              <p>Amount Chargeable (in words)</p>
              <p className="font-bold">{words(inv.total)}</p>
            </div>
            <p className="italic">E. &amp; O.E</p>
          </div>

          {/* ── tax summary ── */}
          <table className="w-full border-collapse">
            <colgroup>
              <col className="w-[57%]" />
              <col className="w-[12%]" />
              <col className="w-[8%]" />
              <col className="w-[11%]" />
              <col className="w-[12%]" />
            </colgroup>
            <tbody>
              <tr className="border-b border-black text-center">
                <td rowSpan={2} className="border-r border-black p-1.5 text-center font-bold">
                  {inv.note && <>Notes: - {inv.note}</>}
                </td>
                <td rowSpan={2} className="border-r border-black p-1">
                  Taxable
                  <br />
                  Value
                </td>
                <td colSpan={2} className="border-r border-black border-b p-1">
                  IGST
                </td>
                <td rowSpan={2} className="p-1">
                  Total
                  <br />
                  Tax Amount
                </td>
              </tr>
              <tr className="border-b border-black text-center">
                <td className="border-r border-black p-1">Rate</td>
                <td className="border-r border-black p-1">Amount</td>
              </tr>
              <tr className="border-b border-black text-center">
                <td className="border-r border-black p-1" />
                <td className="border-r border-black p-1 text-right">{num(inv.subtotal)}</td>
                <td className="border-r border-black p-1">{gst ? `${inv.taxPercent}%` : "0"}</td>
                <td className="border-r border-black p-1 text-right">{num(inv.taxAmount)}</td>
                <td className="p-1 text-right">{num(inv.taxAmount)}</td>
              </tr>
              <tr className="border-b border-black text-center font-bold">
                <td className="border-r border-black p-1 text-right">Total</td>
                <td className="border-r border-black p-1 text-right">{num(inv.subtotal)}</td>
                <td className="border-r border-black p-1" />
                <td className="border-r border-black p-1 text-right">{num(inv.taxAmount)}</td>
                <td className="p-1 text-right">{num(inv.taxAmount)}</td>
              </tr>
            </tbody>
          </table>

          {/* ── bank ── */}
          <div className="border-b border-black p-1.5">
            <p className="font-bold">Tax Amount (in words): {words(inv.taxAmount)}</p>
            <p className="mt-3 font-bold underline">Company&apos;s Bank Details</p>
            <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1 font-bold">
              {[
                ["Bank Name", bank.bankName],
                ["A/c No.", bank.accountNumber],
                ["IFSC Code", bank.ifsc],
                ["Branch", bank.branch],
                ["Swift Code", bank.swift],
                ["A/c Name", bank.accountName],
                ["UPI", bank.upiId],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt>{k}</dt>
                    <dd>: {v}</dd>
                  </div>
                ))}
            </dl>
          </div>

          {/* ── signature ── */}
          <div className="grid min-h-[110px] grid-cols-[48%_52%]">
            <div className="border-r border-black" />
            <div className="flex flex-col items-center justify-end p-2 text-center">
              {gst && (
                <>
                  <p className="text-[11px] text-gray-700">For {company.name.toUpperCase()}</p>
                  {signatory?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={signatory.image} alt="" className="my-1 max-h-16 max-w-[60%] object-contain" />
                  ) : (
                    <div className="h-12" />
                  )}
                  <p className="text-[11px] text-gray-700">Auth. Signatory</p>
                  {signatory?.name && <p className="mt-2 font-bold">{signatory.name}</p>}
                  {signatory?.title && <p className="font-bold">{signatory.title}</p>}
                  <p className="font-bold">{company.name}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

// Two-column label/value boxes on the right of the header
function Boxes({ rows }: { rows: [string, string, boolean?][][] }) {
  return (
    <div className="grid grid-rows-3">
      {rows.map((row, r) => (
        <div key={r} className={`grid grid-cols-[55%_45%] ${r < rows.length - 1 ? "border-b border-black" : ""}`}>
          {row.map(([label, value, bold], i) => (
            <div key={label} className={`min-h-[34px] p-1.5 ${i === 0 ? "border-r border-black" : ""}`}>
              <p className={label === "Date:-" ? "font-bold" : ""}>{label}</p>
              {value && <p className={bold ? "font-bold" : ""}>{value}</p>}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Th({ children, last }: { children: React.ReactNode; last?: boolean }) {
  return <th className={`p-1 font-normal ${last ? "" : "border-r border-black"}`}>{children}</th>;
}

function Td({ children, className = "", last }: { children?: React.ReactNode; className?: string; last?: boolean }) {
  return <td className={`px-1.5 py-1 ${last ? "" : "border-r border-black"} ${className}`}>{children}</td>;
}
