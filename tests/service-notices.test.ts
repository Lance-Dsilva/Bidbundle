import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ find: vi.fn(), enqueue: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { serviceTemplateEnrollment: { findMany: m.find }, recurringSubscription: { findMany: m.find }, recurringPlan: { findMany: m.find }, serviceReplacement: { findMany: m.find }, recurringCharge: { findMany: m.find, groupBy: m.find }, user: { findMany: m.find } } }));
vi.mock("@/lib/server/notifications", () => ({ enqueueNotifications: m.enqueue }));
import { TERMS_NOTICE_DAYS, UPCOMING_RESIDENT_TERMS } from "@/content/legal/resident-terms";
import { sendServiceNotices, sweepServiceNotices } from "@/lib/server/service-notices";

beforeEach(() => { vi.resetAllMocks(); m.find.mockResolvedValue([]); });

it("never fails the change it reports, but lets the daily job report a failure", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.find.mockRejectedValue(new Error("database is down"));
  await expect(sendServiceNotices({ payerUserId: "resident" })).resolves.toBeUndefined();
  await expect(sweepServiceNotices()).rejects.toThrow("database is down");
});

it("looks only at the person whose sign-up changed, and sends nothing when there is nothing new", async () => {
  await sendServiceNotices({ payerUserId: "resident" });
  expect(m.find).toHaveBeenCalledTimes(2);
  for (const [query] of m.find.mock.calls) expect(query.where).toMatchObject({ payerUserId: "resident" });
  expect(m.enqueue).not.toHaveBeenCalled();
});

it("tells every resident once about a decided change to the terms, and gives at least 30 days", async () => {
  m.find.mockImplementation(async (query: { where?: { templateEnrollments?: unknown } }) => query.where?.templateEnrollments ? [{ id: "resident", email: "r@example.invalid" }] : []);
  await sweepServiceNotices(new Date("2027-01-10T12:00:00Z"), { version: "next", announcedOn: "2027-01-10", effectiveOn: "2027-02-15", summary: "We changed how refunds work." });
  expect(m.enqueue.mock.calls[0][0]).toEqual([expect.objectContaining({ userId: "resident", emailPolicy: "required", title: "Our resident terms change on Monday, February 15", dedupeKey: "service:terms:next:resident", linkPath: "/terms/residents" })]);
  // Guards the next real change.
  const change = UPCOMING_RESIDENT_TERMS as { announcedOn: string; effectiveOn: string } | null;
  if (change) expect((Date.parse(change.effectiveOn) - Date.parse(change.announcedOn)) / 86_400_000).toBeGreaterThanOrEqual(TERMS_NOTICE_DAYS);
});
