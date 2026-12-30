import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { approvedProviderVerification } from "./fixtures/provider-verification";

/**
 * Marketplace service tests with a scripted database, in the same style as
 * `community-service.test.ts`: assert what is written and that related writes
 * travel as one `$transaction` batch, because a half-applied award is exactly
 * the failure the service exists to prevent.
 */

type Op = { model: string; action: string; args: Record<string, unknown> };

const payouts = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock("@/lib/server/stripe-test-connect", () => ({ requireStripeTestAwardPayouts: payouts.verify }));
afterEach(() => vi.unstubAllEnvs());

const state = vi.hoisted(() => ({
  request: null as Record<string, unknown> | null,
  community: null as Record<string, unknown> | null,
  managerAssignment: null as Record<string, unknown> | null,
  bid: null as Record<string, unknown> | null,
  providerUser: null as Record<string, unknown> | null,
  losingBids: [] as Array<Record<string, unknown>>,
  residents: [] as Array<Record<string, unknown>>,
  emailOptOutUserIds: [] as string[],
  batches: [] as Op[][],
}));

function op(model: string, action: string) {
  return (args: Record<string, unknown>): Op => ({ model, action, args });
}

vi.mock("@/lib/server/db", () => ({
  db: {
    hoaServiceRequest: {
      findUnique: async () => state.request,
      update: op("hoaServiceRequest", "update"),
      updateMany: op("hoaServiceRequest", "updateMany"),
    },
    // These legacy fixtures model manager-only/no-board communities.
    boardReviewRound: { findFirst: async () => null },
    community: {
      findUnique: async () => state.community,
    },
    communityStaffAssignment: {
      findFirst: async () => state.managerAssignment,
      findMany: async () => [],
    },
    adminAccessGrant: {
      findUnique: async () => null,
    },
    communityMembership: {
      findFirst: async () => ({ unitId: "unit-1", status: "active", community: state.community }),
      findMany: async () => state.residents,
    },
    serviceBid: {
      findUnique: async () => state.bid,
      findMany: async () => state.losingBids,
      update: op("serviceBid", "update"),
      updateMany: op("serviceBid", "updateMany"),
    },
    user: {
      findUnique: async () => state.providerUser,
    },
    serviceAgreement: {
      create: op("serviceAgreement", "create"),
      findUnique: async () => null,
    },
    serviceOccurrence: {
      createMany: op("serviceOccurrence", "createMany"),
      count: async () => 0,
    },
    serviceVisit: {
      createMany: op("serviceVisit", "createMany"),
    },
    adminAuditLog: {
      create: op("adminAuditLog", "create"),
    },
    notification: {
      createMany: op("notification", "createMany"),
    },
    outboxEvent: {
      createMany: op("outboxEvent", "createMany"),
    },
    hoaProfile: {
      findUnique: async () => null,
    },
    providerServiceArea: {
      findMany: async () => [],
    },
    homeownerProfile: {
      findMany: async () => state.emailOptOutUserIds.map((userId) => ({ userId })),
    },
    $queryRaw: async () => [],
    $executeRaw: (query: unknown) => {
      const sql = Array.isArray(query) ? query.join("") : String((query as { sql?: string }).sql ?? query);
      if (sql.includes("bundleen_assert_board_award")) return Promise.resolve(1);
      return { model: sql.includes("bundleen_finalize_board_award") ? "boardFinalization" : "managerAuthority", action: "assert", args: { query } };
    },
    $transaction: async (ops: Op[] | ((tx: unknown) => unknown)) => {
      if (typeof ops === "function") return ops({ $queryRaw: async () => [], hoaServiceRequest: {findUnique: async () => state.request}, priceLadderCommitment: {findUnique: async () => ({ acceptedAt: new Date(), guaranteedPerHomeCents: 10000 })}, hoaRequestParticipation: {findFirst: async () => ({id: "existing", response: "joined"}), update: async () => ({id: "existing"})} });
      state.batches.push(ops);
      return ops;
    },
  },
}));

import { awardBid, transitionHoaRequest, respondToOptionalRequest, getResidentHoaHub } from "@/lib/server/hoa-market";
import { HoaWorkflowError } from "@/lib/server/hoa";
import {
  buildNotificationOps,
  buildPreferenceAwareNotificationOps,
  contentHash,
} from "@/lib/server/notifications";


vi.mock("@/lib/server/price-ladder", () => ({ notifyPriceLadderUnlock: vi.fn() }));
vi.mock("@/lib/server/product-analytics-enrollment", () => ({captureJoinedProductEvent: vi.fn()}));
vi.mock("@/lib/server/product-analytics-tiers", () => ({captureTierUnlocks: vi.fn()}));
vi.mock("@/lib/server/stripe-feature-enabled", () => ({stripeFeatureEnabled: () => true}));

describe("historical HOA requests in live deployments", () => {
  beforeEach(() => {
    state.batches = [];
    payouts.verify.mockReset().mockResolvedValue("acct_verified");
    vi.stubEnv("STRIPE_TEST_PAYMENTS", "0");
    // `requireCommunityManager` reads the community first, so the type it
    // returns is what decides whether HOA or neighbourhood rules apply.
    state.community = { id: "hoa-1", name: "Cedar Park HOA", type: "hoa", status: "active" };
    state.managerAssignment = {
      id: "assignment-1",
      role: "hoa_manager",
      community: { id: "hoa-1", name: "Cedar Park HOA" },
    };
    state.request = {
      id: "request-1",
      communityId: "hoa-1",
      status: "bidding_closed",
      updatedAt: new Date(),
      participantsLockedAt: new Date(),
      kind: "compulsory_recurring",
      title: "Biweekly gardening",
      recurrenceIntervalDays: 14,
      totalOccurrences: 3,
      startDate: new Date("2026-09-01T00:00:00Z"),
      community: { id: "hoa-1", name: "Cedar Park HOA", type: "hoa", hoaProfile: { minimumInsuranceCoverageCents: 0, requiresAdditionalInsured: false } },
      participations: [
        { unitId: "unit-1", userId: "resident-1" },
        { unitId: "unit-2", userId: null },
      ],
      agreement: null,
    };
    state.bid = {
      id: "bid-1",
      requestId: "request-1",
      providerUserId: "provider-1",
      status: "submitted",
      amountCents: 45_000,
      currency: "usd",
      pricingBasis: "total",
      perHomeCents: null,
      proposedStartDate: null,
      scope: "Mow and edge",
      exclusions: null,
      cadenceLabel: "Biweekly",
      validUntil: null,
      provider: {
        fullName: "Green Crew",
        providerProfile: {
          companyName: "Green Crew LLC",
          ...approvedProviderVerification(),
        },
      },
    };
    state.providerUser = {
      id: "provider-1",
      email: "provider@example.com",
      providerProfile: { accountStatus: "active", ...approvedProviderVerification() },
    };
    state.losingBids = [
      { id: "bid-2", provider: { id: "provider-2", email: "other@example.com" } },
    ];
    state.residents = [
      { user: { id: "resident-1", email: "resident1@example.com" } },
    ];
    state.emailOptOutUserIds = [];
    vi.stubEnv("STRIPE_MODE", "live");
    Object.assign(state.request!, { stripeMode: "test", kind: "optional_group", stripeTestEnrollmentRequired: false });
  });


  it.each([["test", false, false], ["test", true, true], ["live", false, true]] as const)(
    "reports enrollment consistently for %s mode with stored requirement %s",
    async (mode, stored, expected) => {
      Object.assign(state.request!, {stripeMode: mode, stripeTestEnrollmentRequired: stored, createdAt: new Date(), _count: {bids: 0}, priceCommitment: {acceptedAt: new Date(), tiers: [], guaranteedPerHomeCents: 10000}});
      state.losingBids = [];
      state.residents = [{unitId: null, community: {...state.community, hoaRequests: [state.request], serviceAgreements: [], hoaSurveys: []}}];
      const hub = await getResidentHoaHub("resident-1");
      expect(hub.communities[0].requests[0].stripeTestEnrollmentRequired).toBe(expected);
    },
  );
  it("does not introduce live card enrollment when publishing a historical draft", async () => {
    Object.assign(state.request!, {status: "draft", participantsLockedAt: null, enrollmentClosesAt: new Date("2099-01-01"), priceCommitment: {acceptedAt: new Date()}});
    await transitionHoaRequest("manager-1", "request-1", {action: "publish"});
    const update = state.batches.flat().find(op => op.model === "hoaServiceRequest" && op.action === "update")!;
    expect(update.args.data).not.toHaveProperty("stripeTestEnrollmentRequired");
    expect(update.args.data).toMatchObject({status: "collecting_interest"});
  });
  it("refuses to publish an old draft that would cover every home", async () => {
    Object.assign(state.request!, {kind: "compulsory_recurring", status: "draft", participantsLockedAt: null, biddingClosesAt: new Date("2099-01-01")});
    await expect(transitionHoaRequest("manager-1", "request-1", {action: "publish"})).rejects.toThrow("Residents choose whether to join");
    expect(state.batches.flat()).toEqual([]);
  });
  it("still introduces card enrollment for a current live draft", async () => {
    Object.assign(state.request!, {stripeMode: "live", status: "draft", participantsLockedAt: null, enrollmentClosesAt: new Date("2099-01-01"), priceCommitment: {acceptedAt: new Date()}});
    await transitionHoaRequest("manager-1", "request-1", {action: "publish"});
    const update = state.batches.flat().find(op => op.model === "hoaServiceRequest" && op.action === "update")!;
    expect(update.args.data).toMatchObject({stripeTestEnrollmentRequired: true});
  });
  it("allows ordinary joining of an unbilled historical request", async () => {
    Object.assign(state.request!, {status: "collecting_interest", participantsLockedAt: null, priceCommitment: {id: "commitment"}});
    await expect(respondToOptionalRequest("resident-1", "request-1", {response: "joined"})).resolves.toBeUndefined();
  });
  it("preserves stored historical enrollment instead of routing it into live card setup", async () => {
    Object.assign(state.request!, {status: "collecting_interest", participantsLockedAt: null, stripeTestEnrollmentRequired: true});
    await expect(respondToOptionalRequest("resident-1", "request-1", {response: "joined"})).rejects.toThrow(/different payment environment/);
  });
  it("requires card enrollment on a current live committed request", async () => {
    Object.assign(state.request!, {stripeMode: "live", status: "collecting_interest", participantsLockedAt: null, priceCommitment: {id: "commitment"}});
    await expect(respondToOptionalRequest("resident-1", "request-1", {response: "joined"})).rejects.toThrow(/accept the maximum price/);
  });
  it("awards an unbilled historical optional request without live payout setup", async () => {
    await expect(awardBid("manager-1", "request-1", {bidId: "bid-1"})).resolves.toBeTypeOf("string");
    expect(payouts.verify).not.toHaveBeenCalled();
  });
  it("does not award historically billed work through a live provider identity", async () => {
    state.request!.stripeTestEnrollmentRequired = true;
    await expect(awardBid("manager-1", "request-1", {bidId: "bid-1"})).rejects.toThrow(/different payment environment/);
    expect(payouts.verify).not.toHaveBeenCalled();
    expect(state.batches).toHaveLength(0);
  });
  it("still verifies live payouts for a current live request", async () => {
    state.request!.stripeMode = "live";
    await awardBid("manager-1", "request-1", {bidId: "bid-1"});
    expect(payouts.verify).toHaveBeenCalledWith("provider-1");
  });
});
