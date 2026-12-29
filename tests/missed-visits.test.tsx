// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MissedVisitList } from "@/components/admin/MissedVisitList";
import { ResidentVisitCard } from "@/components/hoa/ResidentHoaWorkspace";
import type { VisitSummary } from "@/lib/hoa-types";
import { sweepMissedVisits } from "@/lib/server/missed-visits";
import { catchUpUntil } from "@/lib/server/visit-dates";

const m = vi.hoisted(() => ({ find: vi.fn() }));
vi.mock("@/lib/server/db", () => ({ db: { serviceOccurrence: { findMany: m.find } } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

const LA = { timezone: "America/Los_Angeles" };

it("gives two days after the service day, and a day after the notice when the job ran late", () => {
  expect(catchUpUntil(LA, "2027-03-16", new Date("2027-03-17T13:00:00Z"))).toBe("2027-03-18");
  expect(catchUpUntil(LA, "2027-03-16", new Date("2027-03-20T13:00:00Z"))).toBe("2027-03-21");
});

it("does nothing while recurring service is off", async () => {
  vi.stubEnv("RECURRING_PLANS", "0");
  expect(await sweepMissedVisits()).toEqual({ missed: 0, closed: 0 });
  expect(m.find).not.toHaveBeenCalled();
});

it("tells the resident what a missed visit costs, and nothing once it was completed", () => {
  const visit = (over: Partial<VisitSummary>): VisitSummary => ({ id: "v1", occurrenceId: "o1", targetKind: "unit", unitId: "u1", homeownerUserId: null, stopLabel: "Unit 1", latitude: null, longitude: null, addressLine1: null, accessNotes: null, stopRank: 1, scheduledDate: "2027-03-16T19:00:00Z", windowStart: null, windowEnd: null, estimatedMinutes: null, status: "scheduled", completionNote: null, completedAt: null, missed: true, ...over });
  const card = (over: Partial<VisitSummary>) => <ResidentVisitCard busy={null} onReview={vi.fn()} visit={visit(over)} />;
  const { rerender } = render(card({}));
  expect(screen.getByText(/You pay only if they complete it/)).toBeInTheDocument();
  rerender(card({ status: "skipped" }));
  expect(screen.getByText(/You are not charged for it/)).toBeInTheDocument();
  rerender(card({ status: "completed" }));
  expect(screen.queryByText(/missed/)).toBeNull();
});

it("shows admins who missed what, and flags a second missed day", () => {
  render(<MissedVisitList rows={[{ id: "o1", service: "Pool care", community: "Oakwood", provider: "Blue Pools", providerEmail: "a@example.invalid", date: "2027-03-16", homes: [{ label: "Unit 1", outcome: "waiting" }, { label: "Unit 2", outcome: "not done" }], recentMissedDays: 2 }]} />);
  expect(screen.getByText("Unit 2: not done")).toBeInTheDocument();
  expect(screen.getByText("Warn or replace")).toBeInTheDocument();
});
