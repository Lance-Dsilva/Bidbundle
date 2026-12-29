import type { MissedDayRow } from "@/lib/server/missed-visits";

const day = (date: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

export function MissedVisitList({ rows }: Readonly<{ rows: MissedDayRow[] }>) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="bb-page-heading">Missed visits</h1>
        <p className="bb-page-subtitle">Visits a provider did not complete on the service day. The provider has two more days. Then the visit closes and the resident is not charged.</p>
      </header>
      {rows.length === 0 ? (
        <p className="bb-card bb-card-pad text-sm">No visit has been missed.</p>
      ) : (
        <div className="bb-card overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead><tr>{["Service", "Provider", "Service day", "Homes", "Last 30 days"].map((name) => <th key={name} scope="col" className="px-4 py-3 font-semibold">{name}</th>)}</tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--line)] align-top">
                  <th scope="row" className="px-4 py-3 font-semibold">{row.service}<span className="block font-normal text-[var(--muted)]">{row.community}</span></th>
                  <td className="px-4 py-3">{row.provider}<span className="block text-[var(--muted)]">{row.providerEmail}</span></td>
                  <td className="px-4 py-3">{day(row.date)}</td>
                  <td className="px-4 py-3">{row.homes.map((home, index) => <span key={index} className="block">{home.label}: {home.outcome}</span>)}</td>
                  <td className="px-4 py-3">{row.recentMissedDays === 1 ? "1 missed day" : `${row.recentMissedDays} missed days`}{row.recentMissedDays > 1 && <span className="block font-semibold text-red-700">Warn or replace</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
