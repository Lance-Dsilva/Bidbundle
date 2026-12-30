// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const viewer = vi.hoisted(() => ({ role: "hoa_staff" }));
vi.mock("next/navigation", () => ({ usePathname: () => "/app/board" }));
vi.mock("@clerk/nextjs", () => ({ UserButton: () => null }));
vi.mock("@/components/ai/BundleenAiHost", () => ({ BundleenAiHost: () => null }));
vi.mock("@/hooks/useViewerContext", () => ({
  useViewerContext: () => ({ context: { role: viewer.role, roleLabel: "x", fullName: "Test", providerStatus: null }, loading: false, refresh: vi.fn() }),
}));
import AppLayout from "@/app/app/layout";

afterEach(cleanup);

it.each([
  ["hoa_staff", "/app/hoa/dashboard"],
  ["provider", "/app/provider/dashboard"],
  ["homeowner", "/app/homeowner/dashboard"],
])("gives a %s on board review a menu that leads back to their own pages", async (role, home) => {
  viewer.role = role;
  render(<AppLayout>page</AppLayout>);
  for (const nav of screen.getAllByRole("navigation", { name: "Application navigation" })) {
    await waitFor(() => expect(within(nav).getByRole("link", { name: "Home" }).getAttribute("href")).toBe(home));
  }
  expect(screen.getByRole("link", { name: "Bundleen home" }).getAttribute("href")).toBe(home);
  // The bell here did nothing when pressed.
  expect(screen.queryByRole("button", { name: "Notifications" })).toBeNull();
});
