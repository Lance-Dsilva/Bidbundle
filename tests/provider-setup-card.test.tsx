// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ProviderSetupCard } from "@/components/provider/ProviderSetupCard";

afterEach(cleanup);

describe("ProviderSetupCard", () => {
  it("tells a new provider which documents and payout steps are left", () => {
    render(<ProviderSetupCard accountStatus="pending" setup={{ license: "to_do", insurance: "in_review", papers: "to_do", payouts: "to_do" }} />);
    expect(screen.getByRole("link", { name: "Add license" })).toHaveAttribute("href", "/app/provider/profile#credential-documents");
    expect(screen.queryByRole("link", { name: "Add insurance" })).not.toBeInTheDocument();
    expect(within(screen.getAllByRole("listitem")[1]).getByText("Bundleen is reviewing it")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set up payouts" })).toHaveAttribute("href", "/app/provider/profile#payout-setup");
    expect(within(screen.getAllByRole("listitem")[2]).getByText(/Bundleen sends you the agreement by email/)).toBeInTheDocument();
    expect(screen.getByText(/activates your account/)).toBeInTheDocument();
  });

  it("says bidding is open when only payouts are left, and hides once everything is done", () => {
    const { rerender, container } = render(<ProviderSetupCard accountStatus="active" setup={{ license: "done", insurance: "done", papers: "done", payouts: "to_do" }} />);
    expect(screen.getByText(/You can bid now/)).toBeInTheDocument();
    rerender(<ProviderSetupCard accountStatus="active" setup={{ license: "done", insurance: "done", papers: "done", payouts: "done" }} />);
    expect(container).toBeEmptyDOMElement();
    // While payout set-up is switched off, there is nothing to ask for.
    rerender(<ProviderSetupCard accountStatus="active" setup={{ license: "done", insurance: "done", papers: "done", payouts: null }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
