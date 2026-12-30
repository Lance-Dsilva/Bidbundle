import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ visits: vi.fn(), days: vi.fn(), rows: [] as Array<Record<string, unknown>> }));
vi.mock("@/lib/server/db", () => ({ db: {
  serviceVisit: { findMany: m.visits },
  serviceOccurrence: { findMany: m.days },
  homeownerProfile: { findMany: async () => [] },
  notification: { createMany: ({ data }: { data: Array<Record<string, unknown>> }) => { m.rows.push(...data); } },
  outboxEvent: { createMany: () => undefined },
  $transaction: async () => undefined,
} }));

import { enqueueUpcomingServiceReminders } from "@/lib/server/notifications";

const now = new Date("2027-01-12T13:00:00Z");
const provider = { id: "p1", email: "p@example.com" };
beforeEach(() => { m.rows.length = 0; m.visits.mockReset().mockResolvedValue([]); m.days.mockReset().mockResolvedValue([]); });

it("asks the provider to publish a day that has no plan yet, once per day (#146)", async () => {
  m.days.mockResolvedValue([{ id: "o1", serviceDate: new Date("2027-01-13T08:00:00Z"), movedToDate: null, recurringLocalDate: "2027-01-13", agreement: { provider, request: { title: "Weekly pool care" }, community: { name: "Vista Grove HOA" } } }]);
  expect(await enqueueUpcomingServiceReminders(now)).toBe(1);
  expect(m.days.mock.calls[0]![0].where).toMatchObject({ schedulePublishedAt: null, status: "planned", serviceDate: { lte: new Date("2027-01-15T13:00:00Z") }, visits: { some: { status: "unscheduled" } } });
  expect(m.rows).toEqual([expect.objectContaining({ userId: "p1", title: "Publish your plan for Wednesday, January 13", linkPath: "/app/provider/schedule", dedupeKey: "service-day-unpublished:o1:2027-01-13" })]);
});

it("names the day in words in the day-before reminder", async () => {
  m.visits.mockResolvedValue([{ id: "v1", scheduledDate: new Date("2027-01-13T08:00:00Z"), windowStart: null, windowEnd: null, unitId: "u1", unit: { label: "1 Vista Grove Way", memberships: [{ user: { id: "r1", email: "r1@example.com" } }] }, homeowner: null, occurrence: { id: "o1", agreement: { provider, request: { title: "Weekly pool care" }, community: { name: "Vista Grove HOA", type: "hoa", staffAssignments: [] } } } }]);
  await enqueueUpcomingServiceReminders(now);
  expect(m.rows[0]).toMatchObject({ userId: "r1", body: "“Weekly pool care” is scheduled for Wednesday, January 13." });
});
