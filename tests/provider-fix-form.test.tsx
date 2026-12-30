// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/server/db", () => ({ db: {} }));
import { ProviderFixForm } from "@/components/hoa/ProviderFixForm";
import { fixDays } from "@/lib/server/service-quality-resolution";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("offers only the local days inside the 48 hours", () => {
  const now = new Date("2027-01-02T04:00:00Z"); // Friday evening in Los Angeles
  expect(fixDays(new Date("2027-01-04T03:00:00Z"), "America/Los_Angeles", now)).toEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
  expect(fixDays(now, "America/Los_Angeles", now)).toEqual([]);
  expect(fixDays(null, "America/Los_Angeles", now)).toEqual([]);
});

it("sends the chosen day and confirms it", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }); vi.stubGlobal("fetch", fetch);
  render(<ProviderFixForm claimId="claim" days={[{ value: "2027-01-01", label: "Friday" }, { value: "2027-01-02", label: "Saturday" }]} />);
  fireEvent.change(screen.getByLabelText("Day you will come back"), { target: { value: "2027-01-02" } });
  fireEvent.click(screen.getByRole("button", { name: "Schedule the fix" }));
  await screen.findByRole("status");
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ fixDate: "2027-01-02" });
  expect(screen.queryByRole("button", { name: "Schedule the fix" })).toBeNull();
});
