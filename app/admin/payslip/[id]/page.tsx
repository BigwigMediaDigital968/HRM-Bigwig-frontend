"use client";

import { use } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { useApiQuery } from "@/app/Hooks/useApiQuery";
import PayslipDocument from "@/app/components/payroll/PayslipDocument";
import type { Payslip } from "@/app/types/payroll";

/** Just the payslip, for printing or "Save as PDF". */
export default function PayslipPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: slip, isPending, error } = useApiQuery<Payslip>(`/api/payroll/payslips/${id}`);

  return (
    <main className="min-h-screen bg-gray-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[794px] items-center justify-between print:hidden">
        <Link
          href={slip?.payout ? `/admin/payroll/payouts/${slip.payout}` : "/admin/payroll/payslips"}
          className="text-sm text-gray-600 hover:text-gray-900"
        >
          ← {slip?.payout ? "Payout" : "Payslips"}
        </Link>
        <div className="flex items-center gap-3">
          {slip?.status === "DRAFT" && (
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">Draft</span>
          )}
          <button
            onClick={() => window.print()}
            disabled={!slip}
            className="flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {isPending && <div className="mx-auto h-[1000px] max-w-[794px] animate-pulse rounded bg-white" />}
      {error && <p className="text-center text-sm text-red-600">{error.message}</p>}
      {slip && <PayslipDocument slip={slip} />}
    </main>
  );
}
