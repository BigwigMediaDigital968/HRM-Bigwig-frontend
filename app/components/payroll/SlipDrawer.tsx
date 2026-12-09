"use client";

import Link from "next/link";
import { Printer, X } from "lucide-react";
import { formatDate } from "@/app/utils/format";
import type { Payslip } from "@/app/types/payroll";
import PayslipDocument from "./PayslipDocument";
import PayslipEditor from "./PayslipEditor";

/**
 * Side panel for one payslip.
 * edit: the salary values behind the slip (saving recalculates it)
 * view: the finished slip, read-only, with print
 */
export default function SlipDrawer({
  slip,
  mode,
  onClose,
  onChanged,
}: {
  slip: Payslip;
  mode: "edit" | "view";
  onClose: () => void;
  onChanged: () => void;
}) {
  const view = mode === "view";
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${view ? "Payslip" : "Edit pay"} for ${slip.person.name}`}
        onClick={(e) => e.stopPropagation()}
        className={`flex h-full w-full flex-col bg-white shadow-xl ${view ? "max-w-4xl" : "max-w-xl"}`}
      >
        <div className="flex items-center justify-between gap-3 border-b px-6 py-4">
          <div>
            <p className="font-semibold text-gray-900">
              {view ? "" : "Edit pay: "}
              {slip.person.name}
            </p>
            <p className="text-xs text-gray-500">
              {slip.person.employeeId} · {formatDate(slip.payPeriod.from)} – {formatDate(slip.payPeriod.to)} ·{" "}
              {slip.status === "FINAL" ? `Generated${slip.payDate ? `, pay date ${formatDate(slip.payDate)}` : ""}` : "Draft"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {view && (
              <Link
                href={`/admin/payslip/${slip._id}`}
                target="_blank"
                className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
              >
                <Printer className="h-4 w-4" /> Print / Save PDF
              </Link>
            )}
            <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-gray-100">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        {view ? (
          <div className="min-h-0 flex-1 overflow-auto bg-gray-100 p-4 sm:p-6">
            <PayslipDocument slip={slip} />
          </div>
        ) : (
          <PayslipEditor
            key={slip._id + slip.status}
            slip={slip}
            onChanged={onChanged}
            onRemoved={() => {
              onClose();
              onChanged();
            }}
          />
        )}
      </aside>
    </div>
  );
}
