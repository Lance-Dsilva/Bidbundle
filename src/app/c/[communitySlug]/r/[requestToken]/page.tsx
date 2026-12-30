import { AnonymousObservation } from "@/components/analytics/AnonymousObservation";
import { sharedPreviewMetadata } from "@/lib/shared-preview-metadata";
import { ServiceGuarantee } from "@/components/sharing/ServiceGuarantee";
import { AddressRequestForm } from "@/components/marketing/AddressRequestForm";
import { StartSharedEnrollment } from "@/components/sharing/StartSharedEnrollment";
import { PricedServiceCard } from "@/components/marketing/PricedServiceCard";
import type { Metadata } from "next";
import Link from "next/link";
import { PriceLadder } from "@/components/ui/PriceLadder";
import { notFound } from "next/navigation";
import { getPublicRequest } from "@/lib/server/public-request-sharing";
import { publicEnrollmentCopy } from "@/lib/public-enrollment";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ communitySlug: string; requestToken: string }>; searchParams?: Promise<{ref?:string|string[]}> };
export const metadata: Metadata = {
  title: "Join your neighbors | Bundleen", description: "Explore a shared community service on Bundleen.",
  robots: { index: false, follow: false }, referrer: "no-referrer",
  ...sharedPreviewMetadata,
};
export default async function RequestSharePage({ params, searchParams }: Props) {
  const { communitySlug, requestToken } = await params;
  const ref=(await searchParams)?.ref;
  const referralCode=typeof ref==="string"&&/^[A-Za-z0-9_-]{32}$/.test(ref)?ref:undefined;
  const request = await getPublicRequest(communitySlug, requestToken);
  if (!request) notFound();
  const availability = publicEnrollmentCopy[request.enrollmentAvailability];
  return <main className="mx-auto max-w-2xl px-5 py-12"><Link href={`/c/${communitySlug}`} className="text-sm font-semibold text-teal-700">← Community services</Link><p className="mt-8 text-sm font-semibold uppercase tracking-wide text-teal-700">Better together</p><h1 className="mt-3 text-4xl font-bold">{request.service} for your community</h1><p className="mt-5 text-lg">{request.joinedHomes} homes joined{request.minimumHomes ? ` · ${request.minimumHomes} homes needed` : ""}</p>{request.enrollmentClosesAt && <p className="mt-3">Enrollment deadline: {new Date(request.enrollmentClosesAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Los_Angeles" })}</p>}
    <p className="mt-4 text-slate-600">{request.providerName ? `Awarded provider: ${request.providerName}` : `${request.verifiedBidders} verified ${request.verifiedBidders === 1 ? "provider" : "providers"} bidding`}</p>
    {request.standardPrice && <div className="mt-6"><PricedServiceCard service={request.standardPrice} /></div>}
    {request.priceLadder && <div className="mt-6">{request.enrollmentAvailability === "open" ? <PriceLadder tiers={request.priceLadder.tiers} joinedHomes={request.joinedHomes} guaranteedPerHomeCents={request.priceLadder.guaranteedPerHomeCents} includesFee={request.priceIncludesFee} /> : <section aria-label="Provider-accepted pricing" className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-slate-800"><h2 className="font-semibold">Provider-accepted pricing</h2><ol className="my-3 space-y-2">{request.priceLadder.tiers.map(tier => <li key={tier.minHomes}>{tier.minHomes}+ {tier.minHomes === 1 ? "home" : "homes"}: {new Intl.NumberFormat("en-US", { style: "currency", currency: "usd" }).format(tier.perHomeCents / 100)} per home for the full service term</li>)}</ol><p className="mt-2 font-semibold">Protected group price: {new Intl.NumberFormat("en-US", { style: "currency", currency: "usd" }).format(request.priceLadder.guaranteedPerHomeCents / 100)} per home for the full service term.</p><p className="mt-2">{request.priceIncludesFee ? "These prices include Bundleen’s fee." : "These are the provider’s accepted prices. Bundleen’s fee is added to each charge."} Enrollment availability is shown below.</p></section>}</div>}
    <section className="mt-8 rounded-2xl bg-teal-50 p-6"><h2 className="text-lg font-semibold">{availability.title}</h2><p className="mt-2">{availability.message}</p>{request.enrollmentAvailability === "open" && <StartSharedEnrollment communityToken={communitySlug} requestToken={requestToken} referralCode={referralCode} />}{request.enrollmentAvailability === "join_in_account" && (referralCode
      // A full page load: this address remembers whose link it was, then opens the resident's services.
      ? <a href={`/api/neighbor-invite/${referralCode}`} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-5 font-semibold text-white">Sign in to join</a>
      : <Link href="/app/homeowner/community" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-5 font-semibold text-white">Sign in to join</Link>)}<Link href="/app/homeowner/community" className="mt-4 block text-sm font-semibold text-teal-700 underline">Already joined? View your community services</Link></section>
    {request.enrollmentAvailability === "join_in_account" && <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-6" aria-labelledby="ask-to-join"><h2 id="ask-to-join" className="text-lg font-semibold">New to Bundleen?</h2><p className="mb-4 mt-2">Tell us your address and email. Bundleen checks that your home is in this community, then emails you an invitation to create your account and join. We use these details only for your invitation and your home’s services.</p><AddressRequestForm communityToken={communitySlug} /></section>}
    <AnonymousObservation context={{kind:"request",communityToken:communitySlug,requestToken}} />
    <ServiceGuarantee />
    <p className="mt-6 text-sm text-slate-600">This page shows totals only. It does not list residents, home addresses or private service instructions.</p>
  </main>;
}
