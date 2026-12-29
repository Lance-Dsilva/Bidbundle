// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import ProviderSchedulePage from "@/app/app/provider/schedule/page";
import { ResidentVisitCard } from "@/components/hoa/ResidentHoaWorkspace";
import type { VisitSummary } from "@/lib/hoa-types";
import { parsePoolReadings, toTenths } from "@/lib/pool-readings";
import { serializeVisitForViewer, type VisitViewRow } from "@/lib/server/visit-views";
import { visitStatusSchema } from "@/lib/validation/hoa";

const state = vi.hoisted(() => ({ api: vi.fn(), pool: true }));
vi.mock("@/lib/api", () => ({ apiFetch: state.api, ApiError: class extends Error {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute("open", ""); } });
  Object.defineProperty(HTMLDialogElement.prototype, "close", { configurable: true, value: function (this: HTMLDialogElement) { this.removeAttribute("open"); } });
});
const visit = (over: Partial<VisitSummary> = {}): VisitSummary => ({ id: "v1", occurrenceId: "o1", targetKind: "unit", unitId: "u1", homeownerUserId: null, stopLabel: "Unit 1", latitude: null, longitude: null, addressLine1: "1 Oak St", accessNotes: null, stopRank: 1, scheduledDate: null, windowStart: null, windowEnd: null, estimatedMinutes: null, status: "in_progress", completionNote: null, completedAt: null, ...over });
beforeEach(() => {
  state.pool = true;
  state.api.mockReset().mockImplementation(async (path: string) => path !== "/provider/marketplace" ? {} : { workspace: {
    eligible: true, ineligibleReason: null, serviceAreas: [], categories: [], feed: [], bids: [], agreements: [{ id: "a1", requestTitle: "Pool care", communityName: "Oakwood", status: "active", lockedHomeCount: 1, ...(state.pool ? { needsPoolReadings: true } : {}) }],
    occurrencesByAgreement: { a1: [{ id: "o1", agreementId: "a1", sequence: 1, serviceDate: "2027-03-16T19:00:00Z", status: "in_progress", schedulePublishedAt: null, visits: [visit()] }] },
  } });
});
afterEach(cleanup);
const writes = () => state.api.mock.calls.filter(([, options]) => options?.method === "POST").map(([, options]) => JSON.parse(options.body));

it("accepts one decimal inside the range, and nothing else", () => {
  expect(parsePoolReadings({ chlorinePpm: " 2.3", ph: "7" })).toEqual({ chlorinePpm: 2.3, ph: 7 });
  for (const [chlorinePpm, ph] of [["", "7.4"], ["2", ""], ["21", "7.4"], ["2", "5.9"], ["2.35", "7.4"], ["-1", "7.4"], ["2,3", "7.4"]]) expect(parsePoolReadings({ chlorinePpm, ph })).toBeNull();
  // Every value a provider can type becomes the exact tenth.
  for (let tenths = 0; tenths <= 200; tenths++) expect(toTenths(Number((tenths / 10).toFixed(1)))).toBe(tenths);
  const body = (readings: unknown) => visitStatusSchema.safeParse({ status: "completed", readings }).success;
  expect(body({ chlorinePpm: 2.3, ph: 7.4 })).toBe(true);
  for (const bad of [{ chlorinePpm: 2.35, ph: 7.4 }, { chlorinePpm: 2, ph: 9.1 }, { chlorinePpm: 2 }, { chlorinePpm: 2, ph: 7, note: "x" }]) expect(body(bad)).toBe(false);
});

it("asks the provider for both readings before completing a pool visit", async () => {
  render(<ProviderSchedulePage />);
  fireEvent.click(await screen.findByRole("button", { name: "completed" }));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Chlorine (ppm)"), { target: { value: "2.3" } });
  fireEvent.click(dialog.getByRole("button", { name: "Mark complete" }));
  expect(await dialog.findByText(/Enter chlorine from 0 to 20 ppm/)).toBeInTheDocument();
  expect(writes()).toEqual([]);
  await waitFor(() => expect(dialog.getByRole("button", { name: "Mark complete" })).toBeEnabled());
  fireEvent.change(dialog.getByLabelText("pH"), { target: { value: "7.4" } });
  fireEvent.click(dialog.getByRole("button", { name: "Mark complete" }));
  await waitFor(() => expect(writes()).toEqual([{ status: "completed", completionNote: null, readings: { chlorinePpm: 2.3, ph: 7.4 } }]));
});

it("asks nothing extra for other services", async () => {
  state.pool = false;
  render(<ProviderSchedulePage />);
  fireEvent.click(await screen.findByRole("button", { name: "completed" }));
  expect(screen.queryByLabelText("pH")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Mark complete" }));
  await waitFor(() => expect(writes()).toEqual([{ status: "completed", completionNote: null }]));
});

it("shows the readings to the resident, and only to people who may see the stop", () => {
  const row: VisitViewRow = { id: "v1", occurrenceId: "o1", unitId: "u1", homeownerUserId: null, serviceLabel: null, serviceAddressLine1: null, serviceLatitude: null, serviceLongitude: null, serviceAccessNotes: null, stopRank: 1, scheduledDate: null, windowStart: null, windowEnd: null, estimatedMinutes: null, status: "completed", completionNote: null, completedAt: null, chlorineTenthsPpm: 23, phTenths: 74, unit: null, homeowner: null };
  expect(serializeVisitForViewer(row, true).readings).toEqual({ chlorinePpm: 2.3, ph: 7.4 });
  expect(serializeVisitForViewer(row, false).readings).toBeUndefined();
  render(<ResidentVisitCard busy={null} onReview={vi.fn()} visit={visit({ status: "completed", readings: { chlorinePpm: 2.3, ph: 7.4 } })} />);
  expect(screen.getByText("Water test: chlorine 2.3 ppm, pH 7.4")).toBeInTheDocument();
});
