import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  raw: vi.fn(), existing: vi.fn(), visit: vi.fn(), consent: vi.fn(), payer: vi.fn(), community: vi.fn(), create: vi.fn(),
  reserve: vi.fn(), enrollment: vi.fn(),
}));
vi.mock("@/lib/server/referral-credits", () => ({ reserveReferralCredit: m.reserve, recordReferralPaymentSuccess: vi.fn() }));
vi.mock("@/lib/server/enrollment-authorization", () => ({ readEnrollmentAuthorization: m.enrollment }));
vi.mock("stripe", () => ({ default: class { static errors = { StripeCardError: class extends Error {} }; } }));
vi.mock("@/lib/server/db", () => {
  const tx = {
    $queryRaw: m.raw,
    stripeTestPayment: { findUnique: m.existing, create: m.create },
    serviceVisit: { findUnique: m.visit },
    visitBillingConsent: { findUnique: m.consent },
    user: { findUnique: m.payer },
    community: { findUniqueOrThrow: m.community },
  };
  return { db: { ...tx, $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) } };
});

import { prepareStripeTestPayment } from "@/lib/server/stripe-test-payments";

const V2 = "completed-visit-charge-v2;bundleen-fee-on-top:1000bps:min200";
const completedAt = new Date("2026-12-01T18:00:00Z");
const before = new Date("2026-11-20T18:00:00Z");

function completedVisit(allocatedVisitCents: number) {
  return {
    id: "visit", recurringSubscriptionId: null, redoOfVisitId: null, status: "completed", completedAt, unitId: "unit",
    billingPayerUserId: "payer", allocatedVisitCents, occurrence: { sequence: 1, agreement: {
      id: "agreement", requestId: "request", communityId: "hoa", providerUserId: "provider", status: "active", currency: "usd", lockedHomeCount: 5,
      request: { kind: "optional_group", status: "in_progress", minHomes: 3, stripeTestEnrollmentRequired: false, totalOccurrences: 4 },
      community: { type: "hoa" },
      provider: { role: "provider", providerProfile: { accountStatus: "active", stripeTestPayoutStatus: "active", stripeTestAccountId: "acct_provider" } },
    } },
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  m.existing.mockResolvedValue(null);
  m.enrollment.mockResolvedValue(null);
  m.reserve.mockResolvedValue(null);
  m.visit.mockResolvedValue(completedVisit(3_250));
  m.consent.mockResolvedValue({ termsVersion: V2, termsToken: "terms", acceptedAt: before, testCard: { customerId: "cus_payer", paymentMethodId: "pm_payer", verifiedAt: before } });
  m.payer.mockResolvedValue({ stripeTestCustomerId: "cus_payer", email: "payer@example.invalid", isVerified: true });
  m.community.mockResolvedValue({ hoaRevenueShareBps: 0 });
  m.create.mockImplementation(async ({ data }: { data: unknown }) => data);
});
afterEach(() => vi.unstubAllEnvs());

it("charges provider price plus Bundleen fee and pays the provider in full", async () => {
  const row = await prepareStripeTestPayment("visit");
  expect(row).toMatchObject({ amountCents: 3_575, platformFeeCents: 325, providerAmountCents: 3_250, hoaShareCents: 0 });
});

it("ignores the legacy deducted PLATFORM_FEE_BPS setting", async () => {
  vi.stubEnv("PLATFORM_FEE_BPS", "500");
  expect(await prepareStripeTestPayment("visit")).toMatchObject({ amountCents: 3_575, providerAmountCents: 3_250 });
});

it("funds a 2% HOA share from the fee", async () => {
  m.community.mockResolvedValue({ hoaRevenueShareBps: 200 });
  expect(await prepareStripeTestPayment("visit")).toMatchObject({ amountCents: 3_575, hoaShareCents: 71, hoaRevenueShareBps: 200 });
});

it("stops for review when an HOA share above the 2% cap is configured", async () => {
  m.community.mockResolvedValue({ hoaRevenueShareBps: 500 });
  await expect(prepareStripeTestPayment("visit")).rejects.toMatchObject({ status: 409 });
  expect(m.create).not.toHaveBeenCalled();
});

it("limits referral credit to the Bundleen fee", async () => {
  await prepareStripeTestPayment("visit");
  expect(m.reserve).toHaveBeenCalledWith(expect.anything(), { kind: "visit", id: "visit" }, "payer", "hoa", 3_575, 325);
});

it("does not charge a consent accepted under the old deducted-fee terms", async () => {
  m.consent.mockResolvedValue({ termsVersion: "completed-visit-charge-v1", termsToken: "terms", acceptedAt: before, testCard: { customerId: "cus_payer", paymentMethodId: "pm_payer", verifiedAt: before } });
  await expect(prepareStripeTestPayment("visit")).rejects.toMatchObject({ status: 409 });
  expect(m.create).not.toHaveBeenCalled();
});

it("keeps charging the fee the resident accepted after the setting changes", async () => {
  vi.stubEnv("BUNDLEEN_FEE_BPS", "500");
  expect(await prepareStripeTestPayment("visit")).toMatchObject({ amountCents: 3_575, platformFeeCents: 325 });
});

it("uses the fee settings saved in a capped-enrollment consent", async () => {
  m.visit.mockResolvedValue({ ...completedVisit(3_250), occurrence: { ...completedVisit(3_250).occurrence, agreement: { ...completedVisit(3_250).occurrence.agreement, request: { ...completedVisit(3_250).occurrence.agreement.request, stripeTestEnrollmentRequired: true } } } });
  m.enrollment.mockResolvedValue({ id: "auth", feeConfig: { feeBps: 900, feeMinCents: 200 }, maximumCents: 13_000, termsToken: "terms", acceptedAt: before, card: { customerId: "cus_payer", paymentMethodId: "pm_payer", verifiedAt: before } });
  expect(await prepareStripeTestPayment("visit")).toMatchObject({ amountCents: 3_543, platformFeeCents: 293, providerAmountCents: 3_250, enrollmentAuthorizationId: "auth" });
});

it("applies the $2 minimum to a small visit", async () => {
  m.visit.mockResolvedValue(completedVisit(1_500));
  expect(await prepareStripeTestPayment("visit")).toMatchObject({ amountCents: 1_700, platformFeeCents: 200, providerAmountCents: 1_500 });
});

it("names the 2% cap when a community's HOA share is above it", async () => {
  m.community.mockResolvedValue({ hoaRevenueShareBps: 500 });
  await expect(prepareStripeTestPayment("visit")).rejects.toThrow("above the 2% cap");
});
