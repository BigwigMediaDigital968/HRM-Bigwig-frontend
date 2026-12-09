import type { Payslip, PayslipLine } from "@/app/types/payroll";

// ₹18,000.00
const money = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// 18,000
const whole = (n: number) => n.toLocaleString("en-IN");

const fmtKey = (key?: string) =>
  key
    ? new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    : "";

// "November, 2026", as on the company sheet
const monthTitle = (month: string) => {
  const d = new Date(`${month}-01T00:00:00Z`);
  return `${d.toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" })}, ${d.getUTCFullYear()}`;
};

// The period is one whole calendar month
const isWholeMonth = ({ from, to }: { from: string; to: string }) => {
  const [y, m] = from.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return from.endsWith("-01") && to === `${from.slice(0, 7)}-${String(last).padStart(2, "0")}`;
};

const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// Pad a list to at least `min` rows so the table keeps its shape
const pad = <T,>(rows: T[], min: number): (T | null)[] => [...rows, ...Array(Math.max(0, min - rows.length)).fill(null)];

/**
 * The payslip, laid out like the company's sheet: header, pay summary,
 * earnings | deductions with YTD, reimbursements, net pay, amount in words.
 * Plain bordered tables so it prints the same as it shows.
 */
export default function PayslipDocument({ slip }: { slip: Payslip }) {
  const rows = Math.max(3, slip.earnings.length, slip.deductions.length);
  const earnings = pad<PayslipLine>(slip.earnings, rows);
  const deductions = pad<PayslipLine>(slip.deductions, rows);
  const reimbursements = pad<PayslipLine>(slip.reimbursements, 2);

  const cell = "border border-black px-2 py-2 align-middle";
  const num = `${cell} text-right tabular-nums`;

  return (
    <div className="payslip mx-auto w-full max-w-[794px] bg-white font-serif text-[13px] leading-snug text-black">
      <table className="w-full table-fixed border-collapse border border-black">
        <colgroup>
          <col className="w-[22%]" />
          <col className="w-[14%]" />
          <col className="w-[14%]" />
          <col className="w-[18%]" />
          <col className="w-[14%]" />
          <col className="w-[18%]" />
        </colgroup>
        <tbody>
          {/* company */}
          <tr>
            <td colSpan={6} className={cell}>
              <p className="text-2xl tracking-wide">{slip.company.name}</p>
              <p className="text-xs uppercase">{slip.company.address}</p>
            </td>
          </tr>
          <tr>
            <td colSpan={6} className={`${cell} py-3 text-center`}>
              {isWholeMonth(slip.payPeriod)
                ? `Pay Slip for the Month of ${monthTitle(slip.month)}`
                : `Pay Slip for ${fmtKey(slip.payPeriod.from)} – ${fmtKey(slip.payPeriod.to)}`}
            </td>
          </tr>

          {/* summary */}
          <tr>
            <td colSpan={3} className={`${cell} align-top`}>
              <p>Employee Pay Summary</p>
              <p className="font-semibold uppercase">{slip.person.name}</p>
              <dl className="mt-1 grid grid-cols-[8.5rem_1fr] gap-x-1">
                <dt>Designation</dt>
                <dd>: {slip.person.designation.toUpperCase()}</dd>
                <dt>Date of Joining</dt>
                <dd>: {fmtKey(slip.person.joiningDate)}</dd>
                <dt>Pay Period</dt>
                <dd>: {fmtKey(slip.payPeriod.from)} – {fmtKey(slip.payPeriod.to)}</dd>
                <dt>Pay Date</dt>
                <dd>: {fmtKey(slip.payDate)}</dd>
                <dt>PAN</dt>
                <dd>: {slip.person.pan}</dd>
                <dt>Aadhar Number</dt>
                <dd>: {slip.person.aadhaar}</dd>
              </dl>
            </td>
            <td colSpan={3} className={`${cell} align-top text-center`}>
              <p className="text-lg">Employee Net Pay</p>
              <p className="text-base">{whole(slip.netPay)}/-</p>
              <p>
                Paid Days: {days(slip.paidDays)} | LOP Days: {days(slip.lopDays)}
              </p>
            </td>
          </tr>

          {/* earnings | deductions */}
          <tr className="font-semibold">
            <td className={cell}>EARNINGS</td>
            <td className={cell}>AMOUNT</td>
            <td className={cell}>YTD</td>
            <td className={cell}>DEDUCTIONS</td>
            <td className={cell}>AMOUNT</td>
            <td className={cell}>YTD</td>
          </tr>
          {earnings.map((e, i) => {
            const d = deductions[i];
            return (
              <tr key={i}>
                <td className={cell}>{e?.name ?? ""}</td>
                <td className={num}>{e ? money(e.amount) : ""}</td>
                <td className={num}>{e ? money(e.ytd) : ""}</td>
                <td className={cell}>{d?.name ?? ""}</td>
                <td className={num}>{d ? money(d.amount) : ""}</td>
                <td className={num}>{d ? money(d.ytd) : ""}</td>
              </tr>
            );
          })}
          <tr className="font-semibold">
            <td className={cell}>Gross Earnings</td>
            <td className={num}>{money(slip.grossEarnings)}</td>
            <td className={cell} />
            <td className={cell}>Total Deductions</td>
            <td className={num}>{money(slip.totalDeductions)}</td>
            <td className={cell} />
          </tr>

          {/* reimbursements */}
          <tr className="font-semibold">
            <td colSpan={3} className={cell}>REIMBURSEMENTS</td>
            <td colSpan={3} className={cell} />
          </tr>
          {reimbursements.map((r, i) => (
            <tr key={`r${i}`}>
              <td className={cell}>{r?.name ?? ""}</td>
              <td className={num}>{r ? money(r.amount) : ""}</td>
              <td className={num}>{r ? money(r.ytd) : ""}</td>
              <td colSpan={3} className={cell} />
            </tr>
          ))}
          <tr className="font-semibold">
            <td className={cell}>Total Reimbursements</td>
            <td className={num}>{money(slip.totalReimbursements)}</td>
            <td className={cell} />
            <td colSpan={3} className={cell} />
          </tr>

          {/* net pay */}
          <tr className="font-semibold">
            <td colSpan={4} className={cell}>NET PAY</td>
            <td colSpan={2} className={cell}>AMOUNT</td>
          </tr>
          <tr>
            <td colSpan={4} className={cell}>Gross Earnings</td>
            <td colSpan={2} className={num}>{money(slip.grossEarnings)}</td>
          </tr>
          <tr>
            <td colSpan={4} className={cell}>Total Deductions</td>
            <td colSpan={2} className={num}>{money(slip.totalDeductions)}</td>
          </tr>
          <tr>
            <td colSpan={4} className={cell}>Total Reimbursements</td>
            <td colSpan={2} className={num}>{money(slip.totalReimbursements)}</td>
          </tr>
          <tr className="font-semibold">
            <td colSpan={3} className={cell} />
            <td className={cell}>Total Net Payable</td>
            <td colSpan={2} className={num}>{money(slip.netPay)}</td>
          </tr>
          <tr>
            <td colSpan={6} className={`${cell} py-3 text-center`}>
              <p>
                Total Net Payable ₹{whole(slip.netPay)}/- ({slip.netPayWords})
              </p>
              <p className="text-xs">**Total Net Payable = Gross Earnings − Total Deductions + Total Reimbursements</p>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
