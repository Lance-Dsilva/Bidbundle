import "server-only";

import { formatAccessNotes, parseAccessNotes } from "@/lib/access-notes-document";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { recordAudit } from "@/lib/server/audit";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { db } from "@/lib/server/db";
import { ACCESS_NOTES_PREFIX, AccessNotesUnavailableError, accessNotesKey, openAccessNotes, sealAccessNotes } from "@/lib/server/access-notes-crypto";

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

export type ServiceAccessNotes = { serviceKey: string; name: string; notes: string | null };
export type ResidentAccessNotes = { home: { label: string; accessNotes: string | null; services: ServiceAccessNotes[] } | null; available: boolean };

/** The signed-in resident's own home and notes. The home comes from their membership. */
export async function getResidentAccessNotes(userId: string): Promise<ResidentAccessNotes> {
  const home = await residentHome(userId);
  const available = accessNotesKey() !== null;
  if (!home) return { home: null, available };
  const document = parseAccessNotes(openAccessNotes(home.accessNotes, home.id));
  // A box for each standard service the home has, and for any it already wrote notes for.
  const enrollments = await db.serviceTemplateEnrollment.findMany({
    where: { unitId: home.id, status: "active", agreement: { status: "active" } },
    select: { agreement: { select: { request: { select: { serviceTemplateKey: true } } } } },
  });
  const keys = new Set([...enrollments.map((entry) => entry.agreement.request.serviceTemplateKey), ...Object.keys(document.services)]);
  const services = [...keys].flatMap((serviceKey) => {
    const template = serviceKey ? getServiceTemplate(serviceKey) : undefined;
    return template && serviceKey ? [{ serviceKey, name: template.displayName, notes: document.services[serviceKey] ?? null }] : [];
  }).sort((a, b) => a.name.localeCompare(b.name));
  return { home: { label: home.label, accessNotes: document.home, services }, available };
}

/** Saves the notes for every provider, and those of each service sent. Services left out keep theirs. */
export async function saveResidentAccessNotes(userId: string, notes: string | null, serviceNotes: Record<string, string | null> = {}): Promise<"saved" | "no_home"> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const home = await residentHome(userId);
    if (!home) return "no_home";
    // Without the key, saved service notes can't be read and would be lost.
    if (home.accessNotes && !accessNotesKey()) throw new AccessNotesUnavailableError();
    const { services } = parseAccessNotes(openAccessNotes(home.accessNotes, home.id));
    for (const [serviceKey, value] of Object.entries(serviceNotes)) {
      if (value) services[serviceKey] = value;
      else delete services[serviceKey];
    }
    // Saves only over the notes just read, so two saves at once can't drop one.
    const saved = await db.communityUnit.updateMany({
      where: { id: home.id, accessNotes: home.accessNotes },
      data: { accessNotes: sealAccessNotes(formatAccessNotes({ home: notes, services }), home.id) },
    });
    if (saved.count) return "saved";
  }
  throw new Error("Access notes kept changing while they were being saved.");
}

/**
 * One home's notes for a Bundleen admin, such as for a support call. The look
 * is recorded in the same transaction, so notes are never shown unrecorded.
 */
export async function viewAccessNotesAsAdmin(actorUserId: string, communityId: string, unitId: string): Promise<string | null> {
  return db.$transaction(async (tx) => {
    const unit = await tx.communityUnit.findFirst({ where: { id: unitId, communityId }, select: { id: true, accessNotes: true } });
    if (!unit) throw new HoaWorkflowError("That unit does not exist.", 404);
    const notes = openAccessNotes(unit.accessNotes, unit.id);
    if (unit.accessNotes && notes === null) throw new HoaWorkflowError("These notes cannot be opened right now.", 409);
    await recordAudit(tx, { actorUserId, action: "hoa_unit_access_notes_viewed", targetType: "hoa_unit", targetId: unit.id, communityId });
    const document = parseAccessNotes(notes);
    const services = Object.entries(document.services).map(([key, value]) => `${getServiceTemplate(key)?.displayName ?? key}: ${value}`);
    return [document.home, ...services].filter(Boolean).join("\n") || null;
  });
}

/** Eligibility is based on actual lifecycle changes, never the planned visit date.
 * An ended agreement's updatedAt is deliberately conservative: an administrative
 * edit may extend retention, but cannot erase notes before the actual end.
 *
 * In a standard service each home joins and leaves on its own, so a home that
 * left is judged by its own enrollment and visits. The agreement, which goes on
 * for the neighbors, protects only homes still enrolled in it. Other agreements
 * have no enrollments and protect every home they serve.
 */
export function staleAccessNotesWhere(cutoff: Date) {
  return {
    accessNotes: { not: null },
    OR: [{ templateEnrollments: { some: {} } }, { visits: { some: {} } }],
    templateEnrollments: { none: { OR: [
      { status: "active", agreement: { OR: [{ status: "active" as const }, { updatedAt: { gte: cutoff } }] } },
      { cancelledAt: { gte: cutoff } },
      { joinedAt: { gte: cutoff } },
    ] } },
    visits: { none: { OR: [
      { status: { in: ["unscheduled", "scheduled", "en_route", "in_progress", "blocked"] as Array<"unscheduled" | "scheduled" | "en_route" | "in_progress" | "blocked"> } },
      { status: { not: "cancelled" as const }, occurrence: { agreement: { status: "active" as const, templateEnrollments: { none: {} } } } },
      { updatedAt: { gte: cutoff } },
      { completedAt: { gte: cutoff } },
      { statusChangedAt: { gte: cutoff } },
      { occurrence: { closedAt: { gte: cutoff } } },
      { occurrence: { agreement: { updatedAt: { gte: cutoff }, templateEnrollments: { none: {} } } } },
    ] } },
  };
}

/**
 * Deletion is on for the live site, as the product owner decided. Previews share
 * the live database, so there and elsewhere it stays off unless set to "true".
 * Setting it to anything else, such as "false", turns it off on the live site.
 */
export function accessNotesRetentionEnabled(): boolean {
  const setting = process.env.ACCESS_NOTES_RETENTION_ENABLED?.trim();
  return setting ? setting === "true" : process.env.VERCEL_ENV === "production";
}

/**
 * Purge at most 200 homes. Short-lived lifecycle locks make the eligibility
 * check and deletion atomic with resident edits and service starts/changes,
 * including existing writers that do not use serializable transactions.
 * Contention fails closed: the outbox records failure and retries next run.
 */
export async function purgeStaleAccessNotes(now = new Date()): Promise<number> {
  if (!accessNotesRetentionEnabled()) return 0;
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
