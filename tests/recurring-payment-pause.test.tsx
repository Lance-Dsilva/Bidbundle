// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ lock: vi.fn(), record: vi.fn(), retrieve: vi.fn(), confirm: vi.fn(), update: vi.fn(), recoveries: vi.fn() }));
vi.mock("@/lib/server/db", () => { const tx = { recurringCharge: { update: m.update }, recurringChargeRecovery: { findMany: m.recoveries } }; return { db: { ...tx, $transaction: (run: (client: typeof tx) => unknown) => run(tx) } }; });
vi.mock("@/lib/server/recurring-payments", () => ({ lockRecurringCharge: m.lock, recordRecurringIntent: m.record, recurringIntentMatches: vi.fn(), recurringTestClient: () => ({ paymentIntents: { retrieve: m.retrieve, confirm: m.confirm } }) }));
vi.mock("@/lib/server/recurring-payment-notifications", () => ({ notifyPaymentPause: vi.fn() }));
vi.mock("@/lib/server/recurring-plans", () => ({ lockPlan: vi.fn(), unpaidBill: vi.fn() }));
vi.mock("@/lib/server/rate-card-months", () => ({ JOIN_LEAD_DAYS: 2 }));

import Stripe from "stripe";
import { FailedPaymentList } from "@/components/admin/FailedPaymentList";
import { EnrollmentBilling } from "@/components/hoa/EnrollmentBilling";
import { retryFailedPayment } from "@/lib/server/recurring-payment-pause";

const failed = { status: "failed", paidAt: null, reconciliationHoldReason: null, refundedCents: 0, stripePaymentIntentId: "pi_1", paymentMethodId: "pm_first", firstFailedAt: new Date("2026-03-01T15:00:00Z"), autoRetries: 0, lastAutoRetryAt: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-04T14:10:00Z") });
  m.lock.mockResolvedValue(failed);
  m.update.mockImplementation(async () => ({ autoRetries: 1 }));
  m.recoveries.mockResolvedValue([]);
  m.retrieve.mockResolvedValue({ id: "pi_1", status: "requires_payment_method" });
  m.confirm.mockResolvedValue({ id: "pi_1", status: "succeeded" });
});
afterEach(() => vi.useRealTimers());

it("confirms the same payment once on day 3, counting the try before calling Stripe", async () => {
  expect(await retryFailedPayment("charge")).toBe(true);
  expect(m.confirm).toHaveBeenCalledWith("pi_1", { payment_method: "pm_first", off_session: true }, { idempotencyKey: "recurring_retry_charge_1" });
  expect(m.update.mock.invocationCallOrder[0]).toBeLessThan(m.confirm.mock.invocationCallOrder[0]);
  expect(m.record).toHaveBeenCalledWith(expect.anything(), failed, expect.objectContaining({ status: "succeeded" }));
});

it("uses the newest card the resident gave, and records a decline without failing the job", async () => {
  m.recoveries.mockResolvedValue([{ paymentMethodId: "pm_newest" }, { paymentMethodId: "pm_older" }]);
  m.confirm.mockRejectedValue(Object.create(Stripe.errors.StripeCardError.prototype));
  expect(await retryFailedPayment("charge")).toBe(true);
  expect(m.confirm.mock.calls[0][1]).toMatchObject({ payment_method: "pm_newest" });
  expect(m.record).toHaveBeenCalledWith(expect.anything(), failed, expect.objectContaining({ status: "requires_payment_method" }));
});

it("passes on a Stripe outage instead of recording a decline", async () => {
  m.confirm.mockRejectedValue(new Error("outage"));
  await expect(retryFailedPayment("charge")).rejects.toThrow("outage");
  expect(m.record).not.toHaveBeenCalled();
});

it.each([
  ["too early", { firstFailedAt: new Date("2026-03-02T00:00:00Z") }],
  ["already paid", { status: "succeeded", paidAt: new Date() }],
  ["needs the resident's bank check", { status: "requires_action" }],
  ["on hold for review", { reconciliationHoldReason: "mismatch" }],
  ["second retry before day 7", { autoRetries: 1 }],
  ["already tried today", { autoRetries: 1, firstFailedAt: new Date("2026-02-20T15:00:00Z"), lastAutoRetryAt: new Date("2026-03-04T01:00:00Z") }],
  ["both retries used", { autoRetries: 2 }],
])("does not try the card when it is %s", async (_name, change) => {
  m.lock.mockResolvedValue({ ...failed, ...change });
  expect(await retryFailedPayment("charge")).toBe(false);
  expect(m.update).not.toHaveBeenCalled();
  expect(m.confirm).not.toHaveBeenCalled();
});

it("does not confirm a payment that went through while the job was waiting", async () => {
  m.retrieve.mockResolvedValue({ id: "pi_1", status: "succeeded" });
  await retryFailedPayment("charge");
  expect(m.confirm).not.toHaveBeenCalled();
  expect(m.record).toHaveBeenCalledOnce();
});

it("lists homes with unpaid bills for admins", () => {
  const row = { id: "c", home: "Unit 4", community: "Palm Court", resident: "Test Resident", email: "resident@example.invalid", month: "2026-02", amountCents: 18_700, failedAt: "2026-03-01T15:00:00.000Z", retries: 2, visitsPaused: true, providerPaid: false, needsReview: false };
  const { rerender } = render(<FailedPaymentList rows={[row]} />);
  const line = screen.getByRole("row", { name: /Unit 4/ });
  for (const text of ["Test Resident", "$187.00", "February 2026", "2 of 2", "Paused", "Not paid yet"]) expect(line).toHaveTextContent(text);
  rerender(<FailedPaymentList rows={[]} />);
  expect(screen.getByText("No home has an unpaid failed bill.")).toBeInTheDocument();
});

it("tells the resident visits are paused and links to the bill", () => {
  const billing = { state: "active" as const, firstServiceDate: "2026-02-05", startDate: "2026-02-05", endDate: null, homesReady: 4, prices: [], offer: null };
  const props = { path: "/x", unit: "per home, per month", seller: "Sparkle Pools", onSaved: async () => {} };
  const { rerender } = render(<EnrollmentBilling {...props} billing={{ ...billing, paymentPlanId: "plan-1" }} />);
  expect(screen.getByText(/your visits are paused/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Pay the bill" })).toHaveAttribute("href", "/app/recurring-plans/plan-1");
  rerender(<EnrollmentBilling {...props} billing={{ ...billing, state: "card_needed", paymentPlanId: "plan-1" }} />);
  expect(screen.getByText(/You have an unpaid bill for this service/)).toHaveTextContent("Pay the bill first, then save a card here.");
  rerender(<EnrollmentBilling {...props} billing={{ ...billing, paymentPlanId: null }} />);
  expect(screen.queryByText(/your visits are paused/)).toBeNull();
});
