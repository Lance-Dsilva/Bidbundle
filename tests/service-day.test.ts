import { afterEach, expect, it } from "vitest";
import { serviceDayLabel } from "@/lib/service-day";

const zone = process.env.TZ;
afterEach(() => { process.env.TZ = zone; });

it("names the day that was picked, also for someone in California", () => {
  process.env.TZ = "America/Los_Angeles";
  expect(serviceDayLabel("2026-09-02T00:00:00.000Z", { month: "short", day: "numeric" })).toMatch(/2/);
  expect(serviceDayLabel("2026-09-02T00:00:00.000Z", { day: "numeric" })).toBe("2");
});

it("shows a real moment in local time", () => {
  process.env.TZ = "America/Los_Angeles";
  expect(serviceDayLabel("2026-09-02T03:30:00.000Z", { day: "numeric" })).toBe("1");
  expect(serviceDayLabel("2026-09-02T19:00:00.000Z", { day: "numeric" })).toBe("2");
});
