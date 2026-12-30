import "server-only";

import { randomUUID } from "node:crypto";

import { addressMatchKey } from "@/lib/address-match";
import { db } from "@/lib/server/db";
import { effectiveHomeAddressSelect, matchesHomeAddress, zip5 } from "@/lib/server/effective-home-address";
import { absoluteAppUrl, buildPreferenceAwareNotificationOps, scheduleOutboxDrain } from "@/lib/server/notifications";
import { currentServices } from "@/lib/server/service-status";
import { serviceTemplateRequestsEnabled } from "@/lib/server/service-template-requests";
import { SERVICE_ENROLLMENT_STATUSES } from "@/lib/service-templates/display";
import type { HoaRequestStatus } from "@/generated/prisma/client";
import {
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
  const postal = zip5(postalCode);
  if (!key || !postal) return null;
  const units = await db.communityUnit.findMany({
    where: {
      community: { status: "active" },
      OR: [
        { postalCode: { startsWith: postal } },
        { community: { type: "hoa", hoaProfile: { postalCode: { startsWith: postal } } } },
      ],
    },
    select: effectiveHomeAddressSelect,
    take: MAX_POSTAL_CODE_CANDIDATES + 1,
  });
  // A truncated scan cannot establish uniqueness across the postal code.
  if (units.length > MAX_POSTAL_CODE_CANDIDATES) return null;
  const matches = units.filter((candidate) => matchesHomeAddress(candidate, key, postalCode));
  // Never assign a visitor to an arbitrary home when address lists overlap.
  const unit = matches.length === 1 ? matches[0] : null;
  return unit ? { communityId: unit.communityId, unitId: unit.id } : null;
}

/**
 * A visitor's interest. One row per email per service; a repeat submission
 * leaves existing details unchanged: an unverified email grants no authority
 * to edit a prior signup. The response never says whether the email or address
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
    update: {},
  });
}


const launchRequestSelect = {
  id: true, title: true, communityId: true, category: true, serviceTemplateKey: true,
  requiresPriceCommitment: true, priceCommitment: { select: { acceptedAt: true } }, maxHomes: true,
  _count: { select: { participations: { where: { response: "joined" as const } } } },
} as const;
type LaunchRequest = { category: string; serviceTemplateKey: string | null; requiresPriceCommitment: boolean; priceCommitment: { acceptedAt: Date | null } | null; maxHomes: number | null; _count: { participations: number } };
function availableLaunch(request: LaunchRequest, serviceKey: string): boolean {
  // Standard services have no price commitment or cap: openLaunchWhere already checked that residents can join.
  if (request.serviceTemplateKey) return request.serviceTemplateKey === serviceKey;
  return request.category === serviceKey &&
    !(request.requiresPriceCommitment && !request.priceCommitment?.acceptedAt) &&
    !(request.priceCommitment && !request.priceCommitment.acceptedAt) &&
    (request.maxHomes === null || request._count.participations < request.maxHomes);
}
/**
 * Requests residents can join now. Standard services (#122) are joined after a
 * provider is chosen, as `load` in service-template-enrollment.ts requires;
 * every other request is joined while it collects interest.
 */
const openLaunchWhere = () => ({ kind: "optional_group" as const, community: { status: "active" as const, type: "hoa" as const },
  OR: [
    { serviceTemplateKey: null, status: "collecting_interest" as const, participantsLockedAt: null, OR: [{ enrollmentClosesAt: null }, { enrollmentClosesAt: { gt: new Date() } }] },
    ...(serviceTemplateRequestsEnabled() ? [{ serviceTemplateKey: { not: null }, status: { in: SERVICE_ENROLLMENT_STATUSES as HoaRequestStatus[] }, agreement: { status: "active" as const, rateCard: { isNot: null } } }] : []),
  ],
});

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
  const launchRequests = communityIds.length ? await db.hoaServiceRequest.findMany({
    where: { ...openLaunchWhere(), communityId: { in: communityIds } }, select: launchRequestSelect,
    orderBy: { createdAt: "desc" },
  }) : [];
  const names = new Map(communities.map((community) => [community.id, community.name]));
  const waitingCounts = new Map(waiting.map((row) => [`${row.serviceKey}|${row.communityId}`, row._count._all]));

  const services = await currentServices();
  return totals
    .map((row) => {
      const service = services.find((candidate) => candidate.key === row.serviceKey);
      return {
        serviceKey: row.serviceKey,
        serviceName: service?.name ?? row.serviceKey,
        comingSoon: service?.status === "coming_soon",
        communityId: row.communityId,
        communityName: row.communityId ? names.get(row.communityId) ?? null : null,
        launchRequests: launchRequests.filter(request => request.communityId === row.communityId && availableLaunch(request, row.serviceKey)).map(({id, title}) => ({id, title})),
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
 * Tells eligible people in one HOA about a specific open service request, once. Residents get an
 * in-app notice plus email (respecting their email preference); visitors get
 * an email. Each row is marked notified in the same transaction, and every
 * notice has a deterministic dedupe key, so a retry or double click sends
 * nothing twice.
 */
export async function sendServiceLaunchNotices(serviceKey: string, communityId: string, requestId: string): Promise<{ notified: number; remaining: number }> {
  const service = (await currentServices()).find((candidate) => candidate.key === serviceKey);
  if (!service) throw new ServiceInterestError("That service does not exist.", 404);
  if (service.status === "coming_soon") {
    throw new ServiceInterestError("This service has not launched yet. Change its homepage status first.", 409);
  }

  const community = await db.community.findFirst({ where: { id: communityId, status: "active", type: "hoa" }, select: { id: true, name: true } });
  if (!community) throw new ServiceInterestError("Choose an active HOA community for this launch.", 404);

  const request = await db.hoaServiceRequest.findFirst({
    where: { ...openLaunchWhere(), id: requestId, communityId }, select: launchRequestSelect,
  });
  if (!request || !availableLaunch(request, serviceKey)) {
    throw new ServiceInterestError("Choose an open request for this service in this community, with enrollment capacity and any required provider commitment accepted.", 409);
  }
  const linkPath = `/app/homeowner/community#request-${encodeURIComponent(request.id)}`;

  const rows = await db.serviceInterest.findMany({
    where: { serviceKey, communityId, notifiedAt: null, OR: [{ userId: null }, { user: { communityMemberships: { some: { communityId, status: "active", unitId: { not: null } } } } }] },
    orderBy: { createdAt: "asc" },
    take: LAUNCH_NOTICE_BATCH,
    select: { id: true, userId: true, email: true, user: { select: { email: true } } },
  });
  if (rows.length === 0) return { notified: 0, remaining: 0 };

  const title = `${service.name} is gathering homes in ${community.name}`;
  const body = `${service.name} is gathering homes in ${community.name}. View the request and its enrollment requirements in your community.`;
  const residentRows = rows.filter((row) => row.userId);
  const visitorRows = rows.filter((row) => !row.userId && row.email);

  const notificationOps = await buildPreferenceAwareNotificationOps(
    residentRows.map((row) => ({
      userId: row.userId as string,
      email: row.user?.email ?? null,
      kind: "account" as const,
      title,
      body,
      linkPath,
      dedupeKey: `service-launch:${serviceKey}:${communityId}:${row.userId}`,
    })),
  );
  const visitorOps = visitorRows.length
    ? [
        db.outboxEvent.createMany({
          data: visitorRows.map((row) => ({
            id: randomUUID(),
            kind: "notification_email",
            dedupeKey: `email:service-launch:${serviceKey}:${communityId}:${row.email}`,
            payload: { to: row.email as string, subject: title, text: `${body} Sign in or register and verify your community membership to access the request.\n\nOpen Bundleen: ${absoluteAppUrl(linkPath)}` },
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

  const remaining = await db.serviceInterest.count({ where: { serviceKey, communityId, notifiedAt: null, OR: [{ userId: null }, { user: { communityMemberships: { some: { communityId, status: "active", unitId: { not: null } } } } }] } });
  return { notified: rows.length, remaining };
}
