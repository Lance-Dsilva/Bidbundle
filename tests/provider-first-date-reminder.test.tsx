// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ toSchedule: vi.fn() }));
vi.mock("@/lib/server/auth", () => ({ requireRole: vi.fn(async () => ({ id: "provider-1", name: "Pat Pool" })) }));
vi.mock("@/lib/server/provider-overview", () => ({ getProviderShellIdentity: vi.fn(async () => ({ companyName: "Clear Water Pools", accountStatus: "active", unreadMessages: 0 })) }));
vi.mock("@/lib/server/rate-card-billing", () => ({ listServicesToSchedule: mocks.toSchedule }));
vi.mock("@/components/layout/ProviderShell", () => ({ ProviderShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));

import ProviderLayout from "@/app/app/provider/layout";

beforeEach(() => { vi.stubEnv("RECURRING_PLANS", "1"); mocks.toSchedule.mockReset(); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

it("reminds the provider to set the first service date until it is done (#146)", async () => {
  mocks.toSchedule.mockResolvedValue([{ agreementId: "a", title: "Weekly pool care", communityName: "Vista Grove HOA", homesJoined: 2, earliestDate: "2027-01-12" }]);
  render(await ProviderLayout({ children: null }));
  expect(screen.getByRole("complementary", { name: "First service date needed" })).toHaveTextContent(/Weekly pool care, Vista Grove HOA/);
  expect(screen.getByRole("link", { name: "Set the first service date" })).toHaveAttribute("href", "/app/recurring-plans");
  expect(mocks.toSchedule).toHaveBeenCalledWith("provider-1");
  cleanup();
  mocks.toSchedule.mockResolvedValue([]);
  render(await ProviderLayout({ children: null }));
  expect(screen.queryByRole("complementary", { name: "First service date needed" })).not.toBeInTheDocument();
});
