"use client";

import type { Invoice } from "../_lib/types";
import { fmtDate, inr } from "../_lib/format";
import { InvoiceStatusBadge } from "./ui";

export default function InvoiceList({ invoices, onOpen, showClient }: { invoices: Invoice[]; onOpen: (id: string) => void; showClient?: boolean }) {
  if (!invoices.length) return <p className="py-6 text-center text-sm text-gray-400">No invoices yet.</p>;
  return (
    <div className="-mx-5 -my-5 overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
          <tr>
            <th className="px-5 py-3">Invoice</th>
            {showClient && <th className="px-5 py-3">Client</th>}
            <th className="px-5 py-3">Period</th>
            <th className="px-5 py-3">Due</th>
            <th className="px-5 py-3 text-right">Total</th>
            <th className="px-5 py-3 text-right">Balance</th>
            <th className="px-5 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {invoices.map((i) => (
            <tr key={i._id} onClick={() => onOpen(i._id)} className={`cursor-pointer hover:bg-gray-50/60 ${i.status === "VOID" ? "text-gray-400" : ""}`}>
              <td className="px-5 py-3 font-medium">{i.number}</td>
              {showClient && <td className="max-w-[200px] truncate px-5 py-3">{i.clientSnapshot.companyName}</td>}
              <td className="px-5 py-3 text-gray-600">{i.periodFrom ? `${fmtDate(i.periodFrom)} – ${fmtDate(i.periodTo)}` : "One-off"}</td>
              <td className={`px-5 py-3 ${i.overdue ? "font-medium text-red-600" : "text-gray-600"}`}>{fmtDate(i.dueDate)}</td>
              <td className="px-5 py-3 text-right tabular-nums">{inr(i.total)}</td>
              <td className="px-5 py-3 text-right font-medium tabular-nums">{i.status === "VOID" ? "—" : inr(i.balance)}</td>
              <td className="px-5 py-3">
                <InvoiceStatusBadge invoice={i} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

