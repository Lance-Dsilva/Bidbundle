import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { VisitProblem } from "@/lib/hoa-types";
import { SERVICE_TEMPLATES } from "@/lib/service-templates/catalog";
import { serviceTemplateSchema } from "@/lib/service-templates/schema";
import { buildPreferenceAwareNotificationOps } from "@/lib/server/notifications";
import { formatZonedDateTime } from "@/lib/server/timezone";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { OPEN_PROBLEM_STATES, PROBLEM_FIX_WINDOW_MS, QUALITY_REPORT_WINDOW_MS, withinQualityReportWindow, serviceQualityReportSchema, serviceQualityResolutionSchema, serviceQualityResponseSchema } from "@/lib/validation/service-quality";
import type { z } from "zod";

function requireEnabled() {
  if (process.env.SERVICE_QUALITY_INTAKE !== "1") throw new HoaWorkflowError("Service quality reporting is not available yet.", 404);
}

type ReportInput = z.infer<typeof serviceQualityReportSchema>;
/** The photo a report is made with, already in private storage under this new report's id. */
export type ReportEvidence = { claimId: string; photo: { id: string; storagePath: string; contentType: string; byteSize: number; checksum: string } };

export const PROBLEM_TIME_ZONE = "America/Los_Angeles";
/** What residents can report about a standard service, and what does not count. Null for other services. */
function templateProblems(snapshot: unknown) {
  const parsed = serviceTemplateSchema.safeParse(snapshot);
  if (!parsed.success) return null;
  // Awards made before #132 froze a template without the second list.
  return { complaints: parsed.data.validComplaints, notCounted: parsed.data.notComplaints ?? SERVICE_TEMPLATES.find(template => template.serviceKey === parsed.data.serviceKey)?.notComplaints ?? [] };
}

/** Checks that this resident may report this visit now, or returns the report they already made. */
export async function reportableVisit(tx: Prisma.TransactionClient, userId: string, visitId: string, input: ReportInput) {
    requireEnabled();
    await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id" = ${visitId} FOR UPDATE`;
    const visit = await tx.serviceVisit.findUnique({ where: { id: visitId }, select: {
      id: true, status: true, completedAt: true, unitId: true, homeownerUserId: true, billingPayerUserId: true, recurringSubscriptionId: true,
      occurrence: { select: { agreement: { select: { communityId: true, providerUserId: true, requestId: true, request: { select: { title: true, serviceTemplateSnapshot: true } }, community: { select: { type: true, hoaProfile: { select: { timezone: true } } } } } } } },
    } });
    if (!visit) throw new HoaWorkflowError("That visit is unavailable.", 404);
    const agreement = visit.occurrence.agreement;
    await tx.$queryRaw`SELECT "id" FROM "CommunityMembership" WHERE "userId" = ${userId} AND "communityId" = ${agreement.communityId} FOR SHARE`;
    const membership = await tx.communityMembership.findUnique({ where: { communityId_userId: { communityId: agreement.communityId, userId } }, select: { status: true, unitId: true, joinedAt: true, createdAt: true, updatedAt: true } });
    if (!membership || membership.status !== "active" ||
        (visit.completedAt && ((membership.joinedAt ?? membership.createdAt) > visit.completedAt || membership.updatedAt > visit.completedAt)) ||
        (agreement.community.type === "hoa" ? !visit.unitId || membership.unitId !== visit.unitId : visit.homeownerUserId !== userId)) {
      throw new HoaWorkflowError("That visit is unavailable.", 404);
    }
    const prior = await tx.serviceQualityClaim.findUnique({ where: { visitId }, select: { id: true, ticketId: true, requesterUserId: true, resolution: true } });
    if (prior) {
      if (prior.requesterUserId !== userId) throw new HoaWorkflowError("A report is already being reviewed for this visit.", 409);
      return { prior: { id: prior.id, ticketId: prior.ticketId, resolution: prior.resolution } };
    }
    const [{ now }] = await tx.$queryRaw<Array<{ now: Date }>>`SELECT clock_timestamp() AS now`;
    if (visit.status !== "completed" || !withinQualityReportWindow(visit.completedAt, now)) {
      throw new HoaWorkflowError("Report a completed visit within 72 hours. Contact support for older visits.", 409);
    }
    const complaints = templateProblems(agreement.request?.serviceTemplateSnapshot)?.complaints;
    if (complaints ? !input.complaint || !complaints.includes(input.complaint) : !input.reason) throw new HoaWorkflowError("Choose what went wrong from the list.", 400);
    return { visit, agreement, now };
}

export async function reportServiceQuality(userId: string, visitId: string, input: ReportInput, evidence?: ReportEvidence) {
  return db.$transaction(async tx => {
    const checked = await reportableVisit(tx, userId, visitId, input);
    if (checked.prior) return checked.prior;
    const { visit, agreement, now } = checked, fixDueAt = new Date(now.getTime() + PROBLEM_FIX_WINDOW_MS);
    const fixBy = formatZonedDateTime(fixDueAt, agreement.community.hoaProfile?.timezone ?? PROBLEM_TIME_ZONE);
    const id = evidence?.claimId ?? randomUUID(), ticketId = randomUUID();
    await tx.supportTicket.create({ data: {
      id: ticketId, ticketNumber: `QUALITY-${id}`, requesterUserId: userId, requesterRole: "homeowner",
      communityId: agreement.communityId, category: "service_quality", subject: "Problem with a completed service visit",
      relatedVisitId: visitId, relatedRequestId: agreement.requestId, lastCustomerMessageAt: now, lastActivityAt: now,
      messages: { create: { id: randomUUID(), authorUserId: userId, kind: "customer_reply", body: input.description } },
      events: { create: { id: randomUUID(), actorUserId: userId, type: "created", toValue: "new" } },
    } });
    await tx.serviceQualityClaim.create({ data: { id, visitId, ticketId, requesterUserId: userId, providerUserId: agreement.providerUserId, reason: input.reason ?? "not_as_described", complaint: input.complaint ?? null, fixDueAt, financialPayerUserId: visit.billingPayerUserId, createdAt: now } });
    if (evidence) await tx.serviceQualityPhoto.create({ data: { ...evidence.photo, claimId: id, uploaderUserId: userId } });
    const provider = await tx.user.findUnique({ where: { id: agreement.providerUserId }, select: { email: true } });
    const service = agreement.request?.title ?? "service", held = Boolean(visit.recurringSubscriptionId);
    await Promise.all(await buildPreferenceAwareNotificationOps([
      { userId, kind: "request", title: "Visit problem reported", body: `We told the provider. They have until ${fixBy} to fix it.${held ? " If they do not, you are not charged for this visit." : ""}`, linkPath: "/app/homeowner/community", dedupeKey: `quality:${id}:resident` },
      { userId: agreement.providerUserId, email: provider?.email, emailPolicy: "required", kind: "request", title: `A resident reported a problem with a ${service} visit`, body: `Problem: ${input.complaint ?? "see the resident's description"}. Come back and fix it by ${fixBy}.${held ? " If it is not fixed by then, the resident is not charged and you are not paid for that visit." : ""} See the photo and pick a day in your reports.`, linkPath: "/app/provider/quality", dedupeKey: `quality:${id}:provider` },
    ], tx));
    return { id, ticketId, resolution: "reported" };
  });
}

export async function listProviderQualityClaims(userId: string) {
  requireEnabled();
  // The home is on this provider's own route. No resident identity or internal support conversation.
  return db.serviceQualityClaim.findMany({ where: { providerUserId: userId }, select: {
    id: true, visitId: true, reason: true, complaint: true, resolution: true, providerResponse: true, createdAt: true, fixDueAt: true, redoVisitId: true,
    visit: { select: { completedAt: true, recurringSubscriptionId: true, unit: { select: { label: true } }, occurrence: { select: { agreement: { select: { status: true, request: { select: { title: true } }, community: { select: { hoaProfile: { select: { timezone: true } } } } } } } } } },
    ticket: { select: { messages: { where: { kind: "customer_reply" }, orderBy: { createdAt: "asc" }, take: 1, select: { body: true } } } },
  }, orderBy: { createdAt: "desc" }, take: 100 });
}

export async function respondToQualityClaim(userId: string, claimId: string, input: z.infer<typeof serviceQualityResponseSchema>) {
  requireEnabled();
  return db.$transaction(async tx => {
    const identity = await tx.serviceQualityClaim.findFirst({ where: { id: claimId, providerUserId: userId }, select: { visitId: true } });
    if (!identity) throw new HoaWorkflowError("That report is unavailable.", 404);
    await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id" = ${identity.visitId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "visitId" FROM "StripeTestPayment" WHERE "visitId" = ${identity.visitId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "ServiceQualityClaim" WHERE "id" = ${claimId} FOR UPDATE`;
    const claim = await tx.serviceQualityClaim.findFirst({ where: { id: claimId, providerUserId: userId } });
    if (!claim) throw new HoaWorkflowError("That report is unavailable.", 404);
    if (claim.providerResponse) {
      if (claim.providerResponse === input.response) return { ok: true };
      throw new HoaWorkflowError("Your response is already recorded. Contact support to add information.", 409);
    }
    await tx.serviceQualityClaim.update({ where: { id: claim.id }, data: { providerResponse: input.response, providerRespondedAt: new Date() } });
    await tx.supportTicketMessage.create({ data: { ticketId: claim.ticketId, authorUserId: userId, kind: "internal_note", body: `Provider response: ${input.response}` } });
    await tx.supportTicket.update({ where: { id: claim.ticketId }, data: { lastActivityAt: new Date() } });
    await tx.supportTicketEvent.create({ data: { ticketId: claim.ticketId, actorUserId: userId, type: "internal_note_added" } });
    return { ok: true };
  });
}

/** Record intent only. Payment integration must durably execute and reconcile it. */
export async function requestQualityResolution(adminId: string, claimId: string, input: z.infer<typeof serviceQualityResolutionSchema>) {
  return db.$transaction(async tx => {
    const identity = await tx.serviceQualityClaim.findUnique({ where: { id: claimId }, select: { visitId: true } });
    if (!identity) throw new HoaWorkflowError("That report is unavailable.", 404);
    await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id" = ${identity.visitId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "visitId" FROM "StripeTestPayment" WHERE "visitId" = ${identity.visitId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${adminId} FOR SHARE`;
    await tx.$queryRaw`SELECT "id" FROM "AdminAccessGrant" WHERE "userId" = ${adminId} FOR SHARE`;
    const grant = await tx.adminAccessGrant.findUnique({ where: { userId: adminId }, select: { status: true } });
    const admin = await tx.user.findUnique({ where: { id: adminId }, select: { role: true } });
    if (admin?.role !== "admin" || grant?.status !== "active") throw new HoaWorkflowError("Administrator access is required.", 403);
    await tx.$queryRaw`SELECT "id" FROM "ServiceQualityClaim" WHERE "id" = ${claimId} FOR UPDATE`;
    const claim = await tx.serviceQualityClaim.findUnique({ where: { id: claimId } });
    if (!claim) throw new HoaWorkflowError("That report is unavailable.", 404);
    const resolution = input.action === "request_redo" ? "redo_pending" : input.action === "decline" ? "declined" : "refund_pending";
    if (claim.resolution !== "reported") {
      if (claim.resolution === resolution) return { resolution, executed: Boolean(claim.resolvedAt) };
      throw new HoaWorkflowError("A resolution has already been requested. Review it before changing action.", 409);
    }
    const declined = resolution === "declined";
    await tx.serviceQualityClaim.update({ where: { id: claimId }, data: { resolution, resolutionNote: input.note, resolutionRequestedBy: adminId, resolutionRequestedAt: new Date(), ...(declined ? { resolvedAt: new Date() } : {}) } });
    if (declined) {
      const resident = await tx.user.findUnique({ where: { id: claim.requesterUserId }, select: { email: true } });
      await Promise.all(await buildPreferenceAwareNotificationOps([
        { userId: claim.requesterUserId, email: resident?.email, emailPolicy: "required", kind: "request", title: "We reviewed your visit problem", body: "We looked at your report and the photo. The service does not cover this problem, so the visit is billed as usual. Reply in Support if you think we got it wrong.", linkPath: "/app/support", dedupeKey: `quality:${claimId}:declined` },
        { userId: claim.providerUserId, kind: "request", title: "A visit problem was closed", body: "We reviewed the report. You do not need to go back, and the visit is billed as usual.", linkPath: "/app/provider/quality", dedupeKey: `quality:${claimId}:declined` },
      ], tx));
    }
    await tx.supportTicketMessage.create({ data: { ticketId: claim.ticketId, authorUserId: adminId, kind: "internal_note", body: declined ? `Declined, billed as usual: ${input.note}` : `${resolution}: ${input.note}. Not executed; pending payment/scheduling integration.` } });
    await tx.supportTicket.update({ where: { id: claim.ticketId }, data: { lastActivityAt: new Date() } });
    await tx.supportTicketEvent.create({ data: { ticketId: claim.ticketId, actorUserId: adminId, type: "internal_note_added" } });
    return { resolution, executed: declined };
  });
}

/** What a resident sees about problems on their own visits. Empty while reporting is off. */
export async function visitProblems(userId: string, visitIds: string[], now = new Date()): Promise<Map<string, VisitProblem>> {
  if (process.env.SERVICE_QUALITY_INTAKE !== "1" || !visitIds.length) return new Map();
  const visits = await db.serviceVisit.findMany({ where: { id: { in: visitIds }, status: "completed" }, select: {
    id: true, completedAt: true, recurringSubscriptionId: true,
    qualityClaim: { select: { id: true, requesterUserId: true, complaint: true, resolution: true, fixDueAt: true, redoVisitId: true } },
    occurrence: { select: { agreement: { select: { request: { select: { serviceTemplateSnapshot: true } }, community: { select: { hoaProfile: { select: { timezone: true } } } } } } } },
  } });
  const redos = await db.serviceVisit.findMany({ where: { id: { in: visits.flatMap(visit => visit.qualityClaim?.redoVisitId ?? []) } }, select: { id: true, occurrence: { select: { serviceDate: true } } } });
  const problems = new Map<string, VisitProblem>();
  for (const visit of visits) {
    const claim = visit.qualityClaim, { request, community } = visit.occurrence.agreement, timezone = community.hoaProfile?.timezone ?? PROBLEM_TIME_ZONE;
    if (!claim) {
      if (withinQualityReportWindow(visit.completedAt, now)) problems.set(visit.id, { report: null, reportUntil: formatZonedDateTime(new Date(visit.completedAt!.getTime() + QUALITY_REPORT_WINDOW_MS), timezone), notChargedIfUnfixed: Boolean(visit.recurringSubscriptionId), ...(templateProblems(request.serviceTemplateSnapshot) ?? { complaints: [], notCounted: [] }) });
      continue;
    }
    const redo = redos.find(row => row.id === claim.redoVisitId);
    problems.set(visit.id, { report: {
      id: claim.requesterUserId === userId ? claim.id : null, complaint: claim.complaint, state: claim.resolution, open: OPEN_PROBLEM_STATES.includes(claim.resolution),
      fixBy: claim.fixDueAt ? formatZonedDateTime(claim.fixDueAt, timezone) : null,
      fixDay: redo ? redo.occurrence.serviceDate.toLocaleDateString("en-US", { timeZone: timezone, weekday: "long", month: "long", day: "numeric" }) : null,
    }, reportUntil: null, notChargedIfUnfixed: Boolean(visit.recurringSubscriptionId), complaints: [], notCounted: [] });
  }
  return problems;
}
