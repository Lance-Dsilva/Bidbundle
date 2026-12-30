import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({ UserButton: () => null }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({}) }));
import { pageContext } from "@/components/admin/AdminCrmShell";

it.each([
  ["launch", "Launch dashboard"], ["website-inquiries", "Website inquiries"], ["service-interest", "Service interest"],
  ["rate-cards", "Rate cards"], ["missed-visits", "Missed visits"], ["backup-providers", "Backup providers"],
  ["failed-payments", "Failed payments"], ["quality", "Service quality reports"], ["dashboard", "Operations overview"],
])("names the %s page in the top bar", (path, title) => {
  expect(pageContext(`/app/admin/${path}`).title).toBe(title);
});

it.each(["service-interest", "rate-cards", "missed-visits", "backup-providers", "failed-payments", "quality"])(
  "keeps the %s page off the side menu", (path) => {
    expect(readFileSync(`src/app/app/admin/${path}/page.tsx`, "utf8")).toContain("px-4 py-6 md:px-6");
  },
);

it("starts a new HOA on California time", () => {
  expect(readFileSync("src/components/admin/HoaOnboardingPanel.tsx", "utf8")).toContain('PILOT_TIME_ZONE = "America/Los_Angeles"');
});
