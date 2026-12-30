import "server-only";
import { lockRecurringCharge } from "@/lib/server/recurring-payments";
import { reserveRecurringRefund, processRecurringRefund } from "@/lib/server/recurring-refunds";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { buildPreferenceAwareNotificationOps } from "@/lib/server/notifications";
import { addDaysToDateKey, parseDateKey, zonedDateKey, zonedToUtc } from "@/lib/server/timezone";
import { PROBLEM_TIME_ZONE } from "@/lib/server/service-quality";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { processStripeTestRefund, reserveStripeTestRefund, requireStripeRefundOwner } from "@/lib/server/stripe-test-refunds";

async function lockedClaim(tx: Prisma.TransactionClient, claimId: string) {
  const identity = await tx.serviceQualityClaim.findUnique({ where: { id: claimId }, select: { visitId: true } });
  if (!identity) throw new HoaWorkflowError("That report is unavailable.", 404);
  const recurringLine=await tx.recurringChargeLine.findUnique({where:{visitId:identity.visitId}});
  if(recurringLine)await lockRecurringCharge(tx,recurringLine.chargeId);
  await tx.$queryRaw`SELECT "id" FROM "ServiceVisit" WHERE "id"=${identity.visitId} FOR UPDATE`;
  await tx.$queryRaw`SELECT "visitId" FROM "StripeTestPayment" WHERE "visitId"=${identity.visitId} FOR UPDATE`;
  await tx.$queryRaw`SELECT "id" FROM "ServiceQualityClaim" WHERE "id"=${claimId} FOR UPDATE`;
  return tx.serviceQualityClaim.findUniqueOrThrow({ where: { id: claimId } });
}
async function activity(tx: Prisma.TransactionClient, claim: { id: string; ticketId: string; requesterUserId: string; providerUserId: string; financialPayerUserId?: string | null }, actorId: string | null, outcome: string, body: string, terminal = false, note = "") {
  await tx.supportTicketMessage.create({ data: { ticketId: claim.ticketId, authorUserId: actorId, kind: "internal_note", body: note ? `${body} ${note}` : body } });
  await tx.supportTicketEvent.create({ data: { ticketId: claim.ticketId, actorUserId: actorId, type: "internal_note_added", toValue: outcome } });
  await tx.supportTicket.update({ where: { id: claim.ticketId }, data: { lastActivityAt: new Date(), ...(terminal ? { status: "resolved", resolvedAt: new Date() } : {}) } });
  if (outcome === "not_charged" || outcome === "redo_scheduled") {
    const people = await tx.user.findMany({ where: { id: { in: [claim.requesterUserId, claim.providerUserId, ...(claim.financialPayerUserId ? [claim.financialPayerUserId] : [])] } }, select: { id: true, email: true } });
    const words = outcome === "not_charged"
      ? { resident: ["You are not charged for the visit you reported", "The problem you reported was not fixed, so that visit is left off your bill. Later visits stay as planned."], provider: ["A reported visit will not be paid", "The problem a resident reported was not fixed. The resident is not charged, and that visit is not part of your payout."] }
      : { resident: ["The provider is coming back to fix your visit", `${body} You pay nothing extra for it.`], provider: ["Your return visit is scheduled", `${body} Mark it complete, with a photo if the service needs one, before the 48 hours end.`] };
    await Promise.all(await buildPreferenceAwareNotificationOps(people.map(person => {
      const [title, text] = person.id === claim.providerUserId ? words.provider : words.resident;
      return { userId: person.id, email: person.email, emailPolicy: "required" as const, kind: "request" as const, title, body: text, linkPath: person.id === claim.providerUserId ? "/app/provider/quality" : "/app/homeowner/community", dedupeKey: `quality:${claim.id}:${outcome}:${person.id}` };
    }), tx));
    return;
  }
  await tx.notification.createMany({ data: [...new Set([claim.requesterUserId, claim.providerUserId, ...(claim.financialPayerUserId ? [claim.financialPayerUserId] : [])])].map(userId => ({ id: randomUUID(), userId, kind: "request" as const,
    title: terminal ? "Service quality resolution completed" : "Service quality resolution update", body: terminal ? "Your service quality resolution is complete. Review the support report for details." : "Your service quality resolution has been updated. Review the support report for details.",
    linkPath: userId === claim.providerUserId ? "/app/provider/quality" : "/app/support", dedupeKey: `quality:${claim.id}:${outcome}:${userId}` })), skipDuplicates: true });
}

/** Explicit owner-approved amount; reservation and claim linkage commit together. */
export async function executeQualityRefund(actorId: string, claimId: string, input: { operationId: string; amountCents: number; note: string }) {
  const operation = await db.$transaction(async tx => {
    const claim = await lockedClaim(tx, claimId);
    await requireStripeRefundOwner(tx, actorId);
    if (!["refund_pending", "refund_complete"].includes(claim.resolution)) throw new HoaWorkflowError("Request a refund resolution first.", 409);
    if (claim.refundOperationId && claim.refundOperationId !== input.operationId) throw new HoaWorkflowError("This claim already has a refund operation. Retry that operation.", 409);
    const line=await tx.recurringChargeLine.findUnique({where:{visitId:claim.visitId}});
    if(line){
      if(claim.refundOperationId||(claim.recurringRefundOperationId&&claim.recurringRefundOperationId!==input.operationId))throw new HoaWorkflowError("This claim already has another refund operation.",409);
      const charge=await tx.recurringCharge.findUniqueOrThrow({where:{id:line.chargeId}});
      if(charge.payerUserId!==claim.financialPayerUserId)throw new HoaWorkflowError("Original recurring payer mismatch.",409);
      const op=await reserveRecurringRefund(tx,actorId,claim.visitId,{id:input.operationId,amountCents:input.amountCents,reason:"service_quality"});
      if(!claim.recurringRefundOperationId){await tx.serviceQualityClaim.update({where:{id:claimId},data:{recurringRefundOperationId:op.id}});await activity(tx,claim,actorId,"refund_reserved",`Approved recurring service refund of ${(input.amountCents/100).toFixed(2)} ${charge.currency.toUpperCase()}. ${input.note}`);}
      return {id:op.id,recurring:true};
    }
    const payment = await tx.stripeTestPayment.findUnique({ where: { visitId: claim.visitId } });
    if (!payment || !claim.financialPayerUserId || payment.residentUserId !== claim.financialPayerUserId) throw new HoaWorkflowError("The original paid visit needs billing review.", 409);
    if ((payment as typeof payment & { reconciliationHoldReason?: string | null }).reconciliationHoldReason) throw new HoaWorkflowError("Payment reconciliation is required before a refund.", 409);
    const op = await reserveStripeTestRefund(tx, actorId, claim.visitId, { id: input.operationId, amountCents: input.amountCents, reason: "service_quality" });
    if (!claim.refundOperationId) {
      await tx.serviceQualityClaim.update({ where: { id: claimId }, data: { refundOperationId: op.id } });
      await activity(tx, claim, actorId, "refund_reserved", `Approved refund of ${(input.amountCents / 100).toFixed(2)} ${payment.currency.toUpperCase()} as the resolution for this claim. ${input.note}`);
    }
    return {id:op.id,recurring:false};
  });
  if(operation.recurring)await processRecurringRefund(operation.id);else await processStripeTestRefund(operation.id);
  return reconcileQualityResolution(claimId);
}

/** No new charge or rewritten original work: a separate, zero-price visit. */
export async function scheduleQualityRedo(actorId: string, claimId: string, serviceDate: Date, note: string) {
  return db.$transaction(async tx => {
    const claim = await lockedClaim(tx, claimId);
    await requireStripeRefundOwner(tx, actorId);
    return createRedo(tx, claim, actorId, serviceDate, note);
  });
}

type Claim = Awaited<ReturnType<typeof lockedClaim>>;
async function createRedo(tx: Prisma.TransactionClient, claim: Claim, actorId: string, serviceDate: Date, note: string) {
    const claimId = claim.id;
    if (claim.redoVisitId) return { redoVisitId: claim.redoVisitId, resolution: claim.resolution };
    if (claim.resolution !== "redo_pending" || claim.refundOperationId || claim.recurringRefundOperationId) throw new HoaWorkflowError("Request a redo resolution first.", 409);
    const original = await tx.serviceVisit.findUniqueOrThrow({ where: { id: claim.visitId }, include: { occurrence: { include: { agreement: { include: { community: { select: { hoaProfile: { select: { timezone: true } } } } } } } } } });
    if (!["active", "completed"].includes(original.occurrence.agreement.status) || original.status !== "completed" || original.redoOfVisitId || !Number.isFinite(serviceDate.getTime()) || serviceDate.getTime() < Date.now()) throw new HoaWorkflowError("Choose a future date for the completed visit's redo.", 409);
    await tx.$queryRaw`SELECT "id" FROM "ServiceAgreement" WHERE "id"=${original.occurrence.agreementId} FOR UPDATE`;
    const latest = await tx.serviceOccurrence.aggregate({ where: { agreementId: original.occurrence.agreementId }, _max: { sequence: true } });
    const occurrence = await tx.serviceOccurrence.create({ data: { agreementId: original.occurrence.agreementId, recurringRedoOfVisitId: original.id, sequence: (latest._max.sequence ?? 0) + 1, serviceDate, schedulePublishedAt: new Date() } });
    const redo = await tx.serviceVisit.create({ data: { occurrenceId: occurrence.id, redoOfVisitId: original.id,
      unitId: original.unitId, homeownerUserId: original.homeownerUserId, billingPayerUserId: original.billingPayerUserId,
      allocatedVisitCents: 0, requiresAfterPhoto: original.requiresAfterPhoto, scheduledDate: serviceDate, status: "scheduled", stopRank: 1,
      serviceLabel: original.serviceLabel, serviceAddressLine1: original.serviceAddressLine1, serviceAddressLine2: original.serviceAddressLine2,
      serviceLocality: original.serviceLocality, serviceRegion: original.serviceRegion, servicePostalCode: original.servicePostalCode,
      serviceCountry: original.serviceCountry, serviceLatitude: original.serviceLatitude, serviceLongitude: original.serviceLongitude, serviceAccessNotes: original.serviceAccessNotes } });
    await tx.serviceQualityClaim.update({ where: { id: claimId }, data: { redoVisitId: redo.id } });
    await activity(tx, claim, actorId, "redo_scheduled", `A free return visit is scheduled for ${serviceDate.toLocaleDateString("en-US", { timeZone: original.occurrence.agreement.community?.hoaProfile?.timezone ?? PROBLEM_TIME_ZONE, weekday: "long", month: "long", day: "numeric" })}.`, false, note);
    return { redoVisitId: redo.id, resolution: "redo_pending" };
}

/** Local days on which the provider can still come back, or none when the time is up. */
export function fixDays(fixDueAt: Date | null, timezone: string, now = new Date()): string[] {
  if (!fixDueAt || fixDueAt <= now) return [];
  const days = [zonedDateKey(now, timezone)], last = zonedDateKey(fixDueAt, timezone);
  while (days.at(-1)! < last) days.push(addDaysToDateKey(days.at(-1)!, 1));
  return days;
}

/** The provider books their own free return visit inside the 48 hours (#132). */
export async function scheduleProviderFix(providerId: string, claimId: string, date: string) {
  if (process.env.SERVICE_QUALITY_INTAKE !== "1") throw new HoaWorkflowError("That report is unavailable.", 404);
  return db.$transaction(async tx => {
    const claim = await lockedClaim(tx, claimId);
    if (claim.providerUserId !== providerId) throw new HoaWorkflowError("That report is unavailable.", 404);
    if (claim.redoVisitId) return { redoVisitId: claim.redoVisitId, resolution: claim.resolution };
    if (!["reported", "redo_pending"].includes(claim.resolution)) throw new HoaWorkflowError("This report is closed.", 409);
    const { occurrence } = await tx.serviceVisit.findUniqueOrThrow({ where: { id: claim.visitId }, select: { occurrence: { select: { agreement: { select: { community: { select: { hoaProfile: { select: { timezone: true } } } } } } } } } });
    const timezone = occurrence.agreement.community.hoaProfile?.timezone ?? PROBLEM_TIME_ZONE, now = new Date();
    const parts = parseDateKey(date);
    if (!parts || !fixDays(claim.fixDueAt, timezone, now).includes(date)) throw new HoaWorkflowError("Choose a day before the time to fix this visit runs out.", 409);
    // Midday, like other service days, but never in the past.
    const midday = zonedToUtc(parts.year, parts.month, parts.day, 720, timezone).instant, soon = new Date(now.getTime() + 60_000);
    const open = claim.resolution === "redo_pending" ? claim : await tx.serviceQualityClaim.update({ where: { id: claimId }, data: { resolution: "redo_pending", resolutionNote: "Provider scheduled the fix.", resolutionRequestedBy: providerId, resolutionRequestedAt: now } });
    return createRedo(tx, open, providerId, midday > soon ? midday : soon, "Scheduled by the provider.");
  });
}

/**
 * Not fixed in 48 hours, or an administrator chose no charge: the visit stays off
 * the bill. Only for plan visits, whose bill waits for the report. A visit that is
 * already paid needs a refund instead.
 */
async function leaveUncharged(tx: Prisma.TransactionClient, claim: Claim, redo: { status: string; completedAt: Date | null } | null) {
  const chosen = claim.resolution === "refund_pending" && !claim.refundOperationId && !claim.recurringRefundOperationId;
  if (!chosen && !["reported", "redo_pending"].includes(claim.resolution)) return false;
  const visit = await tx.serviceVisit.findUnique({ where: { id: claim.visitId }, select: { recurringSubscriptionId: true, redoOfVisitId: true } });
  if (!visit?.recurringSubscriptionId || visit.redoOfVisitId) return false;
  if (await tx.recurringChargeLine.findUnique({ where: { visitId: claim.visitId } }) || await tx.recurringBillLine.findFirst({ where: { visitId: claim.visitId, amountCents: { gt: 0 } } })) return false;
  if (!chosen) {
    const [{ now }] = await tx.$queryRaw<Array<{ now: Date }>>`SELECT clock_timestamp() AS now`;
    if (!claim.fixDueAt || now <= claim.fixDueAt || (redo?.status === "completed" && redo.completedAt! <= claim.fixDueAt)) return false;
  }
  // The late return visit goes first: a redo can only change while its report is open.
  if (claim.redoVisitId && redo && ["unscheduled", "scheduled", "en_route", "in_progress"].includes(redo.status)) {
    const { occurrenceId } = await tx.serviceVisit.update({ where: { id: claim.redoVisitId }, data: { status: "cancelled", statusChangedAt: new Date() }, select: { occurrenceId: true } });
    await tx.serviceOccurrence.update({ where: { id: occurrenceId }, data: { status: "cancelled", closedAt: new Date() } });
  }
  return true;
}

/** Truthful terminal state only after the existing ledger or actual redo completes. */
export async function reconcileQualityResolution(claimId: string) {
  return db.$transaction(async tx => {
    const claim = await lockedClaim(tx, claimId);
    if (claim.resolvedAt) return { resolution: claim.resolution, executed: true };
    let resolution: string | null = null;
    if (claim.resolution === "refund_pending" && claim.refundOperationId) {
      const refund = await tx.stripeTestRefund.findUnique({ where: { id: claim.refundOperationId } });
      if (refund?.visitId === claim.visitId && refund.state === "succeeded") resolution = "refund_complete";
    }
    if(claim.resolution==="refund_pending"&&claim.recurringRefundOperationId){
      const refund=await tx.recurringChargeRefund.findUnique({where:{id:claim.recurringRefundOperationId}});
      const line=refund?await tx.recurringChargeLine.findUnique({where:{id:refund.lineId}}):null;
      if(line?.visitId===claim.visitId&&refund?.status==="succeeded")resolution="refund_complete";
    }
    let redo: { redoOfVisitId: string | null; status: string; completedAt: Date | null } | null = null;
    if (claim.resolution === "redo_pending" && claim.redoVisitId) {
      redo = await tx.serviceVisit.findUnique({ where: { id: claim.redoVisitId } });
      if (redo?.redoOfVisitId === claim.visitId && redo.status === "completed" && redo.completedAt && !(claim.fixDueAt && redo.completedAt > claim.fixDueAt)) resolution = "redo_complete";
    }
    if (!resolution && await leaveUncharged(tx, claim, redo)) {
      const at = new Date();
      await tx.serviceQualityClaim.update({ where: { id: claimId }, data: { resolution: "not_charged", resolvedAt: at, ...(claim.resolution === "reported" ? { resolutionNote: "Not fixed within 48 hours.", resolutionRequestedBy: "system", resolutionRequestedAt: at } : {}) } });
      await activity(tx, claim, null, "not_charged", "The visit was not fixed in time, or an administrator chose no charge. It is left off the bill.", true);
      return { resolution: "not_charged", executed: true };
    }
    // A late fix of a visit we could not leave off the bill (already paid) still counts as done.
    if (!resolution && redo?.redoOfVisitId === claim.visitId && redo.status === "completed" && redo.completedAt) resolution = "redo_complete";
    if (!resolution) return { resolution: claim.resolution, executed: false };
    await tx.serviceQualityClaim.update({ where: { id: claimId }, data: { resolution, resolvedAt: new Date() } });
    await activity(tx, claim, null, resolution, resolution === "refund_complete" ? "The approved refund and any required provider reversal are complete." : "The no-charge redo has been completed.", true);
    return { resolution, executed: true };
  });
}
export async function reconcileQualityResolutions() {
  const claims = await db.serviceQualityClaim.findMany({ where: { resolvedAt: null, OR: [{ recurringRefundOperationId: { not: null } }, { refundOperationId: { not: null } }, { redoVisitId: { not: null } }, { fixDueAt: { lt: new Date() }, visit: { recurringSubscriptionId: { not: null } } }, { resolution: "refund_pending", visit: { recurringSubscriptionId: { not: null } } }] }, orderBy: { createdAt: "asc" }, take: 100 });
  let failed = 0;
  // One report that needs a person must not hold up the others.
  for (const claim of claims) try { await reconcileQualityResolution(claim.id); } catch { failed++; }
  if (failed) throw new Error(`${failed} visit problem reports need review`);
}
