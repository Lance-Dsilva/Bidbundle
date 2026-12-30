import { stripeFeatureEnabled } from "@/lib/server/stripe-feature-enabled";
import { captureTierUnlocks } from "@/lib/server/product-analytics-tiers";
import { requireStripeTestAwardPayouts } from "@/lib/server/stripe-test-connect";
import { buildStripeTestChargeIntent } from "@/lib/stripe-test-charge-intent";
import { allocateVisitCents } from "@/lib/visit-billing";
import "server-only";
import { paymentCopy } from "@/lib/payment-mode-copy";
import { stripeMode } from "@/lib/server/stripe-mode";
import { requireStripeRecordMode } from "@/lib/server/stripe-provenance";
import { assertBoardAwardReady, boardWorkflowError } from "@/lib/server/board-review";
import { captureJoinedProductEvent } from "@/lib/server/product-analytics-enrollment";
import { notifyPriceLadderUnlock } from "@/lib/server/price-ladder";

import { providerVerificationSelect, providerVerificationState, type VerificationProfile } from "@/lib/provider-verification";

import type { RequestFilter } from "@/lib/ai-navigation";
import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import { compareBidQuotes } from "@/lib/bid-pricing";
import { calculatePoolTotal, computePoolOccurrenceDates, computePoolTermEnd, isPoolTier, parsePoolTemplate, parsePoolQuote, parsePoolAgreementSnapshot, poolTierCounts, type PoolAgreementSnapshot } from "@/lib/pool-bid-template";
import { redactPoolBidIdentity } from "@/lib/pool-bid-privacy";
import { buildVisitReviewPromptData } from "@/lib/server/visit-review-prompts";
import { requireInvitedBidGrant } from "@/lib/server/vendor-bid-grants";
import { cadenceLabel as templateCadenceLabel, rateCardBidTerms, rateCardSummary, requestTemplate, requestTradeCategories, templateRequestFields } from "@/lib/server/service-template-requests";
import { serviceTemplateSchema } from "@/lib/service-templates/schema";
import { snapshotDisplay } from "@/lib/service-templates/display";
import type { RateCard } from "@/lib/service-templates/schema";
import { normalizeServiceCategory, normalizeServiceTrades, serviceCategoryLabel } from "@/lib/service-categories";
import type {
  AgreementSummary,
  BidSummary,
  HoaManagerDashboard,
  HoaRequestSummary,
  OccurrenceSummary,
  ProviderFeedItem,
  ProviderHoaWorkspace,
  ResidentHoaHub,
  ServiceAreaSummary,
  VisitSummary,
} from "@/lib/hoa-types";
import { distanceMiles, roundDistanceMiles } from "@/lib/geo";
import { buildAuditEntry } from "@/lib/server/audit";
import { homeSince, isResidentVisit, residentVisitWhere } from "@/lib/server/resident-visits";
import { db } from "@/lib/server/db";
import { circleCoversLocation } from "@/lib/server/provider-coverage";
import { movableDay, skippableVisit, visitPlans } from "@/lib/server/visit-dates";
import { visitProblems } from "@/lib/server/service-quality";
import { needsPoolReadings, toTenths } from "@/lib/pool-readings";
import {
  HoaWorkflowError,
  requireActiveResident,
  requireManagedHoa,
  serializeInvitation,
  serializeSurvey,
} from "@/lib/server/hoa";
import { getHoaProfile } from "@/lib/server/hoa-units";
import { agreementLapse, assertProviderMayWork, meetsInsurancePolicy } from "@/lib/server/provider-coverage-lapse";
import { assertPapersSigned } from "@/lib/server/signed-papers";
import { NO_TAX_RULE, salesTaxRule } from "@/lib/sales-tax";
import {
  findNeighborhoodManager,
  isBundleenAdmin,
  requireActiveNeighborhoodMember,
  requireCommunityManager,
} from "@/lib/server/market-auth";
import {
  homeownerTargets,
  type ServiceTarget,
  unitTargets,
  visitDataForTarget,
} from "@/lib/server/service-targets";
import {
  serializeOccurrenceForViewer,
  serializeVisitForViewer,
  visitViewInclude,
  type VisitViewRow,
} from "@/lib/server/visit-views";
import {
  buildPreferenceAwareNotificationOps,
  contentHash,
  type NotificationIntent,
} from "@/lib/server/notifications";
import { MAX_BID_AMOUNT_CENTS } from "@/lib/validation/hoa";
import type {
  AwardInput,
  BidSubmitInput,
  DayPlanInput,
  HoaRequestCreateInput,
  HoaRequestTransitionInput,
  ParticipationResponseInput,
  ReviewCreateInput,
  ServiceAreaInput,
  VisitStatusInput,
} from "@/lib/validation/hoa";

/**
 * The HOA service marketplace: request lifecycle, provider discovery, bids,
 * the single-award agreement, materialized occurrences/visits, the provider
 * day plan, completion, and reviews.
 *
 * Everything here re-derives authority from live Neon rows on every call —
 * a request/unit/bid id in the URL never grants access by itself.
 */

/** Parent-before-child ordering is part of each batch, never an autocommit lock. */
function lockRequestForBid(requestId: string) {
  return db.$queryRaw(Prisma.sql`SELECT "id" FROM "HoaServiceRequest" WHERE "id" = ${requestId} FOR UPDATE`);
}

function assertPreparedManager(userId: string, requestId: string, via: string) {
  return db.$executeRaw(Prisma.sql`SELECT "bundleen_assert_request_manager"(${userId}, ${requestId}, ${via})`);
}

/** Only our named SQL guard codes become a retryable workflow conflict. */
function preparedWorkflowConflict(error: unknown): HoaWorkflowError | null {
  const boardConflict = boardWorkflowError(error);
  if (boardConflict) return boardConflict;
  const object = (value: unknown): Record<string, unknown> | null =>
    typeof value === "object" && value !== null ? value as Record<string, unknown> : null;
  const entry = object(error);
  const meta = object(entry?.meta);
  const cause = object(object(meta?.driverAdapterError)?.cause);
  const directCause = object(entry?.cause);
  const codes = [entry?.code, meta?.code, cause?.originalCode, cause?.code, directCause?.code];
  if (codes.includes("P1701")) return new HoaWorkflowError("This bid or bidding window changed. Refresh before trying again.", 409);
  if (codes.includes("P1702")) return new HoaWorkflowError("This quote or provider changed since you reviewed it. Refresh and review the current quote.", 409);
  if (codes.includes("P1703")) return new HoaWorkflowError("Your management access changed before this action was saved. Refresh and try again.", 409);
  if (codes.includes("P1710")) return new HoaWorkflowError("This visit or its required after photo changed. Refresh and add the required proof before completing it.", 409);
  if (codes.includes("P1711")) return new HoaWorkflowError("This visit's photo or provider access changed. Refresh before trying again.", 409);
  if (codes.includes("P1744")) return new HoaWorkflowError("Enrollment authorization changed. Each home must complete card setup and accept its maximum price before award.", 409);
  if (codes.includes("P1743")) return new HoaWorkflowError("The provider’s payout account changed or is not active. Refresh payout setup before awarding.", 409);
  if (codes.includes("P1712")) return new HoaWorkflowError("Photo consent or household access changed. Refresh before trying again.", 409);
  return null;
}

function nextRequestStamp(previous: Date, now: Date): Date {
  return new Date(Math.max(now.getTime(), previous.getTime() + 1));
}

/* ── Serializers ─────────────────────────────────────────────────────────── */

type RequestRow = {
  id: string;
  communityId: string;
  title: string;
  category: string;
  description: string;
  kind: "compulsory_recurring" | "optional_group";
  recurrenceLabel: string | null;
  recurrenceIntervalDays: number | null;
  totalOccurrences: number;
  poolTemplate?: unknown;
  serviceTemplateKey?: string | null;
  serviceTemplateSnapshot?: unknown;
  requiresAfterPhoto?: boolean;
  stripeTestEnrollmentRequired?: boolean;
  stripeMode?: string;
  status: HoaRequestSummary["status"];
  opensAt: Date | null;
  enrollmentClosesAt: Date | null;
  biddingClosesAt: Date | null;
  startDate: Date | null;
  minHomes: number | null;
  maxHomes: number | null;
  participantsLockedAt: Date | null;
  awardedAt: Date | null;
  createdAt: Date;
  participations: Array<{ userId: string | null; response: "joined" | "declined"; poolTier?: string | null }>;
  priceCommitment?: { acceptedAt: Date | null; guaranteedPerHomeCents: number; tiers: { minHomes: number; perHomeCents: number }[] } | null;
  agreement?: { templateEnrollments: Array<{ payerUserId: string }> } | null;
  _count: { bids: number };
};

const requestInclude = {
  priceCommitment: { include: { tiers: { orderBy: { minHomes: "asc" } } } },
  participations: { select: { userId: true, response: true, poolTier: true } },
  agreement: { select: { templateEnrollments: { where: { status: "active" }, select: { payerUserId: true } } } },
  _count: { select: { bids: { where: { status: { in: ["submitted", "accepted", "rejected"] } } } } },
} satisfies Prisma.HoaServiceRequestInclude;

// New payment prerequisites apply only to requests created in this deployment's
// payment environment. Historical committed enrollment remains authoritative.
function requestPaymentsEnabled(request: { stripeMode?: string }): boolean {
  return (request.stripeMode ?? "test") === stripeMode() && stripeFeatureEnabled("PAYMENTS");
}

function serializeRequest(row: RequestRow, viewerUserId?: string, reviews?: ReviewStats): HoaRequestSummary {
  const joined = row.participations.filter((item) => item.response === "joined");
  const declined = row.participations.filter((item) => item.response === "declined");
  const viewerRow = viewerUserId
    ? row.participations.find((item) => item.userId === viewerUserId)
    : undefined;
  // Standard services (#122) are joined as enrollments on the agreement, not as participations.
  const enrolled = row.serviceTemplateKey ? row.agreement?.templateEnrollments ?? [] : null;
  return {
    id: row.id,
    communityId: row.communityId,
    title: row.title,
    category: row.category,
    description: row.description,
    kind: row.kind,
    recurrenceLabel: row.recurrenceLabel,
    recurrenceIntervalDays: row.recurrenceIntervalDays,
    totalOccurrences: row.totalOccurrences,
    poolTemplate: parsePoolTemplate(row.poolTemplate),
    serviceTemplateKey: row.serviceTemplateKey ?? null,
    serviceTemplate: row.serviceTemplateKey ? snapshotDisplay(row.serviceTemplateSnapshot) : null,
    tierCounts: poolTierCounts(row.participations),
    viewerPoolTier: isPoolTier(viewerRow?.poolTier) ? viewerRow.poolTier : null,
    requiresAfterPhoto: row.requiresAfterPhoto ?? false,
    reviewAverage: reviews?.average ?? null,
    reviewCount: reviews?.count ?? 0,
    status: row.status,
    opensAt: row.opensAt?.toISOString() ?? null,
    enrollmentClosesAt: row.enrollmentClosesAt?.toISOString() ?? null,
    biddingClosesAt: row.biddingClosesAt?.toISOString() ?? null,
    startDate: row.startDate?.toISOString() ?? null,
    minHomes: row.minHomes,
    maxHomes: row.maxHomes,
    participantsLockedAt: row.participantsLockedAt?.toISOString() ?? null,
    awardedAt: row.awardedAt?.toISOString() ?? null,
    stripeTestEnrollmentRequired: Boolean(row.stripeTestEnrollmentRequired || (requestPaymentsEnabled(row) && row.priceCommitment?.acceptedAt)),
    priceLadderPending: Boolean(row.priceCommitment && !row.priceCommitment.acceptedAt),
    priceLadder: row.priceCommitment?.acceptedAt ? { tiers: row.priceCommitment.tiers.map(({ minHomes, perHomeCents }) => ({ minHomes, perHomeCents })), guaranteedPerHomeCents: row.priceCommitment.guaranteedPerHomeCents } : null,
    joinedCount: enrolled ? enrolled.length : joined.length,
    declinedCount: declined.length,
    bidCount: row._count.bids,
    viewerResponse: enrolled ? (enrolled.some((home) => home.payerUserId === viewerUserId) ? "joined" : null) : viewerRow?.response ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

type BidRow = {
  priceTiers?: { minHomes: number; perHomeCents: number }[];
  id: string;
  requestId: string;
  providerUserId: string;
  status: BidSummary["status"];
  amountCents: number;
  currency: string;
  pricingBasis: BidSummary["pricingBasis"];
  perHomeCents: number | null;
  proposedStartDate: Date | null;
  estimatedDurationLabel: string | null;
  scope: string;
  exclusions: string | null;
  cadenceLabel: string | null;
  validUntil: Date | null;
  version: number;
  submittedAt: Date;
  poolQuote?: unknown;
  rateCards?: Array<{ bidVersion: number; rateCard: unknown }>;
  revisions?: Array<{ version: number; amountCents: number; currency: string; submittedAt: Date; poolQuote: unknown }>;
  request?: {
    totalOccurrences: number;
    poolTemplate?: unknown;
    serviceTemplateSnapshot?: unknown;
    participations?: Array<{ poolTier?: string | null }>;
    _count: { participations: number };
  };
  provider: {
    fullName: string;
    providerProfile: VerificationProfile & {
      companyName: string | null;
      licenseVerifiedAt: Date | null;
      insuranceVerifiedAt: Date | null;
      businessStartedYear?: number | null;
    } | null;
  };
};

const bidInclude = {
  priceTiers: { orderBy: { minHomes: "asc" } },
  request: {
    select: {
      totalOccurrences: true,
      poolTemplate: true,
      serviceTemplateSnapshot: true,
      participations: { where: { response: "joined" }, select: { poolTier: true } },
      _count: { select: { participations: { where: { response: "joined" } } } },
    },
  },
  provider: {
    select: {
      fullName: true,
      providerProfile: {
        select: { companyName: true, businessStartedYear: true, ...providerVerificationSelect },
      },
    },
  },
  revisions: { orderBy: { version: "asc" }, select: { version: true, amountCents: true, currency: true, submittedAt: true, poolQuote: true } },
  rateCards: { orderBy: { bidVersion: "desc" }, take: 1, select: { bidVersion: true, rateCard: true } },
} satisfies Prisma.ServiceBidInclude;

type ReviewStats = { average: number | null; count: number };

async function bidReviewStats(rows: BidRow[]): Promise<Map<string, ReviewStats>> {
  const ids = [...new Set(rows.map((row) => row.providerUserId))];
  if (ids.length === 0) return new Map();
  const groups = await db.review.groupBy({ by: ["providerUserId"], where: { providerUserId: { in: ids }, status: "published" },
    _avg: { rating: true }, _count: { rating: true } });
  return new Map(groups.map((group) => [group.providerUserId, { average: group._avg.rating, count: group._count.rating }]));
}

async function serializeBids(rows: BidRow[]): Promise<BidSummary[]> {
  const stats = await bidReviewStats(rows);
  return rows.map((row) => serializeBid(row, stats.get(row.providerUserId)));
}

/** Aggregate ratings in SQL, without loading review text or identities into a dashboard. */
async function requestReviewStats(requestIds: string[]): Promise<Map<string, ReviewStats>> {
  if (requestIds.length === 0) return new Map();
  const rows = await db.$queryRaw<Array<{ requestId: string; average: number | null; count: number }>>(Prisma.sql`
    SELECT a."requestId", AVG(r."rating")::double precision AS average, COUNT(*)::integer AS count
    FROM "Review" r
    LEFT JOIN "ServiceVisit" v ON v.id = r."visitId"
    LEFT JOIN "ServiceOccurrence" o ON o.id = v."occurrenceId"
    JOIN "ServiceAgreement" a ON a.id = COALESCE(r."agreementId", o."agreementId")
    WHERE r.status = 'published' AND a."requestId" IN (${Prisma.join(requestIds)})
    GROUP BY a."requestId"`);
  return new Map(rows.map((row) => [row.requestId, { average: row.average, count: row.count }]));
}

function serializeBid(row: BidRow, reviews?: ReviewStats): BidSummary {
  const founded = row.provider.providerProfile?.businessStartedYear;
  const rateCard = (row.rateCards?.find((card) => card.bidVersion === row.version)?.rateCard as RateCard | undefined) ?? null;
  const snapshot = serviceTemplateSchema.safeParse(row.request?.serviceTemplateSnapshot);
  return {
    id: row.id,
    requestId: row.requestId,
    providerUserId: row.providerUserId,
    providerName: row.provider.fullName,
    providerCompany: row.provider.providerProfile?.companyName ?? null,
    providerVerified: providerVerificationState(row.provider.providerProfile).verified,
    providerRating: reviews?.average ?? null,
    providerReviewCount: reviews?.count ?? 0,
    providerYearsInBusiness: founded != null && founded <= new Date().getUTCFullYear() ? new Date().getUTCFullYear() - founded : null,
    status: row.status,
    amountCents: row.amountCents,
    currency: row.currency,
    pricingBasis: row.pricingBasis,
    priceLadder: row.priceTiers?.map(({ minHomes, perHomeCents }) => ({ minHomes, perHomeCents })) ?? [],
    perHomeCents: row.perHomeCents,
    homeCount: row.request?._count?.participations,
    totalOccurrences: row.request?.totalOccurrences,
    proposedStartDate: row.proposedStartDate?.toISOString() ?? null,
    estimatedDurationLabel: row.estimatedDurationLabel,
    scope: row.scope,
    exclusions: row.exclusions,
    cadenceLabel: row.cadenceLabel,
    validUntil: row.validUntil?.toISOString() ?? null,
    version: row.version,
    submittedAt: row.submittedAt.toISOString(),
    poolQuote: parsePoolQuote(row.poolQuote),
    // Only the card for this exact version; the database keeps one per version.
    rateCard,
    rateCardSummary: rateCard && snapshot.success ? rateCardSummary(snapshot.data, rateCard) : null,
    poolTemplate: parsePoolTemplate(row.request?.poolTemplate),
    tierCounts: poolTierCounts(row.request?.participations ?? []),
    revisions: (row.revisions ?? []).map((revision) => ({ ...revision, submittedAt: revision.submittedAt.toISOString(), poolQuote: parsePoolQuote(revision.poolQuote) })),
  };
}

type AgreementRow = {
  bid?: { priceTiers: { minHomes: number; perHomeCents: number }[] };
  id: string;
  requestId: string;
  communityId: string;
  providerUserId: string;
  amountCents: number;
  currency: string;
  pricingBasis: BidSummary["pricingBasis"];
  perHomeCents: number | null;
  scope: string;
  cadenceLabel: string | null;
  lockedHomeCount: number;
  startDate: Date | null;
  endDate: Date | null;
  status: AgreementSummary["status"];
  createdAt: Date;
  poolSnapshot?: unknown;
  request: { title: string; serviceTemplateKey?: string | null };
  community: { name: string };
  provider: { fullName: string; providerProfile: { companyName: string | null } | null };
};

const agreementInclude = {
  bid: { select: { priceTiers: { select: { minHomes: true, perHomeCents: true }, orderBy: { minHomes: "asc" } } } },
  request: { select: { title: true, serviceTemplateKey: true } },
  community: { select: { name: true } },
  provider: {
    select: { fullName: true, providerProfile: { select: { companyName: true } } },
  },
} satisfies Prisma.ServiceAgreementInclude;

function serializeAgreement(row: AgreementRow): AgreementSummary {
  const poolSnapshot = parsePoolAgreementSnapshot(row.poolSnapshot);
  return {
    id: row.id,
    requestId: row.requestId,
    requestTitle: row.request.title,
    ...(needsPoolReadings(row.request.serviceTemplateKey) ? { needsPoolReadings: true } : {}),
    communityId: row.communityId,
    communityName: row.community.name,
    providerUserId: row.providerUserId,
    providerName: row.provider.fullName,
    providerCompany: row.provider.providerProfile?.companyName ?? null,
    amountCents: row.amountCents,
    currency: row.currency,
    pricingBasis: row.pricingBasis,
    priceLadder: row.bid?.priceTiers ?? [],
    perHomeCents: row.perHomeCents,
    scope: row.scope,
    cadenceLabel: row.cadenceLabel,
    lockedHomeCount: row.lockedHomeCount,
    startDate: row.startDate?.toISOString() ?? null,
    endDate: row.endDate?.toISOString() ?? null,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    poolSnapshot: poolSnapshot ? { ...poolSnapshot, homes: [] } : null,
  };
}

/**
 * Visit and occurrence views come from `visit-views.ts`.
 *
 * They are shared with the neighbourhood pages deliberately: "who may see this
 * address" must have exactly one implementation, and a second copy here would
 * be the obvious place for the two to drift apart.
 */
type VisitRow = VisitViewRow;
const visitInclude = visitViewInclude satisfies Prisma.ServiceVisitInclude;
const serializeVisit = serializeVisitForViewer;
const serializeOccurrence = serializeOccurrenceForViewer;

/* ── Manager: request lifecycle ──────────────────────────────────────────── */

async function activeResidentIntents(
  communityId: string,
  excludeUserId: string,
  build: (user: { id: string; email: string }) => NotificationIntent,
): Promise<NotificationIntent[]> {
  const residents = await db.communityMembership.findMany({
    where: { communityId, status: "active", NOT: { userId: excludeUserId } },
    select: { user: { select: { id: true, email: true } } },
  });
  return residents.map(({ user }) => build(user));
}

/** Units a compulsory request covers: every unit that is not retired. */
async function compulsoryAudience(communityId: string) {
  return db.communityUnit.findMany({
    where: { communityId, occupancyStatus: { not: "inactive" } },
    select: {
      id: true,
      memberships: {
        where: { status: "active" },
        select: { userId: true },
        take: 1,
      },
    },
  });
}

export async function createHoaRequest(
  userId: string,
  communityId: string,
  input: HoaRequestCreateInput,
): Promise<string> {
  const community = await requireManagedHoa(userId, communityId);
  const requestId = randomUUID();
  const now = new Date();

  const poolTemplate = parsePoolTemplate(input.poolTemplate);
  if (input.poolTemplate && !poolTemplate) throw new HoaWorkflowError("The pool template is invalid.", 400);
  if (poolTemplate && (normalizeServiceCategory(input.category) !== "pool_care" || input.kind !== "optional_group")) {
    throw new HoaWorkflowError("The pool template requires an optional pool-care request.", 400);
  }
  // #122: the template's terms come from the catalog, never from the browser.
  const templateFields = input.serviceTemplateKey
    ? templateRequestFields(input.serviceTemplateKey, { category: normalizeServiceCategory(input.category) ?? input.category, kind: input.kind, poolTemplate: input.poolTemplate })
    : null;
  const template = templateFields?.serviceTemplateSnapshot ?? null;
  if (template && input.publish && !input.biddingClosesAt) {
    throw new HoaWorkflowError("Set the bidding deadline before publishing.", 400);
  }
  const isCompulsory = input.kind === "compulsory_recurring";
  // Template services go straight to bidding; residents join after the award.
  const opensForBids = isCompulsory || Boolean(template);
  const publishStatus = opensForBids ? "open_for_bids" : "collecting_interest";
  const status = input.publish ? publishStatus : "draft";

  const audience =
    input.publish && isCompulsory ? await compulsoryAudience(communityId) : [];
  if (input.publish && isCompulsory && audience.length === 0) {
    throw new HoaWorkflowError("Add homes to the HOA before publishing a compulsory service.");
  }

  const residentIntents = input.publish
    ? await activeResidentIntents(communityId, userId, (user) => ({
        userId: user.id,
        email: user.email,
        kind: "request",
        title: isCompulsory
          ? `${community.name}: new community service out for bids`
          : template
            ? `${community.name}: ${template.displayName} out for bids — join once a provider is chosen`
            : `${community.name}: optional service — join by the deadline`,
        body: input.title,
        linkPath: "/app/homeowner/community",
        dedupeKey: `request-open:${requestId}:${user.id}`,
      }))
    : [];
  const providerIntents =
    input.publish && opensForBids
      ? await eligibleProviderIntentsForRequest({
          requestId,
          communityId,
          communityName: community.name,
          title: input.title,
          category: input.category,
          serviceTemplateKey: input.serviceTemplateKey ?? null,
          serviceTemplateSnapshot: templateFields?.serviceTemplateSnapshot,
          biddingClosesAt: input.biddingClosesAt ? new Date(input.biddingClosesAt) : null,
        })
      : [];

  await db.$transaction([
    db.hoaServiceRequest.create({
      data: {
        stripeMode: stripeMode(),
        id: requestId,
        communityId,
        createdByUserId: userId,
        title: input.title,
        category: input.category,
        description: input.description,
        kind: input.kind,
        recurrenceLabel: template ? templateCadenceLabel(template) : input.recurrenceLabel,
        recurrenceIntervalDays: poolTemplate || template ? null : input.recurrenceIntervalDays ?? null,
        // Template services run until cancelled; visits are scheduled monthly after residents join.
        totalOccurrences: poolTemplate ? poolTemplate.serviceMonths * poolTemplate.visitsPerMonth : template ? 1 : input.totalOccurrences,
        ...(poolTemplate ? { poolTemplate } : {}),
        ...(templateFields ?? {}),
        status,
        opensAt: input.publish ? now : null,
        // Template services have no enrollment window or home limits: residents join after the award.
        enrollmentClosesAt: !template && input.enrollmentClosesAt ? new Date(input.enrollmentClosesAt) : null,
        biddingClosesAt: input.biddingClosesAt ? new Date(input.biddingClosesAt) : null,
        startDate: input.startDate ? new Date(input.startDate) : null,
        minHomes: template ? null : input.minHomes ?? null,
        maxHomes: template ? null : input.maxHomes ?? null,
        // Compulsory audiences are locked the moment they are snapshotted. Template
        // services have no pre-award audience: residents join the awarded service.
        participantsLockedAt: input.publish && opensForBids ? now : null,
      },
    }),
    ...(input.publish && isCompulsory
      ? [
          db.hoaRequestParticipation.createMany({
            data: audience.map((unit) => ({
              id: randomUUID(),
              requestId,
              unitId: unit.id,
              userId: unit.memberships[0]?.userId ?? null,
              response: "joined" as const,
            })),
            skipDuplicates: true,
          }),
        ]
      : []),
    db.adminAuditLog.create({
      data: buildAuditEntry({
        actorUserId: userId,
        action: "hoa_request_created",
        targetType: "hoa_request",
        targetId: requestId,
        communityId,
        metadata: { kind: input.kind, status, unitCount: audience.length },
      }),
    }),
    ...(await buildPreferenceAwareNotificationOps([...residentIntents, ...providerIntents])),
  ]);
  return requestId;
}

/** Seven complete days for provider quotes after automatic enrollment closure. */
const DEFAULT_BIDDING_WINDOW_MS = 7 * 86_400_000;

type BiddingRequest = {
  id: string;
  communityId: string;
  title: string;
  category: string;
  kind: "compulsory_recurring" | "optional_group";
  status: HoaRequestSummary["status"];
  minHomes: number | null;
  enrollmentClosesAt: Date | null;
  biddingClosesAt: Date | null;
  participantsLockedAt: Date | null;
  updatedAt: Date;
  community: { type: "hoa" | "neighborhood" };
  participations: Array<{ unitId: string | null; userId: string | null; response: string; poolTier?: string | null }>;
  poolTemplate?: unknown;
};

function joinedHomeCount(request: BiddingRequest): number {
  return request.participations.filter(
    (item) => item.response === "joined" &&
      (request.community.type === "neighborhood" ? item.userId : item.unitId),
  ).length;
}

function biddingClaim(request: BiddingRequest, automaticAt?: Date): Prisma.HoaServiceRequestWhereUniqueInput {
  const joined = request.participations.filter((item) => item.response === "joined");
  // Reject a stale enrollment snapshot if a joined home changed before the claim.
  const joinedSnapshot = joined.map((home) => ({ unitId: home.unitId, userId: home.userId, response: "joined" as const,
    ...(parsePoolTemplate(request.poolTemplate) ? { poolTier: home.poolTier ?? null } : {}) }));
  return {
    id: request.id,
    kind: "optional_group",
    status: "collecting_interest",
    participantsLockedAt: null,
    agreement: { is: null },
    minHomes: request.minHomes,
    updatedAt: request.updatedAt,
    AND: [
      { participations: { every: { OR: [{ response: { not: "joined" } }, ...joinedSnapshot] } } },
      ...joinedSnapshot.map((home) => ({ participations: { some: home } })),
    ],
    biddingClosesAt: request.biddingClosesAt,
    community: {
      status: "active",
      ...(automaticAt ? { type: "neighborhood" as const } : {}),
    },
    ...(automaticAt
      ? { enrollmentClosesAt: { equals: request.enrollmentClosesAt, lte: automaticAt } }
      : {}),
  };
}

/**
 * The manager and deadline worker use the same enrollment/participant rules.
 * The guarded update is first in a short batch transaction: losing a race throws
 * P2025 and rolls back every audit and notification instead of repeating them.
 */
async function openRequestBidding(
  request: BiddingRequest,
  input: {
    actorUserId: string | null;
    via: string;
    communityName: string;
    now: Date;
    biddingClosesAt: Date | null;
    automaticAt?: Date;
  },
): Promise<void> {
  if (request.kind !== "optional_group" || request.status !== "collecting_interest" || request.participantsLockedAt) {
    throw new HoaWorkflowError("Only an optional request collecting interest can open bidding.");
  }
  if (!input.biddingClosesAt || input.biddingClosesAt <= input.now) {
    throw new HoaWorkflowError("Set a future bidding deadline to open bidding.", 400);
  }
  const lockedHomeCount = joinedHomeCount(request);
  const poolTemplate = parsePoolTemplate(request.poolTemplate);
  if (poolTemplate && request.participations.some((home) => home.response === "joined" &&
    (!isPoolTier(home.poolTier) || !poolTemplate.tiers.includes(home.poolTier)))) {
    throw new HoaWorkflowError("Every joining home must choose an applicable pool tier before bidding opens.", 409);
  }
  if (lockedHomeCount === 0) throw new HoaWorkflowError("No homes joined this service.");
  if (request.minHomes != null && lockedHomeCount < request.minHomes) {
    throw new HoaWorkflowError(`Only ${lockedHomeCount} of the required ${request.minHomes} homes joined.`);
  }
  const providerIntents = await eligibleProviderIntentsForRequest({
    requestId: request.id,
    communityId: request.communityId,
    communityName: input.communityName,
    title: request.title,
    category: request.category,
    biddingClosesAt: input.biddingClosesAt,
  });
  const auditMetadata = {
    lockedHomeCount,
    context: request.community.type,
    via: input.via,
  };
  await db.$transaction([
    db.hoaServiceRequest.update({
      where: biddingClaim(request, input.automaticAt),
      data: {
        status: "open_for_bids",
        biddingClosesAt: input.biddingClosesAt,
        participantsLockedAt: input.now,
      },
    }),
    db.adminAuditLog.create({
      data: buildAuditEntry({
        actorUserId: input.actorUserId,
        action: "hoa_participants_locked",
        targetType: "hoa_request",
        targetId: request.id,
        communityId: request.communityId,
        metadata: auditMetadata,
      }),
    }),
    db.adminAuditLog.create({
      data: buildAuditEntry({
        actorUserId: input.actorUserId,
        action: "hoa_request_status_changed",
        targetType: "hoa_request",
        targetId: request.id,
        communityId: request.communityId,
        metadata: {
          previousStatus: request.status,
          nextStatus: "open_for_bids",
          ...auditMetadata,
        },
      }),
    }),
    ...(await buildPreferenceAwareNotificationOps(providerIntents)),
  ]);
}

/** Worker-only transition; this never grants a resident manager privileges. */
export async function reconcileNeighborhoodEnrollment(
  requestId: string,
  now: Date,
): Promise<"opened" | "failed" | "skipped"> {
  const request = await db.hoaServiceRequest.findUnique({
    where: { id: requestId },
    include: {
      community: { select: { type: true, status: true, name: true } },
      participations: { select: { unitId: true, userId: true, response: true, poolTier: true } },
    },
  });
  if (!request || request.community.type !== "neighborhood" || request.community.status !== "active" ||
      request.kind !== "optional_group" || request.status !== "collecting_interest" ||
      request.participantsLockedAt || !request.enrollmentClosesAt || request.enrollmentClosesAt > now) {
    return "skipped";
  }
  try {
    const lockedHomeCount = joinedHomeCount(request);
    if (lockedHomeCount === 0 || (request.minHomes != null && lockedHomeCount < request.minHomes)) {
      await db.$transaction([
        db.hoaServiceRequest.update({
          where: biddingClaim(request, now),
          data: { status: "failed" },
        }),
        db.adminAuditLog.create({
          data: buildAuditEntry({
            actorUserId: null,
            action: "hoa_request_status_changed",
            targetType: "hoa_request",
            targetId: request.id,
            communityId: request.communityId,
            metadata: {
              previousStatus: "collecting_interest",
              nextStatus: "failed",
              context: "neighborhood",
              via: "deadline_reconciliation",
              reason: "insufficient_joined_homes",
              lockedHomeCount,
            },
          }),
        }),
      ]);
      return "failed";
    }
    await openRequestBidding(request, {
      actorUserId: null,
      via: "deadline_reconciliation",
      communityName: request.community.name,
      now,
      biddingClosesAt: request.biddingClosesAt && request.biddingClosesAt > now
        ? request.biddingClosesAt
        : new Date(now.getTime() + DEFAULT_BIDDING_WINDOW_MS),
      automaticAt: now,
    });
    return "opened";
  } catch (error) {
    if ((error as { code?: string }).code === "P2025") return "skipped";
    throw error;
  }
}

/**
 * Manager lifecycle transitions. The transition table is enforced here — the
 * client sends an action name, never a raw status value.
 *
 * Authority is chosen by community type in {@link requireRequestManager}: an
 * HOA request still needs its scoped HOA manager, a neighbourhood request needs
 * that neighbourhood's one assigned resident manager, and a Bundleen admin has
 * an audited recovery path over both. The `via` field lands in every audit
 * entry, so a recovery action is never indistinguishable from a routine one.
 */
export async function transitionHoaRequest(
  userId: string,
  requestId: string,
  input: HoaRequestTransitionInput,
): Promise<void> {
  const request = await db.hoaServiceRequest.findUnique({
    where: { id: requestId },
    include: {
      community: { select: { type: true } },
      priceCommitment: { select: { acceptedAt: true } },
      participations: { select: { unitId: true, userId: true, response: true, poolTier: true } },
      agreement: { select: { id: true, status: true, providerUserId: true } },
    },
  });
  if (!request) throw new HoaWorkflowError("That service request does not exist.", 404);
  const authority = await requireCommunityManager(userId, request.communityId);
  const community = { id: authority.communityId, name: authority.communityName };
  const isNeighborhood = request.community.type === "neighborhood";
  const residentLinkPath = isNeighborhood
    ? "/app/homeowner/neighbourhood"
    : "/app/homeowner/community";
  const managerLinkPath = isNeighborhood
    ? "/app/homeowner/neighbourhood"
    : "/app/hoa/dashboard";
  const now = new Date();

  const audit = (nextStatus: string, extra?: Record<string, unknown>) =>
    db.adminAuditLog.create({
      data: buildAuditEntry({
        actorUserId: userId,
        action: "hoa_request_status_changed",
        targetType: "hoa_request",
        targetId: request.id,
        communityId: request.communityId,
        metadata: {
          previousStatus: request.status,
          nextStatus,
          context: request.community.type,
          via: authority.via,
          ...extra,
        },
      }),
    });

  switch (input.action) {
    case "publish": {
      if (request.status !== "draft") {
        throw new HoaWorkflowError("Only a draft request can be published.");
      }
      const isCompulsory = request.kind === "compulsory_recurring";
      // #122: template services go straight to bidding; residents join after the award.
      const isTemplate = Boolean(request.serviceTemplateKey);
      // Checks the flag and the frozen snapshot before anyone is notified.
      if (isTemplate) requestTemplate(request);
      const opensForBids = isCompulsory || isTemplate;
      if (opensForBids && !request.biddingClosesAt && !input.biddingClosesAt) {
        throw new HoaWorkflowError("Set the bidding deadline before publishing.", 400);
      }
      if (!opensForBids && !request.enrollmentClosesAt) {
        throw new HoaWorkflowError("Set the enrollment deadline before publishing.", 400);
      }
      const audience = isCompulsory ? await compulsoryAudience(request.communityId) : [];
      if (isCompulsory && audience.length === 0) {
        throw new HoaWorkflowError("Add homes to the HOA before publishing a compulsory service.");
      }
      const intents = await activeResidentIntents(request.communityId, userId, (user) => ({
        userId: user.id,
        email: user.email,
        kind: "request",
        title: isCompulsory
          ? `${community.name}: new community service out for bids`
          : isTemplate
            ? `${community.name}: new service out for bids — join once a provider is chosen`
            : `${community.name}: optional service — join by the deadline`,
        body: request.title,
        linkPath: residentLinkPath,
        dedupeKey: `request-open:${request.id}:${user.id}`,
      }));
      const providerIntents = opensForBids
        ? await eligibleProviderIntentsForRequest({
            requestId: request.id,
            communityId: request.communityId,
            communityName: community.name,
            title: request.title,
            category: request.category,
            serviceTemplateKey: request.serviceTemplateKey,
            serviceTemplateSnapshot: request.serviceTemplateSnapshot,
            biddingClosesAt: input.biddingClosesAt
              ? new Date(input.biddingClosesAt)
              : request.biddingClosesAt,
          })
        : [];
      // Publishing a draft competes with its owner's corrections/withdrawal.
      // Only the still-unlocked snapshot may publish and enqueue its audience.
      try {
        await db.$transaction([
          db.hoaServiceRequest.update({
            where: {
              id: request.id,
              status: "draft",
              updatedAt: request.updatedAt,
              participantsLockedAt: null,
              agreement: { is: null },
            },
            data: {
              status: opensForBids ? "open_for_bids" : "collecting_interest",
              ...(!opensForBids && !isNeighborhood && requestPaymentsEnabled(request) && request.priceCommitment?.acceptedAt ? { stripeTestEnrollmentRequired: true } : {}),
              opensAt: request.opensAt ?? now,
              participantsLockedAt: opensForBids ? now : null,
              ...(input.biddingClosesAt ? { biddingClosesAt: new Date(input.biddingClosesAt) } : {}),
            },
          }),
          ...(isCompulsory
            ? [
                db.hoaRequestParticipation.createMany({
                  data: audience.map((unit) => ({
                    id: randomUUID(),
                    requestId: request.id,
                    unitId: unit.id,
                    userId: unit.memberships[0]?.userId ?? null,
                    response: "joined" as const,
                  })),
                  skipDuplicates: true,
                }),
              ]
            : []),
          audit(opensForBids ? "open_for_bids" : "collecting_interest"),
          ...(await buildPreferenceAwareNotificationOps([...intents, ...providerIntents])),
        ]);
      } catch (error) {
        if ((error as { code?: string }).code === "P2025") {
          throw new HoaWorkflowError("This request changed before it was published. Refresh and try again.", 409);
        }
        throw error;
      }
      return;
    }

    case "open_bidding": {
      try {
        await openRequestBidding(request, {
          actorUserId: userId,
          via: authority.via,
          communityName: community.name,
          now,
          biddingClosesAt: input.biddingClosesAt
            ? new Date(input.biddingClosesAt)
            : request.biddingClosesAt,
        });
      } catch (error) {
        if ((error as { code?: string }).code === "P2025") {
          throw new HoaWorkflowError("This request changed. Refresh before trying again.", 409);
        }
        throw error;
      }
      return;
    }

    case "close_bidding": {
      if (request.status !== "open_for_bids") {
        throw new HoaWorkflowError("Bidding is not open on this request.");
      }
      try {
        await db.$transaction([
          db.hoaServiceRequest.update({
            where: { id: request.id, status: request.status, updatedAt: request.updatedAt, agreement: { is: null } },
            data: { status: "bidding_closed", biddingClosesAt: request.biddingClosesAt ?? now, updatedAt: nextRequestStamp(request.updatedAt, now) },
          }),
          assertPreparedManager(userId, request.id, authority.via),
          audit("bidding_closed"),
        ]);
      } catch (error) {
        const conflict = preparedWorkflowConflict(error);
        if (conflict) throw conflict;
        if ((error as { code?: string }).code === "P2025") {
          throw new HoaWorkflowError("This request changed before bidding closed. Refresh and try again.", 409);
        }
        throw error;
      }
      return;
    }

    case "complete": {
      if (!["awarded", "scheduled", "in_progress"].includes(request.status)) {
        throw new HoaWorkflowError("Only awarded work can be completed.");
      }
      if (!request.agreement) {
        throw new HoaWorkflowError("This request has no agreement to complete.");
      }
      // #122: a template service runs until cancelled; how it ends is defined with billing (part 3).
      if (request.serviceTemplateKey) {
        throw new HoaWorkflowError("This service runs until it is cancelled, so it cannot be marked complete.", 409);
      }
      const unresolved = await db.serviceOccurrence.count({
        where: {
          agreementId: request.agreement.id,
          status: { in: ["planned", "in_progress"] },
        },
      });
      if (unresolved > 0) {
        throw new HoaWorkflowError(
          `${unresolved} service ${unresolved === 1 ? "cycle is" : "cycles are"} still open. Close each occurrence first.`,
        );
      }
      const managerUser = await db.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      await db.$transaction([
        db.hoaServiceRequest.update({ where: { id: request.id }, data: { status: "completed" } }),
        db.serviceAgreement.update({
          where: { id: request.agreement.id },
          data: { status: "completed" },
        }),
        audit("completed"),
        ...(await buildPreferenceAwareNotificationOps([
          {
            userId,
            email: managerUser?.email ?? null,
            kind: "review",
            title: `Review the completed service for ${community.name}`,
            body: `“${request.title}” is complete. Share your review of the provider.`,
            linkPath: managerLinkPath,
            dedupeKey: `agreement-review-request:${request.agreement.id}:${userId}`,
          },
        ])),
      ]);
      return;
    }

    case "cancel": {
      if (
        !["draft", "collecting_interest", "open_for_bids", "bidding_closed"].includes(
          request.status,
        )
      ) {
        throw new HoaWorkflowError(
          "Awarded work cannot be cancelled here. Contact Bundleen support.",
        );
      }
      const [residentIntents, submittedBids] = await Promise.all([
        activeResidentIntents(request.communityId, userId, (user) => ({
          userId: user.id,
          email: user.email,
          kind: "schedule",
          title: `${community.name}: service request cancelled`,
          body: `“${request.title}” has been cancelled. No service is currently scheduled for this request.`,
          linkPath: residentLinkPath,
          dedupeKey: `request-cancelled:${request.id}:${user.id}`,
        })),
        db.serviceBid.findMany({
          where: { requestId: request.id, status: "submitted" },
          select: { provider: { select: { id: true, email: true } } },
        }),
      ]);
      const cancellationIntents: NotificationIntent[] = [
        ...residentIntents,
        ...submittedBids.map(({ provider }) => ({
          userId: provider.id,
          email: provider.email,
          kind: "schedule" as const,
          title: `${community.name}: request cancelled`,
          body: `“${request.title}” was cancelled, so bidding has ended.`,
          linkPath: "/app/provider/hoa",
          dedupeKey: `request-cancelled:${request.id}:${provider.id}`,
        })),
      ];
      try {
        await db.$transaction([
          db.hoaServiceRequest.update({
            where: { id: request.id, status: request.status, updatedAt: request.updatedAt, agreement: { is: null } },
            data: { status: "cancelled", updatedAt: nextRequestStamp(request.updatedAt, now) },
          }),
          assertPreparedManager(userId, request.id, authority.via),
          db.serviceBid.updateMany({
            where: { requestId: request.id, status: "submitted" },
            data: { status: "expired", decidedAt: now },
          }),
          audit("cancelled"),
          ...(await buildPreferenceAwareNotificationOps(cancellationIntents)),
        ]);
      } catch (error) {
        const conflict = preparedWorkflowConflict(error);
        if (conflict) throw conflict;
        if ((error as { code?: string }).code === "P2025") {
          throw new HoaWorkflowError("This request changed before cancellation. Refresh and try again.", 409);
        }
        throw error;
      }
      return;
    }
  }
}

/* ── Resident: optional participation ────────────────────────────────────── */

export async function respondToOptionalRequest(
  userId: string,
  requestId: string,
  input: ParticipationResponseInput,
): Promise<void> {
  const request = await db.hoaServiceRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      stripeTestEnrollmentRequired: true,
      stripeMode: true,
      priceCommitment: { select: { id: true } },
      communityId: true,
      kind: true,
      status: true,
      enrollmentClosesAt: true,
      participantsLockedAt: true,
      maxHomes: true,
      poolTemplate: true,
      participations: { where: { response: "joined" }, select: { userId: true } },
    },
  });
  if (!request) throw new HoaWorkflowError("That HOA request does not exist.", 404);
  if (input.response === "joined" && request.stripeTestEnrollmentRequired) requireStripeRecordMode(request);
  if (input.response === "joined" && (request.stripeTestEnrollmentRequired || (requestPaymentsEnabled(request) && request.priceCommitment))) throw new HoaWorkflowError(`Save a ${paymentCopy(stripeMode()).card} and accept the maximum price before joining.`, 409);
  const membership = await requireActiveResident(userId, request.communityId);
  if (!membership.unitId) {
    throw new HoaWorkflowError("Your membership is not linked to a home. Contact your HOA manager.");
  }
  if (request.kind !== "optional_group" || request.status !== "collecting_interest") {
    throw new HoaWorkflowError("This request is not open for sign-ups.");
  }
  if (request.participantsLockedAt) {
    throw new HoaWorkflowError("Sign-ups for this request are locked.");
  }
  if (request.enrollmentClosesAt && request.enrollmentClosesAt <= new Date()) {
    throw new HoaWorkflowError("Sign-ups for this request have closed.");
  }
  const poolTemplate = parsePoolTemplate(request.poolTemplate);
  const poolTier = input.response === "joined" ? input.poolTier ?? null : null;
  if (poolTemplate && input.response === "joined" && (!isPoolTier(poolTier) || !poolTemplate.tiers.includes(poolTier))) {
    throw new HoaWorkflowError("Choose one of this request’s pool sizes before joining.", 400);
  }
  if (!poolTemplate && input.poolTier != null) throw new HoaWorkflowError("This request does not use pool tiers.", 400);
  try {
    const joinedEvidence = await db.$transaction(async (tx) => {
      // PostgreSQL's audience uniqueness is a partial index (unitId IS NOT
      // NULL), so Prisma's native ON CONFLICT composite upsert cannot infer
      // it. Serialize on the parent first, then write by primary identity.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "HoaServiceRequest" WHERE "id" = ${requestId} FOR UPDATE`);
      const live = await tx.hoaServiceRequest.findUnique({
        where: { id: requestId },
        select: { kind: true, status: true, participantsLockedAt: true, enrollmentClosesAt: true, maxHomes: true },
      });
      if (!live || live.kind !== "optional_group" || live.status !== "collecting_interest" || live.participantsLockedAt ||
          (live.enrollmentClosesAt && live.enrollmentClosesAt <= new Date())) {
        throw new HoaWorkflowError("Sign-ups for this request have closed or locked.", 409);
      }
      const ladderBefore = request.priceCommitment ? await tx.priceLadderCommitment.findUnique({ where: { requestId }, select: { guaranteedPerHomeCents: true, acceptedAt: true } }) : null;
      if (ladderBefore && !ladderBefore.acceptedAt && input.response === "joined") throw new HoaWorkflowError("The provider must accept the price commitment before enrollment opens.", 409);
      const existing = await tx.hoaRequestParticipation.findFirst({
        where: { requestId, unitId: membership.unitId }, select: { id: true, response: true },
      });
      if (input.response === "joined" && existing?.response !== "joined" && live.maxHomes != null) {
        const joinedCount = await tx.hoaRequestParticipation.count({ where: { requestId, response: "joined" } });
        if (joinedCount >= live.maxHomes) throw new HoaWorkflowError("This service has reached its maximum number of homes.");
      }
      const data = { response: input.response, userId, ...(poolTemplate ? { poolTier } : {}) };
      const participation = existing
        ? await tx.hoaRequestParticipation.update({ where: { id: existing.id }, data })
        : await tx.hoaRequestParticipation.create({ data: { id: randomUUID(), requestId, unitId: membership.unitId, ...data } });
      const tierEvidence = request.priceCommitment ? await notifyPriceLadderUnlock(tx, requestId, ladderBefore?.guaranteedPerHomeCents ?? null) : undefined;
      // Database authority and tier guards recheck membership, locking and
      // wall-clock deadlines after any resident/authority lock waits.
      return { participation: input.response === "joined" && existing?.response !== "joined" ? participation : null, tierEvidence };
    });
    await captureTierUnlocks(joinedEvidence.tierEvidence);
    await captureJoinedProductEvent(userId, requestId, request.communityId, joinedEvidence.participation);
  } catch (error) {
    const conflict = preparedWorkflowConflict(error);
    if (conflict) throw conflict;
    if (["P2025", "P2002"].includes((error as { code?: string }).code ?? "")) {
      throw new HoaWorkflowError("This home's participation changed. Refresh before trying again.", 409);
    }
    throw error;
  }
}

/* ── Provider: coverage areas ────────────────────────────────────────────── */

function serializeArea(row: {
  id: string;
  label: string;
  centerLatitude: number | null;
  centerLongitude: number | null;
  radiusMiles: number | null;
  postalCodes: string[];
  status: "active" | "removed";
}): ServiceAreaSummary {
  return {
    id: row.id,
    label: row.label,
    centerLatitude: row.centerLatitude,
    centerLongitude: row.centerLongitude,
    radiusMiles: row.radiusMiles,
    postalCodes: row.postalCodes,
    status: row.status,
  };
}

const MAX_SERVICE_AREAS = 10;

export async function upsertServiceArea(
  providerUserId: string,
  input: ServiceAreaInput,
  areaId?: string,
): Promise<ServiceAreaSummary> {
  await requireProvider(providerUserId, { allowPending: true });

  if (!areaId) {
    const count = await db.providerServiceArea.count({
      where: { providerUserId, status: "active" },
    });
    if (count >= MAX_SERVICE_AREAS) {
      throw new HoaWorkflowError(`Keep at most ${MAX_SERVICE_AREAS} active service areas.`);
    }
  } else {
    const existing = await db.providerServiceArea.findFirst({
      where: { id: areaId, providerUserId },
      select: { id: true },
    });
    if (!existing) throw new HoaWorkflowError("That service area does not exist.", 404);
  }

  const id = areaId ?? randomUUID();
  const data = {
    label: input.label,
    centerLatitude: input.centerLatitude ?? null,
    centerLongitude: input.centerLongitude ?? null,
    radiusMiles: input.radiusMiles ?? null,
    postalCodes: input.postalCodes.map((code) => code.toUpperCase()),
    status: "active" as const,
  };

  const [area] = await db.$transaction([
    db.providerServiceArea.upsert({
      where: { id },
      create: { id, providerUserId, ...data },
      update: data,
    }),
    db.adminAuditLog.create({
      data: buildAuditEntry({
        actorUserId: providerUserId,
        action: "provider_service_area_changed",
        targetType: "provider_service_area",
        targetId: id,
        providerUserId,
        metadata: { status: "active" },
      }),
    }),
  ]);
  return serializeArea(area);
}

export async function removeServiceArea(providerUserId: string, areaId: string): Promise<void> {
  const area = await db.providerServiceArea.findFirst({
    where: { id: areaId, providerUserId, status: "active" },
    select: { id: true },
  });
  if (!area) throw new HoaWorkflowError("That service area does not exist.", 404);
  await db.$transaction([
    db.providerServiceArea.update({ where: { id: areaId }, data: { status: "removed" } }),
    db.adminAuditLog.create({
      data: buildAuditEntry({
        actorUserId: providerUserId,
        action: "provider_service_area_changed",
        targetType: "provider_service_area",
        targetId: areaId,
        providerUserId,
        metadata: { status: "removed" },
      }),
    }),
  ]);
}

/* ── Provider eligibility and discovery ──────────────────────────────────── */

type ProviderGate = {
  userId: string;
  trades: string[];
  eligible: boolean;
  ineligibleReason: string | null;
};

/**
 * A provider may act in the marketplace only while their account is active
 * and both credentials are admin-verified. Browser state has no say.
 */
async function requireProvider(
  userId: string,
  options?: { allowPending?: boolean; existingWork?: boolean },
): Promise<ProviderGate> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, providerProfile: { include: { licenseDocument: true, insuranceDocument: true } } },
  });
  if (!user || user.role !== "provider" || !user.providerProfile) {
    throw new HoaWorkflowError("Only provider accounts can do this.", 403);
  }
  const profile = user.providerProfile;
  const gate: ProviderGate = {
    userId,
    trades: normalizeServiceTrades(profile.trades),
    eligible: true,
    ineligibleReason: null,
  };
  if (profile.accountStatus === "suspended") {
    gate.eligible = false;
    gate.ineligibleReason = "Your provider account is suspended.";
  } else if (profile.accountStatus !== "active") {
    gate.eligible = false;
    gate.ineligibleReason = "Your provider account is awaiting Bundleen activation.";
  } else if (!options?.existingWork && !providerVerificationState(profile).verified) {
    gate.eligible = false;
    gate.ineligibleReason =
      "Bidding opens once Bundleen approves current, unexpired license and insurance documents.";
  }
  if (!gate.eligible && !options?.allowPending) {
    throw new HoaWorkflowError(gate.ineligibleReason ?? "Provider account is not eligible.", 403);
  }
  return gate;
}

/**
 * The location a provider is matched against, for either community type.
 *
 * For an HOA this is the verified profile address. For a neighbourhood it is
 * the community's admin-owned approximate centre — never a participant's
 * coordinates, and never precise enough to identify a home. Both are
 * server-derived; nothing here can be supplied by a client.
 */
type HoaLocation = {
  latitude: number | null;
  longitude: number | null;
  postalCode: string | null;
  locality: string | null;
  region: string | null;
};

/**
 * Whether one provider area covers one HOA location.
 *
 * Delegates the geometry to {@link circleCoversLocation} so the matcher, the
 * profile editor, and the onboarding preview cannot disagree about where a
 * circle ends. That function distinguishes "outside" from "cannot tell"; for
 * eligibility, unknown is not coverage — a request with no verified
 * coordinates is never treated as being at distance zero.
 */
export function areaCoversLocation(
  area: {
    centerLatitude: number | null;
    centerLongitude: number | null;
    radiusMiles: number | null;
    postalCodes: string[];
  },
  location: HoaLocation,
): boolean {
  return (
    circleCoversLocation(area, {
      latitude: location.latitude,
      longitude: location.longitude,
      postalCode: location.postalCode,
    }).covered === true
  );
}

/** All checks the spec requires before a provider may even see a request. */
function providerCanSeeRequest(input: {
  gate: ProviderGate;
  areas: Array<{
    centerLatitude: number | null;
    centerLongitude: number | null;
    radiusMiles: number | null;
    postalCodes: string[];
  }>;
  /** requestTradeCategories(request): its category plus any trades its standard service adds. */
  categories: readonly string[];
  location: HoaLocation;
  biddingClosesAt: Date | null;
  now: Date;
}): boolean {
  if (!input.gate.eligible) return false;
  if (!input.categories.some((category) => input.gate.trades.includes(category as never))) return false;
  if (input.biddingClosesAt && input.biddingClosesAt <= input.now) return false;
  return input.areas.some((area) => areaCoversLocation(area, input.location));
}

/**
 * The server-approved match location for one community, of either type.
 *
 * HOA → the verified profile address, and only when the address has actually
 * been verified: an HOA whose geocoding is pending or needs correction has no
 * routeable location, and a provider must not be matched to it.
 *
 * Neighbourhood → the admin-owned community centre. This is the "approximate
 * point" providers are allowed to see. It is not derived from participants, so
 * no amount of feed reading reveals where anybody lives.
 */
async function communityMatchLocation(communityId: string): Promise<HoaLocation> {
  const community = await db.community.findUnique({
    where: { id: communityId },
    select: {
      type: true,
      name: true,
      centerLatitude: true,
      centerLongitude: true,
      hoaProfile: {
        select: {
          latitude: true,
          longitude: true,
          postalCode: true,
          locality: true,
          region: true,
          addressVerificationStatus: true,
        },
      },
    },
  });
  if (!community) {
    return { latitude: null, longitude: null, postalCode: null, locality: null, region: null };
  }

  if (community.type === "hoa") {
    const profile = community.hoaProfile;
    const verified = profile?.addressVerificationStatus === "verified";
    return {
      latitude: verified ? (profile?.latitude ?? null) : null,
      longitude: verified ? (profile?.longitude ?? null) : null,
      postalCode: profile?.postalCode ?? null,
      locality: profile?.locality ?? null,
      region: profile?.region ?? null,
    };
  }

  return {
    latitude: community.centerLatitude,
    longitude: community.centerLongitude,
    // A neighbourhood has no postal address of its own; postal-code-only
    // coverage therefore never matches one, which is the correct answer rather
    // than a gap: the circle geometry is what defines a neighbourhood.
    postalCode: null,
    locality: community.name,
    region: null,
  };
}

/** @deprecated Superseded by {@link communityMatchLocation}. Kept for clarity. */
async function hoaLocation(communityId: string): Promise<HoaLocation> {
  return communityMatchLocation(communityId);
}

/**
 * Rounded miles from the nearest covering area to the community's point.
 *
 * A tenth of a mile is precise enough for a provider to judge a job and far
 * too coarse to locate a home — and it is measured from the community centre,
 * never from a participant.
 */
function approximateDistanceMi(
  areas: ReadonlyArray<{ centerLatitude: number | null; centerLongitude: number | null }>,
  location: HoaLocation,
): number | null {
  if (location.latitude == null || location.longitude == null) return null;
  const distances = areas
    .filter((area) => area.centerLatitude != null && area.centerLongitude != null)
    .map((area) =>
      distanceMiles(
        { latitude: area.centerLatitude as number, longitude: area.centerLongitude as number },
        { latitude: location.latitude as number, longitude: location.longitude as number },
      ),
    );
  return distances.length > 0 ? roundDistanceMiles(Math.min(...distances)) : null;
}

/** Resolves the same provider eligibility rules used by the marketplace feed. */
/** Exported for tests: which providers are told about a newly open request. */
export async function eligibleProviderIntentsForRequest(input: {
  requestId: string;
  communityId: string;
  communityName: string;
  title: string;
  category: string;
  serviceTemplateKey?: string | null;
  serviceTemplateSnapshot?: unknown;
  biddingClosesAt: Date | null;
}): Promise<NotificationIntent[]> {
  const categories = requestTradeCategories(input);
  const [location, providers, approvals] = await Promise.all([
    hoaLocation(input.communityId),
    db.providerProfile.findMany({
      where: {
        accountStatus: "active",
        user: { role: "provider", isVerified: true },
        licenseVerifiedAt: { not: null },
        insuranceVerifiedAt: { not: null },
      },
      select: {
        ...providerVerificationSelect,
        trades: true,
        notifyNewJobs: true,
        user: {
          select: {
            id: true,
            email: true,
            providerServiceAreas: {
              where: { status: "active" },
              select: {
                centerLatitude: true,
                centerLongitude: true,
                radiusMiles: true,
                postalCodes: true,
              },
            },
          },
        },
      },
    }),
    db.providerCommunityApproval.findMany({ where: { communityId: input.communityId }, select: { providerUserId: true } }),
  ]);
  const now = new Date();
  const approved = new Set(approvals.map(row => row.providerUserId));

  return providers
    .filter((profile) => providerVerificationState(profile, now).verified)
    .filter((profile) =>
      (approved.has(profile.user.id) && categories.some((category) => normalizeServiceTrades(profile.trades).includes(category))) || providerCanSeeRequest({
        gate: {
          userId: profile.user.id,
          trades: normalizeServiceTrades(profile.trades),
          eligible: true,
          ineligibleReason: null,
        },
        areas: profile.user.providerServiceAreas,
        categories,
        location,
        biddingClosesAt: input.biddingClosesAt,
        now,
      }),
    )
    .map((profile) => ({
      userId: profile.user.id,
      email: profile.notifyNewJobs ? profile.user.email : null,
      kind: "request" as const,
      title: `New ${serviceCategoryLabel(input.category)} request near your service area`,
      body: `${input.communityName} opened “${input.title}” for provider bids.`,
      linkPath: "/app/provider/hoa",
      dedupeKey: `provider-bid-invite:${input.requestId}:${profile.user.id}`,
      vendorOutreach: true,
    }));
}

/**
 * The one provider marketplace contract.
 *
 * Returns every open opportunity this provider is eligible for, in *both*
 * community types, plus their own bids, agreements, and day plans. There is no
 * second feed and no separate neighbourhood endpoint: a provider bids on work,
 * and where the work came from is a property of the item, not of the API.
 *
 * Eligibility is computed here, server-side, from the provider's account
 * status, verified credentials, trades, and active service areas against the
 * community's server-approved location. Nothing in the request influences it.
 */
export async function getProviderHoaWorkspace(userId: string): Promise<ProviderHoaWorkspace> {
  const gate = await requireProvider(userId, { allowPending: true });
  const now = new Date();

  const [areas, openRequests, myBids, agreements, approvals] = await Promise.all([
    db.providerServiceArea.findMany({
      where: { providerUserId: userId, status: "active" },
      orderBy: { createdAt: "asc" },
    }),
    db.hoaServiceRequest.findMany({
      where: {
        status: "open_for_bids",
        // Both community types, filtered per-item below by real coverage.
        community: { status: "active" },
        OR: [{ biddingClosesAt: null }, { biddingClosesAt: { gt: now } }],
      },
      orderBy: { biddingClosesAt: "asc" },
      take: 200,
      include: {
        community: {
          select: {
            name: true,
            type: true,
            centerLatitude: true,
            centerLongitude: true,
            hoaProfile: {
              select: {
                latitude: true,
                longitude: true,
                postalCode: true,
                locality: true,
                region: true,
                addressVerificationStatus: true,
              },
            },
          },
        },
        participations: { where: { response: "joined" }, select: { id: true, poolTier: true } },
        bids: { where: { providerUserId: userId }, include: bidInclude },
      },
    }),
    db.serviceBid.findMany({
      where: { providerUserId: userId },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: bidInclude,
    }),
    db.serviceAgreement.findMany({
      where: { providerUserId: userId },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: agreementInclude,
    }),
    db.providerCommunityApproval.findMany({ where: { providerUserId: userId }, select: { communityId: true } }),
  ]);
  const approvedCommunities = new Set(approvals.map(row => row.communityId));

  const feed: ProviderFeedItem[] = [];
  const reviewStats = await bidReviewStats([...myBids, ...openRequests.flatMap((request) => request.bids)]);
  for (const request of openRequests) {
    const isNeighborhood = request.community.type === "neighborhood";
    const profile = request.community.hoaProfile;
    const hoaVerified = profile?.addressVerificationStatus === "verified";
    const location: HoaLocation = isNeighborhood
      ? {
          latitude: request.community.centerLatitude,
          longitude: request.community.centerLongitude,
          postalCode: null,
          locality: request.community.name,
          region: null,
        }
      : {
          latitude: hoaVerified ? (profile?.latitude ?? null) : null,
          longitude: hoaVerified ? (profile?.longitude ?? null) : null,
          postalCode: profile?.postalCode ?? null,
          locality: profile?.locality ?? null,
          region: profile?.region ?? null,
        };
    if (
      !(gate.eligible && approvedCommunities.has(request.communityId) && requestTradeCategories(request).some((category) => gate.trades.includes(category))) && !providerCanSeeRequest({
        gate,
        areas,
        categories: requestTradeCategories(request),
        location,
        biddingClosesAt: request.biddingClosesAt,
        now,
      })
    ) {
      continue;
    }
    // Before award a provider gets the community-level location, the locked
    // home count, the permitted budget, and an approximate distance — enough
    // to price the job. No participant, unit, address, or competing amount.
    feed.push({
      requestId: request.id,
      context: isNeighborhood ? "neighborhood" : "hoa",
      communityName: request.community.name,
      locality: location.locality,
      region: location.region,
      title: request.title,
      category: normalizeServiceCategory(request.category) ?? request.category,
      kind: request.kind,
      description: request.description,
      recurrenceLabel: request.recurrenceLabel,
      totalOccurrences: request.totalOccurrences,
      requiresAfterPhoto: request.requiresAfterPhoto,
      homeCount: request.participations.length,
      poolTemplate: parsePoolTemplate(request.poolTemplate),
      tierCounts: poolTierCounts(request.participations),
      serviceTemplate: request.serviceTemplateKey ? snapshotDisplay(request.serviceTemplateSnapshot) : null,
      approximateDistanceMi: approximateDistanceMi(areas, location),
      budgetMinCents: request.budgetMinCents,
      budgetMaxCents: request.budgetMaxCents,
      startDate: request.startDate?.toISOString() ?? null,
      biddingClosesAt: request.biddingClosesAt?.toISOString() ?? null,
      myBid: request.bids[0] ? serializeBid(request.bids[0], reviewStats.get(request.bids[0].providerUserId)) : null,
    });
  }

  const occurrencesByAgreement: Record<string, OccurrenceSummary[]> = {};
  if (agreements.length > 0) {
    const occurrences = await db.serviceOccurrence.findMany({
      where: { agreementId: { in: agreements.map((agreement) => agreement.id) } },
      orderBy: { sequence: "asc" },
      include: { visits: { where: { OR: [{ recurringSubscriptionId: null }, { status: { not: "cancelled" } }] }, include: visitInclude } },
    });
    const plans = await visitPlans(occurrences.map((occurrence) => occurrence.recurringPlanId));
    const serviceKeys = new Map(agreements.map((agreement) => [agreement.id, agreement.request.serviceTemplateKey]));
    const templateAgreements = new Set(agreements.filter((agreement) => agreement.request.serviceTemplateKey).map((agreement) => agreement.id));
    const enrollments = templateAgreements.size ? await db.serviceTemplateEnrollment.findMany({
      where: { agreementId: { in: [...templateAgreements] }, status: "active" },
      select: { agreementId: true, unitId: true },
    }) : [];
    const enrolledHomes = new Set(enrollments.map((entry) => `${entry.agreementId}:${entry.unitId}`));
    // Access notes only while the service is active (#142) and its provider is covered.
    const activeAgreementIds = new Set<string>();
    for (const agreement of agreements) {
      if (agreement.status === "active" && !(await agreementLapse(db, agreement.id))) activeAgreementIds.add(agreement.id);
    }
    for (const occurrence of occurrences) {
      // These are the provider's *own* agreements, so they won the work and
      // need exact stops to perform it.
      (occurrencesByAgreement[occurrence.agreementId] ??= []).push(
        { ...serializeOccurrence(occurrence, true, {
          includeAccessNotes: activeAgreementIds.has(occurrence.agreementId),
          accessNotesService: serviceKeys.get(occurrence.agreementId),
          canReadVisitNotes: (visit) => visit.status !== "cancelled" && (!templateAgreements.has(occurrence.agreementId) || Boolean(visit.unitId && enrolledHomes.has(`${occurrence.agreementId}:${visit.unitId}`))),
        }), ...movableDay(occurrence, plans) },
      );
    }
  }

  return {
    eligible: gate.eligible,
    ineligibleReason: gate.ineligibleReason,
    serviceAreas: areas.map(serializeArea),
    categories: gate.trades,
    feed,
    bids: myBids.map((bid) => serializeBid(bid, reviewStats.get(bid.providerUserId))),
    agreements: agreements.map(serializeAgreement),
    occurrencesByAgreement,
  };
}

/* ── Bids ────────────────────────────────────────────────────────────────── */

type BidRecipient = { userId: string; email: string | null; linkPath: string };

/**
 * Who is told that a bid arrived.
 *
 * HOA → the scoped manager. Neighbourhood → the assigned neighbourhood
 * manager, and the joined participants, because transparent comparison is the
 * product: residents choose together even though only the manager awards.
 * Competing providers are never on this list.
 */
async function bidNotificationRecipients(input: {
  communityId: string;
  communityType: "hoa" | "neighborhood";
  requestId: string;
}): Promise<BidRecipient[]> {
  if (input.communityType === "hoa") {
    const manager = await db.communityStaffAssignment.findFirst({
      where: { communityId: input.communityId, role: "hoa_manager", status: "active" },
      select: { user: { select: { id: true, email: true } } },
    });
    return manager
      ? [{ userId: manager.user.id, email: manager.user.email, linkPath: "/app/hoa/dashboard" }]
      : [];
  }

  const [manager, participants] = await Promise.all([
    findNeighborhoodManager(input.communityId),
    db.hoaRequestParticipation.findMany({
      where: { requestId: input.requestId, response: "joined", userId: { not: null } },
      select: { user: { select: { id: true, email: true } } },
    }),
  ]);

  const byId = new Map<string, BidRecipient>();
  if (manager) {
    byId.set(manager.userId, {
      userId: manager.userId,
      email: manager.email,
      linkPath: "/app/homeowner/neighbourhood",
    });
  }
  for (const participant of participants) {
    if (!participant.user || byId.has(participant.user.id)) continue;
    byId.set(participant.user.id, {
      userId: participant.user.id,
      email: participant.user.email,
      linkPath: "/app/homeowner/neighbourhood",
    });
  }
  return [...byId.values()];
}

export async function submitBid(
  providerUserId: string,
  requestId: string,
  input: BidSubmitInput,
): Promise<BidSummary> {
  return submitBidCore(providerUserId, requestId, input);
}

/** Called only after the invitation service proves the exact verified-email claim. */
export async function submitInvitedBid(providerUserId: string, requestId: string, invitationId: string, input: BidSubmitInput): Promise<BidSummary> {
  await requireInvitedBidGrant(providerUserId, requestId, invitationId);
  return submitBidCore(providerUserId, requestId, input, invitationId);
}

async function submitBidCore(providerUserId: string, requestId: string, input: BidSubmitInput, invitationId?: string): Promise<BidSummary> {
  const gate = invitationId ? await requireInvitedBidGrant(providerUserId, requestId, invitationId) : await requireProvider(providerUserId);
  const now = new Date();

  if (!["total", "rate_card"].includes(input.pricingBasis) || input.perHomeCents != null) {
    throw new HoaWorkflowError("Quote the total price for the whole job. Per-home and per-visit amounts are calculated for comparison.", 400);
  }

  const request = await db.hoaServiceRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      communityId: true,
      title: true,
      category: true,
      status: true,
      biddingClosesAt: true,
      poolTemplate: true,
      serviceTemplateKey: true,
      serviceTemplateSnapshot: true,
      serviceTemplateHash: true,
      participantsLockedAt: true,
      community: { select: { type: true, status: true, name: true } },
      participations: { where: { response: "joined" }, select: { id: true, poolTier: true } },
    },
  });
  if (!request || request.community.status !== "active") {
    throw new HoaWorkflowError("That request does not exist.", 404);
  }
  if (request.status !== "open_for_bids") {
    throw new HoaWorkflowError("Bidding is not open on this request.");
  }
  if (request.biddingClosesAt && request.biddingClosesAt <= now) {
    throw new HoaWorkflowError("Bidding has closed on this request.");
  }
  const poolTemplate = parsePoolTemplate(request.poolTemplate);
  const poolQuote = parsePoolQuote(input.poolQuote);
  // #122: a service-template request takes rate cards only, priced against its frozen template.
  const serviceTemplate = requestTemplate(request);
  if (Boolean(serviceTemplate) !== (input.pricingBasis === "rate_card")) {
    throw new HoaWorkflowError(serviceTemplate
      ? "Enter your price for each group size for this service."
      : "Rate cards are only for service-template requests.", 400);
  }
  const rateCardTerms = serviceTemplate ? rateCardBidTerms(serviceTemplate, input.rateCard) : null;
  let amountCents: number;
  if (rateCardTerms) {
    if (input.poolQuote != null || input.amountCents !== undefined || !input.validUntil) {
      throw new HoaWorkflowError("Enter your rate card and when these prices expire.", 400);
    }
    amountCents = rateCardTerms.amountCents;
  } else if (poolTemplate) {
    if (!poolQuote || !input.validUntil || !request.participantsLockedAt ||
        request.participations.some((home) => !isPoolTier(home.poolTier) || !poolTemplate.tiers.includes(home.poolTier))) {
      throw new HoaWorkflowError("Complete the structured pool quote and validity date against a locked set of pool sizes.", 400);
    }
    try { amountCents = calculatePoolTotal(poolTemplate, poolQuote, poolTierCounts(request.participations)); }
    catch (error) { throw new HoaWorkflowError(error instanceof Error ? error.message : "The pool quote is invalid.", 400); }
  } else {
    if (input.poolQuote != null || typeof input.amountCents !== "number" || !Number.isSafeInteger(input.amountCents) ||
        input.amountCents < 0 || input.amountCents > MAX_BID_AMOUNT_CENTS) {
      throw new HoaWorkflowError("Quote the total price for the whole job. Pool tier rates require a pool-template request.", 400);
    }
    amountCents = input.amountCents;
  }
  if (!requestTradeCategories(request).some((category) => gate.trades.includes(category))) {
    throw new HoaWorkflowError("Your account does not offer this service category.", 403);
  }
  const [areas, location] = await Promise.all([
    db.providerServiceArea.findMany({
      where: { providerUserId, status: "active" },
      select: {
        centerLatitude: true,
        centerLongitude: true,
        radiusMiles: true,
        postalCodes: true,
      },
    }),
    communityMatchLocation(request.communityId),
  ]);
  const approvedVendor = invitationId ? null : await db.providerCommunityApproval.findUnique({ where: { communityId_providerUserId: { communityId: request.communityId, providerUserId } } });
  if (!invitationId && !approvedVendor && !areas.some((area) => areaCoversLocation(area, location))) {
    throw new HoaWorkflowError(
      request.community.type === "hoa"
        ? "This HOA is outside your service area."
        : "This neighborhood is outside your service area.",
      403,
    );
  }
  if (input.validUntil && new Date(input.validUntil) <= now) {
    throw new HoaWorkflowError("The bid validity deadline is already in the past.", 400);
  }

  const existing = await db.serviceBid.findUnique({
    where: { requestId_providerUserId: { requestId, providerUserId } },
    select: { id: true, status: true, version: true, vendorInvitationId: true },
  });
  if (existing && !["submitted", "withdrawn", "draft"].includes(existing.status)) {
    throw new HoaWorkflowError("This bid has already been decided.");
  }
  if (existing && (((poolTemplate || serviceTemplate) && input.expectedBidVersion === undefined) ||
      (input.expectedBidVersion !== undefined && existing.version !== input.expectedBidVersion))) {
    throw new HoaWorkflowError("This quote changed since you opened it. Refresh before revising.", 409);
  }
  if (!existing && input.expectedBidVersion !== undefined) throw new HoaWorkflowError("This quote no longer exists. Refresh before submitting.", 409);
  if (existing && invitationId && existing.vendorInvitationId !== invitationId) throw new HoaWorkflowError("This request already has a proposal under a different submission path.", 409);

  const bidId = existing?.id ?? randomUUID();
  const data = {
    status: "submitted" as const,
    amountCents,
    pricingBasis: rateCardTerms ? "rate_card" as const : "total" as const,
    perHomeCents: rateCardTerms?.perHomeCents ?? null,
    proposedStartDate: poolQuote ? new Date(poolQuote.earliestStartDate) : input.proposedStartDate ? new Date(input.proposedStartDate) : null,
    ...(poolQuote ? { poolQuote } : {}),
    estimatedDurationLabel: input.estimatedDurationLabel,
    // Rate-card bids quote the template's own scope, so every provider prices the same work.
    scope: rateCardTerms?.scope ?? input.scope ?? "",
    exclusions: rateCardTerms?.exclusions ?? input.exclusions,
    cadenceLabel: rateCardTerms?.cadenceLabel ?? input.cadenceLabel,
    validUntil: input.validUntil ? new Date(input.validUntil) : null,
    submittedAt: now,
    withdrawnAt: null,
  };

  // Whoever runs this request's lifecycle is who needs to hear about the bid.
  // The commercial detail — amount, scope, exclusions — is deliberately absent
  // from the notification body: it reaches the manager through the authorized
  // comparison view, never through an email that could be forwarded onward.
  const recipients = await bidNotificationRecipients({
    communityId: request.communityId,
    communityType: request.community.type,
    requestId: request.id,
  });

  try {
    await db.$transaction([
      lockRequestForBid(request.id),
      existing
        ? db.serviceBid.update({
            where: {
              id: bidId,
              version: existing.version,
              status: existing.status,
              request: {
                status: "open_for_bids",
                community: { status: "active" },
                OR: [{ biddingClosesAt: null }, { biddingClosesAt: { gt: new Date() } }],
              },
            },
            data: { ...data, version: { increment: 1 } },
          })
        : db.serviceBid.create({
            data: { id: bidId, requestId, providerUserId, ...(invitationId ? { vendorInvitationId: invitationId } : {}), ...data },
          }),
      // The rate card for exactly this new bid version; the database checks it at commit.
      ...(rateCardTerms ? [db.serviceBidRateCard.create({
        data: {
          id: randomUUID(), bidId, bidVersion: (existing?.version ?? 0) + 1,
          serviceKey: serviceTemplate!.serviceKey, templateHash: request.serviceTemplateHash!, rateCard: rateCardTerms.rateCard,
        },
      })] : []),
      ...(invitationId ? [db.vendorRequestInvitation.update({ where: { id: invitationId, claimedProviderUserId: providerUserId }, data: { submittedAt: now } })] : []),
      ...(await buildPreferenceAwareNotificationOps(
        recipients.map((recipient) => ({
          userId: recipient.userId,
          email: recipient.email,
          kind: "bid" as const,
          title: `New bid on “${request.title}”`,
          body: `A provider ${existing ? "revised their" : "submitted a"} bid for ${request.community.name}.`,
          linkPath: recipient.linkPath,
          dedupeKey: `bid:${bidId}:v${(existing?.version ?? 0) + 1}:${recipient.userId}`,
        })),
      )),
    ]);
  } catch (error) {
    const conflict = preparedWorkflowConflict(error);
    if (conflict) throw conflict;
    if (["P2025", "P2002"].includes((error as { code?: string }).code ?? "")) {
      throw new HoaWorkflowError("This bid or bidding window changed. Refresh before submitting again.", 409);
    }
    throw error;
  }

  const row = await db.serviceBid.findUniqueOrThrow({
    where: { id: bidId },
    include: bidInclude,
  });
  return (await serializeBids([row]))[0];
}

export async function withdrawBid(providerUserId: string, requestId: string): Promise<void> {
  await requireProvider(providerUserId);
  const bid = await db.serviceBid.findUnique({
    where: { requestId_providerUserId: { requestId, providerUserId } },
    select: { id: true, status: true, version: true, request: { select: { status: true } } },
  });
  if (!bid) throw new HoaWorkflowError("You have no bid on this request.", 404);
  if (bid.status !== "submitted") throw new HoaWorkflowError("This bid cannot be withdrawn.");
  if (bid.request.status !== "open_for_bids") {
    throw new HoaWorkflowError("Bidding has closed; the bid can no longer be withdrawn.");
  }
  try {
    await db.$transaction([
      lockRequestForBid(requestId),
      db.serviceBid.update({
      where: {
        id: bid.id,
        version: bid.version,
        status: "submitted",
        request: {
          status: "open_for_bids",
          OR: [{ biddingClosesAt: null }, { biddingClosesAt: { gt: new Date() } }],
        },
      },
      data: { status: "withdrawn", withdrawnAt: new Date() },
      }),
    ]);
  } catch (error) {
    const conflict = preparedWorkflowConflict(error);
    if (conflict) throw conflict;
    if ((error as { code?: string }).code === "P2025") {
      throw new HoaWorkflowError("This bid or bidding window changed. Refresh before withdrawing again.", 409);
    }
    throw error;
  }
}

/**
 * Bids for one request, scoped by community type.
 *
 * HOA → the scoped manager, or any active resident of that HOA (transparency
 * is the existing product rule there).
 *
 * Neighbourhood → the manager, the requester, and residents who actually
 * joined. A neighbour who declined or never answered is not part of the group
 * buying decision and does not see the quotes; an outsider is refused without
 * learning whether the request exists.
 */
export async function listRequestBids(
  viewerUserId: string,
  requestId: string,
): Promise<BidSummary[]> {
  const request = await db.hoaServiceRequest.findUnique({
    where: { id: requestId },
    select: {
      id: true,
      communityId: true,
      createdByUserId: true,
      poolTemplate: true,
      awardedAt: true,
      community: { select: { type: true } },
    },
  });
  if (!request) throw new HoaWorkflowError("That request does not exist.", 404);

  let isManager = false;
  if (request.community.type === "hoa") {
    const [assignment, membership] = await Promise.all([
      db.communityStaffAssignment.findFirst({
        where: {
          userId: viewerUserId,
          communityId: request.communityId,
          role: { in: ["hoa_manager", "hoa_team"] },
          status: "active",
        },
        select: { id: true },
      }),
      db.communityMembership.findFirst({
        where: { userId: viewerUserId, communityId: request.communityId, status: "active" },
        select: { id: true },
      }),
    ]);
    if (!assignment && !membership) {
      throw new HoaWorkflowError("You do not have access to this request.", 403);
    }
    isManager = Boolean(assignment);
  } else {
    const [manager, participation] = await Promise.all([
      findNeighborhoodManager(request.communityId),
      db.hoaRequestParticipation.findFirst({
        where: { requestId, userId: viewerUserId, response: "joined" },
        select: { id: true },
      }),
    ]);
    const permitted =
      manager?.userId === viewerUserId ||
      participation !== null ||
      request.createdByUserId === viewerUserId;
    isManager = manager?.userId === viewerUserId;
    if (!permitted) {
      throw new HoaWorkflowError("You do not have access to this request.", 403);
    }
  }

  const rows = await db.serviceBid.findMany({
    where: { requestId, status: { in: ["submitted", "accepted", "rejected"] } },
    orderBy: { id: "asc" },
    include: bidInclude,
  });
  return (await serializeBids(rows)).map((row) => redactPoolBidIdentity(row, parsePoolTemplate(request.poolTemplate), Boolean(request.awardedAt), isManager)).sort(compareBidQuotes);
}

/* ── Award ───────────────────────────────────────────────────────────────── */

/** Award notifications for the neighbours who actually joined the request. */
async function participantAwardIntents(input: {
  requestId: string;
  excludeUserId: string;
  communityName: string;
  title: string;
  providerLabel: string;
  linkPath: string;
}): Promise<NotificationIntent[]> {
  const participants = await db.hoaRequestParticipation.findMany({
    where: {
      requestId: input.requestId,
      response: "joined",
      userId: { not: null },
      NOT: { userId: input.excludeUserId },
    },
    select: { user: { select: { id: true, email: true } } },
  });
  return participants
    .filter((participation) => participation.user !== null)
    .map((participation) => ({
      userId: participation.user!.id,
      email: participation.user!.email,
      kind: "award" as const,
      title: `${input.communityName}: provider selected`,
      body: `“${input.title}” was awarded to ${input.providerLabel}.`,
      linkPath: input.linkPath,
      dedupeKey: `award:${input.requestId}:${participation.user!.id}`,
    }));
}

function computeOccurrenceDates(input: {
  startDate: Date;
  intervalDays: number | null;
  count: number;
}): Date[] {
  const dates: Date[] = [];
  for (let sequence = 0; sequence < input.count; sequence += 1) {
    dates.push(
      new Date(
        input.startDate.getTime() + sequence * (input.intervalDays ?? 0) * 24 * 60 * 60 * 1_000,
      ),
    );
  }
  return dates;
}

/**
 * Raised when an award cannot proceed because participating homes have no
 * routeable address.
 *
 * A distinct error type because the answer is actionable rather than a plain
 * refusal: the manager is told how many homes and who they are, so the
 * addresses can be fixed and the award retried. Nothing is written first —
 * there is no partial award to unwind.
 */
export class MissingParticipantAddressError extends HoaWorkflowError {
  readonly missing: Array<{ userId: string; displayName: string }>;

  constructor(missing: Array<{ userId: string; displayName: string }>) {
    super(
      `${missing.length} participating ${missing.length === 1 ? "home has" : "homes have"} no verified address yet, so the provider could not be routed to ${missing.length === 1 ? "it" : "them"}. Ask ${missing.length === 1 ? "that neighbor" : "those neighbors"} to complete their profile address, then award again.`,
      409,
    );
    this.name = "MissingParticipantAddressError";
    this.missing = missing;
  }
}

/**
 * Atomically accepts exactly one bid.
 *
 * Rejects the rest, snapshots the accepted terms into an agreement, and
 * materializes every occurrence and one valid visit per locked participating
 * home — an HOA unit stop, or a neighbourhood homeowner stop with its address
 * and coordinates frozen at this moment.
 *
 * A repeated click or a concurrent attempt resolves to the same single award
 * through the agreement/accepted-bid unique indexes: the second writer loses
 * the race, catches `P2002`, and returns the agreement the first one created.
 *
 * The occurrence generator already understands cadence and count, so a future
 * recurring neighbourhood service needs no schema change — only a request that
 * carries `recurrenceIntervalDays` and `totalOccurrences > 1`.
 */
export async function awardBid(
  userId: string,
  requestId: string,
  input: AwardInput,
): Promise<string> {
  const request = await db.hoaServiceRequest.findUnique({
    where: { id: requestId },
    include: {
      priceCommitment: true,
      community: { select: { id: true, name: true, type: true, hoaProfile: { select: { minimumInsuranceCoverageCents: true, requiresAdditionalInsured: true, region: true } } } },
      participations: {
        where: { response: "joined" },
        select: { unitId: true, userId: true, poolTier: true },
      },
      agreement: { select: { id: true, bidId: true } },
    },
  });
  if (!request) throw new HoaWorkflowError("That service request does not exist.", 404);
  const authority = await requireCommunityManager(userId, request.communityId);
  const isNeighborhood = request.community.type === "neighborhood";

  // The HOA does not choose a provider for residents (HOA agreement 3.3, #146):
  // Bundleen presents one it has checked, and each resident decides to join.
  if (request.serviceTemplateKey && !isNeighborhood && !(await isBundleenAdmin(userId))) {
    throw new HoaWorkflowError("Bundleen presents the provider for this service. Each resident then chooses whether to join.", 403);
  }

  // Idempotency: the same award request returns the same agreement.
  if (request.agreement) {
    if (request.agreement.bidId === input.bidId) return request.agreement.id;
    throw new HoaWorkflowError("A different bid has already been accepted for this request.");
  }
  const poolTemplate = parsePoolTemplate(request.poolTemplate);
  if (poolTemplate && input.expectedBidVersion === undefined) {
    throw new HoaWorkflowError("Review the current pool quote version before confirming this award.", 409);
  }
  // #122: template services are awarded on a rate card before any resident joins.
  const serviceTemplate = requestTemplate(request);
  if (serviceTemplate && input.expectedBidVersion === undefined) {
    throw new HoaWorkflowError("Review the current rate card version before confirming this award.", 409);
  }
  if (!["open_for_bids", "bidding_closed"].includes(request.status)) {
    throw new HoaWorkflowError("This request is not ready for an award.");
  }
  if (!request.participantsLockedAt) {
    throw new HoaWorkflowError("The participating homes must be locked before an award.", 409);
  }

  const bid = await db.serviceBid.findUnique({
    where: { id: input.bidId },
    include: bidInclude,
  });
  if (!bid || bid.requestId !== request.id) {
    throw new HoaWorkflowError("That bid does not belong to this request.", 404);
  }
  if (input.expectedBidVersion !== undefined && input.expectedBidVersion !== bid.version) {
    throw new HoaWorkflowError("This quote changed since you reviewed it. Refresh and review the current quote before confirming.", 409);
  }
  if (bid.status !== "submitted") {
    throw new HoaWorkflowError("Only a submitted bid can be accepted.");
  }
  const ladderCommitment = request.priceCommitment;
  const isLadderBid = ladderCommitment && bid.id === `ladder:${ladderCommitment.id}`;
  if (ladderCommitment && !isLadderBid) throw new HoaWorkflowError("Award the provider commitment residents enrolled against.", 409);
  if (serviceTemplate && bid.pricingBasis !== "rate_card") {
    throw new HoaWorkflowError("This service is awarded on a rate card. Ask the provider to re-submit their prices.", 409);
  }
  const awardedRateCard = serviceTemplate
    ? await db.serviceBidRateCard.findUnique({ where: { bidId_bidVersion: { bidId: bid.id, bidVersion: bid.version } } })
    : null;
  if (serviceTemplate && (!awardedRateCard || awardedRateCard.templateHash !== request.serviceTemplateHash)) {
    throw new HoaWorkflowError("This rate card no longer matches the service. Ask the provider to re-submit.", 409);
  }
  if (bid.pricingBasis !== "total" && !isLadderBid && !serviceTemplate) {
    throw new HoaWorkflowError(
      request.status === "open_for_bids"
        ? "This legacy quote uses unit pricing and cannot be awarded. Ask the provider for a whole-job total while bidding is open."
        : "This legacy quote uses unit pricing and cannot be awarded. Open a new request to collect a whole-job total.",
      409,
    );
  }
  const now = new Date();
  if (bid.validUntil && bid.validUntil <= now) {
    throw new HoaWorkflowError("That bid has expired. Ask the provider to re-submit.");
  }
  const provider = await db.user.findUnique({
    where: { id: bid.providerUserId },
    select: { id: true, email: true, providerProfile: { select: { accountStatus: true, ...providerVerificationSelect } } },
  });
  if (provider?.providerProfile?.accountStatus !== "active") {
    throw new HoaWorkflowError("That provider's account is no longer active.");
  }

  if (!providerVerificationState(provider.providerProfile, now).verified) {
    throw new HoaWorkflowError("That provider needs current, approved license and insurance documents before an award.", 409);
  }
  const policy = request.community.hoaProfile;
  if (!isNeighborhood && (!policy || !meetsInsurancePolicy(provider.providerProfile, policy))) {
    throw new HoaWorkflowError("That provider does not meet this HOA’s insurance coverage and additional-insured requirements.", 409);
  }
  if (serviceTemplate && !isNeighborhood && !salesTaxRule(policy?.region, serviceTemplate.serviceKey)) throw new HoaWorkflowError(NO_TAX_RULE, 409);
  if (serviceTemplate && !isNeighborhood) await assertPapersSigned(db, { providerUserId: bid.providerUserId, communityId: request.communityId });

  if (request.stripeTestEnrollmentRequired) requireStripeRecordMode(request);
  const verifiedPayoutAccountId = (requestPaymentsEnabled(request) || request.stripeTestEnrollmentRequired) &&
    request.community.type === "hoa" && request.kind === "optional_group"
    ? await requireStripeTestAwardPayouts(bid.providerUserId) : null;

  // Resolve the service targets *before* anything is written. A neighbourhood
  // participant with no verified address aborts the whole award here, with a
  // list the manager can act on, rather than producing an agreement whose
  // locked home count exceeds the homes that can actually be served.
  let targets: ServiceTarget[];
  if (serviceTemplate) {
    // Nobody has joined yet; residents join the awarded service (#122 part 2).
    targets = [];
  } else if (isNeighborhood) {
    const resolution = await homeownerTargets(request.participations);
    if (!resolution.ok) throw new MissingParticipantAddressError(resolution.missing);
    targets = resolution.targets;
  } else {
    targets = unitTargets(request.participations);
  }
  if (targets.length === 0 && !serviceTemplate) {
    throw new HoaWorkflowError("This request has no participating homes.");
  }

  let poolSnapshot: PoolAgreementSnapshot | null = null;
  if (poolTemplate) {
    const quote = parsePoolQuote(bid.poolQuote);
    if (!quote || request.participations.some((home) => !isPoolTier(home.poolTier) || !poolTemplate.tiers.includes(home.poolTier))) {
      throw new HoaWorkflowError("The current pool quote or locked pool sizes are incomplete.", 409);
    }
    const tierCounts = poolTierCounts(request.participations);
    let amount: number;
    try { amount = calculatePoolTotal(poolTemplate, quote, tierCounts); }
    catch { throw new HoaWorkflowError("The pool pricing no longer matches the locked homes.", 409); }
    if (amount !== bid.amountCents) throw new HoaWorkflowError("The pool quote total changed. Refresh before awarding.", 409);
    poolSnapshot = {
      version: 1, template: poolTemplate, quote, tierCounts, amountCents: amount,
      homes: request.participations.map((home) => {
        const tier = home.poolTier as import("@/lib/pool-bid-template").PoolTier;
        const monthlyCents = quote.monthlyCents[tier]!;
        return { unitId: home.unitId, userId: home.userId, tier, monthlyCents, termCents: monthlyCents * poolTemplate.serviceMonths };
      }),
    };
  }
  const startDate = poolTemplate || serviceTemplate
    ? new Date(Math.max(bid.proposedStartDate?.getTime() ?? 0, request.startDate?.getTime() ?? 0, now.getTime() + 86_400_000))
    : bid.proposedStartDate ?? request.startDate ?? new Date(now.getTime() + 7 * 24 * 60 * 60 * 1_000);
  // Template services schedule visits month by month once residents join, never up front.
  const occurrenceDates = serviceTemplate ? [] : poolTemplate ? computePoolOccurrenceDates(startDate, poolTemplate) : computeOccurrenceDates({
    startDate,
    intervalDays: request.recurrenceIntervalDays,
    count: request.totalOccurrences,
  });
  const endDate = serviceTemplate ? null : poolTemplate ? computePoolTermEnd(startDate, poolTemplate) : occurrenceDates[occurrenceDates.length - 1] ?? startDate;

  const agreementId = randomUUID();
  const occurrenceRows = occurrenceDates.map((serviceDate, index) => ({
    id: randomUUID(),
    agreementId,
    sequence: index + 1,
    serviceDate,
    updatedAt: now,
  }));
  // One valid visit per locked home per occurrence. `visitDataForTarget`
  // produces either `{ unitId }` or the homeowner id plus the frozen address —
  // exactly one target, which is what the database CHECK requires.
  const snapshotBilling = request.community.type === "hoa" &&
    request.kind === "optional_group" && (bid.pricingBasis === "total" || Boolean(isLadderBid));
  if (snapshotBilling && isLadderBid && (!ladderCommitment.acceptedAt ||
      bid.pricingBasis !== "per_home" || bid.providerUserId !== ladderCommitment.providerUserId ||
      bid.currency !== "usd" || bid.perHomeCents !== ladderCommitment.guaranteedPerHomeCents ||
      bid.amountCents !== ladderCommitment.guaranteedPerHomeCents * targets.length)) {
    throw new HoaWorkflowError("The committed price no longer matches the locked homes. Refresh before awarding.", 409);
  }
  const billingIndexByUnit = new Map(
    targets.flatMap((target) => target.kind === "unit" ? [target.unitId] : [])
      .sort()
      .map((unitId, index) => [unitId, index] as const),
  );
  const poolTermByUnit = new Map(poolSnapshot?.homes.map((home) => [home.unitId, home.termCents]));
  const visitRows = occurrenceRows.flatMap((occurrence, roundIndex) =>
    targets.map((target) => {
      let allocatedVisitCents: number | null = null;
      if (snapshotBilling && target.kind === "unit") {
        const poolTerm = poolTermByUnit.get(target.unitId);
        if (poolSnapshot && poolTerm === undefined) {
          throw new HoaWorkflowError("The pool quote does not cover every locked home.", 409);
        }
        allocatedVisitCents = poolTerm === undefined
          ? allocateVisitCents(bid.amountCents, targets.length, occurrenceRows.length, billingIndexByUnit.get(target.unitId)!, roundIndex)
          : allocateVisitCents(poolTerm, 1, occurrenceRows.length, 0, roundIndex);
      }
      return {
        id: randomUUID(),
        occurrenceId: occurrence.id,
        requiresAfterPhoto: request.requiresAfterPhoto,
        updatedAt: now,
        ...visitDataForTarget(target),
        allocatedVisitCents,
        billingPayerUserId: snapshotBilling && target.kind === "unit" ? target.userId : null,
      };
    }),
  );

  const losingBids = await db.serviceBid.findMany({
    where: { requestId: request.id, status: "submitted", id: { not: bid.id } },
    select: { id: true, provider: { select: { id: true, email: true } } },
  });
  const awardLinkPath = isNeighborhood
    ? "/app/homeowner/neighbourhood"
    : "/app/homeowner/community";
  // HOA: every active resident hears, because the service is community-wide.
  // Neighbourhood: only the people who joined — a neighbour who declined has
  // no interest in the outcome and no right to the commercial detail.
  const residentIntents = isNeighborhood
    ? await participantAwardIntents({
        requestId: request.id,
        excludeUserId: userId,
        communityName: request.community.name,
        title: request.title,
        providerLabel: bid.provider.providerProfile?.companyName ?? bid.provider.fullName,
        linkPath: awardLinkPath,
      })
    : await activeResidentIntents(request.communityId, userId, (user) => ({
        userId: user.id,
        email: user.email,
        kind: "award",
        ...(serviceTemplate ? {
          title: `${request.community.name}: you can join ${serviceTemplate.displayName}`,
          body: `${bid.provider.providerProfile?.companyName ?? bid.provider.fullName} offers ${serviceTemplate.displayName} to your community. Read the prices and the contract, then choose if you want to join. If you don’t join, nothing changes for your home.`,
        } : {
          title: `${request.community.name}: provider selected`,
          body: `“${request.title}” was awarded to ${bid.provider.providerProfile?.companyName ?? bid.provider.fullName}.`,
        }),
        linkPath: awardLinkPath,
        dedupeKey: `award:${request.id}:${user.id}`,
      }));

  try {
    await assertBoardAwardReady(userId, request.id, bid.id, bid.version);
    await db.$transaction([
      // Claim the complete bid/audience snapshot before touching any child.
      db.hoaServiceRequest.update({
        where: {
          id: request.id, status: request.status, updatedAt: request.updatedAt,
          participantsLockedAt: { not: null }, agreement: { is: null },
        },
        data: {
          status: "awarded", awardedAt: now, updatedAt: nextRequestStamp(request.updatedAt, now),
          ...(request.status === "open_for_bids" ? {
            biddingClosesAt: request.biddingClosesAt && request.biddingClosesAt <= now ? request.biddingClosesAt : now,
          } : {}),
        },
      }),
      assertPreparedManager(userId, request.id, authority.via),
      // Held through all award writes; fail closed if suspension, webhook status
      // changes or account replacement occurred after the authoritative read.
      ...(verifiedPayoutAccountId ? [db.$executeRaw(Prisma.sql`SELECT "bundleen_assert_stripe_mode_award_payouts"(${bid.providerUserId}, ${verifiedPayoutAccountId}, ${stripeMode()})`)] : []),
      db.serviceBid.update({
        where: { id: bid.id, version: bid.version, status: "submitted" },
        data: { status: "accepted", decidedAt: now },
      }),
      db.serviceBid.updateMany({
        where: { requestId: request.id, status: "submitted", id: { not: bid.id } },
        data: { status: "rejected", decidedAt: now },
      }),
      db.serviceAgreement.create({
        data: {
          id: agreementId,
          requestId: request.id,
          bidId: bid.id,
          communityId: request.communityId,
          providerUserId: bid.providerUserId,
          awardedByUserId: userId,
          amountCents: bid.amountCents,
          currency: bid.currency,
          pricingBasis: bid.pricingBasis,
          perHomeCents: bid.perHomeCents,
          scope: bid.scope,
          exclusions: bid.exclusions,
          cadenceLabel: bid.cadenceLabel,
          lockedHomeCount: targets.length,
          ...(poolSnapshot ? { poolSnapshot } : {}),
          startDate,
          endDate,
        },
      }),
      // Freeze the awarded template and rate card; the database checks they match the bid version.
      ...(serviceTemplate && awardedRateCard ? [db.serviceAgreementRateCard.create({
        data: {
          agreementId, bidId: bid.id, bidVersion: bid.version, serviceKey: awardedRateCard.serviceKey,
          templateHash: awardedRateCard.templateHash, templateSnapshot: request.serviceTemplateSnapshot!, rateCard: awardedRateCard.rateCard!,
        },
      })] : []),
      db.$executeRaw`SELECT bundleen_finalize_board_award(${request.id},${bid.id},${userId})`,
      db.serviceOccurrence.createMany({ data: occurrenceRows }),
      db.serviceVisit.createMany({ data: visitRows }),
      db.adminAuditLog.create({
        data: buildAuditEntry({
          actorUserId: userId,
          action: "hoa_bid_awarded",
          targetType: "service_agreement",
          targetId: agreementId,
          communityId: request.communityId,
          providerUserId: bid.providerUserId,
          metadata: {
            amountCents: bid.amountCents,
            currency: bid.currency,
            lockedHomeCount: targets.length,
            occurrenceCount: occurrenceRows.length,
            context: request.community.type,
            via: authority.via,
          },
        }),
      }),
      ...(await buildPreferenceAwareNotificationOps([
        {
          userId: bid.providerUserId,
          email: provider.email,
          kind: "award",
          title: "Your bid was accepted",
          body: serviceTemplate
            ? `${request.community.name} chose your rate card for “${request.title}”. Visits are scheduled as residents join.`
            : `${request.community.name} accepted your bid for “${request.title}”. Plan your visits in the provider portal.`,
          linkPath: "/app/provider/schedule",
          dedupeKey: `award:${request.id}:${bid.providerUserId}`,
        },
        ...losingBids.map((losing) => ({
          userId: losing.provider.id,
          email: losing.provider.email,
          kind: "bid" as const,
          title: "Bid not selected",
          body: `${request.community.name} chose another provider for “${request.title}”.`,
          linkPath: "/app/provider/hoa",
          dedupeKey: `award-rejected:${request.id}:${losing.provider.id}`,
        })),
        ...residentIntents,
      ])),
    ]);
  } catch (error) {
    const conflict = preparedWorkflowConflict(error);
    if (conflict) throw conflict;
    const code = (error as { code?: string }).code;
    if (code === "P2002" || code === "P2025") {
      const existing = await db.serviceAgreement.findUnique({
        where: { requestId: request.id },
        select: { id: true, bidId: true },
      });
      if (existing?.bidId === input.bidId) return existing.id;
      if (code === "P2025" && !existing) {
        throw new HoaWorkflowError("This quote changed since you reviewed it. Refresh and review the current quote before confirming.", 409);
      }
      throw new HoaWorkflowError("A different bid has already been accepted for this request.");
    }
    throw error;
  }

  return agreementId;
}

/* ── Provider day plan ───────────────────────────────────────────────────── */

/** Shape shared by every place that needs a stop's label or its resident. */
type StopRow = {
  unitId: string | null;
  serviceLabel: string | null;
  serviceAddressLine1: string | null;
  unit: { label: string; memberships: Array<{ user: { id: string; email: string } }> } | null;
  homeowner: { id: string; email: string } | null;
};

/** What this stop is called: the unit label, or the snapshotted street line. */
function stopLabelOf(visit: StopRow): string {
  if (visit.unitId) return visit.unit?.label ?? "this home";
  return visit.serviceLabel ?? visit.serviceAddressLine1 ?? "this home";
}

/**
 * The one account that lives at this stop, if any.
 *
 * HOA → the unit's active resident, which may be absent for a vacant home.
 * Neighbourhood → the participating homeowner, who is always present because
 * they are the target.
 */
function residentOfVisit(visit: StopRow): { id: string; email: string } | null {
  if (visit.unitId) return visit.unit?.memberships[0]?.user ?? null;
  return visit.homeowner;
}

async function requireProviderOccurrence(providerUserId: string, occurrenceId: string) {
  const occurrence = await db.serviceOccurrence.findUnique({
    where: { id: occurrenceId },
    select: {
      id: true,
      status: true,
      serviceDate: true,
      sequence: true,
      schedulePublishedAt: true,
      agreement: {
        select: {
          id: true,
          providerUserId: true,
          communityId: true,
          status: true,
          requestId: true,
          community: { select: { name: true, type: true } },
          request: { select: { title: true, serviceTemplateKey: true } },
        },
      },
    },
  });
  // Only the awarded provider. A different provider passing a real occurrence
  // id gets the same "does not exist" as a stranger, and learns nothing about
  // whose work it is.
  if (!occurrence || occurrence.agreement.providerUserId !== providerUserId) {
    throw new HoaWorkflowError("That service day does not exist.", 404);
  }
  if (occurrence.agreement.status !== "active") {
    throw new HoaWorkflowError("This agreement is no longer active.");
  }
  return occurrence;
}

/**
 * Saves the provider's stop order and windows for one service day. Manual
 * ordering is authoritative; publishing notifies each home of its own window
 * only, and the manager of the whole plan.
 */
export async function saveDayPlan(
  providerUserId: string,
  occurrenceId: string,
  input: DayPlanInput,
): Promise<void> {
  await requireProvider(providerUserId, { existingWork: true });
  const occurrence = await requireProviderOccurrence(providerUserId, occurrenceId);
  if (occurrence.status === "completed" || occurrence.status === "cancelled") {
    throw new HoaWorkflowError("This service day is closed.");
  }
  await assertProviderMayWork(db, occurrence.agreement.id);

  const visits = await db.serviceVisit.findMany({
    where: { occurrenceId, OR: [{ recurringSubscriptionId: null }, { status: { not: "cancelled" } }] },
    select: {
      id: true,
      status: true,
      unitId: true,
      homeownerUserId: true,
      serviceLabel: true,
      serviceAddressLine1: true,
      windowStart: true,
      windowEnd: true,
      stopRank: true,
      unit: {
        select: {
          label: true,
          memberships: {
            where: { status: "active" },
            select: { user: { select: { id: true, email: true } } },
            take: 1,
          },
        },
      },
      homeowner: { select: { id: true, email: true } },
    },
  });
  const visitById = new Map(visits.map((visit) => [visit.id, visit]));
  for (const stop of input.stops) {
    const visit = visitById.get(stop.visitId);
    if (!visit) {
      throw new HoaWorkflowError("A stop in this plan does not belong to this service day.", 400);
    }
    if (["completed", "skipped", "cancelled"].includes(visit.status)) {
      throw new HoaWorkflowError(`Stop “${stopLabelOf(visit)}” is already resolved.`, 400);
    }
  }

  const now = new Date();
  const ops: Prisma.PrismaPromise<unknown>[] = input.stops.map((stop) =>
    db.serviceVisit.update({
      where: { id: stop.visitId },
      data: {
        stopRank: stop.stopRank,
        windowStart: stop.windowStart ?? null,
        windowEnd: stop.windowEnd ?? null,
        estimatedMinutes: stop.estimatedMinutes ?? null,
        ...(input.publish
          ? {
              status: "scheduled",
              scheduledDate: occurrence.serviceDate,
              statusChangedAt: now,
            }
          : {}),
      },
    }),
  );

  if (input.publish) {
    const isNeighborhood = occurrence.agreement.community.type === "neighborhood";
    const manager = isNeighborhood
      ? await findNeighborhoodManager(occurrence.agreement.communityId).then((found) =>
          found ? { user: { id: found.userId, email: found.email } } : null,
        )
      : await db.communityStaffAssignment.findFirst({
          where: {
            communityId: occurrence.agreement.communityId,
            role: "hoa_manager",
            status: "active",
          },
          select: { user: { select: { id: true, email: true } } },
        });
    const residentLinkPath = isNeighborhood
      ? "/app/homeowner/neighbourhood"
      : "/app/homeowner/community";
    const managerLinkPath = isNeighborhood
      ? "/app/homeowner/neighbourhood"
      : "/app/hoa/dashboard";
    const dayLabel = occurrence.serviceDate.toISOString().slice(0, 10);
    const scheduleWasAlreadyPublished = occurrence.schedulePublishedAt !== null;

    // Each home hears about its own stop and nothing else — never the day's
    // route, never another home's window.
    const residentIntents: NotificationIntent[] = [];
    for (const stop of input.stops) {
      const visit = visitById.get(stop.visitId);
      const resident = visit ? residentOfVisit(visit) : null;
      if (!visit || !resident) continue;
      const window =
        stop.windowStart && stop.windowEnd
          ? `between ${stop.windowStart} and ${stop.windowEnd}`
          : "during the day";
      residentIntents.push({
        userId: resident.id,
        email: resident.email,
        kind: "schedule",
        title: `${occurrence.agreement.community.name}: service schedule ${scheduleWasAlreadyPublished ? "updated" : "published"}`,
        body: `“${occurrence.agreement.request.title}” ${scheduleWasAlreadyPublished ? "is now scheduled" : "visits"} for ${stopLabelOf(visit)} on ${dayLabel} ${window}.`,
        linkPath: residentLinkPath,
        // A resend of the same plan is one event; a changed window is a new one.
        dedupeKey: `schedule:${visit.id}:${contentHash([
          dayLabel,
          stop.windowStart ?? "",
          stop.windowEnd ?? "",
          stop.stopRank,
        ])}`,
      });
    }

    ops.push(
      db.serviceOccurrence.update({
        where: { id: occurrenceId },
        data: { schedulePublishedAt: now },
      }),
      db.hoaServiceRequest.updateMany({
        where: { id: occurrence.agreement.requestId, status: "awarded" },
        data: { status: "scheduled" },
      }),
      db.adminAuditLog.create({
        data: buildAuditEntry({
          actorUserId: providerUserId,
          action: "hoa_schedule_published",
          targetType: "service_agreement",
          targetId: occurrence.agreement.id,
          communityId: occurrence.agreement.communityId,
          providerUserId,
          metadata: {
            sequence: occurrence.sequence,
            stopCount: input.stops.length,
            context: occurrence.agreement.community.type,
          },
        }),
      }),
      ...(await buildPreferenceAwareNotificationOps([
        ...residentIntents,
        ...(manager
          ? [
              {
                userId: manager.user.id,
                email: manager.user.email,
                kind: "schedule" as const,
                title: `Schedule ${scheduleWasAlreadyPublished ? "updated" : "published"} for “${occurrence.agreement.request.title}”`,
                body: `The provider ${scheduleWasAlreadyPublished ? "updated" : "planned"} ${input.stops.length} stops for ${dayLabel}.`,
                linkPath: managerLinkPath,
                dedupeKey: `schedule-manager:${occurrenceId}:${contentHash(
                  input.stops.map(
                    (stop) =>
                      `${stop.visitId}:${stop.stopRank}:${stop.windowStart ?? ""}:${stop.windowEnd ?? ""}`,
                  ),
                )}`,
              },
            ]
          : []),
      ])),
    );
  }

  await db.$transaction(ops);
}

/* ── Visit status ────────────────────────────────────────────────────────── */

const VISIT_TRANSITIONS: Record<string, string[]> = {
  scheduled: ["en_route", "in_progress", "completed", "skipped", "blocked"],
  en_route: ["in_progress", "completed", "skipped", "blocked"],
  in_progress: ["completed", "skipped", "blocked"],
};

export async function updateVisitStatus(
  providerUserId: string,
  visitId: string,
  input: VisitStatusInput,
): Promise<void> {
  await requireProvider(providerUserId, { existingWork: true });
  const visit = await db.serviceVisit.findUnique({
    where: { id: visitId },
    select: {
      id: true,
      status: true,
      updatedAt: true,
      requiresAfterPhoto: true,
      redoOfVisitId: true,
      recurringSubscriptionId: true,
      photos: { where: { purpose: "visit_after", status: "active" }, select: { id: true }, take: 1 },
      occurrenceId: true,
      unitId: true,
      serviceLabel: true,
      serviceAddressLine1: true,
      unit: {
        select: {
          label: true,
          memberships: {
            where: { status: "active" },
            select: { user: { select: { id: true, email: true } } },
            take: 1,
          },
        },
      },
      homeowner: { select: { id: true, email: true } },
      occurrence: {
        select: {
          id: true,
          status: true,
          agreement: {
            select: {
              id: true,
              providerUserId: true,
              communityId: true,
              status: true,
              requestId: true,
              community: { select: { name: true, type: true } },
              request: { select: { title: true, kind: true, serviceTemplateKey: true } },
            },
          },
        },
      },
    },
  });
  if (!visit || visit.occurrence.agreement.providerUserId !== providerUserId) {
    throw new HoaWorkflowError("That visit does not exist.", 404);
  }
  if (visit.occurrence.agreement.status !== "active" && !(visit.redoOfVisitId && visit.occurrence.agreement.status === "completed")) {
    throw new HoaWorkflowError("This agreement is no longer active.");
  }
  if (visit.status === input.status) return;
  const allowed = VISIT_TRANSITIONS[visit.status] ?? [];
  if (!allowed.includes(input.status)) {
    throw new HoaWorkflowError(
      visit.status === "unscheduled"
        ? "Publish the day plan before working this visit."
        : `A ${visit.status.replace("_", " ")} visit cannot move to ${input.status.replace("_", " ")}.`,
    );
  }
  // Work already under way can be finished, and a visit can always be called off.
  // Anything else starts work, which needs current coverage.
  const closesOnly = input.status === "skipped" || input.status === "blocked" || visit.status === "in_progress";
  if (!closesOnly) await assertProviderMayWork(db, visit.occurrence.agreement.id);
  if ((input.status === "skipped" || input.status === "blocked") && !input.completionNote) {
    throw new HoaWorkflowError("Explain why the visit was skipped or blocked.", 400);
  }
  if (input.status === "completed" && visit.requiresAfterPhoto && visit.photos.length === 0) {
    throw new HoaWorkflowError("Upload an after photo before completing this visit.", 409);
  }
  const poolVisit = needsPoolReadings(visit.occurrence.agreement.request.serviceTemplateKey);
  if (input.status === "completed" && poolVisit && !input.readings) {
    throw new HoaWorkflowError("Enter the chlorine and pH readings before completing this visit.", 400);
  }
  if (input.readings && !(input.status === "completed" && poolVisit)) {
    throw new HoaWorkflowError("Readings are only for a completed pool visit.", 400);
  }

  const now = new Date();
  const resident = residentOfVisit(visit);
  const stopLabel = stopLabelOf(visit);
  const residentLinkPath =
    visit.occurrence.agreement.community.type === "neighborhood"
      ? "/app/homeowner/neighbourhood"
      : "/app/homeowner/community";
  const terminal = ["completed", "skipped", "blocked"].includes(input.status);

  const chargeIntent = buildStripeTestChargeIntent({ visitId: visit.id, recurringSubscriptionId: visit.recurringSubscriptionId, redoOfVisitId: visit.redoOfVisitId, status: input.status,
    communityType: visit.occurrence.agreement.community.type, requestKind: visit.occurrence.agreement.request.kind }, stripeFeatureEnabled("PAYMENTS") ? "1" : "0");
  try {
    await db.$transaction([
    ...(chargeIntent ? [db.outboxEvent.createMany({ data: [chargeIntent], skipDuplicates: true })] : []),
    db.$executeRaw(Prisma.sql`SELECT bundleen_assert_visit_photo_provider(${providerUserId}, ${visit.id})`),
    db.serviceVisit.update({
      where: { id: visit.id, status: visit.status, updatedAt: visit.updatedAt,
        occurrence: { status: { notIn: ["completed", "cancelled"] }, agreement: { providerUserId, status: visit.redoOfVisitId ? { in: ["active", "completed"] } : "active" } } },
      data: {
        status: input.status,
        statusChangedAt: now,
        completionNote: input.completionNote ?? null,
        ...(input.status === "completed" ? { completedAt: now } : {}),
        ...(input.readings ? { chlorineTenthsPpm: toTenths(input.readings.chlorinePpm), phTenths: toTenths(input.readings.ph) } : {}),
      },
    }),
    db.serviceOccurrence.updateMany({
      where: { id: visit.occurrenceId, status: "planned" },
      data: { status: "in_progress" },
    }),
    db.hoaServiceRequest.updateMany({
      where: { id: visit.occurrence.agreement.requestId, status: { in: ["awarded", "scheduled"] } },
      data: { status: "in_progress" },
    }),
    ...(await buildPreferenceAwareNotificationOps(
      resident && (terminal || input.status === "en_route")
        ? [
            {
              userId: resident.id,
              email: resident.email,
              kind: "visit" as const,
              title:
                input.status === "completed"
                  ? `Service completed at ${stopLabel}`
                  : input.status === "en_route"
                    ? `Your provider is on the way`
                    : `Service ${input.status} at ${stopLabel}`,
              body:
                input.status === "completed"
                  ? `“${visit.occurrence.agreement.request.title}” is complete at ${stopLabel}. Open your visit to view the completion details and any before/after photos.`
                  : `“${visit.occurrence.agreement.request.title}” — ${stopLabel} is now ${input.status.replace("_", " ")}.`,
              linkPath: residentLinkPath,
              dedupeKey: `visit-status:${visit.id}:${input.status}`,
            },
          ]
        : [],
    )),
    ...(input.status === "completed" && resident ? [db.outboxEvent.createMany({
      data: [buildVisitReviewPromptData(visit.id, now, resident.id)], skipDuplicates: true,
    })] : []),
    ]);
  } catch (error) {
    const conflict = preparedWorkflowConflict(error);
    if (conflict) throw conflict;
    if ((error as { code?: string }).code === "P2025") throw new HoaWorkflowError("This visit changed before the status was saved. Refresh before trying again.", 409);
    throw error;
  }
}

/** Manager closes a service day once every visit is resolved. */
export async function closeOccurrence(userId: string, occurrenceId: string): Promise<void> {
  const occurrence = await db.serviceOccurrence.findUnique({
    where: { id: occurrenceId },
    select: {
      id: true,
      status: true,
      recurringPlanId: true,
      recurringLocalDate: true,
      movedToDate: true,
      agreement: { select: { id: true, communityId: true, requestId: true } },
      visits: { select: { status: true } },
    },
  });
  if (!occurrence) throw new HoaWorkflowError("That service day does not exist.", 404);
  await requireCommunityManager(userId, occurrence.agreement.communityId);
  // Idempotent: closing an already-closed day is a no-op, not an error, so a
  // double-click or a retried request settles on the same state.
  if (occurrence.status === "completed") return;
  if (occurrence.status === "cancelled") {
    throw new HoaWorkflowError("A cancelled service day stays cancelled.");
  }

  if (occurrence.recurringPlanId && occurrence.recurringLocalDate) {
    const recurringPlan = await db.recurringPlan.findUnique({ where: { id: occurrence.recurringPlanId }, select: { timezone: true } });
    const { zonedDateKey } = await import("@/lib/server/timezone");
    if (recurringPlan && (occurrence.movedToDate ?? occurrence.recurringLocalDate) > zonedDateKey(new Date(), recurringPlan.timezone)) throw new HoaWorkflowError("A future recurring service day cannot be closed.", 409);
  }
  const unresolved = occurrence.visits.filter(
    (visit) => !["completed", "skipped", "blocked", "cancelled"].includes(visit.status),
  ).length;
  if (unresolved > 0) {
    throw new HoaWorkflowError(
      `${unresolved} ${unresolved === 1 ? "visit is" : "visits are"} not resolved yet.`,
    );
  }

  await db.serviceOccurrence.update({
    where: { id: occurrence.id },
    data: { status: "completed", closedAt: new Date() },
  });
}

/* ── Reviews ─────────────────────────────────────────────────────────────── */

/**
 * One homeowner review of one completed visit to their own home.
 *
 * The ownership test differs by target kind and is the whole authorization:
 * an HOA resident must be the active member of the unit that was visited, and
 * a neighbourhood resident must be the homeowner the stop belongs to. Either
 * way a resident cannot review a neighbour's visit, and the unique index on
 * `(reviewerUserId, visitId)` keeps it to one review each.
 */
export async function createVisitReview(
  userId: string,
  visitId: string,
  input: ReviewCreateInput,
): Promise<void> {
  const visit = await db.serviceVisit.findUnique({
    where: { id: visitId },
    select: {
      id: true,
      status: true,
      unitId: true,
      homeownerUserId: true,
      billingPayerUserId: true,
      completedAt: true,
      occurrence: {
        select: {
          serviceDate: true,
          agreement: {
            select: {
              providerUserId: true,
              communityId: true,
              community: { select: { type: true } },
            },
          },
        },
      },
    },
  });
  if (!visit) throw new HoaWorkflowError("That visit does not exist.", 404);

  if (visit.occurrence.agreement.community.type === "hoa") {
    const membership = await requireActiveResident(
      userId,
      visit.occurrence.agreement.communityId,
    );
    const since = visit.unitId && membership.unitId === visit.unitId
      ? await homeSince(userId, visit.occurrence.agreement.communityId, visit.unitId)
      : null;
    if (!since || !isResidentVisit(userId, since, visit)) {
      throw new HoaWorkflowError("You can only review visits to your own home.", 403);
    }
  } else {
    await requireActiveNeighborhoodMember(userId, visit.occurrence.agreement.communityId);
    if (visit.homeownerUserId !== userId) {
      throw new HoaWorkflowError("You can only review visits to your own home.", 403);
    }
  }

  if (visit.status !== "completed") {
    throw new HoaWorkflowError("Only a completed visit can be reviewed.");
  }

  try {
    await db.review.create({
      data: {
        id: randomUUID(),
        reviewerUserId: userId,
        providerUserId: visit.occurrence.agreement.providerUserId,
        visitId: visit.id,
        rating: input.rating,
        comment: input.comment,
      },
    });
  } catch (error) {
    const conflict = preparedWorkflowConflict(error);
    if (conflict) throw conflict;
    if ((error as { code?: string }).code === "P2002") {
      throw new HoaWorkflowError("You already reviewed this visit.");
    }
    throw error;
  }
}

export async function createAgreementReview(
  userId: string,
  agreementId: string,
  input: ReviewCreateInput,
): Promise<void> {
  const agreement = await db.serviceAgreement.findUnique({
    where: { id: agreementId },
    select: { id: true, status: true, communityId: true, providerUserId: true },
  });
  if (!agreement) throw new HoaWorkflowError("That agreement does not exist.", 404);
  // The group-level review stays a manager's review, of either kind: the HOA
  // manager for an HOA agreement, the neighbourhood manager for a
  // neighbourhood one.
  await requireCommunityManager(userId, agreement.communityId);
  if (agreement.status !== "completed") {
    throw new HoaWorkflowError("Complete the agreement before reviewing it.");
  }

  try {
    await db.review.create({
      data: {
        id: randomUUID(),
        reviewerUserId: userId,
        providerUserId: agreement.providerUserId,
        agreementId: agreement.id,
        rating: input.rating,
        comment: input.comment,
      },
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      throw new HoaWorkflowError("You already reviewed this agreement.");
    }
    throw error;
  }
}

/* ── Dashboards ──────────────────────────────────────────────────────────── */

export async function getHoaManagerDashboard(
  userId: string,
  focus?: { communityId: string; requestId?: string; status?: RequestFilter },
): Promise<HoaManagerDashboard> {
  const assignments = await db.communityStaffAssignment.findMany({
    where: {
      userId,
      role: { in: ["hoa_manager", "hoa_team"] },
      status: "active",
      community: { type: "hoa", status: "active" },
    },
    select: {
      community: {
        select: {
          id: true,
          name: true,
          _count: { select: { memberships: { where: { status: "active" } } } },
          units: {
            orderBy: { label: "asc" },
            take: 200,
            select: {
              id: true,
              label: true,
              addressLine1: true,
              locality: true,
              region: true,
              postalCode: true,
              latitude: true,
              longitude: true,
              formattedAddress: true,
              addressVerificationStatus: true,
              occupancyStatus: true,
              memberships: {
                where: { status: "active" },
                select: { user: { select: { fullName: true, email: true } } },
                take: 1,
              },
              invitations: {
                where: { status: "pending" },
                select: { email: true },
                take: 1,
              },
            },
          },
          invitations: {
            orderBy: { invitedAt: "desc" },
            take: 30,
            select: {
              id: true,
              email: true,
              inviteeName: true,
              role: true,
              status: true,
              unitId: true,
              unit: { select: { label: true } },
              invitedAt: true,
              expiresAt: true,
              acceptedAt: true,
            },
          },
          hoaRequests: {
            orderBy: { createdAt: "desc" },
            take: 30,
            include: requestInclude,
          },
          serviceAgreements: {
            orderBy: { createdAt: "desc" },
            take: 15,
            include: agreementInclude,
          },
          hoaSurveys: {
            orderBy: { createdAt: "desc" },
            take: 12,
            include: { votes: { select: { userId: true, optionIndex: true } } },
          },
        },
      },
    },
  });

  const communities = [];
  for (const { community } of assignments) {
    // Keep older requests reachable when the assistant selects a record outside
    // the dashboard's initial window. Scope the additional read to the assignment.
    const requests = [...community.hoaRequests];
    if (focus?.communityId === community.id && (focus.requestId || focus.status)) {
      const extra = await db.hoaServiceRequest.findMany({
        where: {
          communityId: community.id,
          ...(focus.requestId ? { id: focus.requestId } : {}),
          status: focus.status === "open" ? { in: ["open_for_bids", "collecting_interest"] } : focus.status,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: requestInclude,
      });
      const existing = new Set(requests.map((row) => row.id));
      requests.push(...extra.filter((row) => !existing.has(row.id)));
    }
    const requestIds = requests.map((request) => request.id);
    const bids = requestIds.length
      ? await db.serviceBid.findMany({
          where: {
            requestId: { in: requestIds },
            status: { in: ["submitted", "accepted", "rejected"] },
          },
          orderBy: { id: "asc" },
          include: bidInclude,
        })
      : [];
    const bidsByRequest: Record<string, BidSummary[]> = {};
    for (const bid of await serializeBids(bids.sort(compareBidQuotes))) {
      (bidsByRequest[bid.requestId] ??= []).push(bid);
    }
    const requestRatings = await requestReviewStats(requestIds);

    const agreementIds = community.serviceAgreements.map((agreement) => agreement.id);
    const occurrences = agreementIds.length
      ? await db.serviceOccurrence.findMany({
          where: { agreementId: { in: agreementIds } },
          orderBy: { sequence: "asc" },
          include: { visits: { include: visitInclude } },
        })
      : [];
    const occurrencesByAgreement: Record<string, OccurrenceSummary[]> = {};
    for (const occurrence of occurrences) {
      // The scoped manager sees the full plan and its stop locations, so they
      // can answer residents — but not the private access notes, which stay
      // between the resident and the awarded provider.
      (occurrencesByAgreement[occurrence.agreementId] ??= []).push(
        serializeOccurrence(occurrence, true),
      );
    }

    const profile = await getHoaProfile(community.id);
    const locationReady = profile?.locationReady ?? false;

    communities.push({
      id: community.id,
      name: community.name,
      profile,
      activeMemberCount: community._count.memberships,
      units: community.units.map((unit) => ({
        id: unit.id,
        label: unit.label,
        addressLine1: unit.addressLine1,
        locality: unit.locality,
        region: unit.region,
        postalCode: unit.postalCode,
        inheritsHoaAddress: !unit.addressLine1?.trim(),
        addressVerificationStatus: unit.addressVerificationStatus,
        formattedAddress: unit.formattedAddress,
        locationReady: !unit.addressLine1?.trim()
          ? locationReady
          : unit.addressVerificationStatus === "verified" &&
            unit.latitude !== null &&
            unit.longitude !== null,
        occupancyStatus: unit.occupancyStatus,
        residentName: unit.memberships[0]?.user.fullName ?? null,
        residentEmail: unit.memberships[0]?.user.email ?? null,
        pendingInviteEmail: unit.invitations[0]?.email ?? null,
      })),
      invitations: community.invitations.map(serializeInvitation),
      requests: requests.map((request) => serializeRequest(request, undefined, requestRatings.get(request.id))),
      bidsByRequest,
      agreements: community.serviceAgreements.map(serializeAgreement),
      occurrencesByAgreement,
      surveys: community.hoaSurveys.map((survey) => serializeSurvey(survey)),
    });
  }

  return { communities };
}

export async function getResidentHoaHub(userId: string): Promise<ResidentHoaHub> {
  const memberships = await db.communityMembership.findMany({
    where: {
      userId,
      status: "active",
      community: { type: "hoa", status: "active" },
    },
    select: {
      unitId: true,
      residencies: { where: { endedAt: null }, select: { residency: true }, take: 1 },
      unit: { select: { id: true, label: true } },
      community: {
        select: {
          id: true,
          name: true,
          staffAssignments: { where: { userId, status: "active", role: { in: ["hoa_manager", "hoa_team"] } }, select: { id: true } },
          hoaRequests: {
            where: { status: { not: "draft" } },
            orderBy: { createdAt: "desc" },
            take: 30,
            include: requestInclude,
          },
          serviceAgreements: {
            orderBy: { createdAt: "desc" },
            take: 10,
            include: agreementInclude,
          },
          hoaSurveys: {
            where: { status: { in: ["open", "closed"] } },
            orderBy: { createdAt: "desc" },
            take: 12,
            include: { votes: { select: { userId: true, optionIndex: true } } },
          },
        },
      },
    },
  });

  const communities = [];
  for (const membership of memberships) {
    const community = membership.community;
    const requestIds = community.hoaRequests.map((request) => request.id);
    // HOA transparency: residents see every valid bid and the winner.
    const bids = requestIds.length
      ? await db.serviceBid.findMany({
          where: {
            requestId: { in: requestIds },
            status: { in: ["submitted", "accepted", "rejected"] },
          },
          orderBy: { id: "asc" },
          include: bidInclude,
        })
      : [];
    const bidsByRequest: Record<string, BidSummary[]> = {};
    for (const bid of await serializeBids(bids.sort(compareBidQuotes))) {
      const request = community.hoaRequests.find((row) => row.id === bid.requestId);
      (bidsByRequest[bid.requestId] ??= []).push(redactPoolBidIdentity(bid, parsePoolTemplate(request?.poolTemplate), Boolean(request?.awardedAt), Boolean(community.staffAssignments?.length)));
    }
    const requestRatings = await requestReviewStats(requestIds);

    // Only this resident's own visits — never another home's schedule.
    // Recurring stops are materialized together, so createdAt cannot tell us
    // which visit just completed or which one is next. Keep the rating/photo
    // handoff visible while bounding each independent slice of the history.
    // An earlier occupant's visits to this home are not this resident's (#144).
    const since = membership.unitId ? await homeSince(userId, community.id, membership.unitId) : null;
    const visitScope = {
      unitId: membership.unitId,
      occurrence: { agreement: { communityId: community.id } },
      ...(since ? residentVisitWhere(userId, since) : {}),
    };
    const visitSlices = since ? await Promise.all([
      db.serviceVisit.findMany({
        where: { ...visitScope, status: "completed" },
        orderBy: [{ completedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: 20, include: visitInclude,
      }),
      db.serviceVisit.findMany({
        where: { ...visitScope, status: { in: ["unscheduled", "scheduled", "en_route", "in_progress"] } },
        orderBy: [{ occurrence: { serviceDate: "asc" } }, { id: "asc" }],
        take: 20, include: { ...visitInclude, occurrence: { select: { serviceDate: true, recurringPlanId: true, recurringLocalDate: true, movedToDate: true } } },
      }),
      db.serviceVisit.findMany({
        where: { ...visitScope, status: { in: ["skipped", "blocked", "cancelled"] } },
        orderBy: [{ statusChangedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: 10, include: visitInclude,
      }),
    ]) : [];
    const seenVisitIds = new Set<string>();
    const myVisits = visitSlices.flat().filter((visit) => {
      if (seenVisitIds.has(visit.id)) return false;
      seenVisitIds.add(visit.id);
      return true;
    });

    const upcoming = new Map((visitSlices[1] ?? []).map((visit) => [visit.id, visit.occurrence]));
    const plans = await visitPlans([...upcoming.values()].map((occurrence) => occurrence?.recurringPlanId));
    const problems = await visitProblems(userId, (visitSlices[0] ?? []).map((visit) => visit.id));

    communities.push({
      id: community.id,
      name: community.name,
      unitId: membership.unitId,
      unitLabel: membership.unit?.label ?? null,
      residency: (membership.residencies?.[0]?.residency as "own" | "rent" | undefined) ?? null,
      requests: community.hoaRequests.map((request) => serializeRequest(request, userId, requestRatings.get(request.id))),
      bidsByRequest,
      agreements: community.serviceAgreements.map(serializeAgreement),
      myVisits: myVisits.map((visit) => ({
        ...serializeVisit(visit, true, { includeAccessNotes: true, viewerUserId: userId, canConsent: true, canReview: true }),
        ...skippableVisit(visit, upcoming.get(visit.id), plans, userId),
        ...(problems.has(visit.id) ? { problem: problems.get(visit.id) } : {}),
      })),
      surveys: community.hoaSurveys.map((survey) => serializeSurvey(survey, userId)),
    });
  }

  return { communities };
}
