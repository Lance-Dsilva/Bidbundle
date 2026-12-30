import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { stripeMode, isStripeSecretKeyForMode } from "@/lib/server/stripe-mode";
import { stripePublishableKeyForMode } from "@/lib/stripe-publishable-key";
import { chargeFeeConfig } from "@/lib/server/charge-fee-config";
import { maximumWithPerChargeFees } from "@/lib/fee-on-top-amounts";
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { validatePriceLadder, type PriceLadderTier } from "@/lib/price-ladder";
import { providerVerificationSelect, providerVerificationState } from "@/lib/provider-verification";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/server/db";
import { HoaWorkflowError } from "@/lib/server/hoa";
import { normalizeServiceCategory, CATEGORY_LABELS } from "@/lib/service-categories";
import type { PublicEnrollmentAvailability } from "@/lib/public-enrollment";
import { countByStreet, serviceProgress, type ServiceProgress } from "@/lib/community-progress";
import { comingSoonServices } from "@/lib/server/service-status";
import { serviceTemplateRequestsEnabled } from "@/lib/server/service-template-requests";
import type { PricedService } from "@/lib/instant-prices";
import { readFeeConfig } from "@/lib/server/fee-config";
import { pricedService } from "@/lib/server/instant-prices";
import { snapshotDisplay } from "@/lib/service-templates/display";
import { SERVICE_ENROLLMENT_STATUSES } from "@/lib/service-templates/display";

export const validShareToken = (value: string) => /^[A-Za-z0-9_-]{32}$/.test(value);
export const publicSharingEnabled = () => process.env.PUBLIC_REQUEST_SHARING === "1";
export const PUBLIC_REQUEST_STATUSES = ["collecting_interest", "open_for_bids", "bidding_closed", "awarded", "scheduled", "in_progress"] as const;
const token = () => randomBytes(24).toString("base64url");
function enabled() { if (!publicSharingEnabled()) throw new HoaWorkflowError("Request sharing is not available yet.", 404); }

/** Explicit manager action publishes only an optional request and generic
 * service data. No private titles, descriptions, participants or roster. */
export async function setRequestSharing(userId: string, requestId: string, action: "enable" | "disable" | "rotate") {
  enabled();
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "HoaServiceRequest" WHERE "id" = ${requestId} FOR UPDATE`;
    const request = await tx.hoaServiceRequest.findUnique({ where: { id: requestId }, select: { communityId: true, kind: true, status: true, community: { select: { status: true, type: true } } } });
    if (!request || request.community.type !== "hoa" || request.community.status !== "active") throw new HoaWorkflowError("That request is unavailable.", 404);
    await tx.$queryRaw`SELECT "id" FROM "CommunityStaffAssignment" WHERE "userId" = ${userId} AND "communityId" = ${request.communityId} FOR SHARE`;
    const assignment = await tx.communityStaffAssignment.findFirst({ where: { userId, communityId: request.communityId, status: "active", role: { in: ["hoa_manager", "hoa_team"] } }, select: { id: true } });
    if (!assignment) throw new HoaWorkflowError("You do not manage this request.", 403);
    if (request.kind !== "optional_group" || (action !== "disable" && !(PUBLIC_REQUEST_STATUSES as readonly string[]).includes(request.status))) throw new HoaWorkflowError("Only published optional requests can be shared.", 409);
    if (action === "disable") {
      await tx.requestPublicShare.updateMany({ where: { requestId }, data: { enabled: false } });
      return { enabled: false, path: null, communityPath: null };
    }
    const community = await tx.communityPublicShare.upsert({ where: { communityId: request.communityId }, create: { communityId: request.communityId, token: token() }, update: {} });
    const share = await tx.requestPublicShare.upsert({ where: { requestId }, create: { requestId, token: token() }, update: { enabled: true, ...(action === "rotate" ? { token: token() } : {}) } });
    return { enabled: true, path: `/c/${community.token}/r/${share.token}`, communityPath: `/c/${community.token}` };
  });
}

// Every field sent to an anonymous visitor is selected explicitly. User-authored
// request titles/descriptions can contain home addresses and are never selected.
const publicSelect = {
  id: true, stripeMode: true, category: true, status: true, enrollmentClosesAt: true, minHomes: true,
  stripeTestEnrollmentRequired: true,
  participantsLockedAt: true, maxHomes: true, totalOccurrences: true, poolTemplate: true, serviceTemplateKey: true,
  priceCommitment: { select: { acceptedAt: true, guaranteedPerHomeCents: true, tiers: { select: { minHomes: true, perHomeCents: true }, orderBy: { minHomes: "asc" as const } } } },
  agreement: { select: { status: true, _count: { select: { templateEnrollments: { where: { status: "active" as const } } } }, provider: { select: { providerProfile: { select: { companyName: true } } } } } },
  bids: { where: { status: "submitted" as const }, select: { validUntil: true, provider: { select: { role: true, providerProfile: { select: { ...providerVerificationSelect, accountStatus: true } } } } } },
  _count: { select: { participations: { where: { response: "joined" as const, unitId: { not: null } } } } },
} as const;
export type PublicRequestSummary = { enrollmentAvailability: PublicEnrollmentAvailability; service: string; status: string; joinedHomes: number; minimumHomes: number | null; enrollmentClosesAt: string | null; path: string; priceLadder: { tiers: PriceLadderTier[]; guaranteedPerHomeCents: number } | null; /** True when priceLadder is what a resident pays, with Bundleen’s fee. */ priceIncludesFee?: boolean; providerName: string | null; verifiedBidders: number; /** A standard service's price at each group size, fee included (#120). */ standardPrice?: PricedService | null };
type PublicRow = Prisma.HoaServiceRequestGetPayload<{ select: typeof publicSelect }>;
async function legacyBillingReviewRequests(rows: readonly PublicRow[]) {
  const candidates = rows.filter(row => row.stripeTestEnrollmentRequired === false).map(row => row.id);
  if (!candidates.length) return new Set<string>();
  // One aggregate query for the whole page/listing, not a roster projection or
  // a per-request query. Even a declined participation blocks legacy upgrade.
  const counts = await db.hoaRequestParticipation.groupBy({ by: ["requestId"],
    where: { requestId: { in: candidates } }, _count: { _all: true } });
  return new Set(counts.filter(row => row._count._all > 0).map(row => row.requestId));
}
/** Standard services (#122) are joined after the award, as enrollments on the
 * agreement; every other request counts joined participations. */
function joinedHomes(row: PublicRow): number {
  return row.serviceTemplateKey ? row.agreement?._count.templateEnrollments ?? 0 : row._count.participations;
}
function enrollmentAvailability(row: PublicRow, price: PublicRequestSummary["priceLadder"], now: Date, legacyReview: boolean): PublicEnrollmentAvailability {
  // Advisory public snapshot only. Authorized enrollment still locks/rereads
  // the request, membership, consent, capacity and card at every mutation.
  if (row.serviceTemplateKey) {
    // Mirrors `load` in service-template-enrollment.ts, which joins without a card.
    if (!serviceTemplateRequestsEnabled()) return "unavailable";
    return SERVICE_ENROLLMENT_STATUSES.includes(row.status) && row.agreement?.status === "active" ? "join_in_account" : "not_ready";
  }
  if ((row.stripeMode ?? "test") !== stripeMode()) return "unavailable";
  if (row.status !== "collecting_interest" || row.participantsLockedAt || (row.enrollmentClosesAt && row.enrollmentClosesAt <= now)) return "closed";
  if (legacyReview || !price || row.poolTemplate || !Number.isSafeInteger(row.totalOccurrences) || row.totalOccurrences < 1 ||
    price.guaranteedPerHomeCents < row.totalOccurrences * 50) return "not_ready";
  if (row.maxHomes != null && row._count.participations >= row.maxHomes) return "full";
  // Keep configuration and secret values on the server. The public response
  // reveals only that enrollment is unavailable, never why configuration failed.
  if (!stripeFeatureEnabled("PAYMENTS") || !isStripeSecretKeyForMode(process.env.STRIPE_SECRET_KEY) ||
    !stripePublishableKeyForMode(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, stripeMode())) return "unavailable";
  return "open";
}
function serialize(row: PublicRow, path: string, legacyReview = false): PublicRequestSummary {
  const category = normalizeServiceCategory(row.category);
  let priceLadder: PublicRequestSummary["priceLadder"] = null;
  if (row.priceCommitment?.acceptedAt) {
    try {
      const tiers = validatePriceLadder(row.priceCommitment.tiers);
      const cap = row.priceCommitment.guaranteedPerHomeCents;
      if (Number.isSafeInteger(cap) && cap > 0 && tiers.some(tier => tier.perHomeCents === cap)) priceLadder = { tiers, guaranteedPerHomeCents: cap };
    } catch { /* Malformed commitments fail closed; never invent prices. */ }
  }
  const now = new Date();
  const verifiedBidders = (row.bids ?? []).filter(bid => (!bid.validUntil || bid.validUntil > now) && bid.provider.role === "provider" && bid.provider.providerProfile?.accountStatus === "active" && providerVerificationState(bid.provider.providerProfile, now).verified).length;
  return { enrollmentAvailability: enrollmentAvailability(row, priceLadder, now, legacyReview), priceLadder, verifiedBidders, providerName: row.agreement ? (row.agreement.provider.providerProfile?.companyName?.trim() || "Community service provider") : null, service: category ? CATEGORY_LABELS[category] : "Community service", status: row.status, joinedHomes: joinedHomes(row), minimumHomes: row.minHomes, enrollmentClosesAt: row.enrollmentClosesAt?.toISOString() ?? null, path };
}

export type PublicCommunityService = PublicRequestSummary & { progress: ServiceProgress };
export type PublicComingSoonService = { key: string; name: string; interested: number };
export type PublicCommunity = { name: string; requests: PublicCommunityService[]; comingSoon: PublicComingSoonService[] };

/** Joined homes per street for each listed request (#129). Only street names and counts are returned. */
async function streetCounts(requestIds: readonly string[]) {
  const byRequest = new Map<string, Array<string | null>>();
  if (!requestIds.length) return byRequest;
  const select = { requestId: true, unit: { select: { addressLine1: true } } } as const;
  // A request uses one of these: standard services enroll, the others record participation.
  const [participations, enrollments] = await Promise.all([
    db.hoaRequestParticipation.findMany({ where: { requestId: { in: [...requestIds] }, response: "joined", unitId: { not: null } }, select }),
    db.serviceTemplateEnrollment.findMany({ where: { requestId: { in: [...requestIds] }, status: "active" }, select }),
  ]);
  for (const row of [...participations, ...enrollments]) (byRequest.get(row.requestId) ?? byRequest.set(row.requestId, []).get(row.requestId)!).push(row.unit?.addressLine1 ?? null);
  return byRequest;
}

async function comingSoonInterest(communityId: string): Promise<PublicComingSoonService[]> {
  const services = await comingSoonServices();
  const counts = await db.serviceInterest.groupBy({
    by: ["serviceKey"],
    where: { communityId, serviceKey: { in: services.map((service) => service.key) } },
    _count: { _all: true },
  });
  const byKey = new Map(counts.map((row) => [row.serviceKey, row._count._all]));
  return services.map((service) => ({ key: service.key, name: service.name, interested: byKey.get(service.key) ?? 0 }));
}

export async function getPublicCommunity(communityToken: string): Promise<PublicCommunity | null> {
  if (!publicSharingEnabled() || !validShareToken(communityToken)) return null;
  const share = await db.communityPublicShare.findFirst({ where: { token: communityToken, community: { status: "active", type: "hoa" } }, select: { community: { select: { id: true, name: true, hoaRequests: { where: { kind: "optional_group", status: { in: [...PUBLIC_REQUEST_STATUSES] }, publicShare: { enabled: true } }, select: { ...publicSelect, publicShare: { select: { token: true } } }, orderBy: { createdAt: "desc" }, take: 100 } } } } });
  if (!share) return null;
  const rows = share.community.hoaRequests;
  const [legacyReview, streets, comingSoon] = await Promise.all([
    legacyBillingReviewRequests(rows),
    streetCounts(rows.map((row) => row.id)),
    comingSoonInterest(share.community.id),
  ]);
  return {
    name: share.community.name,
    requests: await Promise.all(rows.map(async (row) => {
      const summary = await withStandardPrice(serialize(row, `/c/${communityToken}/r/${row.publicShare!.token}`, legacyReview.has(row.id)), row.id);
      return { ...summary, progress: serviceProgress({ joinedHomes: summary.joinedHomes, minimumHomes: summary.minimumHomes, tiers: summary.priceLadder?.tiers ?? null, streets: countByStreet(streets.get(row.id) ?? []), pricing: row.poolTemplate ? undefined : { totalOccurrences: row.totalOccurrences, fees: chargeFeeConfig() } }) };
    })),
    comingSoon,
  };
}

/** The same full-term price the community page shows (#49): the provider's price plus Bundleen's fee on each visit. */
function withResidentPrices(summary: PublicRequestSummary, row: PublicRow): PublicRequestSummary {
  const ladder = summary.priceLadder;
  if (!ladder || row.poolTemplate || !Number.isSafeInteger(row.totalOccurrences) || row.totalOccurrences < 1) return summary;
  const fees = chargeFeeConfig();
  try {
    const residentPays = (cents: number) => maximumWithPerChargeFees(cents, row.totalOccurrences, fees);
    return { ...summary, priceIncludesFee: true, priceLadder: {
      tiers: ladder.tiers.map(tier => ({ ...tier, perHomeCents: residentPays(tier.perHomeCents) })),
      guaranteedPerHomeCents: residentPays(ladder.guaranteedPerHomeCents),
    } };
  } catch (error) {
    // A price too small to split across the visits keeps the provider's figure, labelled as such.
    if (error instanceof RangeError) return summary;
    throw error;
  }
}

/** What a standard home pays in a standard service, as on the price page (#117). */
async function standardPrice(requestId: string, homesJoined: number): Promise<PricedService | null> {
  const request = await db.hoaServiceRequest.findUnique({ where: { id: requestId }, select: { serviceTemplateKey: true, serviceTemplateSnapshot: true, serviceTemplateHash: true, agreement: { select: { id: true, rateCard: { select: { rateCard: true } } } } } });
  const name = snapshotDisplay(request?.serviceTemplateSnapshot)?.displayName;
  return request && name ? pricedService(request, homesJoined, name, readFeeConfig()) : null;
}

/** Adds the price only while residents can join. */
async function withStandardPrice(summary: PublicRequestSummary, requestId: string): Promise<PublicRequestSummary> {
  return summary.enrollmentAvailability === "join_in_account" ? { ...summary, standardPrice: await standardPrice(requestId, summary.joinedHomes) } : summary;
}

export async function getPublicRequest(communityToken: string, requestToken: string): Promise<PublicRequestSummary | null> {
  if (!publicSharingEnabled() || !validShareToken(communityToken) || !validShareToken(requestToken)) return null;
  const share = await db.requestPublicShare.findFirst({ where: { token: requestToken, enabled: true, request: { kind: "optional_group", status: { in: [...PUBLIC_REQUEST_STATUSES] }, community: { status: "active", type: "hoa", publicShare: { token: communityToken } } } }, select: { request: { select: publicSelect } } });
  if (!share) return null;
  const legacyReview = await legacyBillingReviewRequests([share.request]);
  return withStandardPrice(withResidentPrices(serialize(share.request, `/c/${communityToken}/r/${requestToken}`, legacyReview.has(share.request.id)), share.request), share.request.id);
}

export async function getManagedRequestShare(userId: string, requestId: string) {
  enabled();
  const request = await db.hoaServiceRequest.findUnique({ where: { id: requestId }, select: { communityId: true, publicShare: { select: { token: true, enabled: true } }, community: { select: { publicShare: { select: { token: true } } } } } });
  if (!request) throw new HoaWorkflowError("That request is unavailable.", 404);
  const { requireManagedHoa } = await import("@/lib/server/hoa");
  await requireManagedHoa(userId, request.communityId);
  if (!request.publicShare?.enabled || !request.community.publicShare) throw new HoaWorkflowError("Enable sharing before downloading a flyer.", 409);
  const summary = await getPublicRequest(request.community.publicShare.token, request.publicShare.token);
  if (!summary) throw new HoaWorkflowError("That shared request is no longer available.", 404);
  return summary;
}

/** Links in flyers and announcements use the configured app URL, never a request's Host header. */
function publicSharingOrigin(): URL {
  const origin = new URL(process.env.BUNDLEEN_APP_URL ?? "https://bundleen.com");
  if (origin.protocol !== "https:" || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/") throw new Error("Invalid public sharing origin.");
  return origin;
}

export function canonicalShareUrl(path: string): string {
  const origin = publicSharingOrigin();
  if (!/^\/c\/[A-Za-z0-9_-]{32}\/r\/[A-Za-z0-9_-]{32}$/.test(path)) throw new Error("Invalid public sharing path.");
  return new URL(path, origin).toString();
}

/** The community's public page (`/c/<token>`), linked from the announcement kit (#124). */
export function canonicalCommunityUrl(communityToken: string): string {
  const origin = publicSharingOrigin();
  if (!validShareToken(communityToken)) throw new Error("Invalid public sharing path.");
  return new URL(`/c/${communityToken}`, origin).toString();
}

/** Resolve only for an authenticated resident already matched to an active
 * roster unit. Possession of a share link never grants membership or joins. */
export async function resolveSharedEnrollment(userId: string, communityToken: string, requestToken: string): Promise<string | null> {
  if (!publicSharingEnabled() || !validShareToken(communityToken) || !validShareToken(requestToken)) return null;
  const share = await db.requestPublicShare.findFirst({ where: { token: requestToken, enabled: true, request: { kind: "optional_group", status: { in: [...PUBLIC_REQUEST_STATUSES] }, community: { type: "hoa", status: "active", publicShare: { token: communityToken }, memberships: { some: { userId, status: "active", unitId: { not: null }, unit: { occupancyStatus: "occupied" } } } } } }, select: { requestId: true } });
  return share ? `/app/homeowner/community#request-${encodeURIComponent(share.requestId)}` : null;
}
