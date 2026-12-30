"use client";

import { RequestViewObservation } from "@/components/analytics/RequestViewObservation";

import { VendorReferralForm } from "@/components/vendors/VendorReferralForm";

import { PriceLadder } from "@/components/ui/PriceLadder";
import { ServiceQualityReport } from "@/components/hoa/ServiceQualityReport";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { BidPrice } from "@/components/ui/BidPrice";
import { VerifiedProviderBadge } from "@/components/ui/VerifiedProviderBadge";
import { VisitPhotoPanel } from "@/components/hoa/VisitPhotoPanel";
import { compareBidQuotes } from "@/lib/bid-pricing";
import type { BidSummary, ResidentHoaHub, VisitSummary } from "@/lib/hoa-types";
import { serviceCategoryLabel } from "@/lib/service-categories";
import { PoolBidComparison } from "@/components/hoa/PoolBidComparison";
import { HomeResidencyCard } from "@/components/hoa/HomeResidencyCard";
import { InviteNeighbors } from "@/components/sharing/InviteNeighbors";
import { ServiceEnrollmentCard } from "@/components/hoa/ServiceEnrollmentCard";
import { SERVICE_ENROLLMENT_STATUSES } from "@/lib/service-templates/display";
import { POOL_TIER_LABELS, isPoolTier, type PoolTier } from "@/lib/pool-bid-template";
import type { HoaRequestSummary } from "@/lib/hoa-types";
import { groupResidentServices, homesSignedUpLabel } from "@/lib/resident-services";
import { ComingSoonServices } from "@/components/homeowner/ComingSoonServices";
import { serviceDayLabel } from "@/lib/service-day";

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new Error(result?.error ?? "Something went wrong. Please try again.");
}

function dateLabel(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString() : "—";
}

const REQUEST_STATUS_LABEL: Record<string, string> = {
  collecting_interest: "Collecting interest",
  open_for_bids: "Open for bids",
  bidding_closed: "Bidding closed",
  awarded: "Provider selected",
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  failed: "Failed",
};

export function ResidentHoaWorkspace({ hub, qualityReportingEnabled = false }: { hub: ResidentHoaHub; qualityReportingEnabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);
  const [visibleVisits, setVisibleVisits] = useState<Record<string, number>>({});

  const hasLiveLadder = hub.communities.some(community => community.requests.some(request => request.status === "collecting_interest" && (request.priceLadder || request.priceLadderPending)));
  useEffect(() => {
    if (!hasLiveLadder) return;
    const timer = window.setInterval(() => { if (!document.hidden && !inFlight.current) router.refresh(); }, 15000);
    return () => window.clearInterval(timer);
  }, [hasLiveLadder, router]);

  if (hub.communities.length === 0) return null;

  const run = async (key: string, action: () => Promise<void>, successText?: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (successText) setNotice(successText);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      {error ? (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl bg-green-50 px-4 py-3 text-sm font-medium text-green-700" role="status">
          {notice}
        </p>
      ) : null}
      {hub.communities.map((community, communityIndex) => (
        <section className="bb-card bb-card-pad" key={community.id}>
          <div className="bb-card-header">
            <div>
              <span className="bb-eyebrow">Official HOA</span>
              <h2 className="bb-card-title">{community.name}</h2>
              <p className="bb-card-copy">
                {community.unitLabel ? `Your home: ${community.unitLabel}. ` : ""}
                Community services, transparent bids, your visit schedule, and resident surveys.
              </p>
            </div>
          </div>

          {community.unitId ? <HomeResidencyCard key={community.residency ?? "unanswered"} communityId={community.id} residency={community.residency} onChanged={() => router.refresh()} /> : null}

          {/* ── My visits ─────────────────────────────────────────────── */}
          {community.myVisits.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-bold text-[var(--ink-900)]">Your upcoming & recent visits</h3>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {community.myVisits.slice(0, visibleVisits[community.id] ?? 6).map((visit) => (
                  <ResidentVisitCard
                    key={visit.id}
                    visit={visit}
                    qualityReportingEnabled={qualityReportingEnabled}
                    busy={busy}
                    onRefresh={() => router.refresh()}
                    onSkip={() =>
                      void run(`skip-${visit.id}`, () => post(`/api/hoa/visits/${visit.id}/skip`, {}), "Visit skipped. You will not be charged for it.")
                    }
                    onReview={(rating, comment) =>
                      void run(
                        `review-${visit.id}`,
                        () => post(`/api/hoa/visits/${visit.id}/review`, { rating, comment }),
                        "Review submitted — thank you.",
                      )
                    }
                  />
                ))}
              </div>
              {community.myVisits.length > (visibleVisits[community.id] ?? 6) && <button type="button" className="mt-3 min-h-11 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold" onClick={() => setVisibleVisits((current) => ({ ...current, [community.id]: (current[community.id] ?? 6) + 6 }))}>Show more of your visits</button>}
            </>
          ) : null}

          {/* ── Services in this HOA (#126) ───────────────────────────── */}
          <h3 className="mt-6 text-sm font-bold text-[var(--ink-900)]">Services in {community.name}</h3>
          {(() => {
            const groups = groupResidentServices(community.requests, community.agreements);
            const renderRequest = (request: HoaRequestSummary) => {
                const bids = community.bidsByRequest[request.id] ?? [];
                const winner = bids.find((bid) => bid.status === "accepted");
                const joinOpen =
                  request.kind === "optional_group" &&
                  request.status === "collecting_interest" &&
                  !request.participantsLockedAt;
                return (
                  <article id={`request-${request.id}`} className="scroll-mt-6 rounded-xl border p-4" style={{ borderColor: "var(--line)" }} key={request.id}>
                    <RequestViewObservation requestId={request.id} />
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--teal-800)]">
                          {serviceCategoryLabel(request.category)}
                        </p>
                        <h5 className="mt-1 text-sm font-semibold text-[var(--ink-900)]">{request.title}</h5>
                        {request.kind === "optional_group" ? <p className="mt-1 text-xs font-semibold text-[var(--ink-700)]">{homesSignedUpLabel(request)}</p> : null}
                      </div>
                      <span className="rounded-full bg-[var(--teal-50)] px-2 py-1 text-[10px] font-bold uppercase text-[var(--teal-800)]">
                        {REQUEST_STATUS_LABEL[request.status] ?? request.status}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[var(--muted)]">{request.description}</p>

                    {request.priceLadderPending ? <p role="status" className="mt-3 text-sm">Enrollment opens after the provider accepts the maximum price.</p> : null}
                    {request.priceLadder ? <PriceLadder tiers={request.priceLadder.tiers} joinedHomes={request.joinedCount} guaranteedPerHomeCents={request.priceLadder.guaranteedPerHomeCents} enrollment={{ status: request.status, participantsLockedAt: request.participantsLockedAt, enrollmentClosesAt: request.enrollmentClosesAt }} /> : null}
                    {request.serviceTemplateKey ? (
                      SERVICE_ENROLLMENT_STATUSES.includes(request.status)
                        ? <ServiceEnrollmentCard requestId={request.id} />
                        : ["collecting_interest", "open_for_bids", "bidding_closed"].includes(request.status)
                          ? <p className="mt-3 text-xs text-[var(--muted)]">Bundleen is checking providers for this service. You can choose to join when one is ready.</p>
                          : null
                    ) : request.kind === "compulsory_recurring" ? (
                      <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                        HOA compulsory · {request.recurrenceLabel} · every eligible home is included
                      </p>
                    ) : request.poolTemplate ? <PoolParticipation key={`${request.id}:${request.viewerPoolTier ?? "none"}:${request.viewerResponse}`} request={request} joinOpen={joinOpen} busy={busy !== null} onRespond={(response, poolTier) => void run(`pool-${request.id}`, () => post(`/api/hoa/requests/${request.id}/join`, { response, ...(response === "joined" ? { poolTier } : {}) }), response === "joined" ? "Your pool tier is saved. Prices will come from provider bids." : "Your response is saved.")} /> : (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[var(--muted)]">
                          {request.joinedCount} joined
                          {request.enrollmentClosesAt
                            ? ` · enrollment closes ${dateLabel(request.enrollmentClosesAt)}`
                            : ""}
                        </span>
                        {joinOpen ? (
                          <span className="flex gap-2">
                            <button
                              className="h-9 rounded-xl bg-[var(--teal-800)] px-4 text-xs font-semibold text-white disabled:opacity-60"
                              disabled={busy !== null || request.viewerResponse === "joined" || request.priceLadderPending}
                              onClick={() =>
                                request.stripeTestEnrollmentRequired
                                  ? router.push(`/app/homeowner/enrollment/${encodeURIComponent(request.id)}`)
                                  : void run(`join-${request.id}`, () => post(`/api/hoa/requests/${request.id}/join`, { response: "joined" }))
                              }
                              type="button"
                            >
                              {request.viewerResponse === "joined" ? "Joined" : request.stripeTestEnrollmentRequired ? "Review price and save card" : "Join"}
                            </button>
                            <button
                              className="h-9 rounded-xl border px-4 text-xs font-semibold text-[var(--muted)] disabled:opacity-60"
                              style={{ borderColor: "var(--line)" }}
                              disabled={busy !== null || request.viewerResponse === "declined"}
                              onClick={() =>
                                void run(`decline-${request.id}`, () =>
                                  post(`/api/hoa/requests/${request.id}/join`, { response: "declined" }),
                                )
                              }
                              type="button"
                            >
                              {request.viewerResponse === "declined" ? "Declined" : "Decline"}
                            </button>
                          </span>
                        ) : request.viewerResponse ? (
                          <span className="text-xs font-semibold text-[var(--teal-800)]">
                            You {request.viewerResponse}
                            {request.participantsLockedAt ? " (locked)" : ""}
                          </span>
                        ) : null}
                      </div>
                    )}

                    {!request.serviceTemplateKey && joinOpen && request.viewerResponse === "joined" ? <InviteNeighbors requestId={request.id} /> : null}
                    {["collecting_interest", "open_for_bids"].includes(request.status) && <VendorReferralForm requestId={request.id} />}
                    {request.poolTemplate ? <PoolBidComparison template={request.poolTemplate} tierCounts={request.tierCounts} viewerPoolTier={request.viewerPoolTier} bids={bids} /> : bids.length > 0 ? <BidList bids={bids} winner={winner} /> : null}
                  </article>
                );
            };
            return (
              <>
                <ServiceGroup id={`active-${community.id}`} title="Active" note="Open to join, or already running, in your community." empty="No service is running here yet." requests={groups.active} render={renderRequest} />
                <ServiceGroup id={`gathering-${community.id}`} title="Gathering" note="Homes are signing up. A service starts once enough homes join and a provider is set." empty="Nothing is gathering homes right now." requests={groups.gathering} render={renderRequest} />
                {/* Interest is saved per account, so the list shows once, under the top community. */}
                {communityIndex === 0 ? (
                  <section aria-labelledby={`coming-soon-${community.id}`}>
                    <h4 id={`coming-soon-${community.id}`} className="mt-5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">Coming soon</h4>
                    <ComingSoonServices embedded excludeKeys={groups.offeredServiceKeys} />
                  </section>
                ) : null}
                {groups.past.length > 0 ? (
                  <details className="mt-5">
                    <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-[var(--muted)]">Past requests ({groups.past.length})</summary>
                    <div className="mt-3 space-y-3">{groups.past.map(renderRequest)}</div>
                  </details>
                ) : null}
              </>
            );
          })()}

          {/* ── Surveys ───────────────────────────────────────────────── */}
          <h3 className="mt-7 text-sm font-bold text-[var(--ink-900)]">Monthly resident surveys</h3>
          {community.surveys.length === 0 ? (
            <Empty text="No resident survey is open right now." />
          ) : (
            <div className="mt-3 space-y-3">
              {community.surveys.map((survey) => (
                <article className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }} key={survey.id}>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--teal-800)]">
                    {survey.monthKey}
                  </p>
                  <h4 className="mt-1 text-sm font-semibold text-[var(--ink-900)]">{survey.question}</h4>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {survey.options.map((option, index) => (
                      <button
                        className="flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs disabled:opacity-70"
                        style={{
                          borderColor:
                            survey.viewerOptionIndex === index ? "var(--teal-800)" : "var(--line)",
                          background:
                            survey.viewerOptionIndex === index ? "var(--teal-50)" : "var(--paper)",
                        }}
                        disabled={survey.status !== "open" || busy !== null}
                        key={option}
                        onClick={() =>
                          void run(`survey-${survey.id}-${index}`, () =>
                            post(`/api/hoa/surveys/${survey.id}/vote`, { optionIndex: index }),
                          )
                        }
                        type="button"
                      >
                        <span>{option}</span>
                        <strong>{survey.voteCounts[index]}</strong>
                      </button>
                    ))}
                  </div>
                  {survey.viewerOptionIndex !== null ? (
                    <p className="mt-2 text-xs font-medium text-green-700">
                      Your vote is recorded. You may change it while the survey is open.
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export function PoolParticipation({ request, joinOpen, busy, onRespond }: {
  request: HoaRequestSummary; joinOpen: boolean; busy: boolean;
  onRespond: (response: "joined" | "declined", poolTier?: PoolTier) => void;
}) {
  const [tier, setTier] = useState(request.viewerPoolTier ?? "");
  const template = request.poolTemplate!;
  return <div className="mt-3 rounded-xl bg-[var(--canvas)] p-3">
    <p className="text-xs text-[var(--muted)]">{template.serviceMonths} calendar months · {template.visitsPerMonth} visits/month · {request.joinedCount} homes joined{request.enrollmentClosesAt ? ` · enrollment closes ${dateLabel(request.enrollmentClosesAt)}` : ""}</p>
    {joinOpen ? <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); if (!busy && isPoolTier(tier) && template.tiers.includes(tier)) onRespond("joined", tier); }}>
      <label className="block text-xs font-semibold text-[var(--ink-700)]">Your pool tier
        <select className="mt-1 block min-h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 text-sm" required value={tier} disabled={busy} onChange={(event) => setTier(event.target.value as PoolTier)}>
          <option value="" disabled>Select the tier matching your pool</option>
          {template.tiers.map((value) => <option key={value} value={value}>{POOL_TIER_LABELS[value]}</option>)}
        </select>
      </label>
      <p className="text-xs leading-5 text-[var(--muted)]">Use the tier definitions in your HOA’s request. Ask your manager if you are unsure. Your tier and participating homes lock when bidding opens; prices are set by provider bids.</p>
      <div className="flex flex-wrap gap-2">
        <button className="min-h-11 rounded-lg bg-[var(--teal-800)] px-4 text-xs font-semibold text-white disabled:opacity-50" type="submit" disabled={busy || !tier || (request.viewerResponse === "joined" && tier === request.viewerPoolTier)}>{request.viewerResponse === "joined" ? "Save pool tier" : "Join with this tier"}</button>
        <button className="min-h-11 rounded-lg border border-[var(--line)] px-4 text-xs font-semibold disabled:opacity-50" type="button" disabled={busy || request.viewerResponse === "declined"} onClick={() => onRespond("declined")}>{request.viewerResponse === "declined" ? "Declined" : "Decline request"}</button>
      </div>
    </form> : <p className="mt-2 text-xs font-semibold text-[var(--teal-800)]">{request.viewerResponse === "joined" && request.viewerPoolTier ? `Your tier: ${POOL_TIER_LABELS[request.viewerPoolTier]}` : request.viewerResponse === "declined" ? "You declined this request." : "You have not joined this request."}{request.participantsLockedAt ? " Participation is locked." : " Enrollment is closed."}</p>}
  </div>;
}

function BidList({ bids, winner }: { bids: BidSummary[]; winner: BidSummary | undefined }) {
  return (
    <div className="mt-3 rounded-lg bg-[var(--canvas)] p-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">
        Provider bids — full transparency
      </p>
      <ul className="mt-2 space-y-2">
        {[...bids].sort(compareBidQuotes).map((bid) => (
          <li
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--paper)] px-3 py-2 text-xs"
            key={bid.id}
          >
            <div className="min-w-0">
              <strong className="text-[var(--ink-900)]">{bid.providerCompany ?? bid.providerName}</strong>
              <div className="mt-1"><VerifiedProviderBadge verified={bid.providerVerified} /></div>
              <p className="mt-1 text-[var(--muted)]">{bid.providerRating == null ? "No published ratings yet" : `${bid.providerRating.toFixed(1)}/5 · ${bid.providerReviewCount ?? 0} published reviews`}</p>
              <BidPrice bid={bid} />
              {bid.proposedStartDate ? <p className="mt-1 text-[var(--muted)]">Starts {serviceDayLabel(bid.proposedStartDate)}</p> : null}
            </div>
            {bid.status === "accepted" ? (
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase text-green-700">
                Selected
              </span>
            ) : bid.status === "rejected" && winner ? (
              <span className="rounded-full bg-[var(--canvas)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--muted)]">
                Not selected
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ResidentVisitCard({
  visit,
  busy,
  onReview,
  onSkip,
  qualityReportingEnabled = false,
  onRefresh,
}: {
  visit: VisitSummary;
  qualityReportingEnabled?: boolean;
  busy: string | null;
  onReview: (rating: number, comment: string) => void;
  onSkip?: () => void;
  onRefresh?: () => void | Promise<unknown>;
}) {
  const [rating, setRating] = useState<number | "">("");
  const [comment, setComment] = useState("");
  const [showReview, setShowReview] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const day = visit.scheduledDate ?? visit.serviceDate ?? null;

  return (
    <article id={`visit-${visit.id}`} className="scroll-mt-6 rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[var(--ink-900)]">{day ? serviceDayLabel(day) : "Not scheduled yet"}</p>
        <span className="rounded-full bg-[var(--teal-50)] px-2 py-1 text-[10px] font-bold uppercase text-[var(--teal-800)]">
          {visit.status === "unscheduled" ? "planned" : visit.status.replace("_", " ")}
        </span>
      </div>
      <p className="mt-1 text-xs text-[var(--muted)]">
        {visit.stopLabel}
        {visit.windowStart ? ` · window ${visit.windowStart}–${visit.windowEnd ?? ""}` : ""}
      </p>
      {visit.readings && <p className="mt-1 text-xs text-[var(--muted)]">Water test: chlorine {visit.readings.chlorinePpm} ppm, pH {visit.readings.ph}</p>}
      {visit.missed && !visit.skippedByResident && ["unscheduled", "scheduled", "en_route", "in_progress", "skipped"].includes(visit.status) && (
        <p className="mt-1 text-xs text-[var(--muted)]">{visit.status === "skipped" ? "The provider missed this visit. You are not charged for it." : "The provider missed this visit. We asked them to make it up. You pay only if they complete it."}</p>
      )}
      {visit.skippedByResident && <p className="mt-1 text-xs text-[var(--muted)]">You skipped this visit. You are not charged for it.</p>}
      {visit.skipUntil && onSkip && (
        <div className="mt-3 text-xs text-[var(--muted)]">
          {confirmSkip ? (
            <>
              <p>Skip this visit? You will not be charged for it, and later visits stay as planned. This cannot be undone.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="min-h-11 rounded-lg border border-[var(--line)] px-3 font-semibold" disabled={busy !== null} onClick={onSkip}>Yes, skip it</button>
                <button type="button" className="min-h-11 rounded-lg px-3 font-semibold" disabled={busy !== null} onClick={() => setConfirmSkip(false)}>Keep the visit</button>
              </div>
            </>
          ) : (
            <button type="button" className="min-h-11 rounded-lg border border-[var(--line)] px-3 font-semibold" disabled={busy !== null} onClick={() => setConfirmSkip(true)}>
              Skip this visit (until the end of {dateLabel(`${visit.skipUntil}T12:00:00`)})
            </button>
          )}
        </div>
      )}
      <VisitPhotoPanel visitId={visit.id} photos={visit.photos ?? []} canConsent onUpdated={onRefresh} disabled={busy !== null} />
      {qualityReportingEnabled && visit.status === "completed" && visit.problem && <ServiceQualityReport visitId={visit.id} problem={visit.problem} />}
      {visit.viewerReview ? <div className="mt-3 rounded-lg bg-[var(--teal-50)] p-3 text-xs text-[var(--teal-800)]"><p className="font-semibold">Your rating: {visit.viewerReview.rating}/5</p>{visit.viewerReview.comment && <p className="mt-1 break-words">{visit.viewerReview.comment}</p>}<p className="mt-1">Thank you — your review is saved.</p></div> : visit.status === "completed" && visit.canReview === true ? (
        showReview ? (
          <form
            className="mt-3 space-y-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (typeof rating === "number" && rating >= 1 && rating <= 5 && busy === null) onReview(rating, comment.trim());
            }}
          >
            <div className="flex gap-2">
              <select
                aria-label="Rating"
                className="h-9 rounded-lg border px-2 text-xs"
                style={{ borderColor: "var(--line)" }}
                onChange={(event) => setRating(event.currentTarget.value ? Number(event.currentTarget.value) : "")}
                value={rating}
                required
              >
                <option value="" disabled>Choose rating</option>
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value}★
                  </option>
                ))}
              </select>
              <input
                className="h-9 min-w-0 flex-1 rounded-lg border px-3 text-xs"
                style={{ borderColor: "var(--line)" }}
                onChange={(event) => setComment(event.currentTarget.value)}
                placeholder="How did it go? (optional)"
                aria-label="Review comment (optional)"
                maxLength={2000}
                value={comment}
              />
            </div>
            <button
              className="h-9 w-full rounded-lg bg-[var(--teal-800)] text-xs font-semibold text-white disabled:opacity-60"
              disabled={busy !== null}
              type="submit"
            >
              Submit review
            </button>
          </form>
        ) : (
          <button
            className="mt-3 h-9 rounded-lg border px-3 text-xs font-semibold text-[var(--teal-800)]"
            style={{ borderColor: "var(--line)" }}
            onClick={() => setShowReview(true)}
            type="button"
          >
            Review this visit
          </button>
        )
      ) : null}
    </article>
  );
}

function ServiceGroup({ id, title, note, empty, requests, render }: { id: string; title: string; note: string; empty: string; requests: HoaRequestSummary[]; render: (request: HoaRequestSummary) => ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h4 id={id} className="mt-5 text-xs font-bold uppercase tracking-wide text-[var(--muted)]">{title}</h4>
      {requests.length === 0 ? <Empty text={empty} /> : (
        <>
          <p className="mt-1 text-xs text-[var(--muted)]">{note}</p>
          <div className="mt-3 space-y-3">{requests.map(render)}</div>
        </>
      )}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="mt-3 rounded-xl bg-[var(--canvas)] px-4 py-4 text-sm text-[var(--muted)]">{text}</p>;
}
