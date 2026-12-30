import { QualityEvidence } from "@/components/hoa/QualityEvidence";
import { ProviderFixForm } from "@/components/hoa/ProviderFixForm";
import { fixDays } from "@/lib/server/service-quality-resolution";
import { formatZonedDateTime } from "@/lib/server/timezone";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/server/auth";
import { QualityResolutionForm } from "@/components/hoa/QualityResolutionForm";
import { listProviderQualityClaims, PROBLEM_TIME_ZONE } from "@/lib/server/service-quality";
const STATUS: Record<string, string> = {
  reported: "Waiting for you", redo_pending: "Return visit agreed", refund_pending: "Refund in progress", redo_complete: "Fixed",
  refund_complete: "Refunded", not_charged: "Not fixed. The resident is not charged, and you are not paid for this visit", declined: "Closed. The visit is billed as usual",
};
const dayLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" });
export const dynamic = "force-dynamic";
export default async function QualityPage() {
  if (process.env.SERVICE_QUALITY_INTAKE !== "1") notFound();
  const user = await requireRole(["provider"], "/app/provider/quality");
  const claims = await listProviderQualityClaims(user.id);
  return <div className="space-y-5"><h1 className="bb-page-heading">Service quality reports</h1>
    {claims.length === 0 && <p>No reports are waiting.</p>}
    {claims.map(claim => { const { request, community } = claim.visit.occurrence.agreement, timezone = community.hoaProfile?.timezone ?? PROBLEM_TIME_ZONE; const days = fixDays(claim.fixDueAt, timezone); return <section key={claim.id} className="bb-card bb-card-pad space-y-3"><h2 className="bb-card-title">{claim.complaint ?? claim.reason.replaceAll("_", " ")}</h2>
    <p>{request.title}{claim.visit.unit ? `, ${claim.visit.unit.label}` : ""}{claim.visit.completedAt ? `, visit on ${formatZonedDateTime(claim.visit.completedAt, timezone)}` : ""}</p>
    <p>Status: {STATUS[claim.resolution] ?? claim.resolution}</p>
    {["reported", "redo_pending"].includes(claim.resolution) && claim.fixDueAt && <p className="font-semibold">Fix it by {formatZonedDateTime(claim.fixDueAt, timezone)}.{claim.visit.recurringSubscriptionId ? " After that the resident is not charged, and you are not paid for this visit." : ""}</p>}
    <p>{claim.ticket.messages[0]?.body}</p>
    {["reported", "redo_pending"].includes(claim.resolution) && !claim.redoVisitId && days.length > 0 && <ProviderFixForm claimId={claim.id} days={days.map(day => ({ value: day, label: dayLabel(day) }))} />}
    {claim.providerResponse && <p>Provider response: {claim.providerResponse}</p>}
    {!claim.providerResponse && <QualityResolutionForm claimId={claim.id} provider />}
    <QualityEvidence claimId={claim.id} />
    </section>; })}
  </div>;
}
