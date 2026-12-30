// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ dashboard: vi.fn(), hub: null as null | Record<string, unknown> }));
vi.mock("@/hooks/useHomeownerDashboard", () => ({ useHomeownerDashboard: m.dashboard }));
vi.mock("@/hooks/useHomeownerRequests", () => ({ ACTIVE_REQUEST_STATUSES: [], useHomeownerRequests: () => ({ requests: [], refresh: vi.fn() }) }));
vi.mock("@/hooks/useNeighbourhood", () => ({ useNeighbourhood: () => ({ hub: m.hub, loading: false }) }));
vi.mock("@/components/homeowner/ComingSoonServices", () => ({ ComingSoonServices: () => null }));
import HomeownerDashboard from "@/app/app/homeowner/dashboard/page";

const counters = (joined_services: number) => ({ loading: false, user: { full_name: "Test Resident" },
  dashboard: { cold_start: true, active_requests: 0, active_bids: 0, joined_services, total_saved_cents: 0 } });
beforeEach(() => { m.hub = null; });
afterEach(cleanup);

it("shows a resident who only joined services what they joined", () => {
  m.dashboard.mockReturnValue(counters(2));
  render(<HomeownerDashboard />);
  expect(screen.getByText("Services Joined").nextElementSibling?.textContent).toBe("2");
  expect(screen.getByRole("heading", { name: "You’ve joined 2 services" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "View my services" }).getAttribute("href")).toBe("/app/homeowner/community");
  expect(screen.queryByText("No active requests yet")).toBeNull();
});

it("sends neighborhood residents to their neighborhood page", () => {
  m.hub = { requests: [], activeNeighbourCount: 0 };
  m.dashboard.mockReturnValue(counters(1));
  render(<HomeownerDashboard />);
  expect(screen.getByRole("heading", { name: "You’ve joined 1 service" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "View my services" }).getAttribute("href")).toBe("/app/homeowner/neighbourhood");
});

it("keeps the first-request prompt for a resident with nothing yet", () => {
  m.dashboard.mockReturnValue(counters(0));
  render(<HomeownerDashboard />);
  expect(screen.getByText("No active requests yet")).toBeTruthy();
});

it("greets at any hour and never claims activity that is not there", () => {
  m.dashboard.mockReturnValue(counters(0));
  render(<HomeownerDashboard />);
  expect(screen.getByRole("heading", { name: "Welcome back, Test" })).toBeTruthy();
  expect(screen.queryByText(/good morning|new activity/i)).toBeNull();
});
