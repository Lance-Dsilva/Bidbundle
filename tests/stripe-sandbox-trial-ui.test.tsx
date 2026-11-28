// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SandboxPaymentTrial } from "@/components/billing/SandboxPaymentTrial";
const fetchMock = vi.fn();
const attempt = { requestId: "11111111-1111-4111-8111-111111111111", requestedAt: 123456, signature: "a".repeat(64) };
const props = { enabled: true, verified: true, sessionId: null, cancelled: false };
beforeEach(() => { vi.resetAllMocks(); sessionStorage.clear(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals(); });
it("labels the fixed simulated charge, test card, and lack of real charge or booking", () => {
  render(<SandboxPaymentTrial {...props} />);
  expect(screen.getByText("Beta")).toBeVisible(); expect(screen.getByText(/No real money is charged/)).toBeVisible();
  expect(screen.getByText("4242 4242 4242 4242")).toBeVisible();
  expect(screen.getByRole("button", { name: "Open simulated $1 Checkout" })).toBeEnabled();
  expect(fetchMock).not.toHaveBeenCalled();
});
it.each([{ enabled: false, verified: true }, { enabled: true, verified: false }])("does not call Checkout while unavailable %j", settings => {
  render(<SandboxPaymentTrial {...props} {...settings} />); expect(screen.queryByRole("button")).toBeNull(); expect(fetchMock).not.toHaveBeenCalled();
});
it("verifies the return session server-side before showing success", async () => {
  let release!: (r: Response) => void; fetchMock.mockImplementation(() => new Promise(resolve => { release = resolve; }));
  render(<SandboxPaymentTrial {...props} sessionId="cs_test_owned" />);
  expect(screen.queryByText(/paid successfully/)).toBeNull(); expect(screen.getByRole("button")).toBeDisabled();
  release(Response.json({ status: "paid", amountCents: 100, currency: "usd" }));
  expect(await screen.findByText(/paid successfully/)).toBeVisible();
  expect(fetchMock.mock.calls[0][0]).toBe("/api/payments/sandbox-trial?session_id=cs_test_owned");
  expect(screen.queryByRole("button", { name: "Open simulated $1 Checkout" })).toBeNull();
});
it("keeps an unpaid return pending instead of declaring success", async () => {
  fetchMock.mockResolvedValue(Response.json({ status: "pending", amountCents: 100, currency: "usd" }));
  render(<SandboxPaymentTrial {...props} sessionId="cs_test_pending" />);
  expect(await screen.findByText(/still pending/)).toBeVisible(); expect(screen.queryByText(/paid successfully/)).toBeNull();
});
it("keeps the signed attempt unchanged through network failures and retry", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(attempt)).mockRejectedValueOnce(new Error("Network unavailable"))
    .mockResolvedValue(Response.json({ error: "Try again later" }, { status: 503 }));
  render(<SandboxPaymentTrial {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Open simulated $1 Checkout" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Network unavailable");
  fireEvent.click(screen.getByRole("button", { name: "Retry the same trial" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ action: "prepare" });
  expect(fetchMock.mock.calls[2][1].body).toBe(fetchMock.mock.calls[1][1].body);
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ action: "checkout", ...attempt });
});
it("holds a single in-flight preparation and disables duplicate clicks", async () => {
  let release!: (r: Response) => void;
  fetchMock.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }))
    .mockResolvedValue(Response.json({ error: "Try again" }, { status: 503 }));
  render(<SandboxPaymentTrial {...props} />);
  const button = screen.getByRole("button", { name: "Open simulated $1 Checkout" }); fireEvent.click(button); fireEvent.click(button);
  expect(fetchMock).toHaveBeenCalledTimes(1); expect(button).toBeDisabled();
  release(Response.json(attempt)); expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
it("never redirects to a response's arbitrary destination", async () => {
  fetchMock.mockResolvedValueOnce(Response.json(attempt)).mockResolvedValueOnce(Response.json({ status: "open", checkoutUrl: "https://attacker.invalid/pay" }));
  render(<SandboxPaymentTrial {...props} />); fireEvent.click(screen.getByRole("button", { name: "Open simulated $1 Checkout" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Unable to open verified sandbox Checkout");
});
it("retains the current request after cancellation and offers explicit reset", async () => {
  sessionStorage.setItem("bundleen.sandbox-payment-trial.v1", JSON.stringify(attempt));
  fetchMock.mockResolvedValue(Response.json({ error: "Trial expired" }, { status: 409 }));
  render(<SandboxPaymentTrial {...props} cancelled />);
  expect(screen.getByText(/Checkout was closed/)).toBeVisible(); fireEvent.click(screen.getByRole("button", { name: "Open simulated $1 Checkout" }));
  await screen.findByRole("alert"); expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ action: "checkout", ...attempt });
  fireEvent.click(screen.getByRole("button", { name: "Start a new trial" }));
  expect(sessionStorage.getItem("bundleen.sandbox-payment-trial.v1")).toBeNull();
});
