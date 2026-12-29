// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProviderSchedulePage from "@/app/app/provider/schedule/page";
import { ResidentVisitCard } from "@/components/hoa/ResidentHoaWorkspace";
import type { OccurrenceSummary, VisitSummary } from "@/lib/hoa-types";
import { movableDay, moveWindow, skipUntil, skippableVisit } from "@/lib/server/visit-dates";

const state = vi.hoisted(() => ({ api: vi.fn(), workspace: null as unknown }));
vi.mock("@/lib/server/db", () => ({ db: {} }));
vi.mock("@/lib/api", () => ({ apiFetch: state.api, ApiError: class extends Error {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

const plan = { id: "plan", timezone: "America/Los_Angeles", cadenceDays: 7, endEffectiveDate: null };
const plans = new Map([["plan", plan]]);
const at = (iso: string) => new Date(iso);
const visit = (over: Partial<VisitSummary> = {}): VisitSummary => ({ id: "v1", occurrenceId: "o1", targetKind: "unit", unitId: "u1", homeownerUserId: null, stopLabel: "Unit 1", latitude: null, longitude: null, addressLine1: "1 Oak St", accessNotes: null, stopRank: 1, scheduledDate: null, windowStart: null, windowEnd: null, estimatedMinutes: null, status: "scheduled", completionNote: null, completedAt: null, ...over });

afterEach(cleanup);

describe("dates", () => {
  it("offers dates from tomorrow, short of the next route day, inside the month and before the service ends", () => {
    expect(moveWindow(plan, "2027-03-16", at("2027-03-01T20:00:00Z"))).toEqual({ earliest: "2027-03-10", latest: "2027-03-22" });
    // 06:00 UTC on the 16th is still the 15th in California.
    expect(moveWindow(plan, "2027-03-16", at("2027-03-16T06:00:00Z"))?.earliest).toBe("2027-03-16");
    expect(moveWindow(plan, "2027-03-02", at("2027-02-20T20:00:00Z"))?.earliest).toBe("2027-03-01");
    expect(moveWindow(plan, "2027-02-23", at("2027-02-20T20:00:00Z"))?.latest).toBe("2027-02-28");
    expect(moveWindow({ ...plan, endEffectiveDate: "2027-03-18" }, "2027-03-16", at("2027-03-01T20:00:00Z"))?.latest).toBe("2027-03-17");
    expect(moveWindow(plan, "2027-03-30", at("2027-03-31T20:00:00Z"))).toBeNull();
  });

  it("asks for a day of notice to skip, or until the day before when the provider moved the visit", () => {
    const day = { recurringLocalDate: "2027-03-16" };
    expect(skipUntil(plan, day, at("2027-03-15T06:30:00Z"))).toBe("2027-03-14");
    expect(skipUntil(plan, day, at("2027-03-15T07:30:00Z"))).toBeNull();
    expect(skipUntil(plan, { ...day, movedToDate: "2027-03-18" }, at("2027-03-17T20:00:00Z"))).toBe("2027-03-17");
    expect(skipUntil(plan, { ...day, movedToDate: "2027-03-18" }, at("2027-03-18T20:00:00Z"))).toBeNull();
  });

  it("offers a move only while nobody has been visited, and a skip only to the payer of a recurring visit", () => {
    const day = { recurringPlanId: "plan", recurringLocalDate: "2999-03-14", movedToDate: null, serviceDate: at("2999-03-14T19:00:00Z") };
    const open = { ...day, status: "planned", visits: [{ status: "scheduled" }] };
    expect(movableDay(open, plans).move).not.toBeNull();
    expect(movableDay({ ...open, visits: [{ status: "completed" }, { status: "scheduled" }] }, plans).move).toBeNull();
    expect(movableDay({ ...open, visits: [{ status: "skipped" }] }, plans).move).toBeNull();
    expect(movableDay({ ...open, recurringPlanId: null }, plans)).toEqual({});
    const mine = { status: "scheduled", billingPayerUserId: "me", recurringSubscriptionId: "s1" };
    expect(skippableVisit(mine, day, plans, "me").skipUntil).toBe("2999-03-12");
    expect(skippableVisit(mine, day, plans, "someone").skipUntil).toBeNull();
    expect(skippableVisit({ ...mine, recurringSubscriptionId: null }, day, plans, "me").skipUntil).toBeNull();
    expect(skippableVisit({ ...mine, status: "completed" }, day, plans, "me").skipUntil).toBeNull();
  });
});

describe("resident", () => {
  it("shows the date before a plan is published and asks before skipping", () => {
    const onSkip = vi.fn();
    render(<ResidentVisitCard busy={null} onReview={vi.fn()} onSkip={onSkip} visit={visit({ status: "unscheduled", serviceDate: "2027-03-16T19:00:00Z", skipUntil: "2027-03-14" })} />);
    expect(screen.queryByText("Not scheduled yet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Skip this visit/ }));
    expect(onSkip).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Keep the visit" }));
    fireEvent.click(screen.getByRole("button", { name: /Skip this visit/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, skip it" }));
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it("offers no skip when it is too late, and says when a visit was skipped", () => {
    const { rerender } = render(<ResidentVisitCard busy={null} onReview={vi.fn()} onSkip={vi.fn()} visit={visit({ skipUntil: null })} />);
    expect(screen.queryByRole("button", { name: /Skip/ })).toBeNull();
    rerender(<ResidentVisitCard busy={null} onReview={vi.fn()} onSkip={vi.fn()} visit={visit({ status: "skipped", skippedByResident: true })} />);
    expect(screen.getByText(/You are not charged for it/)).toBeInTheDocument();
  });
});

describe("provider", () => {
  const day = (over: Partial<OccurrenceSummary> = {}): OccurrenceSummary => ({ id: "o1", agreementId: "a1", sequence: 3, serviceDate: "2027-03-16T19:00:00Z", status: "planned", schedulePublishedAt: null, visits: [visit(), visit({ id: "v2", stopLabel: "Unit 2", stopRank: 2, status: "skipped" })], ...over });
  const show = async (occurrence: OccurrenceSummary) => {
    state.workspace = { eligible: true, ineligibleReason: null, serviceAreas: [], categories: [], feed: [], bids: [], agreements: [{ id: "a1", requestTitle: "Pool care", communityName: "Oakwood", status: "active", lockedHomeCount: 2 }], occurrencesByAgreement: { a1: [occurrence] } };
    render(<ProviderSchedulePage />);
    await screen.findByText(/Service day 3/);
  };
  const writes = () => state.api.mock.calls.filter(([, options]) => options?.method === "POST").map(([path, options]) => [path, JSON.parse(options.body)]);
  beforeEach(() => { state.api.mockReset().mockImplementation(async (path: string) => (path === "/provider/marketplace" ? { workspace: state.workspace } : {})); });

  it("moves the whole day to a date in the allowed range", async () => {
    await show(day({ move: { earliest: "2027-03-10", latest: "2027-03-22" } }));
    fireEvent.click(screen.getByRole("button", { name: "Move this day" }));
    const input = screen.getByLabelText("New date");
    expect(input).toHaveAttribute("min", "2027-03-10");
    expect(input).toHaveAttribute("max", "2027-03-22");
    fireEvent.change(input, { target: { value: "2027-03-18" } });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "holiday" } });
    fireEvent.click(screen.getByRole("button", { name: "Move day and tell residents" }));
    await waitFor(() => expect(writes()).toEqual([["/provider/marketplace/occurrences/o1/move", { date: "2027-03-18", reason: "holiday" }]]));
  });

  it("says where a moved day came from, and offers no move when the day cannot move", async () => {
    await show(day({ movedFrom: "2027-03-16", move: null }));
    expect(screen.getByText(/Moved from/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Move this day" })).toBeNull();
  });

  it("publishes the plan without the homes that skipped", async () => {
    await show(day());
    fireEvent.click(screen.getByRole("button", { name: "Publish plan" }));
    await waitFor(() => expect(writes()).toEqual([["/provider/marketplace/occurrences/o1/plan", { stops: [{ visitId: "v1", stopRank: 1 }], publish: true }]]));
  });
});
