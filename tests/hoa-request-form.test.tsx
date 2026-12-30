// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HoaManagerWorkspace } from "@/components/hoa/HoaManagerWorkspace";
import type { HoaManagerDashboard, HoaRequestSummary } from "@/lib/hoa-types";
import { hoaRequestCreateSchema } from "@/lib/validation/hoa";
const state = vi.hoisted(() => ({ fetch: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: state.refresh }) }));
vi.mock("@/components/hoa/ProviderPolicyEditor", () => ({ ProviderPolicyEditor: () => null }));
function dashboard(): HoaManagerDashboard { return { communities: [{ id: "hoa-1", name: "Owned HOA", profile: null, activeMemberCount: 2, units: [], invitations: [], requests: [], bidsByRequest: {}, agreements: [], occurrencesByAgreement: {}, surveys: [] }] }; }
function ok() { return { ok: true, json: async () => ({}) }; }
beforeEach(() => { state.fetch.mockReset().mockResolvedValue(ok()); state.refresh.mockReset(); vi.stubGlobal("fetch", state.fetch); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
function form() { return screen.getByLabelText("Request title").closest("form")!; }
function change(label: string | RegExp, value: string) { fireEvent.change(screen.getByLabelText(label), { target: { value } }); }
function payload(index = 0) { return JSON.parse(state.fetch.mock.calls[index][1].body as string) as Record<string, unknown>; }
function fillBase() { change("Request title", "Grounds care"); const category = screen.getByRole("combobox", { name: "Service category" }); fireEvent.change(category, { target: { value: (within(category).getByRole("option", { name: "Landscaping" }) as HTMLOptionElement).value } }); change("Scope shown to residents and providers", "Mow and edge every included lawn."); }
function fill() { fillBase(); change("Enrollment deadline", "2027-01-25T12:00"); }
async function submit(count = 1) { fireEvent.submit(form()); await waitFor(() => expect(state.fetch).toHaveBeenCalledTimes(count)); }
describe("plain HOA request creation", () => {
  it("never offers a service that every home gets: residents choose", () => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />);
    expect(screen.queryByText(/every home gets this service|every active home/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Request type")).not.toBeInTheDocument();
    expect(screen.getByText(/Residents always choose whether to join/)).toBeInTheDocument();
  });
  it.each(["", "4"])("sends null optional recurrence with visit input %j and preserves a blank bidding deadline", async (visits) => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fillBase(); change("Enrollment deadline", "2027-01-25T12:00"); change("Minimum homes", "3"); change("How many visits", visits);
    expect(screen.queryByRole("combobox", { name: /frequency/i })).not.toBeInTheDocument(); expect(screen.getByLabelText(/Bidding deadline/)).not.toBeRequired();
    await submit(); expect(payload()).toMatchObject({ kind: "optional_group", recurrenceLabel: null, recurrenceIntervalDays: null, totalOccurrences: visits ? 4 : 1, enrollmentClosesAt: new Date("2027-01-25T12:00").toISOString(), biddingClosesAt: null, minHomes: 3 });
    expect(hoaRequestCreateSchema.safeParse(payload()).success).toBe(true);
  });
  it.each([1, 104])("retains valid visit-count boundary %s", async (count) => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fill(); change("How many visits", String(count)); await submit();
    expect(payload().totalOccurrences).toBe(count); expect(hoaRequestCreateSchema.safeParse(payload()).success).toBe(true);
  });
  it.each(["0", "105", "1.5", "-1"])("refuses invalid visit count %j without a write", (count) => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fill(); change("How many visits", count);
    const visits = screen.getByLabelText("How many visits"); expect(visits).toHaveAttribute("min", "1"); expect(visits).toHaveAttribute("max", "104"); expect(visits).toHaveAttribute("step", "1");
    expect((visits as HTMLInputElement).checkValidity()).toBe(false); fireEvent.submit(form()); expect(state.fetch).not.toHaveBeenCalled(); expect(state.refresh).not.toHaveBeenCalled();
  });
  it.each(["Request title", "Service category", "Scope shown to residents and providers", "Enrollment deadline"])("refuses missing %s before writing", (label) => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fill(); change("How many visits", "2"); change(label, ""); fireEvent.submit(form()); expect(state.fetch).not.toHaveBeenCalled();
  });
  it.each(["Request title", "Scope shown to residents and providers"])("rejects whitespace-only %s through the unchanged API validation", (label) => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fill(); change("How many visits", "2"); change(label, "   ");
    // Native required validation allows whitespace; the existing schema must
    // still reject it before the component sends a request.
    expect(form().checkValidity()).toBe(true); fireEvent.submit(form()); expect(state.fetch).not.toHaveBeenCalled();
  });
  it.each(["", "   ", "gardening", "unsupported service"])("refuses an empty or unsupported service selection %j through native validity without writing", (value) => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fill(); change("How many visits", "2");
    const category = screen.getByRole("combobox", { name: "Service category" });
    expect(category).toBeRequired(); fireEvent.change(category, { target: { value } });
    // A native select cannot retain a value outside its canonical options.
    expect((category as HTMLSelectElement).value).toBe(""); expect(form().checkValidity()).toBe(false);
    fireEvent.submit(form()); expect(state.fetch).not.toHaveBeenCalled(); expect(state.refresh).not.toHaveBeenCalled();
  });
  it("retains the publish toggle and an explicit optional bidding deadline", async () => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fillBase(); change("Enrollment deadline", "2027-01-25T12:00"); change(/Bidding deadline/, "2027-02-02T15:30");
    fireEvent.click(screen.getByRole("checkbox", { name: "Publish immediately" })); await submit();
    expect(payload()).toMatchObject({ kind: "optional_group", publish: false, biddingClosesAt: new Date("2027-02-02T15:30").toISOString(), recurrenceLabel: null, recurrenceIntervalDays: null, totalOccurrences: 1 });
    expect(hoaRequestCreateSchema.safeParse(payload()).success).toBe(true);
  });
  it("still shows a historical request set up for every home", () => {
    const saved: HoaRequestSummary = { id: "historical", communityId: "hoa-1", title: "Historical grounds care", category: "gardening", description: "Existing scope", kind: "compulsory_recurring", recurrenceLabel: "Third Tuesday plus annual make-up", recurrenceIntervalDays: 21, totalOccurrences: 9, status: "completed", opensAt: null, enrollmentClosesAt: null, biddingClosesAt: null, startDate: null, minHomes: null, maxHomes: null, participantsLockedAt: null, awardedAt: null, joinedCount: 2, declinedCount: 0, bidCount: 0, viewerResponse: null, createdAt: "2026-10-01T00:00:00Z" };
    const data = dashboard(); data.communities[0].requests = [saved]; render(<HoaManagerWorkspace dashboard={data} />);
    const card = screen.getByRole("heading", { name: "Historical grounds care" }).closest("article")!;
    expect(within(card).getByText(/Third Tuesday plus annual make-up/)).toBeInTheDocument(); expect(state.fetch).not.toHaveBeenCalled();
  });
  it("retains entered values after failure and retries the same request", async () => {
    state.fetch.mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Choose a later bidding deadline." }) });
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fill(); change("How many visits", "6"); await submit();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Choose a later bidding deadline."));
    expect(screen.getByLabelText("Request title")).toHaveValue("Grounds care"); expect(screen.getByLabelText("How many visits")).toHaveValue(6); expect(state.refresh).not.toHaveBeenCalled();
    const failed = payload(); await submit(2); expect(payload(1)).toEqual(failed); await waitFor(() => expect(state.refresh).toHaveBeenCalledOnce());
  });
  it("protects a pending creation from duplicate submits and preserves its captured payload", async () => {
    let resolve!: (value: ReturnType<typeof ok>) => void; state.fetch.mockReturnValueOnce(new Promise((done) => { resolve = done; }));
    render(<HoaManagerWorkspace dashboard={dashboard()} />); fill(); change("How many visits", "9");
    act(() => { fireEvent.submit(form()); fireEvent.submit(form()); });
    expect(state.fetch).toHaveBeenCalledOnce(); expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled(); expect(screen.getByLabelText("How many visits")).toBeDisabled();
    expect(payload()).toMatchObject({ kind: "optional_group", totalOccurrences: 9 }); expect(state.refresh).not.toHaveBeenCalled();
    await act(async () => resolve(ok())); expect(state.refresh).toHaveBeenCalledOnce();
  });
  it("resets successful optional creation to visible defaults that produce the next coherent payload", async () => {
    render(<HoaManagerWorkspace dashboard={dashboard()} />); change("How many visits", "10"); fillBase(); change("Enrollment deadline", "2027-01-25T12:00");
    await submit(); await waitFor(() => expect(state.refresh).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("How many visits")).toHaveValue(null); expect(screen.getByLabelText("Request title")).toHaveValue("");
    fill(); change("How many visits", "2"); await submit(2);
    expect(payload(1)).toMatchObject({ kind: "optional_group", recurrenceLabel: null, recurrenceIntervalDays: null, totalOccurrences: 2, minHomes: null }); expect(hoaRequestCreateSchema.safeParse(payload(1)).success).toBe(true);
  });
});
