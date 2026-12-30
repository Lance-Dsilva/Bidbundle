// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { HoaRequestSummary } from "@/lib/hoa-types";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/components/hoa/ServiceEnrollmentCard", () => ({ ServiceEnrollmentCard: ({ requestId }: { requestId: string }) => <p>enrollment card for {requestId}</p> }));
import { ResidentHoaWorkspace } from "@/components/hoa/ResidentHoaWorkspace";

afterEach(cleanup);

function templateRequest(status: HoaRequestSummary["status"]): HoaRequestSummary {
  return { id: "request", communityId: "community", title: "Pool care", category: "pool_care", description: "Weekly pool care", kind: "optional_group",
    recurrenceLabel: null, recurrenceIntervalDays: null, totalOccurrences: 1, status, opensAt: null, enrollmentClosesAt: null, biddingClosesAt: null,
    startDate: null, minHomes: null, maxHomes: null, participantsLockedAt: null, awardedAt: null, joinedCount: 0, declinedCount: 0, bidCount: 0,
    viewerResponse: null, createdAt: "2026-01-01T00:00:00Z", serviceTemplateKey: "pool_care" } as HoaRequestSummary;
}
function show(status: HoaRequestSummary["status"]) {
  const community = { id: "community", name: "Oakwood", requests: [templateRequest(status)], bidsByRequest: {}, agreements: [], surveys: [], unitId: "unit", unitLabel: "1", myVisits: [] };
  return render(<ResidentHoaWorkspace hub={{ communities: [community] } as never} />);
}

it.each(["awarded", "scheduled", "in_progress"] as const)("a standard service that is %s shows the join card instead of the old join row", (status) => {
  show(status);
  expect(screen.getByText("enrollment card for request")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Decline" })).toBeNull();
});

it.each(["collecting_interest", "open_for_bids", "bidding_closed"] as const)("a standard service that is %s says residents can join when Bundleen has a provider ready (#146)", (status) => {
  show(status);
  expect(screen.getByText("Bundleen is checking providers for this service. You can choose to join when one is ready.")).toBeTruthy();
  expect(screen.queryByText(/enrollment card/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Join" })).toBeNull();
});

it.each(["completed", "cancelled", "failed"] as const)("a standard service that is %s shows neither", (status) => {
  show(status);
  expect(screen.queryByText(/enrollment card/)).toBeNull();
  expect(screen.queryByText("Bundleen is checking providers for this service. You can choose to join when one is ready.")).toBeNull();
});
