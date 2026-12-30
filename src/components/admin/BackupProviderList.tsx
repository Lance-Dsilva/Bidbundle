"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { BackupCandidate, ReplaceableService } from "@/lib/server/service-replacement";

const day = (date: string) => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const homes = (count: number) => (count === 1 ? "1 home" : `${count} homes`);

export function BackupProviderList({ services }: Readonly<{ services: ReplaceableService[] }>) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="bb-page-heading">Backup providers</h1>
        <p className="bb-page-subtitle">Move a monthly service to another provider when the current one quits or keeps missing visits. No home pays more.</p>
      </header>
      <ol className="bb-card bb-card-pad list-decimal space-y-1 pl-9 text-sm">
        <li>The HOA opens a new request for the same service. Invite the backup provider to quote on it.</li>
        <li>Present that provider on the Present a provider page. It then sets a first service date.</li>
        <li>Move the homes here. Residents get at least 7 days’ notice and can leave at once.</li>
      </ol>
      {services.length === 0 ? <p className="bb-card bb-card-pad text-sm">No monthly service is running.</p> : services.map((service) => <ServiceCard key={service.agreementId} service={service} />)}
    </div>
  );
}

function ServiceCard({ service }: { service: ReplaceableService }) {
  return (
    <section aria-label={`${service.service}, ${service.community}`} className="bb-card bb-card-pad space-y-3 text-sm">
      <div>
        <h2 className="font-semibold">{service.service}, {service.community}</h2>
        <p className="text-[var(--muted)]">{service.provider} ({service.providerEmail}). {homes(service.homes)} with a saved card.{service.endsOn && !service.replacement ? ` The provider is ending this service on ${day(service.endsOn)}.` : ""}</p>
      </div>
      {service.replacement ? <p className="font-semibold">{service.replacement.provider} takes over on {day(service.replacement.startDate)} for homes that accept.</p>
        : service.candidates.length === 0 ? <p>No other provider has been presented for this service in this community yet.</p>
        : <ul className="space-y-3">{service.candidates.map((candidate) => <Candidate key={candidate.agreementId} service={service} candidate={candidate} />)}</ul>}
    </section>
  );
}

function Candidate({ service, candidate }: { service: ReplaceableService; candidate: BackupCandidate }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  async function move() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/service-replacements", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fromAgreementId: service.agreementId, toAgreementId: candidate.agreementId, expectedStartDate: candidate.startDate }) });
      const result = (await response.json().catch(() => null)) as { error?: string; homes?: number } | null;
      if (!response.ok || !result) throw new Error(result?.error ?? "Something went wrong. Please try again.");
      setMessage({ error: false, text: `${homes(result.homes ?? 0)} asked to accept ${candidate.provider}. Both providers are being told.` });
    } catch (caught) {
      setMessage({ error: true, text: (caught as Error).message });
    } finally {
      setBusy(false);
      setConfirming(false);
      router.refresh();
    }
  }

  const button = "min-h-11 rounded-xl px-4 text-xs font-semibold disabled:opacity-60";
  return (
    <li className="border-t border-[var(--line)] pt-3">
      <p className="font-semibold">{candidate.provider}</p>
      {candidate.status === "costs_more" ? <p>Costs more for some homes, so it can’t take over.</p> : null}
      {candidate.status === "no_first_date" ? <p>Has the same or lower prices. Waiting for its first service date.</p> : null}
      {candidate.status === "ready" && !message ? (confirming ? (
        <div className="mt-2 space-y-2">
          <p>{candidate.provider} starts on {day(candidate.startDate!)}. {service.provider} stops that day. Residents are asked now to accept {candidate.provider}’s contract. Homes that don’t accept have no service from that day. This can’t be undone.</p>
          <button type="button" className={`${button} bg-[var(--teal-800)] text-white`} disabled={busy} onClick={() => void move()}>{busy ? "Saving…" : "Yes, change provider"}</button>
          <button type="button" className={`${button} ml-2 border border-[var(--line)]`} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      ) : (
        <button type="button" className={`${button} mt-2 border border-[var(--line)] text-[var(--teal-800)]`} onClick={() => setConfirming(true)}>Change provider on {day(candidate.startDate!)}</button>
      )) : null}
      {message ? <p role={message.error ? "alert" : "status"} className={message.error ? "mt-2 text-red-700" : "mt-2"}>{message.text}</p> : null}
    </li>
  );
}
