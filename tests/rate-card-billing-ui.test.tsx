// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => { process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = "pk_test_synthetic"; return { confirm: vi.fn(), push: vi.fn(), fetch: vi.fn() }; });
vi.mock("@stripe/stripe-js", () => ({ loadStripe: () => Promise.resolve({}) }));
vi.mock("@stripe/react-stripe-js", () => ({ Elements: ({ children }: { children: ReactNode }) => children, PaymentElement: () => <div>Secure card fields</div>, useStripe: () => ({ confirmSetup: mocks.confirm }), useElements: () => ({}) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
import { EnrollmentBilling, type EnrollmentBillingClientView } from "@/components/hoa/EnrollmentBilling";
import { FirstServiceDateForm } from "@/components/recurring-plans/FirstServiceDateForm";
import { RecurringPlanPanel, type RecurringPlanView } from "@/components/recurring-plans/RecurringPlanPanel";

const billing = (over: Partial<EnrollmentBillingClientView> = {}): EnrollmentBillingClientView => ({
  state: "card_needed", firstServiceDate: "2027-02-02", startDate: "2027-02-02", endDate: null, homesReady: 5,
  prices: [{ month: "2027-02", homes: 5, totalCents: 18_700, final: true }, { month: "2027-03", homes: 6, totalCents: 17_050, final: false }],
  offer: { termsToken: "token", monthlyMaximumCents: 18_700, feeBps: 1000, feeMinCents: 200 }, ...over,
});
const show = (view: EnrollmentBillingClientView, onSaved = vi.fn(async () => {})) => { render(<EnrollmentBilling path="/enroll" unit="per month" seller="Sparkle Pools" billing={view} onSaved={onSaved} />); return onSaved; };
const body = (call: number) => JSON.parse(mocks.fetch.mock.calls[call][1].body);
beforeEach(() => { vi.resetAllMocks(); vi.stubGlobal("fetch", mocks.fetch); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("asks for no card until the provider sets the first service date", () => {
  show(billing({ state: "not_scheduled", offer: null }));
  expect(screen.getByText(/has not set the first service date yet/)).toBeTruthy();
  expect(screen.queryByText("Save a card")).toBeNull();
  vi.useRealTimers();
});

it("shows the next visit instead of the start date once one is planned (#126)", () => {
  show(billing({ state: "active", offer: null, nextVisitDate: "2027-02-09" }));
  expect(screen.getByText("Next visit: Tue, Feb 9")).toBeTruthy();
  expect(screen.queryByText(/Your visits start/)).toBeNull();
});

it("shows this month's set price, next month's estimate and the monthly maximum before consent", () => {
  show(billing());
  expect(screen.getByLabelText("Price by month").textContent).toBe("February$187.00 per monthMarch (estimate)$170.50 per month");
  expect(screen.getByText(/up to \$187.00 a month including Bundleen’s fee \(10%, at least \$2.00\)/)).toBeTruthy();
  expect((screen.getByText("Save a card") as HTMLButtonElement).disabled).toBe(true);
});

it("saves a card only after consent, and keeps a verified card when saving must be retried", async () => {
  mocks.fetch.mockResolvedValueOnce(Response.json({ setup: { clientSecret: "secret", subscriptionId: "sub" } }))
    .mockResolvedValueOnce(Response.json({ error: "Please retry" }, { status: 503 })).mockResolvedValueOnce(Response.json({ enrollment: {} }));
  mocks.confirm.mockResolvedValue({ setupIntent: { id: "seti_ok", status: "succeeded" } });
  const onSaved = show(billing());
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Save a card"));
  const save = await screen.findByText("Save card. Nothing is charged now.");
  expect(body(0)).toEqual({ action: "start_billing", termsToken: "token", accepted: true });
  fireEvent.click(save);
  await screen.findByText("Please retry");
  fireEvent.click(screen.getByText("Save card. Nothing is charged now."));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(mocks.confirm).toHaveBeenCalledTimes(1);
  expect(body(2)).toEqual({ action: "confirm_billing", subscriptionId: "sub", setupIntentId: "seti_ok" });
});

it("tells a billed home when visits start and offers no second card", () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-10T12:00:00Z") });
  show(billing({ state: "active", offer: null }));
  expect(screen.getByText("Your card is saved. Your visits start Tue, Feb 2.")).toBeTruthy();
  expect(screen.queryByText("Save a card")).toBeNull();
});

it("sets the provider's first service date and names the route day", async () => {
  mocks.fetch.mockResolvedValueOnce(Response.json({ error: "Choose 2027-02-02 or later." }, { status: 409 })).mockResolvedValueOnce(Response.json({ id: "plan 1" }));
  render(<FirstServiceDateForm service={{ agreementId: "a", title: "Weekly pool care", communityName: "Oak", homesJoined: 1, earliestDate: "2027-02-01" }} />);
  expect(screen.getByText("Oak · 1 home joined")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("First service date"), { target: { value: "2027-02-02" } });
  expect(screen.getByText(/Your route day will be Tuesday/)).toBeTruthy();
  fireEvent.click(screen.getByText("Save first service date"));
  expect((await screen.findByRole("alert")).textContent).toBe("Choose 2027-02-02 or later.");
  fireEvent.click(screen.getByText("Save first service date"));
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/app/recurring-plans/plan%201"));
  expect(body(1)).toEqual({ agreementId: "a", date: "2027-02-02" });
});

it("offers cancel at once, without pause or a 30-day notice, on a rate-card plan", async () => {
  const plan: RecurringPlanView = { id: "p", scope: "Pool", pricingSource: "rate_card", monthlyPriceCents: 21_000, currency: "usd", billingMode: "monthly", timezone: "America/Los_Angeles", cadenceDays: 7, anchorDate: "2027-02-02", status: "active", endEffectiveDate: null, noticeDays: 30, termsToken: null, activeSubscribers: 5, canEnroll: false, canManage: false, canProviderAccept: false, canProviderEnd: false,
    subscriptions: [{ id: "s", unitId: "u", status: "active", startDate: "2027-02-02", stopKind: null, stopEffectiveDate: null, monthlyCapCents: 17_000, canStop: true, canAbandon: false }] };
  mocks.fetch.mockResolvedValueOnce(Response.json({ ...plan, subscriptions: [] }));
  render(<RecurringPlanPanel initial={plan} />);
  expect(screen.queryByText("Pause with notice")).toBeNull();
  // The plan's figure is the provider's highest price, not this home's.
  expect(screen.queryByText(/210/)).toBeNull();
  expect(screen.getByRole("link", { name: /See your price/ }).getAttribute("href")).toBe("/app/homeowner/community");
  expect(screen.queryByText(/30 days’ notice/)).toBeNull();
  fireEvent.click(screen.getByText("Cancel now"));
  expect(screen.getByText(/You pay only for completed visits/)).toBeTruthy();
  fireEvent.click(screen.getByText("Confirm service change"));
  await waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(1));
  expect(body(0)).toEqual({ action: "stop", subscriptionId: "s", kind: "cancel" });
});

it("shows since when a service is below its minimum homes, and only then (#131)", () => {
  const plan: RecurringPlanView = { id: "p", scope: "Pool", pricingSource: "rate_card", monthlyPriceCents: 21_000, currency: "usd", billingMode: "monthly", timezone: "America/Los_Angeles", cadenceDays: 7, anchorDate: "2027-02-02", status: "active", endEffectiveDate: null, belowMinimumSince: "2027-03-01", noticeDays: 30, termsToken: null, activeSubscribers: 2, canEnroll: false, canManage: false, canProviderAccept: false, canProviderEnd: true, subscriptions: [] };
  const { unmount } = render(<RecurringPlanPanel initial={plan} />);
  expect(screen.getByRole("status").textContent).toContain("Fewer than 3 homes have been active since 2027-03-01");
  unmount();
  render(<RecurringPlanPanel initial={{ ...plan, belowMinimumSince: null }} />);
  expect(screen.queryByText(/Fewer than 3 homes/)).toBeNull();
});
