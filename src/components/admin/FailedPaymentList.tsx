import type { FailedPaymentRow } from "@/lib/server/recurring-payment-pause";

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const day = (iso: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/Los_Angeles" }).format(new Date(iso));
const monthName = (key: string) => new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));

export function FailedPaymentList({ rows }: Readonly<{ rows: FailedPaymentRow[] }>) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="bb-page-heading">Failed payments</h1>
        <p className="bb-page-subtitle">Monthly bills that failed and are still unpaid. The card is tried again after 3 and 7 days. Then the home&rsquo;s visits pause until the resident pays.</p>
      </header>
      {rows.length === 0 ? (
        <p className="bb-card bb-card-pad text-sm">No home has an unpaid failed bill.</p>
      ) : (
        <div className="bb-card overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead><tr>{["Home", "Resident", "Bill", "First failed", "Card retries", "Visits", "Provider"].map((name) => <th key={name} scope="col" className="px-4 py-3 font-semibold">{name}</th>)}</tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--line)] align-top">
                  <th scope="row" className="px-4 py-3 font-semibold">{row.home}<span className="block font-normal text-[var(--muted)]">{row.community}</span></th>
                  <td className="px-4 py-3">{row.resident}<span className="block text-[var(--muted)]">{row.email}</span></td>
                  <td className="px-4 py-3">{money(row.amountCents)}<span className="block text-[var(--muted)]">{monthName(row.month)}</span></td>
                  <td className="px-4 py-3">{day(row.failedAt)}</td>
                  <td className="px-4 py-3">{row.needsReview ? "On hold for billing review" : `${row.retries} of 2`}</td>
                  <td className="px-4 py-3">{row.visitsPaused ? "Paused" : "Not paused"}</td>
                  <td className="px-4 py-3">{row.providerPaid ? "Paid by Bundleen" : "Not paid yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
