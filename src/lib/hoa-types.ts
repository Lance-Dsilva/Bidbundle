import type { PoolQuote, PoolTemplate, PoolTier, PoolTierCounts, PoolAgreementSnapshot } from "@/lib/pool-bid-template";

export type HoaRequestStatusValue =
  | "draft"
  | "collecting_interest"
  | "open_for_bids"
  | "bidding_closed"
  | "awarded"
  | "scheduled"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "failed";

export type HoaOnboardingStatusValue =
  | "draft"
  | "manager_invited"
  | "manager_active"
  | "residents_inviting"
  | "live"
  | "archived";

export type UnitOccupancyValue = "vacant" | "invite_pending" | "occupied" | "inactive";

export type BidStatusValue =
  | "draft"
  | "submitted"
  | "withdrawn"
  | "accepted"
  | "rejected"
  | "expired";

export type VisitStatusValue =
  | "unscheduled"
  | "scheduled"
  | "en_route"
  | "in_progress"
  | "completed"
  | "skipped"
  | "blocked"
  | "cancelled";

export type HoaInvitationSummary = {
  id: string;
  email: string;
  inviteeName: string | null;
  role: "hoa_manager" | "hoa_team" | "hoa_board" | "homeowner";
  status: "pending" | "accepted" | "revoked";
  unitId: string | null;
  unitLabel: string | null;
  invitedAt: string;
  expiresAt: string | null;
  acceptedAt: string | null;
};

export type AddressVerificationValue = "pending" | "verified" | "needs_correction";

/**
 * One normalized address candidate returned to the admin for confirmation.
 *
 * Deliberately carries no coordinates: the browser chooses an *address*, and
 * the server re-resolves and stores the numbers itself.
 */
export type AddressCandidate = {
  /** Opaque handle the admin's confirmation sends back. */
  token: string;
  formatted: string;
  addressLine1: string | null;
  addressLine2: string | null;
  locality: string | null;
  region: string | null;
  postalCode: string | null;
  country: string | null;
};

export type HoaProfileSummary = {
  communityId: string;
  legalName: string;
  displayName: string | null;
  addressLine1: string;
  addressLine2: string | null;
  locality: string;
  region: string;
  postalCode: string;
  country: string;
  /**
   * The geocoder's normalized rendering of the verified address. This is what
   * the admin interface shows — the coordinates behind it are internal and are
   * never sent to the browser, which is why there is no latitude/longitude
   * here any more.
   */
  formattedAddress: string | null;
  addressVerificationStatus: AddressVerificationValue;
  addressVerifiedAt: string | null;
  /** True once the resolved location is good enough to route work to. */
  locationReady: boolean;
  timezone: string;
  totalHomes: number;
  referenceCode: string | null;
  serviceNotes: string | null;
  onboardingStatus: HoaOnboardingStatusValue;
};

export type UnitSummary = {
  id: string;
  label: string;
  addressLine1: string | null;
  locality: string | null;
  region: string | null;
  postalCode: string | null;
  /**
   * `true` when this home has no distinct address of its own and therefore
   * inherits the HOA's verified location.
   */
  inheritsHoaAddress: boolean;
  addressVerificationStatus: AddressVerificationValue;
  formattedAddress: string | null;
  /** True once this home can be routed to, by its own address or the HOA's. */
  locationReady: boolean;
  occupancyStatus: UnitOccupancyValue;
  residentName: string | null;
  residentEmail: string | null;
  pendingInviteEmail: string | null;
};

export type UnitImportPreviewRow = {
  line: number;
  label: string;
  status: "create" | "duplicate_in_file" | "already_exists" | "invalid";
  problem: string | null;
};

export type UnitImportResult = {
  committed: boolean;
  totalRows: number;
  createCount: number;
  duplicateCount: number;
  invalidCount: number;
  /** Homes with a lot size in this file. A lot size already on file is kept. */
  lotSizeCount?: number;
  rows: UnitImportPreviewRow[];
  /** Homes whose own address was resolved. Absent on a dry run. */
  geocodedCount?: number;
  /**
   * Labels of imported homes whose address could not be resolved. Re-running
   * the same file is safe and retries only these.
   */
  unresolvedLabels?: string[];
};

export type BidSummary = {
  priceLadder?: import("@/lib/price-ladder").PriceLadderTier[];
  id: string;
  requestId: string;
  providerUserId: string;
  providerName: string;
  providerCompany: string | null;
  providerVerified: boolean;
  providerRating?: number | null;
  providerReviewCount?: number;
  status: BidStatusValue;
  amountCents: number;
  currency: string;
  pricingBasis: "total" | "per_home" | "per_visit" | "rate_card";
  perHomeCents: number | null;
  /** Service-template rate card for this bid version (#122); prices are the provider's. */
  rateCard?: import("@/lib/service-templates/schema").RateCard | null;
  /** Labelled rate-card prices from the request's frozen template, for display. */
  rateCardSummary?: import("@/lib/server/service-template-requests").RateCardSummary | null;
  /** Joined homes and service rounds from the authorized request context. */
  homeCount?: number;
  totalOccurrences?: number;
  proposedStartDate: string | null;
  estimatedDurationLabel: string | null;
  scope: string;
  exclusions: string | null;
  cadenceLabel: string | null;
  validUntil: string | null;
  version: number;
  submittedAt: string;
  poolQuote?: PoolQuote | null;
  poolTemplate?: PoolTemplate | null;
  tierCounts?: PoolTierCounts;
  /** Set by the server when resident-facing identifying fields are redacted. */
  identityHidden?: boolean;
  providerYearsInBusiness?: number | null;
  revisions?: Array<{ version: number; amountCents: number; submittedAt: string; poolQuote: PoolQuote | null }>;
};

export type HoaRequestSummary = {
  /** Shared service template the request was created from (#122), if any. */
  serviceTemplateKey?: string | null;
  serviceTemplate?: import("@/lib/service-templates/display").ServiceTemplateDisplay | null;
  stripeTestEnrollmentRequired?: boolean;
  priceLadderPending?: boolean;
  priceLadder?: { tiers: import("@/lib/price-ladder").PriceLadderTier[]; guaranteedPerHomeCents: number } | null;
  id: string;
  communityId: string;
  title: string;
  category: string;
  description: string;
  kind: "compulsory_recurring" | "optional_group";
  recurrenceLabel: string | null;
  recurrenceIntervalDays: number | null;
  totalOccurrences: number;
  requiresAfterPhoto?: boolean;
  reviewAverage?: number | null;
  reviewCount?: number;
  status: HoaRequestStatusValue;
  opensAt: string | null;
  enrollmentClosesAt: string | null;
  biddingClosesAt: string | null;
  startDate: string | null;
  minHomes: number | null;
  maxHomes: number | null;
  participantsLockedAt: string | null;
  awardedAt: string | null;
  joinedCount: number;
  declinedCount: number;
  bidCount: number;
  viewerResponse: "joined" | "declined" | null;
  createdAt: string;
  poolTemplate?: PoolTemplate | null;
  tierCounts?: PoolTierCounts;
  viewerPoolTier?: PoolTier | null;
};

export type AgreementSummary = {
  priceLadder?: import("@/lib/price-ladder").PriceLadderTier[];
  id: string;
  requestId: string;
  requestTitle: string;
  /** Visits are completed with chlorine and pH readings (#122). */
  needsPoolReadings?: boolean;
  communityId: string;
  communityName: string;
  providerUserId: string;
  providerName: string;
  providerCompany: string | null;
  amountCents: number;
  currency: string;
  pricingBasis: "total" | "per_home" | "per_visit" | "rate_card";
  perHomeCents: number | null;
  scope: string;
  cadenceLabel: string | null;
  lockedHomeCount: number;
  startDate: string | null;
  endDate: string | null;
  status: "active" | "completed" | "cancelled";
  createdAt: string;
  /** Server must redact other households before returning a resident's snapshot. */
  poolSnapshot?: PoolAgreementSnapshot | null;
};

export type VisitPhotoRef = {
  id: string;
  purpose: "visit_before" | "visit_after";
  src: string;
  createdAt: string;
  marketingConsented: boolean;
  canConsent?: boolean;
};

export type VisitSummary = {
  id: string;
  occurrenceId: string;
  /**
   * Which kind of service target this stop has. `unit` is an HOA home from the
   * community's inventory; `homeowner` is a participating non-HOA resident,
   * whose address was snapshotted at award time.
   */
  targetKind: "unit" | "homeowner";
  /** Set for `unit` stops only. */
  unitId: string | null;
  /** Set for `homeowner` stops only. */
  homeownerUserId: string | null;
  /** Human label for the stop: the unit label, or the snapshotted address. */
  stopLabel: string;
  /**
   * Exact location. Present only for viewers authorized to see it — the
   * resident of this stop, the scoped manager/admin, and the awarded provider.
   * `null` for everyone else, including providers who did not win the work.
   */
  latitude: number | null;
  longitude: number | null;
  addressLine1: string | null;
  /** Private operational detail. Awarded provider and the resident only. */
  accessNotes: string | null;
  stopRank: number | null;
  scheduledDate: string | null;
  windowStart: string | null;
  windowEnd: string | null;
  estimatedMinutes: number | null;
  status: VisitStatusValue;
  completionNote: string | null;
  completedAt: string | null;
  requiresAfterPhoto?: boolean;
  photos?: VisitPhotoRef[];
  canReview?: boolean;
  viewerReview?: { rating: number; comment: string; createdAt: string } | null;
  /** Date of the service day, known before the provider publishes a plan. */
  serviceDate?: string | null;
  /** Last local date on which the resident can still skip this visit. Null when it cannot be skipped. */
  skipUntil?: string | null;
  skippedByResident?: boolean;
  /** The provider did not complete it on its service day (#141). */
  missed?: boolean;
  /** Set on the resident's own completed visits when a problem can be, or was, reported (#132). */
  problem?: VisitProblem;
  /** Water readings of a completed pool visit (#122). */
  readings?: import("@/lib/pool-readings").PoolReadings;
};

export type VisitProblem = {
  report: { /** Null when someone else in the home reported it. */ id: string | null; complaint: string | null; state: string; open: boolean; fixBy: string | null; fixDay: string | null } | null;
  /** Last moment to report, in the community's time zone. Null once reported. */
  reportUntil: string | null;
  notChargedIfUnfixed: boolean;
  /** Empty when the service has no standard template. */
  complaints: string[];
  notCounted: string[];
};

export type OccurrenceSummary = {
  id: string;
  agreementId: string;
  sequence: number;
  serviceDate: string;
  status: "planned" | "in_progress" | "completed" | "cancelled";
  schedulePublishedAt: string | null;
  /** Original route day, when the provider moved this day. */
  movedFrom?: string | null;
  /** Dates this day can move to. Null when it cannot move. */
  move?: { earliest: string; latest: string } | null;
  visits: VisitSummary[];
};

export type HoaSurveySummary = {
  id: string;
  communityId: string;
  monthKey: string;
  question: string;
  options: string[];
  status: "draft" | "open" | "closed";
  closesAt: string | null;
  voteCounts: number[];
  viewerOptionIndex: number | null;
  createdAt: string;
};

export type ReviewSummary = {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  subject: "visit" | "agreement";
  createdAt: string;
};

export type NotificationSummary = {
  id: string;
  kind: string;
  title: string;
  body: string;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
};

export type ServiceAreaSummary = {
  id: string;
  label: string;
  centerLatitude: number | null;
  centerLongitude: number | null;
  radiusMiles: number | null;
  postalCodes: string[];
  status: "active" | "removed";
};

/* ── Manager portal ──────────────────────────────────────────────────────── */

export type HoaManagerCommunity = {
  id: string;
  name: string;
  profile: HoaProfileSummary | null;
  activeMemberCount: number;
  units: UnitSummary[];
  invitations: HoaInvitationSummary[];
  requests: HoaRequestSummary[];
  bidsByRequest: Record<string, BidSummary[]>;
  agreements: AgreementSummary[];
  occurrencesByAgreement: Record<string, OccurrenceSummary[]>;
  surveys: HoaSurveySummary[];
};

export type HoaManagerDashboard = {
  communities: HoaManagerCommunity[];
};

/* ── Resident portal ─────────────────────────────────────────────────────── */

export type ResidentHoaCommunity = {
  id: string;
  name: string;
  unitId: string | null;
  unitLabel: string | null;
  /** The viewer's own answer (#144). Null until they answer. */
  residency: "own" | "rent" | null;
  requests: HoaRequestSummary[];
  bidsByRequest: Record<string, BidSummary[]>;
  agreements: AgreementSummary[];
  /** Only the viewer's own unit visits plus safe community-level progress. */
  myVisits: VisitSummary[];
  surveys: HoaSurveySummary[];
};

export type ResidentHoaHub = {
  communities: ResidentHoaCommunity[];
};

/* ── Provider portal ─────────────────────────────────────────────────────── */

export type ProviderFeedItem = {
  requestId: string;
  /** Which workflow the work belongs to. Derived from `Community.type`. */
  context: "hoa" | "neighborhood";
  communityName: string;
  locality: string | null;
  region: string | null;
  title: string;
  category: string;
  kind: "compulsory_recurring" | "optional_group";
  description: string;
  recurrenceLabel: string | null;
  totalOccurrences: number;
  requiresAfterPhoto?: boolean;
  /** Locked participating homes once bidding is open. Never a per-home list. */
  homeCount: number;
  /**
   * Rounded miles from the nearest covering service area to the community's
   * approximate centre. Never a participant coordinate, and never precise
   * enough to locate a home.
   */
  approximateDistanceMi: number | null;
  /** The homeowner's permitted budget range in whole cents, when they set one. */
  budgetMinCents: number | null;
  budgetMaxCents: number | null;
  startDate: string | null;
  biddingClosesAt: string | null;
  /** The caller's own bid. Competitors' amounts are never included. */
  myBid: BidSummary | null;
  poolTemplate?: PoolTemplate | null;
  tierCounts?: PoolTierCounts;
  /** Shared service template the request was created from (#122): what to price. */
  serviceTemplate?: import("@/lib/service-templates/display").ServiceTemplateDisplay | null;
};

export type ProviderHoaWorkspace = {
  eligible: boolean;
  ineligibleReason: string | null;
  serviceAreas: ServiceAreaSummary[];
  categories: string[];
  feed: ProviderFeedItem[];
  bids: BidSummary[];
  agreements: AgreementSummary[];
  occurrencesByAgreement: Record<string, OccurrenceSummary[]>;
};
