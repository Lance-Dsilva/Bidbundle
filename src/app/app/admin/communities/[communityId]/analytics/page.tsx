import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/server/auth";
import { getCommunityAnalytics } from "@/lib/server/community-analytics";
export const dynamic = "force-dynamic";
export default async function CommunityAnalyticsPage({ params }: { params: Promise<{ communityId: string }> }) {
  await requireRole(["admin"], "/app/admin/communities");
  const { communityId } = await params;
  const data = await getCommunityAnalytics(communityId);
  if (!data) notFound();
  return <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
    <Link className="text-teal-700 underline" href={`/app/admin/communities/${encodeURIComponent(communityId)}`}>Back to community</Link>
    <h1 className="text-3xl font-semibold">{data.name}: analytics</h1>
    <p>Roster: <strong>{data.rosterHomes} homes</strong> currently recorded. This operational total is separate from the consented people below.</p>
    {!data.enabled && <p role="status" className="rounded-xl bg-amber-50 p-4">Product analytics is not configured. Counts are unavailable; this does not mean no activity occurred.</p>}
    <p>Last 30 days, through {data.until.slice(0, 10)} (UTC). Counts include only people with current analytics consent and events from their current consent period, plus earlier browser observations explicitly linked while both consents remain valid. People are counted separately for each stage; these are not cohort conversion rates or payment totals.</p>
    <div className="overflow-x-auto"><table className="w-full text-left"><caption className="pb-3 text-left font-semibold">Recorded milestones</caption><thead><tr><th scope="col" className="p-3">Stage</th><th scope="col" className="p-3">People</th><th scope="col" className="p-3">Events</th></tr></thead><tbody>{data.metrics.map(metric=><tr key={metric.event} className="border-t"><th scope="row" className="p-3 font-normal">{metric.label}</th><td className="p-3">{metric.available ? metric.people : "Unavailable"}</td><td className="p-3">{metric.available ? metric.events : "Unavailable"}</td></tr>)}</tbody></table></div>
    <section><h2 className="text-xl font-semibold">Ordered consented invitation cohort</h2><p>Resident accounts with consented invitation opens in this 30-day window. Subsequent visible request, join and payment milestones must occur in order, for the same account and request, within the same window. Unlinked anonymous visitors and invitation deliveries are excluded; this is not the full roster funnel.</p>{data.cohort ? <p>Opened: {data.cohort.invited} → viewed: {data.cohort.viewed} → joined: {data.cohort.joined} → paid: {data.cohort.paid}. Rebooked: unavailable.</p> : <p>Unavailable until analytics is configured.</p>}</section>
    <section><h2 className="text-xl font-semibold">Provider bids per request</h2><p>Up to 100 requests with consented bid milestones in this period. Bid revisions are separate events; providers are distinct accounts, not all marketplace bidders.</p>{data.enabled && <ul>{data.bidsByRequest.map(row=><li key={row.requestId}>Request {row.requestId}: {row.bids} bid milestones, {row.providers} providers</li>)}</ul>}</section>
    <p className="text-sm text-slate-600">Some stages are not instrumented yet. Missing consent, disabled collection or interrupted capture can omit activity. Repeated bids and payments follow their milestone deduplication rules. Savings against a solo price are unavailable because no authoritative solo-price baseline is stored. Viewed means a resident request card or consented public request page was visible; join started means capped enrollment terms were accepted. Pre-sign-in observations are local-only after explicit browser opt-in. They enter these counts only after a separate verified account-link action. Original visit times are preserved; source consent expiry or withdrawal removes linked observations from counts.</p>
  </main>;
}
