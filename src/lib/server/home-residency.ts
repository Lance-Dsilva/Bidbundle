import "server-only";

import { sendServiceNotices } from "@/lib/server/service-notices";
import { randomUUID } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";
import { RENTER_CONFIRMATION, type HomeResidency, type HomeResidencyInput } from "@/lib/home-residency";
import { buildAuditEntry } from "@/lib/server/audit";
import { db } from "@/lib/server/db";
import { HoaWorkflowError, requireActiveResident } from "@/lib/server/hoa";

/**
 * Owners and renters (#144). A resident says once per home whether they own or
 * rent it, before joining a service. The HOA is never shown the answer.
 */
type Client = Pick<Prisma.TransactionClient, "homeResidency">;

export async function currentHomeResidency(client: Client, membershipId: string): Promise<HomeResidency | null> {
  const row = await client.homeResidency.findFirst({ where: { membershipId, endedAt: null }, select: { residency: true } });
  return (row?.residency as HomeResidency | undefined) ?? null;
}

export async function requireHomeResidency(client: Client, membershipId: string) {
  if (!(await currentHomeResidency(client, membershipId))) {
    throw new HoaWorkflowError("Tell us on the My community page whether you own or rent your home, then join.", 409);
  }
}

/** For joins that start from a request. Without a home here, the join itself gives the right error. */
export async function requireHomeResidencyForRequest(userId: string, requestId: string) {
  const membership = await db.communityMembership.findFirst({
    where: { userId, status: "active", unitId: { not: null }, community: { type: "hoa", hoaRequests: { some: { id: requestId } } } },
    select: { id: true },
  });
  if (membership) await requireHomeResidency(db, membership.id);
}

/** Saves the answer for the home of this active membership. The caller holds the transaction. */
export async function saveHomeResidency(tx: Prisma.TransactionClient, membership: { id: string; unitId: string }, input: HomeResidencyInput) {
  if (input.residency === "rent" && input.confirmation !== RENTER_CONFIRMATION) {
    throw new HoaWorkflowError("The renter confirmation changed. Refresh the page and review it again.", 409);
  }
  await tx.$queryRaw`SELECT "id" FROM "CommunityMembership" WHERE "id" = ${membership.id} FOR UPDATE`;
  const current = await tx.homeResidency.findFirst({ where: { membershipId: membership.id, endedAt: null } });
  const renterConfirmation = input.residency === "rent" ? RENTER_CONFIRMATION : null;
  if (current && current.residency === input.residency && current.renterConfirmation === renterConfirmation) return;
  if (current) await tx.homeResidency.update({ where: { id: current.id }, data: { endedAt: new Date() } });
  await tx.homeResidency.create({ data: { id: randomUUID(), membershipId: membership.id, unitId: membership.unitId, residency: input.residency, renterConfirmation } });
}

export async function setHomeResidency(userId: string, communityId: string, input: HomeResidencyInput) {
  const membership = await requireActiveResident(userId, communityId);
  const unitId = membership.unitId;
  if (!unitId) throw new HoaWorkflowError("Your membership is not linked to a home. Contact your HOA manager.", 409);
  await db.$transaction((tx) => saveHomeResidency(tx, { id: membership.id, unitId }, input));
}

/**
 * The home was sold or the lease ended. Ends the membership, which cancels the
 * resident's services at once (database trigger): completed visits are still
 * billed to them and nothing passes to the next occupant, who joins separately.
 */
export async function moveOutOfHome(userId: string, communityId: string) {
  await requireActiveResident(userId, communityId);
  await db.$transaction(async (tx) => {
    // Same order as joining: requests and agreements first, then the membership.
    const open = await tx.hoaRequestParticipation.findMany({
      where: { userId, response: "joined", request: { communityId, kind: "optional_group", status: "collecting_interest", participantsLockedAt: null } },
      select: { id: true, requestId: true }, orderBy: { requestId: "asc" },
    });
    for (const row of open) await tx.$queryRaw`SELECT "id" FROM "HoaServiceRequest" WHERE "id" = ${row.requestId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "ServiceAgreement" WHERE "id" IN (SELECT "agreementId" FROM "ServiceTemplateEnrollment" WHERE "payerUserId" = ${userId} AND "communityId" = ${communityId} AND "status" = 'active') ORDER BY "id" FOR UPDATE`;
    const membership = await tx.communityMembership.findFirst({ where: { userId, communityId, status: "active" }, select: { id: true, unitId: true } });
    if (!membership?.unitId) throw new HoaWorkflowError("Your home changed. Refresh and try again.", 409);
    await tx.$queryRaw`SELECT "id" FROM "CommunityMembership" WHERE "id" = ${membership.id} FOR UPDATE`;

    if (await tx.communityStaffAssignment.findFirst({ where: { userId, communityId, status: "active" }, select: { id: true } })) {
      throw new HoaWorkflowError("You also have an HOA role here. Ask Bundleen support to end that role first.", 409);
    }
    // An older fixed-price plan ends with notice, so the resident ends it knowingly first.
    if (await tx.recurringSubscription.findFirst({ where: { membershipId: membership.id, enrollmentId: null, status: { in: ["pending", "active"] }, stopKind: null }, select: { id: true } })) {
      throw new HoaWorkflowError("Cancel your recurring plan under service payments first, then come back here.", 409);
    }
    for (const row of open) await tx.hoaRequestParticipation.update({ where: { id: row.id }, data: { response: "declined" } });
    await tx.communityMembership.update({ where: { id: membership.id }, data: { status: "removed", isPrimary: false } });
    // Free for the next occupant's own invitation.
    await tx.communityUnit.update({ where: { id: membership.unitId }, data: { occupancyStatus: "vacant" } });
    await tx.adminAuditLog.create({ data: buildAuditEntry({ actorUserId: userId, action: "member_removed", targetType: "membership", targetId: membership.id, communityId, metadata: { reason: "The resident said they moved out." } }) });
  });
  await sendServiceNotices({ payerUserId: userId });
}
