import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { approvedProviderVerification } from "./fixtures/provider-verification";

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({
  trades: ["Lawn care"],
  category: "lawn",
  role: "provider",
  accountStatus: "active",
  licenseVerified: true,
  insuranceVerified: true,
  covered: true,
  open: true,
  deadline: new Date(Date.now() + 86_400_000),
  writes: [] as Row[],
  lockRequest: vi.fn(),
  /** A standard-service request (#128): key, frozen snapshot and hash. */
  template: null as { key: string; snapshot: unknown; hash: string } | null,
}));

vi.mock("@/lib/server/notifications", () => ({
  buildPreferenceAwareNotificationOps: async () => [],
}));

vi.mock("@/lib/server/db", () => ({
  db: {
    user: { findUnique: async () => ({ role: state.role, providerProfile: {
      ...approvedProviderVerification(),
      trades: state.trades,
      accountStatus: state.accountStatus,
      licenseVerifiedAt: state.licenseVerified ? new Date() : null,
      insuranceVerifiedAt: state.insuranceVerified ? new Date() : null,
    } }) },
    hoaServiceRequest: { findUnique: async () => ({
      id: "request-1", communityId: "hoa-1", title: "Shared service", category: state.category,
      status: state.open ? "open_for_bids" : "bidding_closed", biddingClosesAt: state.deadline,
      community: { type: "hoa", status: "active", name: "Test HOA" }, participations: [],
      serviceTemplateKey: state.template?.key ?? null, serviceTemplateSnapshot: state.template?.snapshot ?? null,
      serviceTemplateHash: state.template?.hash ?? null, kind: "optional_group",
    }) },
    providerCommunityApproval: { findMany: async () => [], findUnique: async () => null },
    providerServiceArea: { findMany: async () => [{
      centerLatitude: state.covered ? 30.4 : 40,
      centerLongitude: state.covered ? -97.72 : -100,
      radiusMiles: 15, postalCodes: [],
    }] },
    community: { findUnique: async () => ({ type: "hoa", name: "Test HOA", hoaProfile: {
      latitude: 30.402, longitude: -97.7266, addressVerificationStatus: "verified",
      postalCode: "78758", locality: "Austin", region: "TX",
    } }) },
    communityStaffAssignment: { findFirst: async () => null },
    review: { groupBy: async () => [] },
    serviceBid: {
      findUnique: async () => null,
      create: (args: Row) => { state.writes.push(args); return args; },
      findUniqueOrThrow: async () => ({
        id: "bid-1", requestId: "request-1", providerUserId: "provider-1", status: "submitted",
        amountCents: 20_000, currency: "usd", pricingBasis: "total", perHomeCents: null,
        proposedStartDate: null, estimatedDurationLabel: null, scope: "Full service",
        exclusions: null, cadenceLabel: null, validUntil: null, version: 1, submittedAt: new Date(),
        provider: { fullName: "Green Crew", providerProfile: { companyName: "Green Crew",
          ...approvedProviderVerification() } },
      }),
    },
    // The parent lock's result is unused. This unit mock models the call only;
    // it cannot establish PostgreSQL transaction or concurrency behavior.
    serviceBidRateCard: { create: (args: Row) => { state.writes.push({ rateCard: args }); return args; } },
    $queryRaw: state.lockRequest,
    $transaction: async (ops: unknown[]) => ops,
  },
}));

import { submitBid } from "@/lib/server/hoa-market";
import { templateHash } from "@/lib/server/service-template-requests";
import { getServiceTemplate } from "@/lib/service-templates/catalog";
import { bidSubmitSchema } from "@/lib/validation/hoa";

const bid = bidSubmitSchema.parse({ amountCents: 20_000, pricingBasis: "total", scope: "Full service" });

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  state.trades = ["Lawn care"];
  state.category = "lawn";
  state.role = "provider";
  state.accountStatus = "active";
  state.licenseVerified = true;
  state.insuranceVerified = true;
  state.covered = true;
  state.open = true;
  state.deadline = new Date(Date.now() + 86_400_000);
  state.writes = [];
  state.lockRequest.mockReset().mockResolvedValue([{ id: "request-1" }]);
  state.template = null;
});

describe("canonical service matching at bid submission", () => {
  it.each([
    ["Lawn care", "lawn"],
    ["lawn", "Lawn care"],
    ["Landscaping", "Gardening"],
    ["Pool care", "Pool"],
    ["Pest control", "pest_control"],
    ["Painting", "painting"],
    ["Gutters", "gutter"],
    ["Seasonal maintenance", "seasonal_maintenance"],
  ])("allows a verified %s provider to bid on %s", async (trade, category) => {
    state.trades = [trade]; state.category = category;
    await expect(submitBid("provider-1", "request-1", bid)).resolves.toMatchObject({
      requestId: "request-1", providerUserId: "provider-1", amountCents: 20_000,
    });
    expect(state.writes).toHaveLength(1);
    expect(state.lockRequest).toHaveBeenCalledOnce();
    expect(state.lockRequest.mock.calls[0]).toEqual([expect.objectContaining({
      strings: ['SELECT "id" FROM "HoaServiceRequest" WHERE "id" = ', ' FOR UPDATE'],
      values: ["request-1"],
    })]);
  });

  it.each([
    ["plumbing", "lawn"],
    ["Drain clearing", "Drain clearing"],
    ["Drain clearing", "other"],
    ["other", "not a supported category"],
  ])("refuses %s for %s without writing a bid", async (trade, category) => {
    state.trades = [trade]; state.category = category;
    await expect(submitBid("provider-1", "request-1", bid)).rejects.toMatchObject({ status: 403 });
    expect(state.writes).toEqual([]);
  });

  it.each(["role", "account", "license", "insurance", "coverage", "closed", "expired"])(
    "keeps the %s guard intact for a normalized lawn-care provider", async (guard) => {
      if (guard === "role") state.role = "homeowner";
      if (guard === "account") state.accountStatus = "suspended";
      if (guard === "license") state.licenseVerified = false;
      if (guard === "insurance") state.insuranceVerified = false;
      if (guard === "coverage") state.covered = false;
      if (guard === "closed") state.open = false;
      if (guard === "expired") state.deadline = new Date(Date.now() - 1_000);
      await expect(submitBid("provider-1", "request-1", bid)).rejects.toThrow();
      expect(state.writes).toEqual([]);
    },
  );
});

describe("standard services that reach more than one trade (#128)", () => {
  const gardener = getServiceTemplate("gardener")!;
  const pool = getServiceTemplate("pool_care")!;
  const asRequest = (template: typeof gardener) => {
    state.template = { key: template.serviceKey, snapshot: structuredClone(template), hash: templateHash(template) };
    state.category = template.category;
  };
  const yardCard = {
    serviceKey: "gardener", tierCents: { "3_5": 6_000, "6_9": 5_500, "10_19": 5_000, "20_plus": 4_500 },
    adjustmentCents: { lawn_size: { small: 500, medium: 1_000, large: 2_000 }, shrubs: { up_to_5: 500, from_6_to_10: 1_000, from_11_to_20: 2_000, over_20: 3_000 }, weed_beds: { front: 800, back: 800, front_and_back: 1_500 } },
  };
  const poolCard = { serviceKey: "pool_care", tierCents: { "3_5": 17_000, "6_9": 15_500, "10_19": 13_500, "20_plus": 11_500 }, adjustmentCents: { pool_size: { large: 2_500 }, spa: { yes: 1_500 } } };
  const rateCardBid = (rateCard: unknown) => bidSubmitSchema.parse({ pricingBasis: "rate_card", rateCard, validUntil: new Date(Date.now() + 7 * 86_400_000).toISOString() });

  beforeEach(() => vi.stubEnv("SERVICE_TEMPLATE_REQUESTS", "1"));

  it.each(["Landscaping", "Lawn care"])("lets a verified %s provider bid on a gardener request", async (trade) => {
    state.trades = [trade];
    asRequest(gardener);
    await expect(submitBid("provider-1", "request-1", rateCardBid(yardCard))).resolves.toMatchObject({ requestId: "request-1" });
    // The bid and its frozen gardener rate card.
    expect(state.writes).toHaveLength(2);
    expect(state.writes[1]).toMatchObject({ rateCard: { data: { serviceKey: "gardener", rateCard: yardCard } } });
  });

  it("still refuses a landscaping provider on pool care", async () => {
    state.trades = ["Landscaping"];
    asRequest(pool);
    await expect(submitBid("provider-1", "request-1", rateCardBid(poolCard))).rejects.toMatchObject({ status: 403 });
    expect(state.writes).toEqual([]);
  });
});
