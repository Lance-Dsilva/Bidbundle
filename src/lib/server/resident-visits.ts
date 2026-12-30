import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/server/db";

/**
 * Which visits to an HOA home belong to the person living there now.
 *
 * A visit is tied to the home, so without this a new resident would be shown the
 * last one's visits, with their photos and access notes. A visit is this
 * resident's when it was billed to them, or when it was billed to nobody (a
 * service every home gets) and took place after they arrived.
 */
type Client = Pick<Prisma.TransactionClient, "communityInvitation" | "communityMembership">;

/** When this resident came to this home, or null when they do not live there. */
export async function homeSince(
  userId: string,
  communityId: string,
  unitId: string,
  client: Client = db,
): Promise<Date | null> {
  const [membership, invitation] = await Promise.all([
    client.communityMembership.findFirst({
      where: { userId, communityId, unitId, status: "active" },
      select: { joinedAt: true, createdAt: true },
    }),
    // `joinedAt` is kept when a resident returns or changes homes. The accepted
    // invitation names the home, so it dates this stay.
    client.communityInvitation.findFirst({
      where: { communityId, unitId, acceptedByUserId: userId, status: "accepted", acceptedAt: { not: null } },
      orderBy: { acceptedAt: "desc" },
      select: { acceptedAt: true },
    }),
  ]);
  if (!membership) return null;
  return invitation?.acceptedAt ?? membership.joinedAt ?? membership.createdAt;
}

/** A visit planned for the day someone arrives is theirs. */
function startOfDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function residentVisitWhere(userId: string, since: Date): Prisma.ServiceVisitWhereInput {
  return {
    OR: [
      { billingPayerUserId: userId },
      { billingPayerUserId: null, completedAt: { gte: since } },
      { billingPayerUserId: null, completedAt: null, occurrence: { serviceDate: { gte: startOfDay(since) } } },
    ],
  };
}

/** The same rule for one visit that is already loaded. */
export function isResidentVisit(
  userId: string,
  since: Date,
  visit: { billingPayerUserId: string | null; completedAt: Date | null; occurrence: { serviceDate: Date } },
): boolean {
  if (visit.billingPayerUserId) return visit.billingPayerUserId === userId;
  return visit.completedAt
    ? visit.completedAt >= since
    : visit.occurrence.serviceDate >= startOfDay(since);
}
