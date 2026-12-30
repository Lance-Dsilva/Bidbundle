import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ find: vi.fn(), enqueue: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { serviceTemplateEnrollment: { findMany: m.find }, recurringSubscription: { findMany: m.find }, recurringPlan: { findMany: m.find }, serviceReplacement: { findMany: m.find }, recurringCharge: { findMany: m.find, groupBy: m.find } } }));
vi.mock("@/lib/server/notifications", () => ({ enqueueNotifications: m.enqueue }));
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
