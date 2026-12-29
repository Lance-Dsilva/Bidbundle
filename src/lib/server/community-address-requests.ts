import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { addressMatchKey } from "@/lib/address-match";
import {
  boundarySummary,
  parseBoundary,
  pointInBoundary,
  storedBoundary,
  type AddressRequestInput,
  type AddressRequestOutcome,
  type AddressRequestSummary,
  type CommunityAddressOverview,
} from "@/lib/community-boundary";
import { AddressAmbiguousError, resolveForStorage } from "@/lib/server/address-verification";
import { db } from "@/lib/server/db";
import { effectiveHomeAddressSelect, matchesHomeAddress } from "@/lib/server/effective-home-address";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { unitLabelSuffix } from "@/lib/server/hoa-units";

/**
 * Community boundaries and "request to be added" (#143). Admin-only except
 * {@link submitAddressRequest}, which any visitor or resident may call.
 */

async function requireOpenCommunity(communityId: string) {
  const community = await db.community.findUnique({ where: { id: communityId }, select: { id: true, status: true } });
  if (!community) throw new HoaWorkflowError("That community no longer exists.", 404);
  if (community.status === "archived") throw new HoaWorkflowError("Restore this community before changing its boundary.");
  return community;
}

export async function setCommunityBoundary(communityId: string, geojson: unknown) {
  const parsed = parseBoundary(geojson);
  if (!parsed.ok) throw new HoaWorkflowError(parsed.error, 400);
  await requireOpenCommunity(communityId);
  await db.community.update({ where: { id: communityId }, data: { boundary: parsed.boundary } });
  return boundarySummary(parsed.boundary);
}

export async function clearCommunityBoundary(communityId: string): Promise<void> {
  await requireOpenCommunity(communityId);
  await db.community.update({ where: { id: communityId }, data: { boundary: Prisma.DbNull } });
}

const REQUEST_LIST_LIMIT = 100;

export async function getCommunityAddressOverview(communityId: string): Promise<CommunityAddressOverview> {
  const community = await db.community.findUnique({ where: { id: communityId }, select: { boundary: true } });
  if (!community) throw new HoaWorkflowError("That community no longer exists.", 404);
  const rows = await db.communityAddressRequest.findMany({
    where: { communityId },
    orderBy: [{ reviewedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    take: REQUEST_LIST_LIMIT,
    select: { id: true, formattedAddress: true, unit: true, email: true, status: true, createdAt: true, reviewedAt: true },
  });
  const boundary = storedBoundary(community.boundary);
  return {
    boundary: boundary ? boundarySummary(boundary) : null,
    requests: rows.map((row): AddressRequestSummary => ({
      ...row,
      status: row.status as AddressRequestSummary["status"],
      createdAt: row.createdAt.toISOString(),
      reviewedAt: row.reviewedAt?.toISOString() ?? null,
    })),
  };
}

/** Address list homes are few per community; this bounds a pathological one. */
const MAX_UNITS_SCANNED = 20_000;

const ADDRESS_MATCH_AMBIGUOUS = "We could not determine one address list for this home. Contact support to review the address.";

/**
 * Locates the address, finds the community whose boundary holds it and, if
 * the home is not already listed, queues a request for an admin. Repeat
 * requests for the same home change nothing.
 */
export async function submitAddressRequest(
  input: AddressRequestInput,
  requesterUserId: string | null,
): Promise<AddressRequestOutcome> {
  let location;
  try {
    location = await resolveForStorage({
      addressLine1: input.addressLine1,
      addressLine2: null,
      locality: input.locality,
      region: input.region,
      postalCode: input.postalCode,
      country: "US",
    });
  } catch (error) {
    if (error instanceof AddressAmbiguousError) {
      throw new HoaWorkflowError("We could not pin down that address. Check the street number, city and ZIP code.", 400);
    }
    throw error;
  }

  const communities = await db.community.findMany({
    where: { status: "active", boundary: { not: Prisma.DbNull } },
    select: { id: true, boundary: true },
    orderBy: { createdAt: "asc" },
  });
  const containing = communities.filter((candidate) => {
    const boundary = storedBoundary(candidate.boundary);
    return boundary !== null && pointInBoundary(boundary, location.longitude, location.latitude);
  });
  if (containing.length === 0) return { status: "outside" };

  const key = addressMatchKey(location.addressLine1, input.unit) ?? addressMatchKey(input.addressLine1, input.unit);
  if (!key) throw new HoaWorkflowError("Enter a street address with a house number.", 400);
  const units = await db.communityUnit.findMany({
    where: { communityId: { in: containing.map(community => community.id) } },
    select: effectiveHomeAddressSelect,
    take: MAX_UNITS_SCANNED + 1,
  });
  if (units.length > MAX_UNITS_SCANNED) throw new HoaWorkflowError(ADDRESS_MATCH_AMBIGUOUS);
  const matches = units.filter(unit => matchesHomeAddress(unit, key, location.postalCode, true));
  if (matches.length > 1) throw new HoaWorkflowError(ADDRESS_MATCH_AMBIGUOUS);
  if (matches.length === 1) return { status: "on_file" };
  if (containing.length !== 1) throw new HoaWorkflowError(ADDRESS_MATCH_AMBIGUOUS);
  const community = containing[0]!;

  await db.communityAddressRequest.upsert({
    where: { communityId_addressKey: { communityId: community.id, addressKey: key } },
    create: {
      communityId: community.id,
      addressKey: key,
      addressLine1: location.addressLine1,
      unit: input.unit,
      locality: location.locality,
      region: location.region,
      postalCode: location.postalCode,
      formattedAddress: location.formattedAddress,
      latitude: location.latitude,
      longitude: location.longitude,
      email: input.email,
      requesterUserId,
    },
    update: {},
  });
  return { status: "requested" };
}

/**
 * Approving adds the home to the address list (or links the one already
 * there) in the same transaction as the decision; declining only records it.
 */
export async function decideAddressRequest(
  actorUserId: string,
  communityId: string,
  requestId: string,
  decision: "approve" | "decline",
): Promise<{ status: "approved" | "declined"; unitId: string | null }> {
  return db.$transaction(async (tx) => {
    const request = await tx.communityAddressRequest.findFirst({ where: { id: requestId, communityId } });
    if (!request) throw new HoaWorkflowError("That request no longer exists.", 404);
    if (request.status !== "pending") throw new HoaWorkflowError("That request was already decided.");
    const reviewed = { reviewedByUserId: actorUserId, reviewedAt: new Date() };

    // Claim the pending decision atomically before creating a home. A competing
    // reviewer waits for this transaction, then observes zero pending rows.
    const claimed = await tx.communityAddressRequest.updateMany({
      where: { id: request.id, communityId, status: "pending" },
      data: { status: decision === "approve" ? "approved" : "declined", ...reviewed },
    });
    if (claimed.count !== 1) throw new HoaWorkflowError("That request was already decided.");

    if (decision === "decline") {
      return { status: "declined" as const, unitId: null };
    }

    const units = await tx.communityUnit.findMany({
      where: { communityId },
      select: effectiveHomeAddressSelect,
      take: MAX_UNITS_SCANNED + 1,
    });
    if (units.length > MAX_UNITS_SCANNED) throw new HoaWorkflowError(ADDRESS_MATCH_AMBIGUOUS);
    const matches = units.filter(unit => matchesHomeAddress(unit, request.addressKey, request.postalCode, true));
    if (matches.length > 1) throw new HoaWorkflowError(ADDRESS_MATCH_AMBIGUOUS);
    const existing = matches[0];
    const label = request.unit ? `${request.addressLine1}, ${unitLabelSuffix(request.unit)}` : request.addressLine1;
    if (!existing && units.some((unit) => unit.label.toLowerCase() === label.toLowerCase())) {
      throw new HoaWorkflowError(`A home labelled "${label}" already exists with a different address. Fix it on the address list first.`);
    }
    const unit = existing ?? await tx.communityUnit.create({
      data: {
        communityId,
        label,
        addressLine1: request.addressLine1,
        locality: request.locality,
        region: request.region,
        postalCode: request.postalCode,
        latitude: request.latitude,
        longitude: request.longitude,
        formattedAddress: request.formattedAddress,
        addressVerificationStatus: "verified",
        addressVerifiedAt: new Date(),
      },
      select: { id: true },
    });
    await tx.communityAddressRequest.update({
      where: { id: request.id },
      data: { status: "approved", unitId: unit.id, ...reviewed },
    });
    return { status: "approved" as const, unitId: unit.id };
  });
}
