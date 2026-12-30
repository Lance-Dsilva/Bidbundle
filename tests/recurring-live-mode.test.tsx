// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const m = vi.hoisted(() => ({ findUnique: vi.fn(), users: vi.fn(), user: vi.fn(), recovery: vi.fn(), enqueue: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: {
  recurringCharge: { findUnique: m.findUnique }, user: { findUnique: m.user, findMany: m.users },
  recurringChargeRecovery: { findFirst: m.recovery }, recurringSubscription: { findUnique: async () => ({ unitId: "u" }) },
  communityUnit: { findUnique: async () => ({ label: "Unit 4", community: { name: "Oak HOA" } }) },
} }));
vi.mock("@/lib/server/notifications", () => ({ enqueueNotifications: m.enqueue }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
import { recurringCardsEnabled, recurringMoneyEnabled } from "@/lib/server/recurring-mode";

function live() {
  vi.stubEnv("STRIPE_MODE", "live"); vi.stubEnv("NEXT_PUBLIC_STRIPE_MODE", "live"); vi.stubEnv("STRIPE_PAYMENTS_ENABLED", "1");
  vi.stubEnv("STRIPE_SECRET_KEY", "rk_live_fixture"); vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_live_fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_fixture"); vi.stubEnv("STRIPE_CONNECT_WEBHOOK_SECRET", "whsec_fixture2");
}
beforeEach(() => {
  vi.clearAllMocks();
  for (const name of ["STRIPE_MODE", "NEXT_PUBLIC_STRIPE_MODE"]) vi.stubEnv(name, "test");
  for (const name of ["RECURRING_PLANS", "RECURRING_TEST_PAYMENTS", "STRIPE_TEST_PAYMENTS"]) vi.stubEnv(name, "1");
  m.user.mockResolvedValue({ id: "payer", email: "payer@example.invalid" }); m.users.mockResolvedValue([]); m.recovery.mockResolvedValue(null);
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.resetModules(); });

describe("recurring billing gates (#56)", () => {
  it("needs all three sandbox switches to move test money", () => {
    expect(recurringMoneyEnabled()).toBe(true);
    for (const name of ["RECURRING_PLANS", "RECURRING_TEST_PAYMENTS", "STRIPE_TEST_PAYMENTS"]) {
      vi.stubEnv(name, "0"); expect(recurringMoneyEnabled()).toBe(false); vi.stubEnv(name, "1");
    }
  });
  it("opens in a fully configured live deployment, and either switch closes it", () => {
    live(); vi.stubEnv("RECURRING_TEST_PAYMENTS", "0"); vi.stubEnv("STRIPE_TEST_PAYMENTS", "0");
    expect(recurringMoneyEnabled()).toBe(true); expect(recurringCardsEnabled()).toBe(true);
    for (const name of ["RECURRING_PLANS", "STRIPE_PAYMENTS_ENABLED"]) {
      vi.stubEnv(name, "0"); expect(recurringMoneyEnabled()).toBe(false); expect(recurringCardsEnabled()).toBe(false); vi.stubEnv(name, "1");
    }
    for (const name of ["STRIPE_SECRET_KEY", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_CONNECT_WEBHOOK_SECRET"]) {
      live(); vi.stubEnv(name, ""); expect(recurringMoneyEnabled()).toBe(false); expect(recurringCardsEnabled()).toBe(false);
    }
  });
  it("never moves live money while a sandbox-only program is on", () => {
    for (const name of ["RECURRING_TEST_PAYMENTS", "HOA_REVENUE_SHARE", "REFERRAL_CREDITS", "STRIPE_TEST_CHECKOUT_TRIAL"]) {
      live(); vi.stubEnv("RECURRING_TEST_PAYMENTS", "0"); vi.stubEnv(name, "1");
      expect(recurringMoneyEnabled()).toBe(false); vi.stubEnv(name, "0");
    }
  });
  it("lets a provider set a first service date only once residents can save a card", async () => {
    const { listServicesToSchedule, setFirstServiceDate } = await import("@/lib/server/rate-card-billing");
    live(); vi.stubEnv("RECURRING_TEST_PAYMENTS", "0"); vi.stubEnv("STRIPE_PAYMENTS_ENABLED", "0");
    expect(await listServicesToSchedule("provider")).toEqual([]);
    await expect(setFirstServiceDate("provider", "agreement", "2027-02-01")).rejects.toMatchObject({ status: 503, message: "Payments are being set up. Please try again later." });
  });
  it("never lets the sandbox switches open live mode", () => {
    vi.stubEnv("STRIPE_MODE", "live");
    expect(recurringMoneyEnabled()).toBe(false); expect(recurringCardsEnabled()).toBe(false);
  });
});

describe("recurring wording by mode", () => {
  const plan = { id: "p", scope: "Weekly pool care", monthlyPriceCents: 12000, currency: "usd", billingMode: "monthly", timezone: "America/Los_Angeles", cadenceDays: 7, anchorDate: "2027-01-04", status: "active", endEffectiveDate: null, noticeDays: 30, termsToken: null, activeSubscribers: 0, canEnroll: false, canManage: false, canProviderAccept: false, canProviderEnd: false, subscriptions: [] };
  it("tells a live resident that Bundleen charges the card, with no sandbox wording", async () => {
    vi.stubEnv("NEXT_PUBLIC_STRIPE_MODE", "live"); vi.resetModules();
    const { RecurringPlanPanel } = await import("@/components/recurring-plans/RecurringPlanPanel");
    render(<RecurringPlanPanel initial={plan} />);
    expect(screen.getByText(/Bundleen charges your saved card/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/sandbox|test card/i);
  });
  it("keeps the sandbox notice in test mode", async () => {
    vi.resetModules();
    const { RecurringPlanPanel } = await import("@/components/recurring-plans/RecurringPlanPanel");
    render(<RecurringPlanPanel initial={plan} />);
    expect(screen.getByText("Sandbox testing: use a Stripe test card.")).toBeTruthy();
  });
  it("words a failed-payment notice by mode and sends none while payments are off", async () => {
    const { notifyRecurringPaymentProblem } = await import("@/lib/server/recurring-payment-notifications");
    m.findUnique.mockResolvedValue({ id: "c", planId: "p", payerUserId: "payer", providerUserId: "pro", localMonth: "2027-03", status: "failed" });
    await notifyRecurringPaymentProblem("c");
    // The provider hears which home, and that it is paid when the resident pays (provider agreement 4.5).
    expect(m.enqueue.mock.calls[0][0].find((row: { dedupeKey: string }) => row.dedupeKey === "recurring-payment-provider:c").body).toContain("Unit 4, Oak HOA for March 2027 did not go through");
    expect(m.enqueue.mock.calls[0][0][0]).toMatchObject({ emailLinkOrigin: "stripe_test", title: "Recurring sandbox payment needs attention" });
    live(); vi.stubEnv("RECURRING_TEST_PAYMENTS", "0"); m.enqueue.mockClear(); await notifyRecurringPaymentProblem("c");
    expect(m.enqueue.mock.calls[0][0][0].title).toBe("Recurring payment needs attention");
    vi.stubEnv("STRIPE_PAYMENTS_ENABLED", "0"); m.enqueue.mockClear(); await notifyRecurringPaymentProblem("c");
    expect(m.enqueue).not.toHaveBeenCalled();
  });
});
