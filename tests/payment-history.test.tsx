// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PaymentHistory } from "@/components/billing/PaymentHistory";
afterEach(cleanup);
const payment = { visitId: "visit", requestId: "request", status: "succeeded", amountCents: 1100, cashAmountCents:1100, referralCreditCents:0, refundedCashCents:200, refundedCents: 200, providerCents: 1000, transferredCents: 1000, reversedCents: 180, feeCents: 100, currency: "usd", createdAt: "2026-11-21T00:00:00Z", title: "Pool care", communityName: "Community", visitNumber: 2, receiptAvailable: true, requiresReview: false };
it("shows resident payment/refund and safe server receipt route without provider fee details", () => {
  render(<PaymentHistory mode="test" history={{ payments: [payment], nextCursor: null }} audience="resident" baseHref="/billing" />);
  expect(screen.getByText("Pool care")).toBeTruthy();
  expect(screen.getByText("Service refunded: $2.00")).toBeTruthy();
  expect(screen.getByRole("link", { name: "View Stripe test receipt" }).getAttribute("href")).toBe("/api/hoa/payments/visit/receipt");
  expect(screen.queryByText(/Original platform fee/)).toBeNull();
  expect(screen.getByText("Service: $10.00 · Bundleen fee: $1.00 · Sales tax: $0.00")).toBeTruthy();
  expect(screen.queryByText(/Transferred|Reversed|Your price|Provider price/)).toBeNull();
});
it("shows providers actual transferred and reversed amounts without exposing resident receipt", () => {
  render(<PaymentHistory mode="test" history={{ payments: [payment], nextCursor: null }} audience="provider" baseHref="/earnings" />);
  expect(screen.getByText(/Your price: \$10.00 · Bundleen fee \(added to the resident’s charge\): \$1.00 · Transferred: \$10.00 · Reversed: \$1.80/)).toBeTruthy();
  expect(screen.queryByRole("link", { name: /receipt/i })).toBeNull();
});
it("links failed payments to recovery and keeps the admin request filter when paging", () => {
  const { rerender } = render(<PaymentHistory mode="test" history={{ payments: [{ ...payment, status: "failed", receiptAvailable: false }], nextCursor: null }} audience="resident" baseHref="/billing" />);
  expect(screen.getByRole("link", { name: "Review payment" }).getAttribute("href")).toBe("/app/homeowner/billing/payments/visit");
  rerender(<PaymentHistory mode="test" history={{ payments: [payment], nextCursor: "older visit" }} audience="admin" baseHref="/payments?requestId=request" />);
  expect(screen.getByText(/Provider price: \$10.00 · Bundleen fee \(added to the resident’s charge\): \$1.00/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Older payments" }).getAttribute("href")).toBe("/payments?requestId=request&after=older%20visit");
});

it("shows reconciliation hold and does not offer a new payment action", () => {
  render(<PaymentHistory mode="test" history={{ payments: [{ ...payment, status: "failed", requiresReview: true }], nextCursor: null }} audience="resident" baseHref="/billing" />);
  expect(screen.getByText(/Billing review required/)).toBeTruthy(); expect(screen.queryByRole("link", { name: "Review payment" })).toBeNull();
});
it("live mode never labels real payments or receipts as tests (#43)", () => {
  const { container } = render(<PaymentHistory mode="live" history={{ payments: [{ ...payment, receiptAvailable: true }], nextCursor: null }} audience="resident" baseHref="/billing" />);
  expect(screen.getByRole("region", { name: "Payment history" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "View Stripe receipt" })).toBeTruthy();
  expect(container.textContent).not.toMatch(/\btest\b|sandbox/i);
  cleanup();
  render(<PaymentHistory mode="live" history={{ payments: [], nextCursor: null }} audience="admin" baseHref="/admin" />);
  expect(screen.getByText("No payments recorded yet.")).toBeTruthy();
});
