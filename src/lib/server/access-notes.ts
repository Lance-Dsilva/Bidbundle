import "server-only";

import { db } from "@/lib/server/db";
import { ACCESS_NOTES_PREFIX, accessNotesKey, openAccessNotes, sealAccessNotes } from "@/lib/server/access-notes-crypto";

export { AccessNotesUnavailableError } from "@/lib/server/access-notes-crypto";

/** Notes are cleared this long after a home's last service ends (#142). */
export const ACCESS_NOTES_RETENTION_DAYS = 30;

async function residentHome(userId: string): Promise<{ id: string; label: string; accessNotes: string | null } | null> {
  const membership = await db.communityMembership.findFirst({
    where: { userId, status: "active", unitId: { not: null }, community: { status: "active" } },
    orderBy: [{ isPrimary: "desc" }, { joinedAt: "asc" }],
    select: { unit: { select: { id: true, label: true, accessNotes: true } } },
  });
  return membership?.unit ?? null;
}

export type ResidentAccessNotes = { home: { label: string; accessNotes: string | null } | null; available: boolean };

/** The signed-in resident's own home and notes. The home comes from their membership. */
export async function getResidentAccessNotes(userId: string): Promise<ResidentAccessNotes> {
  const home = await residentHome(userId);
  const available = accessNotesKey() !== null;
  if (!home) return { home: null, available };
  return { home: { label: home.label, accessNotes: openAccessNotes(home.accessNotes, home.id) }, available };
}

export async function saveResidentAccessNotes(userId: string, notes: string | null): Promise<"saved" | "no_home"> {
  const home = await residentHome(userId);
  if (!home) return "no_home";
  await db.communityUnit.update({ where: { id: home.id }, data: { accessNotes: sealAccessNotes(notes, home.id) } });
  return "saved";
}

/** Eligibility is based on actual lifecycle changes, never the planned visit date.
 * An ended agreement's updatedAt is deliberately conservative: an administrative
 * edit may extend retention, but cannot erase notes before the actual end.
 */
export function staleAccessNotesWhere(cutoff: Date) {
  return {
    accessNotes: { not: null },
    OR: [{ templateEnrollments: { some: {} } }, { visits: { some: {} } }],
    templateEnrollments: { none: { OR: [
      { status: "active", agreement: { status: "active" as const } },
      { cancelledAt: { gte: cutoff } },
      { joinedAt: { gte: cutoff } },
      { agreement: { updatedAt: { gte: cutoff } } },
    ] } },
    visits: { none: { OR: [
      { status: { in: ["unscheduled", "scheduled", "en_route", "in_progress", "blocked"] as Array<"unscheduled" | "scheduled" | "en_route" | "in_progress" | "blocked"> } },
      { status: { not: "cancelled" as const }, occurrence: { agreement: { status: "active" as const } } },
      { updatedAt: { gte: cutoff } },
      { completedAt: { gte: cutoff } },
      { statusChangedAt: { gte: cutoff } },
      { occurrence: { closedAt: { gte: cutoff } } },
      { occurrence: { agreement: { updatedAt: { gte: cutoff } } } },
    ] } },
  };
}

/**
 * Purge at most 200 homes. Short-lived lifecycle locks make the eligibility
 * check and deletion atomic with resident edits and service starts/changes,
 * including existing writers that do not use serializable transactions.
 * Contention fails closed: the outbox records failure and retries next run.
 */
export async function purgeStaleAccessNotes(now = new Date()): Promise<number> {
  if (process.env.ACCESS_NOTES_RETENTION_ENABLED !== "true") return 0;
  const cutoff = new Date(now.getTime() - ACCESS_NOTES_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  return db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '100ms'");
    await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '2s'");
    await tx.$executeRawUnsafe('LOCK TABLE "CommunityUnit", "ServiceAgreement", "ServiceOccurrence", "ServiceTemplateEnrollment", "ServiceVisit" IN SHARE ROW EXCLUSIVE MODE');
    const where = staleAccessNotesWhere(cutoff);
    const homes = await tx.communityUnit.findMany({ where, select: { id: true }, orderBy: { id: "asc" }, take: 200 });
    if (!homes.length) return 0;
    const result = await tx.communityUnit.updateMany({ where: { ...where, id: { in: homes.map((home) => home.id) } }, data: { accessNotes: null } });
    return result.count;
  }, { timeout: 5000 });
}

/** Encrypts notes saved before encryption existed. A no-op until the key is set. */
export async function sealLegacyAccessNotes(limit = 200): Promise<number> {
  if (!accessNotesKey()) return 0;
  const rows = await db.communityUnit.findMany({
    where: { accessNotes: { not: null }, NOT: { accessNotes: { startsWith: ACCESS_NOTES_PREFIX } } },
    select: { id: true, accessNotes: true },
    take: limit,
  });
  let sealed = 0;
  for (const row of rows) {
    const changed = await db.communityUnit.updateMany({
      where: { id: row.id, accessNotes: row.accessNotes },
      data: { accessNotes: sealAccessNotes(row.accessNotes, row.id) },
    });
    sealed += changed.count;
  }
  return sealed;
}
