// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { paymentCopy, publicPaymentMode } from "@/lib/payment-mode-copy";

vi.mock("@stripe/stripe-js", () => ({ loadStripe: () => Promise.resolve({}) }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => children,
  PaymentElement: () => <div>Secure card fields</div>,
  useStripe: () => ({}),
  useElements: () => ({}),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

/** Live payment screens must never call a real charge a test or a sandbox (#43, #116 review). */
const TEST_WORDING = /\btest\b|sandbox|no real (payment|money)/i;

describe("paymentCopy", () => {
  it("keeps every test-mode warning and drops all of them in live mode", () => {
    const test = paymentCopy("test"), live = paymentCopy("live");
    expect(test.residentBillingNote).toBe("Sandbox testing only. Use a Stripe test card. No real payment is collected.");
    expect(test.refundNote).toBe("Sandbox refund only. No real money is moved.");
    for (const [key, value] of Object.entries(live)) expect(`${key}: ${value}`).not.toMatch(TEST_WORDING);
    for (const key of Object.keys(live) as Array<keyof typeof live>) expect(live[key]).not.toBe(test[key]);
  });

  it("reads the browser mode from NEXT_PUBLIC_STRIPE_MODE and defaults to test", () => {
    expect(publicPaymentMode()).toBe("test");
    vi.stubEnv("NEXT_PUBLIC_STRIPE_MODE", "live");
    expect(publicPaymentMode()).toBe("live");
    vi.stubEnv("NEXT_PUBLIC_STRIPE_MODE", "LIVE");
    expect(publicPaymentMode()).toBe("test");
  });
});

const offer = { termsToken: "terms", currency: "usd", totalCents: 1700, visits: [{ visitNumber: 1, providerCents: 1500, feeCents: 200, amountCents: 1700 }], terms: "I consent to these visit charges.", acceptedAt: null };

async function liveModule<T>(load: () => Promise<T>): Promise<T> {
  vi.stubEnv("NEXT_PUBLIC_STRIPE_MODE", "live");
  vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "pk_live_fixture");
  vi.resetModules();
  return load();
}

describe("live-mode payment screens", () => {
  it("card setup says card, not test card", async () => {
    const { ResidentBillingCard } = await liveModule(() => import("@/components/billing/ResidentBillingCard"));
    const first = render(<ResidentBillingCard agreementId="a" title="Lawn care" offer={offer} />);
    expect(screen.getByRole("button", { name: "Continue to card details" })).toBeInTheDocument();
    expect(first.container.textContent).not.toMatch(TEST_WORDING);
    cleanup();
    const saved = render(<ResidentBillingCard agreementId="a" title="Lawn care" offer={offer} initialCard={{ brand: "visa", last4: "4242" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Card saved: visa ending 4242");
    expect(screen.getByRole("button", { name: "Replace card" })).toBeInTheDocument();
    expect(saved.container.textContent).not.toMatch(TEST_WORDING);
  });

  it("payment recovery offers a real retry, not a test charge", async () => {
    const { PaymentRecovery } = await liveModule(() => import("@/components/billing/PaymentRecovery"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: "requires_payment_method" }) }));
    const { container } = render(<PaymentRecovery visitId="v" amountCents={1700} currency="usd" />);
    fireEvent.click(screen.getByRole("button", { name: "Review payment status" }));
    expect(await screen.findByRole("button", { name: "Use another card" })).toBeInTheDocument();
    expect(screen.getByText("I authorize a charge of $17.00 for this completed visit using the replacement card.")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(TEST_WORDING);
  });

  it("payout setup does not tell a live provider it is a sandbox", async () => {
    const { StripeTestPayoutSetup } = await liveModule(() => import("@/components/provider/StripeTestPayoutSetup"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ enabled: true, status: "active" }) }));
    const { container } = render(<StripeTestPayoutSetup />);
    expect(await screen.findByRole("heading", { name: /Payout setup/ })).toBeInTheDocument();
    expect(await screen.findByText(/Payouts active/)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(TEST_WORDING);
  });

  it("payout onboarding and admin refunds use live wording", async () => {
    const { StripeTestPayoutSetup } = await liveModule(() => import("@/components/provider/StripeTestPayoutSetup"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ enabled: true, status: "not_connected" }) }));
    const setup = render(<StripeTestPayoutSetup />);
    expect(await screen.findByText(/Payouts currently support US-based businesses/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set up payouts" })).toBeInTheDocument();
    expect(setup.container.textContent).not.toMatch(TEST_WORDING);
  });

  it("admin refund confirmation names a real refund in live mode", async () => {
    const { AdminPaymentRefund } = await liveModule(() => import("@/components/billing/AdminPaymentRefund"));
    const { container } = render(<AdminPaymentRefund visitId="v" amountCents={1000} refundedCents={0} operations={[]} eligible />);
    expect(screen.getByText("I confirm this refund of real money and its matching provider transfer reversal.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request refund" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(TEST_WORDING);
  });
});

describe("mode source", () => {
  it("no client component reads the server-only Stripe mode: STRIPE_MODE is undefined in the browser, so it would always show test wording", () => {
    const files: string[] = [];
    const walk = (dir: string) => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (/\.tsx?$/.test(name)) files.push(path); } };
    walk(join(process.cwd(), "src"));
    const offenders = files.filter((file) => { const text = readFileSync(file, "utf8"); return /^["']use client["']/.test(text.trimStart()) && text.includes("@/lib/server/stripe-mode"); });
    expect(offenders).toEqual([]);
  });
});
