import { expect, it, vi } from "vitest";

vi.mock("@/lib/server/db", () => ({ db: {} }));
import { isResidentVisit } from "@/lib/server/resident-visits";

const since = new Date("2026-12-30T18:30:00Z");
const visit = (over: object) => ({ billingPayerUserId: null, completedAt: null, occurrence: { serviceDate: new Date("2026-12-30T00:00:00Z") }, ...over });

it("counts a visit planned for the day someone moves in, and none planned before", () => {
  expect(isResidentVisit("new", since, visit({}))).toBe(true);
  expect(isResidentVisit("new", since, visit({ occurrence: { serviceDate: new Date("2026-12-29T00:00:00Z") } }))).toBe(false);
});

it("leaves out a visit finished before they moved in, even on the same day", () => {
  expect(isResidentVisit("new", since, visit({ completedAt: new Date("2026-12-30T17:00:00Z") }))).toBe(false);
  expect(isResidentVisit("new", since, visit({ completedAt: new Date("2026-12-30T19:00:00Z") }))).toBe(true);
});

it("goes by who was billed when someone was", () => {
  expect(isResidentVisit("new", since, visit({ billingPayerUserId: "last", completedAt: new Date("2026-12-31T00:00:00Z") }))).toBe(false);
  expect(isResidentVisit("new", since, visit({ billingPayerUserId: "new", completedAt: new Date("2026-01-01T00:00:00Z") }))).toBe(true);
});
