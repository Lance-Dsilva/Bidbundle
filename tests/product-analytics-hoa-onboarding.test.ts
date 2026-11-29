import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ANALYTICS_CONSENT_VERSION } from "@/lib/analytics/events";
const m = vi.hoisted(() => ({ transaction: vi.fn(), existing: vi.fn(), save: vi.fn(), consent: vi.fn(), enqueue: vi.fn(), query: vi.fn(), resolve: vi.fn(), savedId: null as string | null, createdAt: new Date("2026-01-02"), communityId: "hoa-1", order: [] as string[] }));
vi.mock("@/lib/server/db", () => ({ db: {
  community: { findUnique: vi.fn(async () => ({ id: "hoa-1", type: "hoa", status: "active" })) },
  hoaProfile: { findUnique: m.existing, upsert: m.save }, adminAuditLog: { create: vi.fn() }, $transaction: m.transaction,
} }));
vi.mock("@/lib/server/address-verification", () => ({ hasDistinctAddress: vi.fn(), isMaterialAddressChange: () => true, resolveForStorage: m.resolve }));
import { upsertHoaProfile } from "@/lib/server/hoa-units";
import { productEventUuid } from "@/lib/server/product-analytics";
import { hoaProfileSchema } from "@/lib/validation/hoa";
const input = hoaProfileSchema.parse({ legalName: "PRIVATE HOA NAME", addressLine1: "PRIVATE ADDRESS", locality: "Austin", region: "TX", postalCode: "78758", country: "US", timezone: "America/Chicago", totalHomes: 10 });
beforeEach(() => {
  vi.resetAllMocks(); m.savedId = null; m.createdAt = new Date("2026-01-02"); m.communityId = "hoa-1"; m.order = [];
  vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "1"); vi.stubEnv("POSTHOG_PROJECT_KEY", "phc_fixture"); vi.stubEnv("POSTHOG_HOST", "https://us.i.posthog.com");
  m.existing.mockResolvedValue(null);
  m.resolve.mockResolvedValue({ ...input, latitude: 30, longitude: -97, formattedAddress: "PRIVATE FORMATTED ADDRESS", placeId: "private-place", confidence: 1 });
  m.save.mockImplementation(args => ({ ...args.create, id: m.savedId ?? args.create.id, communityId: m.communityId, createdAt: m.createdAt, onboardingStatus: "draft" }));
  m.consent.mockResolvedValue({ allowed: true, version: ANALYTICS_CONSENT_VERSION, epoch: "grant", grantedAt: new Date("2026-01-01") });
  m.transaction.mockImplementation(async arg => {
    if (typeof arg === "function") { m.order.push("analytics"); return arg({ $queryRaw: m.query, productAnalyticsConsent: { findUnique: m.consent }, productAnalyticsEvent: { upsert: m.enqueue } }); }
    m.order.push("committed"); return arg;
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
it("captures first committed profile with persisted time, administrator consent and no profile PII", async () => {
  await upsertHoaProfile("admin-1", "hoa-1", input);
  const id = m.save.mock.calls[0][0].create.id;
  expect(m.order).toEqual(["committed", "analytics"]);
  expect(m.consent).toHaveBeenCalledWith({ where: { userId: "admin-1" } });
  expect(m.enqueue).toHaveBeenCalledWith({ where: { id: productEventUuid({ userId: "admin-1", event: "hoa_onboarding_started", eventId: id }) }, create: expect.objectContaining({ userId: "admin-1", event: "hoa_onboarding_started", occurredAt: m.createdAt, properties: { communityId: "hoa-1", role: "admin" }, consentEpoch: "grant" }), update: {} });
  expect(JSON.stringify(m.enqueue.mock.calls)).not.toMatch(/PRIVATE|latitude|longitude|private-place/);
});
it.each(["update", "concurrent-create"])("suppresses %s using returned identity", async kind => {
  if (kind === "update") m.existing.mockResolvedValue({ ...input, addressVerificationStatus: "verified" });
  m.savedId = "already-created-profile";
  await upsertHoaProfile("admin-1", "hoa-1", input); expect(m.enqueue).not.toHaveBeenCalled(); expect(m.consent).not.toHaveBeenCalled();
});
it("does not capture rolled-back writes", async () => {
  m.transaction.mockRejectedValueOnce(new Error("rollback"));
  await expect(upsertHoaProfile("admin-1", "hoa-1", input)).rejects.toThrow("rollback"); expect(m.enqueue).not.toHaveBeenCalled();
});
it("does not capture failed address resolution", async () => {
  m.resolve.mockRejectedValue(new Error("unresolved"));
  await expect(upsertHoaProfile("admin-1", "hoa-1", input)).rejects.toThrow("unresolved"); expect(m.transaction).not.toHaveBeenCalled();
});
it.each(["absent", "revoked", "old-version", "later-grant"])("respects %s consent", async kind => {
  m.consent.mockResolvedValue(kind === "absent" ? null : { allowed: kind !== "revoked", version: kind === "old-version" ? "old" : ANALYTICS_CONSENT_VERSION, epoch: "grant", grantedAt: new Date(kind === "later-grant" ? "2026-01-03" : "2026-01-01") });
  await upsertHoaProfile("admin-1", "hoa-1", input); expect(m.enqueue).not.toHaveBeenCalled();
});
it.each([new Date("invalid"), new Date("2100-01-01")])("suppresses invalid/future persisted timestamps", async time => {
  m.createdAt = time; await upsertHoaProfile("admin-1", "hoa-1", input); expect(m.enqueue).not.toHaveBeenCalled();
});
it("fails closed for mismatched persisted community", async () => { m.communityId = "other"; await upsertHoaProfile("admin-1", "hoa-1", input); expect(m.enqueue).not.toHaveBeenCalled(); });
it("optional enqueue failure cannot fail profile creation", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {}); m.enqueue.mockRejectedValue(new Error("offline"));
  await expect(upsertHoaProfile("admin-1", "hoa-1", input)).resolves.toMatchObject({ communityId: "hoa-1" });
});
it("disabled analytics performs no consent lookup", async () => { vi.stubEnv("PRODUCT_ANALYTICS_ENABLED", "0"); await upsertHoaProfile("admin-1", "hoa-1", input); expect(m.consent).not.toHaveBeenCalled(); });
