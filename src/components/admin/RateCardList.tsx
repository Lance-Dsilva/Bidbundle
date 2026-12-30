import type { AdminRateCardRow } from "@/lib/server/rate-cards-admin";
import { PRICE_UNIT_SHORT_LABELS } from "@/lib/service-templates/display";

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const day = (iso: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
const STATUS = { chosen: "Presented to residents", waiting: "Waiting to be presented", expired: "Prices expired", not_chosen: "Not presented" } as const;

export function RateCardList({ rows, truncated }: Readonly<{ rows: AdminRateCardRow[]; truncated: boolean }>) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="bb-page-heading">Rate cards</h1>
        <p className="bb-page-subtitle">What each provider charges per home, by service and area. Bundleen’s fee is added on top for residents.</p>
      </header>
      {truncated ? <p role="status" className="text-sm">Showing the 300 newest rate cards.</p> : null}
      {rows.length === 0 ? (
        <p className="bb-card bb-card-pad text-sm">No provider has submitted a rate card yet.</p>
      ) : (
        <div className="bb-card overflow-x-auto">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead><tr>{["Service", "Area", "Provider", "Price by group size", "Extras", "Status"].map((name) => <th key={name} scope="col" className="px-4 py-3 font-semibold">{name}</th>)}</tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--line)] align-top">
                  <th scope="row" className="px-4 py-3 font-semibold">{row.service}<span className="block font-normal text-[var(--muted)]">{PRICE_UNIT_SHORT_LABELS[row.prices.priceUnit]}</span></th>
                  <td className="px-4 py-3">{row.area}<span className="block text-[var(--muted)]">{row.community}</span></td>
                  <td className="px-4 py-3">{row.provider}</td>
                  <td className="px-4 py-3">{row.prices.tiers.map((tier) => <span key={tier.label} className="block">{tier.label}: {money(tier.cents)}</span>)}</td>
                  <td className="px-4 py-3">{row.prices.options.length ? row.prices.options.map((option) => <span key={option.label} className="block">{option.label}: +{money(option.cents)}</span>) : "None"}</td>
                  <td className="px-4 py-3">{STATUS[row.status]}<span className="block text-[var(--muted)]">{day(row.submittedAt)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
