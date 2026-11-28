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
      findFirst: async () => null,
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
    $executeRaw: (query: unknown) => {
      const sql = Array.isArray(query) ? query.join("") : String((query as { sql?: string }).sql ?? query);
      if (sql.includes("bundleen_assert_board_award")) return Promise.resolve(1);
      return { model: sql.includes("bundleen_finalize_board_award") ? "boardFinalization" : "managerAuthority", action: "assert", args: { query } };
    },
    $transaction: async (ops: Op[]) => {
      state.batches.push(ops);
      return ops;
    },
  },
}));

import { areaCoversLocation, awardBid } from "@/lib/server/hoa-market";
import { HoaWorkflowError } from "@/lib/server/hoa";
import {
  buildNotificationOps,
  buildPreferenceAwareNotificationOps,
  contentHash,
} from "@/lib/server/notifications";

const HOA_LOCATION = {
  latitude: 30.4021,
  longitude: -97.7266,
  postalCode: "78758",
  locality: "Austin",
  region: "TX",
};

describe("areaCoversLocation", () => {
  it("matches a circle that reaches the HOA and rejects one that does not", () => {
    const nearArea = {
      centerLatitude: 30.45,
      centerLongitude: -97.7,
      radiusMiles: 10,
      postalCodes: [],
    };
    const farArea = {
      centerLatitude: 29.42,
      centerLongitude: -98.49,
      radiusMiles: 10,
      postalCodes: [],
    };
    expect(areaCoversLocation(nearArea, HOA_LOCATION)).toBe(true);
    expect(areaCoversLocation(farArea, HOA_LOCATION)).toBe(false);
  });

  it("matches postal-code coverage case-insensitively", () => {
    const area = {
      centerLatitude: null,
      centerLongitude: null,
      radiusMiles: null,
      postalCodes: ["78758"],
    };
    expect(areaCoversLocation(area, HOA_LOCATION)).toBe(true);
    expect(areaCoversLocation(area, { ...HOA_LOCATION, postalCode: "73301" })).toBe(false);
  });

  it("covers nothing when the HOA has no location on file", () => {
    const area = {
      centerLatitude: 30.45,
      centerLongitude: -97.7,
      radiusMiles: 100,
      postalCodes: [],
    };
    expect(
      areaCoversLocation(area, {
        latitude: null,
        longitude: null,
        postalCode: null,
        locality: null,
        region: null,
      }),
    ).toBe(false);
  });
});

describe("awardBid", () => {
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
  });

  it("requires verified payouts only for enabled optional HOA awards and locks the exact account in the award batch", async () => {
    vi.stubEnv("STRIPE_TEST_PAYMENTS", "1");
    state.request!.kind = "optional_group";
    await awardBid("manager-1", "request-1", { bidId: "bid-1" });
    expect(payouts.verify).toHaveBeenCalledWith("provider-1");
    const batch = state.batches[0];
    const guard = batch.findIndex((op) => JSON.stringify(op.args).includes("bundleen_assert_stripe_test_award_payouts"));
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(batch.findIndex((op) => op.model === "serviceBid" && op.action === "update"));
    expect(JSON.stringify(batch[guard].args)).toContain("acct_verified");
  });
  it("does not write an award when authoritative payouts are unavailable", async () => {
    vi.stubEnv("STRIPE_TEST_PAYMENTS", "1"); state.request!.kind = "optional_group";
    payouts.verify.mockRejectedValue(new HoaWorkflowError("Finish payout setup", 409));
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toMatchObject({ status: 409 });
    expect(state.batches).toEqual([]);
  });
  it.each([false, true])("preserves flag-off optional and enabled compulsory awards (enabled=%s)", async (enabled) => {
    vi.stubEnv("STRIPE_TEST_PAYMENTS", enabled ? "1" : "0");
    state.request!.kind = enabled ? "compulsory_recurring" : "optional_group";
    await awardBid("manager-1", "request-1", { bidId: "bid-1" });
    expect(payouts.verify).not.toHaveBeenCalled();
  });

  it("allocates the committed full-term per-home price across visits without multiplying the term", async () => {
    state.request!.kind = "optional_group";
    state.request!.priceCommitment = { id: "commitment-1", providerUserId: "provider-1", acceptedAt: new Date(), guaranteedPerHomeCents: 10001 };
    state.bid = { ...state.bid!, id: "ladder:commitment-1", pricingBasis: "per_home", perHomeCents: 10001, amountCents: 20002 };
    await awardBid("manager-1", "request-1", { bidId: "ladder:commitment-1" });
    const visits = state.batches[0].find(row => row.model === "serviceVisit" && row.action === "createMany")!.args.data as Array<{unitId:string; allocatedVisitCents:number}>;
    for (const unitId of ["unit-1", "unit-2"]) {
      expect(visits.filter(v => v.unitId === unitId).map(v => v.allocatedVisitCents)).toEqual([3334, 3334, 3333]);
    }
  });

  it("rejects a committed bid whose total does not match the frozen household count", async () => {
    state.request!.kind = "optional_group";
    state.request!.priceCommitment = { id: "commitment-1", providerUserId: "provider-1", acceptedAt: new Date(), guaranteedPerHomeCents: 10001 };
    state.bid = { ...state.bid!, id: "ladder:commitment-1", pricingBasis: "per_home", perHomeCents: 10001, amountCents: 60006 };
    await expect(awardBid("manager-1", "request-1", { bidId: "ladder:commitment-1" })).rejects.toMatchObject({ status: 409 });
    expect(state.batches).toEqual([]);
  });

  it.each(["per_home", "per_visit"])("refuses a new legacy %s award before all writes", async (pricingBasis) => {
    state.bid = { ...state.bid!, pricingBasis, amountCents: 45000 };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toMatchObject({ status: 409 });
    expect(state.batches).toEqual([]);
    expect(state.bid).toMatchObject({ pricingBasis, amountCents: 45000 });
  });

  it.each(["per_home", "per_visit"])("keeps accepted legacy %s agreement idempotence", async (pricingBasis) => {
    state.bid = { ...state.bid!, pricingBasis };
    state.request = { ...state.request!, status: "awarded", agreement: { id: "historic-agreement", bidId: "bid-1" } };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).resolves.toBe("historic-agreement");
    expect(state.batches).toEqual([]);
  });

  it("checks manager authorization before exposing the legacy pricing refusal", async () => {
    state.managerAssignment = null;
    state.bid = { ...state.bid!, pricingBasis: "per_visit" };
    await expect(awardBid("outsider", "request-1", { bidId: "bid-1" })).rejects.toMatchObject({ status: 403 });
    expect(state.batches).toEqual([]);
  });

  it("performs the entire award as one transaction batch", async () => {
    const agreementId = await awardBid("manager-1", "request-1", { bidId: "bid-1" });
    expect(agreementId).toBeTruthy();
    expect(state.batches).toHaveLength(1);

    const batch = state.batches[0];
    const byModel = (model: string, action?: string) =>
      batch.filter((item) => item.model === model && (!action || item.action === action));

    // Exactly one bid accepted, the rest rejected in the same commit.
    expect(byModel("serviceBid", "update")).toHaveLength(1);
    expect(byModel("serviceBid", "updateMany")).toHaveLength(1);
    const rejectOthers = byModel("serviceBid", "updateMany")[0];
    expect(rejectOthers.args).toMatchObject({
      where: { requestId: "request-1", status: "submitted", id: { not: "bid-1" } },
      data: expect.objectContaining({ status: "rejected" }),
    });

    // Agreement snapshot, materialized occurrences and visits, audit entry.
    const agreement = byModel("serviceAgreement", "create")[0];
    expect(agreement.args).toMatchObject({
      data: expect.objectContaining({
        requestId: "request-1",
        bidId: "bid-1",
        amountCents: 45_000,
        lockedHomeCount: 2,
      }),
    });
    const occurrences = byModel("serviceOccurrence", "createMany")[0];
    expect((occurrences.args.data as unknown[]).length).toBe(3);
    const visits = byModel("serviceVisit", "createMany")[0];
    expect((visits.args.data as unknown[]).length).toBe(6);
    expect(byModel("adminAuditLog", "create")).toHaveLength(1);

    // Winner, loser, and resident notifications ride in the same commit.
    const notifications = byModel("notification", "createMany")[0];
    const rows = notifications.args.data as Array<{ userId: string; dedupeKey: string }>;
    expect(rows.map((row) => row.userId)).toEqual(
      expect.arrayContaining(["provider-1", "provider-2", "resident-1"]),
    );
    expect((notifications.args as { skipDuplicates?: boolean }).skipDuplicates).toBe(true);
  });

  it("accepts an authorized award while bidding is still open", async () => {
    state.request = { ...state.request!, status: "open_for_bids" };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).resolves.toBeTypeOf("string");
    expect(state.batches).toHaveLength(1);
    expect(state.batches[0][0]).toMatchObject({ model: "hoaServiceRequest", action: "update", args: { where: { status: "open_for_bids", updatedAt: state.request.updatedAt, participantsLockedAt: { not: null } }, data: { status: "awarded", biddingClosesAt: expect.any(Date) } } });
    expect(state.batches[0][1]).toMatchObject({ model: "managerAuthority", action: "assert" });
  });
  it("retains refusal when participating homes have not been locked", async () => {
    state.request = { ...state.request!, status: "open_for_bids", participantsLockedAt: null };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toThrow(/locked/);
    expect(state.batches).toHaveLength(0);
  });

  it("returns the existing agreement for a repeated award of the same bid", async () => {
    state.request = {
      ...state.request!,
      status: "awarded",
      agreement: { id: "agreement-1", bidId: "bid-1" },
    };
    // An expired credential blocks new work, not retrieval of an accepted award.
    state.providerUser = { ...state.providerUser!, providerProfile: { accountStatus: "active" } };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).resolves.toBe(
      "agreement-1",
    );
    expect(state.batches).toHaveLength(0);
  });

  it("rejects a second award for a different bid", async () => {
    state.request = {
      ...state.request!,
      status: "awarded",
      agreement: { id: "agreement-1", bidId: "bid-1" },
    };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-2" })).rejects.toThrow(
      "different bid",
    );
  });

  it("refuses when the winning provider is no longer active", async () => {
    state.providerUser = {
      id: "provider-1",
      email: "provider@example.com",
      providerProfile: { accountStatus: "suspended" },
    };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toThrow(
      HoaWorkflowError,
    );
    expect(state.batches).toHaveLength(0);
  });

  it.each([
    { licenseDocument: null },
    { insuranceExpiresAt: null },
    { licenseExpiresAt: new Date("2000-01-01") },
    { insuranceVerifiedDocumentChecksum: "unreviewed-replacement" },
  ])("refuses a new award for incomplete, expired or replaced evidence before any writes: %j", async (change) => {
    state.providerUser!.providerProfile = { accountStatus: "active", ...approvedProviderVerification(), ...change };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toMatchObject({ status: 409 });
    expect(state.batches).toEqual([]);
  });

  it("refuses approved insurance below this HOA's required coverage", async () => {
    state.request!.community = { id: "hoa-1", name: "Cedar Park HOA", type: "hoa",
      hoaProfile: { minimumInsuranceCoverageCents: 200_000_000, requiresAdditionalInsured: false } };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toMatchObject({ status: 409 });
    expect(state.batches).toEqual([]);
  });

  it("requires the HOA's additional-insured condition even for otherwise current approved insurance", async () => {
    const credentials = approvedProviderVerification();
    credentials.insuranceAdditionalInsured = false;
    credentials.insuranceDocument.credentialAdditionalInsured = false;
    state.providerUser!.providerProfile = { accountStatus: "active", ...credentials };
    state.request!.community = { id: "hoa-1", name: "Cedar Park HOA", type: "hoa",
      hoaProfile: { minimumInsuranceCoverageCents: 100_000_000, requiresAdditionalInsured: true } };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toMatchObject({ status: 409 });
    expect(state.batches).toEqual([]);
  });

  it("fails closed when the HOA's insurance policy cannot be read", async () => {
    state.request!.community = { id: "hoa-1", name: "Cedar Park HOA", type: "hoa", hoaProfile: null };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).rejects.toMatchObject({ status: 409 });
    expect(state.batches).toEqual([]);
  });

  it("permits a new award when current approved insurance meets both HOA conditions exactly", async () => {
    state.request!.community = { id: "hoa-1", name: "Cedar Park HOA", type: "hoa",
      hoaProfile: { minimumInsuranceCoverageCents: 100_000_000, requiresAdditionalInsured: true } };
    await expect(awardBid("manager-1", "request-1", { bidId: "bid-1" })).resolves.toBeTypeOf("string");
    expect(state.batches).toHaveLength(1);
  });
});

describe("notifications", () => {
  it("hashes content deterministically so retries dedupe and changes do not", () => {
    expect(contentHash(["2026-09-01", "09:00", 1])).toBe(contentHash(["2026-09-01", "09:00", 1]));
    expect(contentHash(["2026-09-01", "09:00", 1])).not.toBe(
      contentHash(["2026-09-01", "10:00", 1]),
    );
  });

  it("creates in-app rows always and outbox rows only for email recipients", () => {
    const ops = buildNotificationOps([
      {
        userId: "user-1",
        email: "user1@example.com",
        kind: "award",
        title: "Provider selected",
        body: "Your HOA chose a provider.",
        dedupeKey: "award:r1:user-1",
      },
      {
        userId: "user-2",
        email: null,
        kind: "award",
        title: "Provider selected",
        body: "Your HOA chose a provider.",
        dedupeKey: "award:r1:user-2",
      },
    ]) as unknown as Op[];

    expect(ops).toHaveLength(2);
    const [notifications, outbox] = ops;
    expect(notifications.model).toBe("notification");
    expect((notifications.args.data as unknown[]).length).toBe(2);
    expect(outbox.model).toBe("outboxEvent");
    const outboxRows = outbox.args.data as Array<{ dedupeKey: string }>;
    expect(outboxRows).toHaveLength(1);
    expect(outboxRows[0].dedupeKey).toBe("email:award:r1:user-1");
  });

  it("returns no operations for an empty intent list", () => {
    expect(buildNotificationOps([])).toHaveLength(0);
  });

  it("keeps opted-out homeowners in-app without creating an email", async () => {
    state.emailOptOutUserIds = ["resident-1"];
    const ops = (await buildPreferenceAwareNotificationOps([
      {
        userId: "resident-1",
        email: "resident1@example.com",
        kind: "schedule",
        title: "Schedule updated",
        body: "Your time changed.",
        dedupeKey: "schedule:test:resident-1",
      },
    ])) as unknown as Op[];

    expect(ops).toHaveLength(1);
    expect(ops[0].model).toBe("notification");
  });

  it("still emails required account security notices", async () => {
    state.emailOptOutUserIds = ["resident-1"];
    const ops = (await buildPreferenceAwareNotificationOps([
      {
        userId: "resident-1",
        email: "resident1@example.com",
        emailPolicy: "required",
        kind: "security",
        title: "Access changed",
        body: "Your access changed.",
        dedupeKey: "security:test:resident-1",
      },
    ])) as unknown as Op[];

    expect(ops.map((operation) => operation.model)).toEqual([
      "notification",
      "outboxEvent",
    ]);
  });
});

describe("sandbox payment notification links", () => {
  it("uses only the explicit sandbox origin, not the production fallback", () => {
    vi.stubEnv("STRIPE_TEST_APP_URL", "https://sandbox.example.invalid/ignored-path");
    vi.stubEnv("APP_URL", "https://production.example.invalid");
    const ops = buildNotificationOps([{ userId: "payer", email: "payer@example.invalid", kind: "account", emailLinkOrigin: "stripe_test", title: "Payment", body: "Sign in", linkPath: "/app/homeowner/billing/payments/visit", dedupeKey: "payment-notice" }]) as unknown as Op[];
    expect(JSON.stringify(ops)).toContain("https://sandbox.example.invalid/app/homeowner/billing/payments/visit");
    expect(JSON.stringify(ops)).not.toContain("https://production.example.invalid");
  });
  it.each(["", "http://public.example.invalid", "https://user:pass@example.invalid", "https://example.invalid?token=secret"])("rejects missing or unsafe configured origin %s", origin => {
    vi.stubEnv("STRIPE_TEST_APP_URL", origin);
    expect(() => buildNotificationOps([{ userId: "payer", email: "payer@example.invalid", kind: "account", emailLinkOrigin: "stripe_test", title: "Payment", body: "Sign in", linkPath: "/app/homeowner/billing", dedupeKey: "payment-notice" }])).toThrow();
  });
});
