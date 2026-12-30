"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ServiceOffer, ServiceOfferRequest } from "@/lib/server/service-offers";
import { NO_TAX_RULE } from "@/lib/sales-tax";
import { PAPERS } from "@/lib/signed-papers";

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const PROBLEM: Record<NonNullable<ServiceOffer["problem"]>, string> = {
  account: "This provider’s account is not active.",
  license: "This provider needs a current, approved license.",
  insurance: "This provider needs a current, approved insurance certificate.",
  policy: "This provider’s insurance does not meet this HOA’s requirements.",
  expired: "These prices expired. Ask the provider to send them again.",
};

export function ServiceOfferList({ requests }: Readonly<{ requests: ServiceOfferRequest[] }>) {
  // Kept here: the presented request leaves the list when the page refreshes.
  const [presented, setPresented] = useState<string | null>(null);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="bb-page-heading">Present a provider</h1>
        <p className="bb-page-subtitle">Check each provider, then present one to the residents. The HOA doesn’t choose. Each resident decides whether to join with the provider you present.</p>
      </header>
      {presented ? <p role="status" className="bb-card bb-card-pad text-sm">{presented}</p> : null}
      {requests.length === 0 ? <p className="bb-card bb-card-pad text-sm">No service is waiting for a provider.</p> : null}
      {requests.map((request) => (
        <section key={request.requestId} aria-label={`${request.service}, ${request.community}`} className="bb-card bb-card-pad space-y-3 text-sm">
          <h2 className="font-semibold">{request.service}, {request.community}</h2>
          {request.taxKnown ? null : <p>{NO_TAX_RULE}</p>}
          {request.offers.length === 0 ? <p>No provider has sent prices yet.</p> : (
            <ul className="space-y-3">{request.offers.map((offer) => <Offer key={offer.bidId} request={request} offer={offer} onPresented={setPresented} />)}</ul>
          )}
        </section>
      ))}
    </div>
  );
}

function Offer({ request, offer, onPresented }: { request: ServiceOfferRequest; offer: ServiceOffer; onPresented: (text: string) => void }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function present() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/service-offers", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId: request.requestId, bidId: offer.bidId, expectedBidVersion: offer.version }) });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "Something went wrong. Please try again.");
      onPresented(`Residents of ${request.community} can now join with ${offer.provider}.`);
    } catch (caught) {
      setMessage((caught as Error).message);
    } finally {
      setBusy(false);
      setConfirming(false);
      router.refresh();
    }
  }

  const button = "min-h-11 rounded-xl px-4 text-xs font-semibold disabled:opacity-60";
  return (
    <li className="border-t border-[var(--line)] pt-3">
      <p className="font-semibold">{offer.provider}</p>
      <p className="text-[var(--muted)]">{offer.prices.tiers.map((tier) => `${tier.label}: ${money(tier.cents)}`).join(" · ")}</p>
      {offer.prices.options.length ? <p className="text-[var(--muted)]">{offer.prices.options.map((option) => `${option.label}: +${money(option.cents)}`).join(" · ")}</p> : null}
      {offer.problem ? <p>{PROBLEM[offer.problem]}</p> : null}
      {offer.missingPapers.length ? (
        <div className="mt-1">
          <p>Record these signed papers first:</p>
          <ul className="list-disc pl-5">{offer.missingPapers.map((kind) => <li key={kind}><Link className="font-semibold text-[var(--teal-800)] underline" href={kind === "hoa_agreement" ? `/app/admin/communities/${encodeURIComponent(request.communityId)}` : `/app/admin/providers/${encodeURIComponent(offer.providerUserId)}`}>{PAPERS[kind].title}</Link></li>)}</ul>
        </div>
      ) : null}
      {offer.problem || offer.missingPapers.length || !request.taxKnown ? null : confirming ? (
        <div className="mt-2 space-y-2">
          <p>Residents are told that they can join with {offer.provider}. Other providers’ prices for this service are turned down. This can’t be undone.</p>
          <button type="button" className={`${button} bg-[var(--teal-800)] text-white`} disabled={busy} onClick={() => void present()}>{busy ? "Saving…" : "Yes, present this provider"}</button>
          <button type="button" className={`${button} ml-2 border border-[var(--line)]`} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      ) : (
        <button type="button" className={`${button} mt-2 border border-[var(--line)] text-[var(--teal-800)]`} onClick={() => setConfirming(true)}>Present {offer.provider}</button>
      )}
      {message ? <p role="alert" className="mt-2 text-red-700">{message}</p> : null}
    </li>
  );
}
