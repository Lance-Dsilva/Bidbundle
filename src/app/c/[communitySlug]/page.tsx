import { sharedPreviewMetadata } from "@/lib/shared-preview-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ServiceInterestButton } from "@/components/marketing/ServiceInterestButton";
import { ShareCommunityPage } from "@/components/sharing/ShareCommunityPage";
import { getPublicCommunity, type PublicCommunityService } from "@/lib/server/public-request-sharing";
import { publicEnrollmentCopy } from "@/lib/public-enrollment";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...sharedPreviewMetadata, title: "Community services | Bundleen", robots: { index: false, follow: false }, referrer: "no-referrer" };

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "usd", maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const homes = (count: number) => `${count} ${count === 1 ? "home" : "homes"}`;

function ServiceCard({ request }: { request: PublicCommunityService }) {
  const { progress } = request;
  const service = request.service.toLowerCase();
  return (
    <article className="rounded-2xl border p-6">
      <h2 className="text-xl font-semibold">{request.service}</h2>
      <p className="mt-2">{homes(request.joinedHomes)} joined{request.minimumHomes ? ` · ${request.minimumHomes} needed` : ""}</p>
      {progress.homesToStart ? <p className="mt-1 font-semibold text-teal-800">{progress.homesToStart} more {progress.homesToStart === 1 ? "home" : "homes"} to start {service}</p> : null}
      {progress.currentPerHomeCents !== null ? (
        <p className="mt-1">
          Current full-term estimate {money(progress.currentPerHomeCents)} per home
          {progress.homesToNextTier && progress.nextPerHomeCents !== null ? ` · ${homes(progress.homesToNextTier)} more → ${money(progress.nextPerHomeCents)}` : ""}
          <span className="block text-sm text-slate-600">Includes Bundleen fees for all scheduled visits. Any applicable tax and your maximum are confirmed at enrollment.</span>
        </p>
      ) : null}
      {progress.streets.length ? (
        <ul aria-label={`${request.service} homes by street`} className="mt-3 flex flex-wrap gap-2 text-sm text-slate-700">
          {progress.streets.slice(0, 8).map((street) => <li key={street.street} className="rounded-full bg-slate-100 px-3 py-1">{street.street}: {homes(street.homes)}</li>)}
        </ul>
      ) : null}
      <p className="mt-3 text-sm">{request.enrollmentAvailability === "open" ? "Enrollment open" : publicEnrollmentCopy[request.enrollmentAvailability].title}</p>
      <Link href={request.path} className="mt-4 inline-block font-semibold text-teal-700">{request.enrollmentAvailability === "open" || request.enrollmentAvailability === "join_in_account" ? "Join →" : "View service →"}</Link>
    </article>
  );
}

export default async function CommunitySharePage({ params }: { params: Promise<{ communitySlug: string }> }) {
  const { communitySlug } = await params;
  const community = await getPublicCommunity(communitySlug);
  if (!community) notFound();
  const lead = community.requests.find((request) => request.progress.homesToStart);
  const shareMessage = lead
    ? `${lead.progress.homesToStart} more ${lead.progress.homesToStart === 1 ? "home" : "homes"} in ${community.name} to start ${lead.service.toLowerCase()} through Bundleen. See prices and join:`
    : `See the services our neighbors are joining in ${community.name} on Bundleen:`;
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-sm font-semibold text-teal-700">Bundleen community services</p>
      <h1 className="mt-3 text-3xl font-bold">{community.name}</h1>
      <p className="mt-3 text-slate-600">Explore services your community manager has shared. Neighbors’ names and house numbers stay private; homes are counted by street.</p>
      <div className="mt-6"><ShareCommunityPage communityName={community.name} message={shareMessage} /></div>
      <div className="mt-8 grid gap-4">{community.requests.map((request) => <ServiceCard key={request.path} request={request} />)}</div>
      {community.requests.length === 0 && <p className="mt-8">No services are being shared right now.</p>}
      {community.comingSoon.length ? (
        <section className="mt-10">
          <h2 className="text-lg font-semibold">Coming soon</h2>
          <ul className="mt-4 grid gap-3">
            {community.comingSoon.map((service) => (
              <li key={service.key} className="rounded-2xl border p-5">
                <p className="font-semibold">{service.name}</p>
                <p className="mt-1 text-sm text-slate-600">{service.interested ? `${service.interested} ${service.interested === 1 ? "neighbor" : "neighbors"} interested` : "Be the first to show interest"}</p>
                <div className="mt-3"><ServiceInterestButton serviceKey={service.key} serviceName={service.name} /></div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
