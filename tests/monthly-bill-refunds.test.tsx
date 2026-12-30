// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ gate: vi.fn(), reserve: vi.fn(), process: vi.fn(), owner: vi.fn(), refund: vi.fn(), line: vi.fn(), sent: [] as Array<Record<string, unknown>>, fetch: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/lib/server/hoa", () => ({ HoaWorkflowError: class extends Error { constructor(message: string, public status = 409) { super(message); } } }));
vi.mock("@/lib/server/admin-api", () => ({
  requireAdminOwnerMutation: m.gate,
  readAdminBody: async (request: Request) => ({ ok: true, value: await request.json() }),
  validationErrorResponse: () => Response.json({ error: "Invalid" }, { status: 400 }),
}));
vi.mock("@/lib/server/recurring-refunds", () => ({ requestRecurringRefund: m.reserve, processRecurringRefund: m.process }));
vi.mock("@/lib/server/stripe-test-refunds", () => ({ requireStripeRefundOwner: m.owner }));
vi.mock("@/lib/server/notifications", () => ({ enqueueNotifications: async (items: Array<Record<string, unknown>>) => { m.sent.push(...items); } }));
vi.mock("@/lib/server/db", () => ({ db: {
  $transaction: async (run: (tx: unknown) => unknown) => run({}),
  recurringCharge: { findUniqueOrThrow: async () => ({ planId: "plan", payerUserId: "r1", providerUserId: "p1", unitId: "u1", localMonth: "2027-01" }) },
  recurringChargeRefund: { findUniqueOrThrow: m.refund, findFirst: async ({ where }: { where: { id: string } }) => (where.id === id ? { id } : null) },
  recurringChargeLine: { findUnique: m.line },
  user: { findMany: async () => [{ id: "r1", email: "r1@example.com" }, { id: "p1", email: "p1@example.com" }] },
  communityUnit: { findUnique: async () => ({ label: "1 Vista Grove Way" }) },
} }));

import { POST } from "@/app/api/admin/recurring-payments/[visitId]/refunds/route";
import { MonthlyBills } from "@/components/billing/MonthlyBills";
import type { MonthlyBill } from "@/lib/server/monthly-bill-refunds";

const id = "11111111-1111-4111-8111-111111111111";
const post = (body: unknown) => POST(new Request("https://bundleen.test/x", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ visitId: "visit" }) });
const ask = { action: "request", id, amountCents: 4125, reason: "requested_by_customer", confirmed: true };
beforeEach(() => {
  vi.resetAllMocks(); m.sent.length = 0;
  m.gate.mockResolvedValue({ ok: true, user: { id: "owner" } });
  m.reserve.mockResolvedValue({ id, chargeId: "charge", amountCents: 4125, providerDebitCents: 3750 });
  m.refund.mockResolvedValue({ id, status: "succeeded", amountCents: 4125 });
  m.line.mockResolvedValue({ id: "line" });
  vi.stubGlobal("fetch", m.fetch);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("refunds a visit on a monthly bill and tells the resident and the provider their own amounts (#146)", async () => {
  const response = await post(ask);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ id, state: "succeeded", amountCents: 4125 });
  expect(m.reserve).toHaveBeenCalledWith("owner", "visit", { id, amountCents: 4125, reason: "requested_by_customer" });
  expect(m.process).toHaveBeenCalledWith(id);
  expect(m.sent).toHaveLength(2);
  expect(m.sent[0]).toMatchObject({ userId: "r1", title: "We are refunding $41.25", body: expect.stringContaining("January 2027 bill") });
  expect(m.sent[1]).toMatchObject({ userId: "p1", body: "Bundleen refunded $41.25 to 1 Vista Grove Way. Your share of that refund is $37.50." });
});

it("keeps a saved refund that could not finish, and says not to make another", async () => {
  m.process.mockRejectedValue(new Error("Stripe is down"));
  m.refund.mockResolvedValue({ id, status: "pending", amountCents: 4125 });
  const response = await post(ask);
  expect(response.status).toBe(202);
  expect((await response.json()).message).toContain("do not create another refund");
});

it("only lets an owner refund, and only with a confirmed, valid request", async () => {
  m.gate.mockResolvedValue({ ok: false, response: new Response(null, { status: 403 }) });
  expect((await post(ask)).status).toBe(403);
  m.gate.mockResolvedValue({ ok: true, user: { id: "owner" } });
  expect((await post({ ...ask, confirmed: false })).status).toBe(400);
  expect((await post({ ...ask, amountCents: 1.5 })).status).toBe(400);
  expect(m.reserve).not.toHaveBeenCalled();
});

it("retries only a refund that belongs to the visit", async () => {
  expect((await post({ action: "retry", id })).status).toBe(200);
  expect(m.owner).toHaveBeenCalledWith({}, "owner");
  expect(m.reserve).not.toHaveBeenCalled();
  expect((await post({ action: "retry", id: "22222222-2222-4222-8222-222222222222" })).status).toBe(404);
  m.line.mockResolvedValue(null);
  expect((await post({ action: "retry", id })).status).toBe(404);
});

const bill: MonthlyBill = { id: "charge", month: "2027-01", home: "1 Vista Grove Way", provider: "Clear Water Pools", status: "succeeded", onHold: false, amountCents: 12375, refundedCents: 0, visits: [{ visitId: "visit", date: "2027-01-13", amountCents: 4125, refundedCents: 0, refunds: [] }] };

it("lists the bill with its home and refunds through the monthly address", async () => {
  m.fetch.mockResolvedValue(Response.json({ state: "succeeded" }));
  render(<MonthlyBills bills={[bill]} canRefund />);
  expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("1 Vista Grove Way · January 2027");
  expect(screen.getByText(/Paid · \$123\.75 · Sold by Clear Water Pools/)).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Request test refund" }));
  await waitFor(() => expect(m.fetch).toHaveBeenCalled());
  expect(m.fetch.mock.calls[0][0]).toBe("/api/admin/recurring-payments/visit/refunds");
});

it("offers no refund to staff without the right, on an unpaid bill or on one under review", () => {
  render(<><MonthlyBills bills={[bill]} canRefund={false} /><MonthlyBills bills={[{ ...bill, status: "failed" }, { ...bill, id: "b", onHold: true }]} canRefund /></>);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText(/Not paid: the card was declined/)).toBeTruthy();
  expect(screen.getByText(/Billing review needed/)).toBeTruthy();
});
