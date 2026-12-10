import "server-only";

import { randomUUID } from "node:crypto";

import { addressMatchKey } from "@/lib/address-match";
import { db } from "@/lib/server/db";
import { absoluteAppUrl, buildPreferenceAwareNotificationOps, scheduleOutboxDrain } from "@/lib/server/notifications";
import {
  catalogService,
  type ServiceInterestSummaryRow,
  type VisitorServiceInterestInput,
} from "@/lib/service-interest";

/** Raised for a request the caller can fix; carries the HTTP status. */
export class ServiceInterestError extends Error {
  constructor(message: string, readonly status: 400 | 404 | 409) {
    super(message);
    this.name = "ServiceInterestError";
  }
}

/**
 * The resident's home: their primary active membership, else their earliest.
 * Neighborhood memberships have no unit, so only the community is recorded.
 */
async function residentHome(userId: string): Promise<{ communityId: string | null; unitId: string | null }> {
  const membership = await db.communityMembership.findFirst({
    where: { userId, status: "active", community: { status: "active" } },
    orderBy: [{ isPrimary: "desc" }, { joinedAt: "asc" }],
    select: { communityId: true, unitId: true },
  });
  return { communityId: membership?.communityId ?? null, unitId: membership?.unitId ?? null };
}

export async function listResidentInterests(userId: string): Promise<string[]> {
  const rows = await db.serviceInterest.findMany({ where: { userId }, select: { serviceKey: true } });
  return rows.map((row) => row.serviceKey);
}

/** Idempotent: interest stays one row per account per service. */
export async function addResidentInterest(userId: string, serviceKey: string): Promise<void> {
  const home = await residentHome(userId);
  await db.serviceInterest.upsert({
    where: { serviceKey_userId: { serviceKey, userId } },
    create: { serviceKey, userId, ...home },
    update: home,
  });
}

export async function removeResidentInterest(userId: string, serviceKey: string): Promise<void> {
  await db.serviceInterest.deleteMany({ where: { userId, serviceKey } });
}

/** Most homes share a postal code with few others; bounds the scan if not. */
const MAX_POSTAL_CODE_CANDIDATES = 5_000;

/**
 * Finds the community whose address list holds this address, ignoring
 * formatting (St/Street, Apt/#). Only active communities match.
 */
async function matchAddress(addressLine1: string, postalCode: string) {
  const key = addressMatchKey(addressLine1);
  if (!key) return null;
  const units = await db.communityUnit.findMany({
    where: { postalCode, addressLine1: { not: null }, community: { status: "active" } },
    select: { id: true, communityId: true, addressLine1: true },
    take: MAX_POSTAL_CODE_CANDIDATES,
  });
  const unit = units.find((candidate) => addressMatchKey(candidate.addressLine1) === key);
  return unit ? { communityId: unit.communityId, unitId: unit.id } : null;
}

/**
 * A visitor's interest. One row per email per service; a repeat submission
 * updates the address. The response never says whether the email or address
 * was already known.
 */
export async function submitVisitorInterest(input: VisitorServiceInterestInput): Promise<void> {
  const match = await matchAddress(input.addressLine1, input.postalCode);
  const fields = {
    addressLine1: input.addressLine1,
    postalCode: input.postalCode,
    communityId: match?.communityId ?? null,
    unitId: match?.unitId ?? null,
  };
  await db.serviceInterest.upsert({
    where: { serviceKey_email: { serviceKey: input.serviceKey, email: input.email } },
    create: { serviceKey: input.serviceKey, email: input.email, ...fields },
    update: fields,
  });
}

/** Interest per service per community, the most recent interest first. */
export async function listServiceInterestSummary(): Promise<ServiceInterestSummaryRow[]> {
  const [totals, waiting] = await Promise.all([
    db.serviceInterest.groupBy({
      by: ["serviceKey", "communityId"],
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    db.serviceInterest.groupBy({
      by: ["serviceKey", "communityId"],
      where: { notifiedAt: null },
      _count: { _all: true },
    }),
  ]);
  const communityIds = [...new Set(totals.map((row) => row.communityId).filter((id): id is string => id !== null))];
  const communities = communityIds.length
    ? await db.community.findMany({ where: { id: { in: communityIds } }, select: { id: true, name: true } })
    : [];
  const names = new Map(communities.map((community) => [community.id, community.name]));
  const waitingCounts = new Map(waiting.map((row) => [`${row.serviceKey}|${row.communityId}`, row._count._all]));

  return totals
    .map((row) => {
      const service = catalogService(row.serviceKey);
      return {
        serviceKey: row.serviceKey,
        serviceName: service?.name ?? row.serviceKey,
        comingSoon: service?.comingSoon ?? false,
        communityId: row.communityId,
        communityName: row.communityId ? names.get(row.communityId) ?? null : null,
        count: row._count._all,
        waitingCount: waitingCounts.get(`${row.serviceKey}|${row.communityId}`) ?? 0,
        latestAt: (row._max.createdAt ?? new Date(0)).toISOString(),
      };
    })
    .sort((a, b) => b.latestAt.localeCompare(a.latestAt) || a.serviceName.localeCompare(b.serviceName));
}

/** One batch per call keeps a large launch inside a single request's budget. */
const LAUNCH_NOTICE_BATCH = 500;

/**
 * Tells everyone interested in a launched service, once. Residents get an
 * in-app notice plus email (respecting their email preference); visitors get
 * an email. Each row is marked notified in the same transaction, and every
 * notice has a deterministic dedupe key, so a retry or double click sends
 * nothing twice.
 */
export async function sendServiceLaunchNotices(serviceKey: string): Promise<{ notified: number; remaining: number }> {
  const service = catalogService(serviceKey);
  if (!service) throw new ServiceInterestError("That service does not exist.", 404);
  if (service.comingSoon) {
    throw new ServiceInterestError("This service has not launched yet. Mark it live in the service catalog first.", 409);
  }

  const rows = await db.serviceInterest.findMany({
    where: { serviceKey, notifiedAt: null },
    orderBy: { createdAt: "asc" },
    take: LAUNCH_NOTICE_BATCH,
    select: { id: true, userId: true, email: true, user: { select: { email: true } } },
  });
  if (rows.length === 0) return { notified: 0, remaining: 0 };

  const title = `${service.name} is now available`;
  const body = `${service.name} has launched on Bundleen. You asked to hear when it did — open Bundleen to see it for your home.`;
  const residentRows = rows.filter((row) => row.userId);
  const visitorRows = rows.filter((row) => !row.userId && row.email);

  const notificationOps = await buildPreferenceAwareNotificationOps(
    residentRows.map((row) => ({
      userId: row.userId as string,
      email: row.user?.email ?? null,
      kind: "account" as const,
      title,
      body,
      linkPath: "/app/homeowner/dashboard",
      dedupeKey: `service-launch:${serviceKey}:${row.userId}`,
    })),
  );
  const visitorOps = visitorRows.length
    ? [
        db.outboxEvent.createMany({
          data: visitorRows.map((row) => ({
            id: randomUUID(),
            kind: "notification_email",
            dedupeKey: `email:service-launch:${serviceKey}:${row.email}`,
            payload: { to: row.email as string, subject: title, text: `${body}\n\nOpen Bundleen: ${absoluteAppUrl("/")}` },
            updatedAt: new Date(),
          })),
          skipDuplicates: true,
        }),
      ]
    : [];

  await db.$transaction([
    ...notificationOps,
    ...visitorOps,
    db.serviceInterest.updateMany({
      where: { id: { in: rows.map((row) => row.id) }, notifiedAt: null },
      data: { notifiedAt: new Date() },
    }),
  ]);
  if (visitorRows.length > 0) scheduleOutboxDrain();

  const remaining = await db.serviceInterest.count({ where: { serviceKey, notifiedAt: null } });
  return { notified: rows.length, remaining };
}
