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

/**
 * Clears notes for homes whose last service ended more than 30 days ago: no
 * active enrollment, nothing cancelled within the window and no visit dated
 * inside it. Homes that never had a service keep their notes for the first one.
 */
export async function purgeStaleAccessNotes(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - ACCESS_NOTES_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const result = await db.communityUnit.updateMany({
    where: {
      accessNotes: { not: null },
      OR: [{ templateEnrollments: { some: {} } }, { visits: { some: {} } }],
      templateEnrollments: { none: { OR: [{ status: "active" }, { cancelledAt: { gte: cutoff } }] } },
      visits: {
        none: {
          OR: [
            { scheduledDate: { gte: cutoff } },
            { scheduledDate: null, status: { in: ["unscheduled", "scheduled", "en_route", "in_progress", "blocked"] } },
          ],
        },
      },
    },
    data: { accessNotes: null },
  });
  return result.count;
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
