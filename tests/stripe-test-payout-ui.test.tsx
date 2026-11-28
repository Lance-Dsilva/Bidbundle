// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StripeTestPayoutSetup } from "@/components/provider/StripeTestPayoutSetup";
const fetchMock = vi.fn();
beforeEach(() => { vi.resetAllMocks(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("requires an unchecked explicit US assertion for a new account", async () => {
  fetchMock.mockResolvedValue(Response.json({ enabled: true, status: "not_connected" })); render(<StripeTestPayoutSetup />);
  const checkbox = await screen.findByRole("checkbox", { name: /My business is based in the United States/ });
  expect(screen.getByText("Beta")).toBeVisible(); expect(screen.getByText(/This does not enable real payments/)).toBeVisible();
  expect(checkbox).not.toBeChecked(); const button = screen.getByRole("button", { name: "Set up test payouts" }); expect(button).toBeDisabled();
  fireEvent.click(button); expect(fetchMock).toHaveBeenCalledTimes(1);
  fireEvent.click(checkbox); expect(button).toBeEnabled(); fireEvent.click(checkbox); expect(button).toBeDisabled();
});
it("sends US only after explicit confirmation and preserves errors for retry", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ enabled: true, status: "not_connected" })).mockResolvedValue(Response.json({ error: "Synthetic Stripe failure" }, { status: 503 })); render(<StripeTestPayoutSetup />);
  fireEvent.click(await screen.findByRole("checkbox")); fireEvent.click(screen.getByRole("button", { name: "Set up test payouts" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Synthetic Stripe failure");
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ businessCountry: "US" }); expect(fetchMock.mock.calls[1][1].credentials).toBe("same-origin");
  expect(screen.getByRole("checkbox")).toBeChecked(); expect(screen.getByRole("button", { name: "Set up test payouts" })).toBeEnabled();
});
it("does not ask an existing account to assert or change its country", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ enabled: true, status: "pending" })).mockResolvedValue(Response.json({ error: "Synthetic failure" }, { status: 503 })); render(<StripeTestPayoutSetup />);
  fireEvent.click(await screen.findByRole("button", { name: "Continue in Stripe" })); await screen.findByRole("alert");
  expect(screen.queryByRole("checkbox")).toBeNull(); expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({});
});
it("holds one pending request and disables country changes while opening Stripe", async () => {
  let release!: (response: Response) => void;
  fetchMock.mockResolvedValueOnce(Response.json({ enabled: true, status: "not_connected" })).mockImplementation(() => new Promise(resolve => { release = resolve; })); render(<StripeTestPayoutSetup />);
  const checkbox = await screen.findByRole("checkbox"); fireEvent.click(checkbox); const button = screen.getByRole("button", { name: "Set up test payouts" }); fireEvent.click(button); fireEvent.click(button);
  expect(fetchMock).toHaveBeenCalledTimes(2); expect(checkbox).toBeDisabled(); expect(screen.getByRole("button", { name: "Opening Stripe…" })).toBeDisabled();
  release(Response.json({ error: "Try again" }, { status: 503 })); await waitFor(() => expect(screen.getByRole("button", { name: "Set up test payouts" })).toBeEnabled());
});
it("does not show payout setup while the feature is disabled", async () => { fetchMock.mockResolvedValue(Response.json({ enabled: false })); const view = render(<StripeTestPayoutSetup />); await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1)); expect(view.container).toBeEmptyDOMElement(); });
