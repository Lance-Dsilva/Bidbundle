import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ request: vi.fn(), membership: vi.fn(), payer: vi.fn(), readConsent: vi.fn(), requiredConsent: vi.fn(), createConsent: vi.fn(), count: vi.fn(), readParticipation: vi.fn(), createParticipation: vi.fn(), updateParticipation: vi.fn(), createCard: vi.fn(), updateRequest: vi.fn(), raw: vi.fn(), createCustomer: vi.fn(), createSetup: vi.fn(), retrieveSetup: vi.fn(), notify: vi.fn(), cards: vi.fn(), exactCards: vi.fn(), retrieveMethod: vi.fn(), analyticsConsent: vi.fn(), analyticsEvent: vi.fn(), captureJoined: vi.fn(), order: [] as string[] }));
vi.mock("stripe", () => ({ default: class {
  customers = { create: m.createCustomer };
  paymentMethods = { retrieve: m.retrieveMethod };
  setupIntents = { create: m.createSetup, retrieve: m.retrieveSetup };
} }));
vi.mock("@/lib/server/product-analytics-enrollment", () => ({ captureJoinedProductEvent: m.captureJoined }));
vi.mock("@/lib/server/price-ladder", () => ({ notifyPriceLadderUnlock: m.notify }));
vi.mock("@/lib/server/db", () => {
  const tx = {
    $queryRaw: m.raw,
    productAnalyticsConsent: { findUnique: m.analyticsConsent },
    productAnalyticsEvent: { upsert: m.analyticsEvent },
    hoaServiceRequest: { findUnique: m.request, update: m.updateRequest },
    communityMembership: { findFirst: m.membership },
    user: { findUnique: m.payer, findUniqueOrThrow: m.payer, updateMany: vi.fn() },
    enrollmentBillingConsent: { findUnique: m.readConsent, findUniqueOrThrow: m.requiredConsent, create: m.createConsent },
    hoaRequestParticipation: { findFirst: m.readParticipation, count: m.count, create: m.createParticipation, update: m.updateParticipation },
    enrollmentBillingCard: { create: m.createCard, findMany: m.cards },
    stripeTestCard: { findMany: m.exactCards },
  };
  return { db: { ...tx, $transaction: async (fn: (client: typeof tx) => unknown) => { const result = await fn(tx); m.order.push("commit"); return result; } } };
});
import { getEnrollmentBillingOffer, startEnrollmentBilling, confirmEnrollmentBilling } from "@/lib/server/enrollment-billing";

const commitment = { id: "commitment", providerUserId: "provider", scope: "Two complete visits", acceptedAt: new Date("2026-01-01"), guaranteedPerHomeCents: 12000 };
const request = { id: "request", communityId: "community", community: { type: "hoa", status: "active" }, kind: "optional_group", status: "collecting_interest", poolTemplate: null, participantsLockedAt: null, enrollmentClosesAt: new Date("2099-01-01"), stripeTestEnrollmentRequired: true, category: "cleaning", description: "Two visits", totalOccurrences: 2, recurrenceIntervalDays: null, recurrenceLabel: null, startDate: null, requiresAfterPhoto: true, title: "Service", maxHomes: 5, priceCommitment: commitment };
const membership = { id: "membership", unitId: "unit", userId: "payer", communityId: "community", status: "active" };
const payer = { role: "homeowner", stripeTestCustomerId: "cus_owned" };
const method = { id: "pm_owned", livemode: false, customer: "cus_owned", card: { brand: "visa", last4: "4242" } };
let accepted: { id: string; requestId: string; payerUserId: string; unitId: string; membershipId: string; commitmentId: string; providerUserId: string; maximumCents: number; currency: string; termsToken: string; termsVersion: string; revokedAt: Date | null; acceptedAt: Date; card: null | { setupIntentId: string } };
let setup: { id: string; livemode: boolean; status: string; customer: string; client_secret: string; payment_method: typeof method; metadata: { bundleenEnrollmentConsentId: string; bundleenTermsToken: string } };
beforeEach(async () => {
  vi.resetAllMocks(); m.order = []; vi.stubEnv("STRIPE_TEST_PAYMENTS", "1"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  m.cards.mockResolvedValue([]); m.exactCards.mockResolvedValue([]);
  m.request.mockResolvedValue(request); m.membership.mockResolvedValue(membership); m.payer.mockResolvedValue(payer); m.count.mockResolvedValue(0); m.readParticipation.mockResolvedValue(null);
  const offer = await getEnrollmentBillingOffer("payer", "request");
  accepted = { id: "consent", requestId: "request", payerUserId: "payer", unitId: "unit", membershipId: "membership", commitmentId: "commitment", providerUserId: "provider", maximumCents: 12000, currency: "usd", termsToken: offer.termsToken, termsVersion: "capped-completed-visit-v2;bundleen-fee-on-top:1000bps:min200", revokedAt: null, acceptedAt: new Date("2026-01-02"), card: null };
  setup = { id: "seti_owned", livemode: false, status: "succeeded", customer: "cus_owned", client_secret: "seti_owned_secret_fixture", payment_method: method, metadata: { bundleenEnrollmentConsentId: "consent", bundleenTermsToken: accepted.termsToken } };
  m.readConsent.mockResolvedValue(accepted); m.requiredConsent.mockResolvedValue(accepted); m.createConsent.mockResolvedValue(accepted);
  m.createSetup.mockResolvedValue(setup); m.retrieveSetup.mockResolvedValue(setup);
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it("binds setup to the precise accepted capped consent and original customer", async () => {
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken)).resolves.toEqual({ clientSecret: setup.client_secret });
  expect(m.createSetup).toHaveBeenCalledWith({ customer: "cus_owned", usage: "off_session", allowed_payment_method_types: ["card"], metadata: setup.metadata }, { idempotencyKey: "enrollment_setup_consent" });
  expect(m.createParticipation).not.toHaveBeenCalled();
});
it("saves new versioned cap consent before any setup and persists request policy", async () => {
  m.readConsent.mockResolvedValueOnce(null); m.request.mockResolvedValue({ ...request, stripeTestEnrollmentRequired: false });
  await startEnrollmentBilling("payer", "request", "consent", accepted.termsToken);
  expect(m.updateRequest).toHaveBeenCalledWith({ where: { id: "request" }, data: { stripeTestEnrollmentRequired: true } });
  expect(m.createConsent.mock.calls[0][0].data).toMatchObject({ maximumCents: 12000, providerUserId: "provider", membershipId: "membership", unitId: "unit", termsVersion: "capped-completed-visit-v2;bundleen-fee-on-top:1000bps:min200" });
  expect(m.createConsent.mock.invocationCallOrder[0]).toBeLessThan(m.createSetup.mock.invocationCallOrder[0]);
});
it("requires a fresh acceptance when a new consent's displayed price is stale", async () => {
  m.readConsent.mockResolvedValueOnce(null); m.request.mockResolvedValue({ ...request, priceCommitment: { ...commitment, guaranteedPerHomeCents: 10000 } });
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken)).rejects.toMatchObject({ status: 409 });
  expect(m.createSetup).not.toHaveBeenCalled();
});
it("allows a lower reached price under an already accepted cap", async () => {
  m.request.mockResolvedValue({ ...request, priceCommitment: { ...commitment, guaranteedPerHomeCents: 10000 } });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).resolves.toEqual({ joined: true });
  expect(m.createParticipation).toHaveBeenCalledWith({ data: { requestId: "request", unitId: "unit", response: "joined", userId: "payer", enrollmentConsentId: "consent" } });
});
it("rejects a raised price above the accepted cap", async () => {
  m.request.mockResolvedValue({ ...request, priceCommitment: { ...commitment, guaranteedPerHomeCents: 13000 } });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createCard).not.toHaveBeenCalled(); expect(m.createParticipation).not.toHaveBeenCalled();
});
it.each([{ payerUserId: "other" }, { requestId: "other" }, { revokedAt: new Date() }])("refuses old or unowned consent before retrieving setup %j", async delta => {
  m.readConsent.mockResolvedValue({ ...accepted, ...delta });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 404 });
  expect(m.retrieveSetup).not.toHaveBeenCalled();
});
it.each([
  { livemode: true }, { status: "requires_action" }, { customer: "cus_other" },
  { metadata: { bundleenEnrollmentConsentId: "old-withdrawn-consent", bundleenTermsToken: "old" } },
  { payment_method: { ...method, livemode: true } }, { payment_method: { ...method, card: null } },
  { payment_method: "pm_unexpanded" },
])("rejects a setup not confirmed for this exact consent/card %j", async delta => {
  m.retrieveSetup.mockResolvedValue({ ...setup, ...delta });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createCard).not.toHaveBeenCalled(); expect(m.createParticipation).not.toHaveBeenCalled();
});
it("rejects a matching setup/method owned by another Stripe customer", async () => {
  m.retrieveSetup.mockResolvedValue({ ...setup, customer: "cus_other", payment_method: { ...method, customer: "cus_other" } });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createParticipation).not.toHaveBeenCalled();
});
it.each([{ scope: "Changed service" }, { providerUserId: "other-provider" }])("rejects changed provider/service terms after setup %j", async delta => {
  m.request.mockResolvedValue({ ...request, priceCommitment: { ...commitment, ...delta } });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createParticipation).not.toHaveBeenCalled();
});
it("rechecks membership after acquiring locks", async () => {
  m.membership.mockResolvedValueOnce(membership).mockResolvedValueOnce({ ...membership, id: "replacement-membership" });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createParticipation).not.toHaveBeenCalled();
});
it("rejects consent revoked while setup verification is in flight", async () => {
  m.requiredConsent.mockResolvedValue({ ...accepted, revokedAt: new Date() });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createParticipation).not.toHaveBeenCalled();
});
it("does not rewrite card timestamps or notify again on identical joined retry", async () => {
  m.requiredConsent.mockResolvedValue({ ...accepted, card: { setupIntentId: "seti_owned" } });
  m.readParticipation.mockResolvedValue({ response: "joined", userId: "payer", enrollmentConsentId: "consent" });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).resolves.toEqual({ joined: true });
  expect(m.createCard).not.toHaveBeenCalled(); expect(m.updateParticipation).not.toHaveBeenCalled(); expect(m.notify).not.toHaveBeenCalled();
});
it("returns identical completed enrollment after enrollment closes without new writes", async () => {
  m.request.mockResolvedValue({ ...request, status: "open_for_bids", participantsLockedAt: new Date(), enrollmentClosesAt: new Date("2000-01-01") });
  m.requiredConsent.mockResolvedValue({ ...accepted, card: { setupIntentId: "seti_owned" } });
  m.readParticipation.mockResolvedValue({ response: "joined", userId: "payer", enrollmentConsentId: "consent" });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).resolves.toEqual({ joined: true });
  expect(m.createCard).not.toHaveBeenCalled(); expect(m.createParticipation).not.toHaveBeenCalled(); expect(m.updateParticipation).not.toHaveBeenCalled();
});
it("rejects a new enrollment after the deadline even with a previously verified setup", async () => {
  m.request.mockResolvedValue({ ...request, enrollmentClosesAt: new Date("2000-01-01") });
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createCard).not.toHaveBeenCalled(); expect(m.createParticipation).not.toHaveBeenCalled();
});
it("does not disclose a setup secret after its current customer changes during Stripe access", async () => {
  m.createSetup.mockImplementationOnce(async () => {
    m.payer.mockResolvedValue({ ...payer, stripeTestCustomerId: "cus_replaced" });
    return setup;
  });
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken)).rejects.toMatchObject({ status: 409 });
});
it("rejects capacity reached before card persistence or enrollment", async () => {
  m.count.mockResolvedValue(5);
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toMatchObject({ status: 409 });
  expect(m.createCard).not.toHaveBeenCalled(); expect(m.createParticipation).not.toHaveBeenCalled();
});
it.each([{ role: "provider" }, { role: "admin" }])("rejects a nonresident identity %j", async delta => {
  m.payer.mockResolvedValue({ ...payer, ...delta });
  await expect(getEnrollmentBillingOffer("payer", "request")).rejects.toMatchObject({ status: 404 });
});
it("fails closed on live credentials before enrollment mutations", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken)).rejects.toMatchObject({ status: 503 });
  expect(m.createConsent).not.toHaveBeenCalled(); expect(m.createSetup).not.toHaveBeenCalled();
});

const oldCard = { consentId: "old-consent", setupIntentId: "seti_old", customerId: "cus_owned", paymentMethodId: "pm_owned", brand: "visa", last4: "4242" };
async function savedReference() { m.cards.mockResolvedValue([oldCard]); const offer = await getEnrollmentBillingOffer("payer", "request"); return offer.savedCards[0].reference; }
it("offers only opaque descriptions from the current payer customer", async () => {
  const reference = await savedReference();
  expect(reference).toMatch(/^[a-f0-9]{64}$/);
  expect(m.cards).toHaveBeenLastCalledWith(expect.objectContaining({ where: { stripeMode: "test", customerId: "cus_owned", consent: { payerUserId: "payer" } } }));
  expect(m.exactCards).toHaveBeenLastCalledWith(expect.objectContaining({ where: { stripeMode: "test", customerId: "cus_owned", payerUserId: "payer" } }));
  expect(JSON.stringify((await getEnrollmentBillingOffer("payer", "request")).savedCards)).not.toMatch(/pm_owned|seti_old|cus_owned/);
});
it("reuses the owned card through a fresh consent-bound off-session setup without joining or charging", async () => {
  const reference = await savedReference(); m.readConsent.mockResolvedValue(null);
  m.retrieveMethod.mockResolvedValue({ ...method, type: "card" });
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken, reference)).resolves.toMatchObject({ usingSavedCard: true });
  expect(m.createConsent).toHaveBeenCalled();
  expect(m.retrieveMethod).toHaveBeenCalledWith("pm_owned");
  expect(m.createSetup).toHaveBeenCalledWith(expect.objectContaining({ payment_method: "pm_owned", usage: "off_session", metadata: setup.metadata }), { idempotencyKey: "enrollment_setup_consent" });
  expect(m.createParticipation).not.toHaveBeenCalled();
});
it("rejects a foreign or stale opaque source before calling Stripe", async () => {
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken, "b".repeat(64))).rejects.toMatchObject({ status: 409 });
  expect(m.retrieveMethod).not.toHaveBeenCalled(); expect(m.createSetup).not.toHaveBeenCalled();
});
it.each([{ customer: null }, { customer: "cus_foreign" }, { livemode: true }, { type: "us_bank_account" }, { id: "pm_other" }, { card: null }])("rejects changed processor saved-card identity %j", async change => {
  const reference = await savedReference(); m.retrieveMethod.mockResolvedValue({ ...method, type: "card", ...change });
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken, reference)).rejects.toMatchObject({ status: 409 });
  expect(m.createSetup).not.toHaveBeenCalled();
});

it("rejects unexpected setup selection rather than verifying another card", async () => {
 const reference = await savedReference(); m.retrieveMethod.mockResolvedValue({ ...method, type: "card" });
 m.createSetup.mockResolvedValue({ ...setup, payment_method: "pm_other" });
 await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken, reference)).rejects.toMatchObject({ status: 503 });
 expect(m.createParticipation).not.toHaveBeenCalled();
});
it("saved-card setup retry retains exact consent and Stripe idempotency identity", async () => {
 const reference = await savedReference(); m.retrieveMethod.mockResolvedValue({ ...method, type: "card" });
 await startEnrollmentBilling("payer", "request", "consent", accepted.termsToken, reference);
 await startEnrollmentBilling("payer", "request", "consent", accepted.termsToken, reference);
 expect(m.createSetup.mock.calls[0]).toEqual(m.createSetup.mock.calls[1]);
 expect(m.createParticipation).not.toHaveBeenCalled();
});

it("does not release a setup secret after independent consent revocation during final shared authorization", async () => {
  const authorize = vi.fn().mockImplementation(async () => { if (authorize.mock.calls.length === 2) m.requiredConsent.mockResolvedValue({ ...accepted, revokedAt: new Date() }); });
  await expect(startEnrollmentBilling("payer", "request", "consent", accepted.termsToken, undefined, authorize)).rejects.toMatchObject({ status: 409 });
  expect(authorize).toHaveBeenCalledTimes(2);
  expect(m.createParticipation).not.toHaveBeenCalled();
});
it("rejects revoked shared capability before any enrollment write during confirmation", async () => {
  const authorize = vi.fn().mockRejectedValue(new Error("Shared capability revoked"));
  await expect(confirmEnrollmentBilling("payer", "request", "consent", setup.id, authorize)).rejects.toThrow("Shared capability revoked");
  expect(m.createCard).not.toHaveBeenCalled(); expect(m.createParticipation).not.toHaveBeenCalled();
});

describe("consented enrollment card milestone", () => {
  const verifiedAt = new Date("2026-01-03");
  beforeEach(() => {
    vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "1"); vi.stubEnv("POSTHOG_PROJECT_KEY", "phc_fixture"); vi.stubEnv("POSTHOG_HOST", "https://us.i.posthog.com");
    m.createCard.mockResolvedValue({ consentId: "consent", setupIntentId: "seti_owned", verifiedAt });
    m.analyticsConsent.mockImplementation(async () => { m.order.push("consent"); return { allowed: true, version: "product-analytics-v1", epoch: "analytics-grant", grantedAt: new Date("2026-01-01") }; });
  });
  it("keeps referral attribution in the join transaction while preserving postcommit analytics evidence", async () => {
    const participation = {id:"joined-row",requestId:"request",userId:"payer",response:"joined",updatedAt:verifiedAt};
    m.createParticipation.mockResolvedValue(participation);
    const attribute = vi.fn(async () => { m.order.push("referral"); });
    await confirmEnrollmentBilling("payer","request","consent","seti_owned",undefined,attribute);
    expect(attribute).toHaveBeenCalledOnce();
    expect(m.createParticipation.mock.invocationCallOrder[0]).toBeLessThan(attribute.mock.invocationCallOrder[0]);
    expect(attribute.mock.invocationCallOrder[0]).toBeLessThan(m.notify.mock.invocationCallOrder[0]);
    expect(m.order).toEqual(["referral","commit","consent","commit"]);
    expect(m.analyticsEvent.mock.calls[0][0].create.event).toBe("card_saved");
    expect(m.captureJoined).toHaveBeenCalledWith("payer","request","community",participation);
  });
  it("does not emit analytics for a referral callback that rolls the join back", async () => {
    const attribute = vi.fn().mockRejectedValue(new Error("attribution rollback"));
    await expect(confirmEnrollmentBilling("payer","request","consent","seti_owned",undefined,attribute)).rejects.toThrow("attribution rollback");
    expect(m.notify).not.toHaveBeenCalled();expect(m.analyticsEvent).not.toHaveBeenCalled();expect(m.captureJoined).not.toHaveBeenCalled();
  });
  it("does not reattribute or remeasure an already-joined confirmation", async () => {
    m.requiredConsent.mockResolvedValue({...accepted,card:{setupIntentId:"seti_owned",verifiedAt}});
    m.readParticipation.mockResolvedValue({response:"joined",userId:"payer",enrollmentConsentId:"consent"});
    const attribute=vi.fn();
    await confirmEnrollmentBilling("payer","request","consent","seti_owned",undefined,attribute);
    expect(attribute).not.toHaveBeenCalled();expect(m.analyticsEvent).not.toHaveBeenCalled();expect(m.captureJoined).not.toHaveBeenCalled();
  });
  it("captures only after committed card/join with original time and payer consent", async () => {
    await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned");
    expect(m.order).toEqual(["commit", "consent", "commit"]);
    expect(m.analyticsConsent).toHaveBeenCalledWith({ where: { userId: "payer" } });
    expect(m.analyticsEvent).toHaveBeenCalledWith({ where: { id: expect.any(String) }, create: expect.objectContaining({ event: "card_saved", userId: "payer", occurredAt: verifiedAt, consentEpoch: "analytics-grant", properties: { requestId: "request", communityId: "community", role: "homeowner" } }), update: {} });
    expect(JSON.stringify(m.analyticsEvent.mock.calls)).not.toMatch(/seti_owned|pm_owned|cus_owned|4242|visa|Two visits|"unit"/);
    expect(m.notify.mock.invocationCallOrder[0]).toBeLessThan(m.analyticsEvent.mock.invocationCallOrder[0]);
  });
  it("does not capture a card or join rolled back by a later transaction failure", async () => {
    m.notify.mockRejectedValueOnce(new Error("rollback"));
    await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toThrow("rollback");
    expect(m.analyticsConsent).not.toHaveBeenCalled(); expect(m.analyticsEvent).not.toHaveBeenCalled();
  });
  it("does not recapture or refresh time on an identical successful confirmation", async () => {
    await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned");
    m.requiredConsent.mockResolvedValue({ ...accepted, card: { setupIntentId: "seti_owned", verifiedAt } });
    m.readParticipation.mockResolvedValue({ response: "joined", userId: "payer", enrollmentConsentId: "consent" });
    await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned");
    expect(m.analyticsEvent).toHaveBeenCalledOnce(); expect(m.createCard).toHaveBeenCalledOnce();
  });
  it.each(["absent", "revoked", "old-version", "later-grant"])("suppresses %s analytics consent independently of billing consent", async kind => {
    m.analyticsConsent.mockResolvedValue(kind === "absent" ? null : { allowed: kind !== "revoked", version: kind === "old-version" ? "old" : "product-analytics-v1", epoch: "new", grantedAt: new Date(kind === "later-grant" ? "2026-01-04" : "2026-01-01") });
    await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).resolves.toEqual({ joined: true }); expect(m.analyticsEvent).not.toHaveBeenCalled();
  });
  it.each([undefined, new Date("invalid"), new Date("2100-01-01")])("suppresses missing/invalid/future saved time", async time => {
    m.createCard.mockResolvedValue({ consentId: "consent", setupIntentId: "seti_owned", verifiedAt: time });
    await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned"); expect(m.analyticsEvent).not.toHaveBeenCalled();
  });
  it.each([{ consentId: "other" }, { setupIntentId: "other" }])("suppresses mismatched persisted card %j", async delta => {
    m.createCard.mockResolvedValue({ consentId: "consent", setupIntentId: "seti_owned", verifiedAt, ...delta });
    await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned"); expect(m.analyticsEvent).not.toHaveBeenCalled();
  });
  it("uses a stable event identity for the same stored billing-consent/card binding", async () => {
    await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned");
    await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned");
    expect(m.analyticsEvent.mock.calls[0][0].where.id).toBe(m.analyticsEvent.mock.calls[1][0].where.id);
    expect(m.analyticsEvent.mock.calls[0][0].create.occurredAt).toEqual(verifiedAt);
  });
  it("does not fail successful enrollment when optional analytics is unavailable", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {}); m.analyticsEvent.mockRejectedValueOnce(new Error("offline"));
    await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).resolves.toEqual({ joined: true });
  });
  it("does not query analytics consent when collection is disabled", async () => {
    vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "0"); await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned"); expect(m.analyticsConsent).not.toHaveBeenCalled();
  });
});
it("captures a capped join from the committed returned participation", async () => {
  const participation = { id: "joined-row", requestId: "request", userId: "payer", response: "joined", updatedAt: new Date("2026-01-03") };
  m.createParticipation.mockResolvedValue(participation);
  await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned");
  expect(m.captureJoined).toHaveBeenCalledWith("payer", "request", "community", participation);
  expect(m.notify.mock.invocationCallOrder[0]).toBeLessThan(m.captureJoined.mock.invocationCallOrder[0]);
});
it("does not recapture an identical capped-enrollment retry", async () => {
  m.requiredConsent.mockResolvedValue({ ...accepted, card: { setupIntentId: "seti_owned" } });
  m.readParticipation.mockResolvedValue({ response: "joined", userId: "payer", enrollmentConsentId: "consent" });
  await confirmEnrollmentBilling("payer", "request", "consent", "seti_owned");
  expect(m.captureJoined).not.toHaveBeenCalled();
});
it("does not capture capped enrollment rolled back after writing participation", async () => {
  m.createParticipation.mockResolvedValue({id:"joined-row"}); m.notify.mockRejectedValueOnce(new Error("rollback"));
  await expect(confirmEnrollmentBilling("payer", "request", "consent", "seti_owned")).rejects.toThrow("rollback");
  expect(m.captureJoined).not.toHaveBeenCalled();
});
describe("join start milestone",()=>{
 beforeEach(()=>{vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","1");vi.stubEnv("POSTHOG_PROJECT_KEY","phc_fixture");vi.stubEnv("POSTHOG_HOST","https://us.i.posthog.com");m.analyticsConsent.mockResolvedValue({allowed:true,version:"product-analytics-v1",epoch:"grant",grantedAt:new Date("2026-01-01")});});
 it("captures new committed acceptance even if later processor setup fails",async()=>{m.readConsent.mockResolvedValueOnce(null);m.createSetup.mockRejectedValueOnce(new Error("processor offline"));await expect(startEnrollmentBilling("payer","request","consent",accepted.termsToken)).rejects.toThrow("processor offline");expect(m.analyticsEvent.mock.calls[0][0].create).toMatchObject({event:"join_started",occurredAt:accepted.acceptedAt,properties:{requestId:"request",communityId:"community",role:"homeowner"}});});
 it("does not count setup retries as new starts",async()=>{await startEnrollmentBilling("payer","request","consent",accepted.termsToken);expect(m.analyticsEvent).not.toHaveBeenCalled();});
 it("does not capture an acceptance transaction failure",async()=>{m.readConsent.mockResolvedValueOnce(null);m.createConsent.mockRejectedValueOnce(new Error("rollback"));await expect(startEnrollmentBilling("payer","request","consent",accepted.termsToken)).rejects.toThrow("rollback");expect(m.analyticsEvent).not.toHaveBeenCalled();});
});
it("captures capped enrollment tier recipients after commit independently of joining payer",async()=>{vi.stubEnv("PRODUCT_ANALYTICS_ENABLED","1");vi.stubEnv("POSTHOG_PROJECT_KEY","phc_fixture");vi.stubEnv("POSTHOG_HOST","https://us.i.posthog.com");m.analyticsConsent.mockResolvedValue({allowed:true,version:"product-analytics-v1",epoch:"grant",grantedAt:new Date("2026-01-01")});m.notify.mockResolvedValue([{userId:"neighbor",requestId:"request",communityId:"community",commitmentId:"c",minHomes:2,createdAt:new Date("2026-01-03")}]);await confirmEnrollmentBilling("payer","request","consent","seti_owned");expect(m.analyticsEvent.mock.calls[0][0].create).toMatchObject({event:"tier_unlocked",userId:"neighbor"});expect(m.order[0]).toBe("commit");});

it("enrolls with live identities while preserving unrelated sandbox identities", async () => {
  vi.stubEnv("STRIPE_MODE", "live"); vi.stubEnv("NEXT_PUBLIC_STRIPE_MODE", "live");
  vi.stubEnv("STRIPE_PAYMENTS_ENABLED", "1"); vi.stubEnv("STRIPE_TEST_PAYMENTS", "0");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture"); vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_live_fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_fixture"); vi.stubEnv("STRIPE_CONNECT_WEBHOOK_SECRET", "whsec_fixture");
  m.request.mockResolvedValue({ ...request, stripeMode: "live" });
  m.payer.mockResolvedValue({ ...payer, stripeLiveCustomerId: "cus_live_owned" });
  const offer = await getEnrollmentBillingOffer("payer", "request");
  expect(offer.termsToken).not.toBe(accepted.termsToken);
  const liveConsent = { ...accepted, stripeMode: "live", termsToken: offer.termsToken };
  m.readConsent.mockResolvedValue(liveConsent); m.requiredConsent.mockResolvedValue(liveConsent); m.createConsent.mockResolvedValue(liveConsent);
  const liveSetup = { ...setup, livemode: true, customer: "cus_live_owned", payment_method: { ...method, livemode: true, customer: "cus_live_owned" }, metadata: { ...setup.metadata, bundleenTermsToken: offer.termsToken } };
  m.createSetup.mockResolvedValue(liveSetup); m.retrieveSetup.mockResolvedValue(liveSetup);
  m.createCard.mockResolvedValue({ stripeMode: "live", consentId: "consent", setupIntentId: setup.id });
  await expect(startEnrollmentBilling("payer", "request", "consent", offer.termsToken)).resolves.toEqual({ clientSecret: setup.client_secret });
  expect(m.createSetup.mock.calls[0][0].customer).toBe("cus_live_owned");
  await expect(confirmEnrollmentBilling("payer", "request", "consent", setup.id)).resolves.toEqual({ joined: true });
  expect(m.createCard.mock.calls[0][0].data.customerId).toBe("cus_live_owned");
  expect(m.createParticipation).toHaveBeenCalledOnce();
  m.request.mockResolvedValue({ ...request, stripeMode: "test" }); m.createSetup.mockClear();
  await expect(startEnrollmentBilling("payer", "request", "consent", offer.termsToken)).rejects.toMatchObject({ status: 409 });
  expect(m.createSetup).not.toHaveBeenCalled();
});
