import { AdminPaymentRefund } from "@/components/billing/AdminPaymentRefund";
import type { MonthlyBill } from "@/lib/server/monthly-bill-refunds";

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const monthName = (month: string) => new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
const STATUS: Record<string, string> = { succeeded: "Paid", partially_refunded: "Partly refunded", refunded: "Refunded", failed: "Not paid: the card was declined", requires_action: "Waiting for the bank’s check", pending: "Processing", disputed: "Disputed with the bank" };

/** Staff view of a community's monthly bills, with a refund per visit (#146). */
export function MonthlyBills({ bills, canRefund }: { bills: MonthlyBill[]; canRefund: boolean }) {
  return <section aria-label="Monthly bills" className="space-y-4"><h2 className="text-lg font-semibold">Monthly bills</h2>
    {bills.length === 0 && <p>No monthly bills yet. They are charged on the first days of the next month.</p>}
    {bills.map((bill) => <article key={bill.id} className="bb-card bb-card-pad space-y-3">
      <h3 className="font-semibold">{bill.home} · {monthName(bill.month)}</h3>
      <p>{bill.onHold ? "Billing review needed" : STATUS[bill.status] ?? bill.status.replaceAll("_", " ")} · {money(bill.amountCents)}{bill.refundedCents > 0 && ` · ${money(bill.refundedCents)} refunded`} · Sold by {bill.provider}</p>
      <details><summary className="min-h-11 cursor-pointer">Visits ({bill.visits.length})</summary><ul className="space-y-3">
        {bill.visits.map((visit) => <li key={`${visit.visitId}:${visit.refundedCents}:${visit.refunds.map((refund) => refund.id + refund.state).join(":")}`}>
          <p>{visit.date}: {money(visit.amountCents)}</p>
          {canRefund && !bill.onHold && ["succeeded", "partially_refunded"].includes(bill.status) && <AdminPaymentRefund endpoint={`/api/admin/recurring-payments/${encodeURIComponent(visit.visitId)}/refunds`} visitId={visit.visitId} amountCents={visit.amountCents} refundedCents={visit.refundedCents} operations={visit.refunds} eligible />}
        </li>)}
      </ul></details>
    </article>)}
  </section>;
}
