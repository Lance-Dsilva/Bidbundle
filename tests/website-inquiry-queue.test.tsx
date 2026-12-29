// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), apiFetch: state.api }));

import { WebsiteInquiryQueue } from "@/components/admin/WebsiteInquiryQueue";

const empty = { contactName: null, communityName: null, addressLine1: null, city: null, postalCode: null, service: null, businessName: null, serviceArea: null, credentials: null, message: null };
const provider = { ...empty, id: "p1", kind: "provider", email: "crew@example.invalid", businessName: "Example Pools", contactName: "Sam", serviceArea: "Irvine", service: "pool", credentials: "pending", createdAt: "2026-12-28T12:00:00.000Z" };
const list = (items: unknown[], page = 1, total = items.length) => ({ items, total, page, pageSize: 20 });

beforeEach(() => { state.api.mockReset(); });
afterEach(cleanup);

describe("website inquiry list", () => {
  it("shows what was sent, labelled as unverified, and leaves out empty fields", async () => {
    state.api.mockResolvedValueOnce(list([provider]));
    render(<WebsiteInquiryQueue />);
    await screen.findByRole("heading", { name: "Provider application" });
    expect(state.api.mock.calls[0][0]).toBe("/admin/website-inquiries?page=1&pageSize=20");
    expect(screen.getByText("Example Pools")).toBeInTheDocument();
    expect(screen.getByText("Weekly pool care")).toBeInTheDocument();
    expect(screen.getByText("Still obtaining credentials")).toBeInTheDocument();
    expect(screen.getByText(/self-reported and unverified/)).toBeInTheDocument();
    expect(screen.queryByText("Message")).not.toBeInTheDocument();
    expect(screen.queryByText("Address")).not.toBeInTheDocument();
  });

  it("loads the next page", async () => {
    state.api.mockResolvedValueOnce(list([provider], 1, 21)).mockResolvedValueOnce(list([{ ...provider, businessName: "Second Pools" }], 2, 21));
    render(<WebsiteInquiryQueue />);
    await screen.findByText("Example Pools");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await screen.findByText("Second Pools");
    expect(state.api.mock.calls[1][0]).toBe("/admin/website-inquiries?page=2&pageSize=20");
  });

  it("says so when there are none, and offers a retry after a failure", async () => {
    state.api.mockRejectedValueOnce(new Error("Unavailable right now")).mockResolvedValueOnce(list([]));
    render(<WebsiteInquiryQueue />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Unavailable right now");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("No website inquiries on this page.");
  });
});
