// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ refresh: vi.fn(), papers: vi.fn(), create: vi.fn(), updateMany: vi.fn(), profile: vi.fn(), community: vi.fn(), admins: vi.fn(), agreement: vi.fn(), enqueue: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/lib/server/hoa", () => ({ HoaWorkflowError: class extends Error { constructor(message: string, readonly status = 409) { super(message); } } }));
vi.mock("@/lib/server/notifications", () => ({ enqueueNotifications: m.enqueue }));
vi.mock("@/lib/server/db", () => ({ db: {
  signedPaper: { findMany: m.papers, create: m.create, updateMany: m.updateMany }, providerProfile: { findUnique: m.profile },
  community: { findUnique: m.community }, user: { findMany: m.admins }, serviceAgreement: { findUnique: m.agreement },
} }));

import { SignedPapers } from "@/components/admin/SignedPapers";
import { db } from "@/lib/server/db";
import { assertProviderMayWork } from "@/lib/server/provider-coverage-lapse";
import { assertPapersSigned, missingPapers, recordSignedPaper, signedPaperSchema, sweepSignedPapers, withdrawSignedPaper } from "@/lib/server/signed-papers";
import { lastDayOfTerm, type SignedPaperView } from "@/lib/signed-papers";
import { approvedProviderVerification } from "./fixtures/provider-verification";

const NOW = new Date("2027-03-01T18:00:00Z");
const day = (key: string) => new Date(`${key}T00:00:00Z`);
const pair = { providerUserId: "p", communityId: "hoa" };
const signed = [
  { kind: "hoa_agreement", providerUserId: null, communityId: "hoa", endsOn: day("2027-03-01") },
  { kind: "provider_agreement", providerUserId: "p", communityId: null, endsOn: null },
  { kind: "hoa_promise", providerUserId: "p", communityId: "hoa", endsOn: null },
  { kind: "workers_comp", providerUserId: "p", communityId: null, endsOn: day("2027-12-31") },
];

beforeEach(() => { vi.resetAllMocks(); m.admins.mockResolvedValue([{ id: "admin", email: "admin@example.invalid" }]); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("signed papers (#146)", () => {
  it("counts the first day in the 90-day term", () => expect(lastDayOfTerm("2027-01-01")).toBe("2027-03-31"));

  it("needs every paper before a provider is presented, and counts the last day", async () => {
    m.papers.mockResolvedValue(signed);
    expect(await missingPapers(db, [pair], NOW)).toEqual([[]]);
    expect(await missingPapers(db, [pair], new Date("2027-03-02T00:00:00Z"))).toEqual([["hoa_agreement"]]);
    // Another provider's papers, or a promise made to another HOA, do not count.
    expect(await missingPapers(db, [{ ...pair, providerUserId: "other" }], NOW)).toEqual([["provider_agreement", "hoa_promise", "workers_comp"]]);
    expect(await missingPapers(db, [{ ...pair, communityId: "other" }], NOW)).toEqual([["hoa_agreement", "hoa_promise"]]);
    m.papers.mockResolvedValue([]);
    await expect(assertPapersSigned(db, pair)).rejects.toThrow("Record these signed papers first: Bundleen Community Service Agreement, Provider agreement, Promise to the HOA, Workers’ compensation.");
  });

  it("checks that each paper names the right sides and dates", () => {
    const ok = (value: object) => signedPaperSchema.safeParse(value).success;
    const base = { party: "Signer", startsOn: "2026-01-01" };
    expect(ok({ ...base, kind: "hoa_agreement", communityId: "hoa", endsOn: "2026-03-31" })).toBe(true);
    expect(ok({ ...base, kind: "hoa_agreement", communityId: "hoa" })).toBe(false);
    expect(ok({ ...base, kind: "hoa_agreement", communityId: "hoa", endsOn: "2025-12-31" })).toBe(false);
    expect(ok({ ...base, kind: "hoa_promise", providerUserId: "p", communityId: "hoa" })).toBe(true);
    expect(ok({ ...base, kind: "hoa_promise", providerUserId: "p" })).toBe(false);
    expect(ok({ ...base, kind: "w9", providerUserId: "p", endsOn: "2026-03-31" })).toBe(false);
    expect(ok({ ...base, kind: "w9", providerUserId: "p", startsOn: "2026-02-30" })).toBe(false);
    expect(ok({ ...base, kind: "w9", providerUserId: "p", startsOn: "2099-01-01" })).toBe(false);
  });

  it("lets only an administrator record or remove a paper", async () => {
    const input = signedPaperSchema.parse({ kind: "w9", providerUserId: "p", party: "Signer", startsOn: "2026-01-01" });
    const staff = { id: "staff", name: "Staff", email: "s@example.invalid", adminIsStaffAccount: true };
    await expect(recordSignedPaper(staff, input)).rejects.toThrow("Only an administrator");
    await expect(withdrawSignedPaper(staff, "paper")).rejects.toThrow("Only an administrator");
    expect(m.create).not.toHaveBeenCalled();
    m.profile.mockResolvedValue({ id: "profile" });
    m.create.mockResolvedValue({ id: "paper" });
    await recordSignedPaper({ ...staff, adminIsStaffAccount: false }, input);
    expect(m.create.mock.calls[0][0].data).toMatchObject({ kind: "w9", recordedByUserId: "staff", recordedByName: "Staff", endsOn: null });
  });

  it("holds visits once recorded workers' compensation has ended", async () => {
    const provider = (signedPapers: object[]) => ({ community: { type: "neighborhood", hoaProfile: null }, provider: { providerProfile: { accountStatus: "active", ...approvedProviderVerification() }, signedPapers } });
    m.agreement.mockResolvedValue(provider([{ endsOn: day("2020-01-01") }]));
    await expect(assertProviderMayWork(db, "a")).rejects.toThrow("workers’ compensation has ended");
    m.agreement.mockResolvedValue(provider([{ endsOn: day("2020-01-01") }, { endsOn: day("2099-01-01") }]));
    await expect(assertProviderMayWork(db, "a")).resolves.toBeUndefined();
    m.agreement.mockResolvedValue(provider([]));
    await expect(assertProviderMayWork(db, "a")).resolves.toBeUndefined();
  });

  it("reminds before an HOA's term and a provider's cover end, and says so once they have", async () => {
    const hoa = (id: string, endsOn: string) => ({ id, kind: "hoa_agreement", endsOn: day(endsOn), communityId: "hoa", community: { name: "Oak HOA", status: "active" }, providerUserId: null, provider: null });
    const policy = (endsOn: string) => ({ id: "policy", kind: "workers_comp", endsOn: day(endsOn), communityId: null, community: null, providerUserId: "p", provider: { email: "p@example.invalid", fullName: "Pat", providerProfile: { companyName: "Clear Pools" } } });
    m.papers.mockResolvedValue([hoa("term", "2027-03-16")]);
    await sweepSignedPapers(NOW);
    expect(m.enqueue.mock.calls[0][0]).toEqual([expect.objectContaining({ userId: "admin", title: "The agreement with Oak HOA ends March 16, 2027", dedupeKey: "signed-paper:term:15:admin" })]);
    m.papers.mockResolvedValue([hoa("term", "2027-02-28"), policy("2027-02-27")]);
    await sweepSignedPapers(NOW);
    expect(m.enqueue.mock.calls[1][0].map((row: { userId: string; title: string }) => [row.userId, row.title])).toEqual([
      ["admin", "The agreement with Oak HOA has ended"], ["p", "Your workers’ compensation has ended"], ["admin", "Clear Pools’s workers’ compensation has ended"]]);
    // A signed extension replaces the first term, and nothing is due yet.
    m.papers.mockResolvedValue([hoa("term", "2027-02-28"), hoa("extension", "2027-05-30")]);
    expect(await sweepSignedPapers(NOW)).toBe(0);
  });
});

describe("signed papers panel", () => {
  const paper: SignedPaperView = { id: "one", kind: "workers_comp", communityId: null, community: null, party: "State Fund", startsOn: "2026-01-01", endsOn: "2026-02-01", recordedByName: "Admin", recordedAt: "2026-01-01T00:00:00Z", current: false };

  it("fills in day 90 for the HOA agreement and sends what was typed", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "x" }), { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<SignedPapers owner={{ communityId: "hoa" }} papers={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /Record/ }));
    fireEvent.change(screen.getByLabelText("Signed by"), { target: { value: "Board president" } });
    fireEvent.change(screen.getByLabelText("First day of the program"), { target: { value: "2027-01-01" } });
    expect(screen.getByLabelText(/Last day/)).toHaveValue("2027-03-31");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(m.refresh).toHaveBeenCalled());
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ kind: "hoa_agreement", party: "Board president", startsOn: "2027-01-01", endsOn: "2027-03-31", providerUserId: null, communityId: "hoa" });
  });

  it("marks an ended paper, shows the date as recorded, and asks before removing it", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ error: "This record was already removed. Reload the page." }), { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<SignedPapers owner={{ providerUserId: "p", communities: [{ id: "hoa", name: "Oak HOA" }] }} papers={[paper]} />);
    expect(screen.getByText(/State Fund, January 1, 2026 to February 1, 2026 \(ended\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Remove Workers/ }));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove it" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already removed");
    fireEvent.click(screen.getByRole("button", { name: "Record Promise to the HOA" }));
    expect(within(screen.getByLabelText("HOA")).getByRole("option", { name: "Oak HOA" })).toBeInTheDocument();
  });
});
