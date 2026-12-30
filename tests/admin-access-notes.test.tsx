// @vitest-environment jsdom
import { randomBytes } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextResponse } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** #142: an admin can open one home's access notes, and each look is recorded. */
const state = vi.hoisted(() => ({ allowed: true, unit: null as { id: string; accessNotes: string | null } | null, where: null as unknown, audits: [] as Array<Record<string, unknown>>, auditFails: false }));
vi.mock("@/lib/server/db", () => ({ db: { $transaction: async (run: (tx: unknown) => unknown) => run({
  communityUnit: { findFirst: async (args: { where: unknown }) => { state.where = args.where; return state.unit; } },
  adminAuditLog: { create: async ({ data }: { data: Record<string, unknown> }) => { if (state.auditFails) throw new Error("audit down"); state.audits.push(data); } },
}) } }));
vi.mock("@/lib/server/admin-api", async () => {
  const { HoaWorkflowError } = await import("@/lib/server/hoa");
  return {
    requireAdminMutation: async () => state.allowed ? { ok: true, user: { id: "admin-1" } } : { ok: false, response: NextResponse.json({ error: "Not allowed." }, { status: 403 }) },
    adminErrorResponse: (_scope: string, error: unknown) => NextResponse.json({ error: error instanceof HoaWorkflowError ? error.message : "Something went wrong." }, { status: error instanceof HoaWorkflowError ? error.status : 500 }),
  };
});
import { POST } from "@/app/api/admin/communities/[communityId]/units/[unitId]/access-notes/route";
import { AdminAccessNotes } from "@/components/admin/AdminAccessNotes";
import { sealAccessNotes } from "@/lib/server/access-notes-crypto";

const open = () => POST(new Request("https://bundleen.test/x", { method: "POST" }), { params: Promise.resolve({ communityId: "hoa-1", unitId: "unit-1" }) });
beforeEach(() => {
  vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", randomBytes(32).toString("base64"));
  Object.assign(state, { allowed: true, unit: { id: "unit-1", accessNotes: sealAccessNotes("Gate 4417", "unit-1") }, where: null, audits: [], auditFails: false });
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("returns one home's notes and records who looked, without the notes", async () => {
  const response = await open();
  expect(await response.json()).toEqual({ accessNotes: "Gate 4417" });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(state.where).toEqual({ id: "unit-1", communityId: "hoa-1" });
  expect(state.audits).toEqual([expect.objectContaining({ action: "hoa_unit_access_notes_viewed", targetType: "hoa_unit", targetId: "unit-1", actor: { connect: { id: "admin-1" } }, community: { connect: { id: "hoa-1" } } })]);
  expect(JSON.stringify(state.audits)).not.toContain("4417");
});

it("shows nothing when the look cannot be recorded, or to someone who is not an admin", async () => {
  state.auditFails = true;
  const failed = await open();
  expect(failed.status).toBe(500); expect(await failed.text()).not.toContain("4417");
  state.auditFails = false; state.allowed = false;
  expect((await open()).status).toBe(403);
  expect(state.audits).toEqual([]);
});

it("refuses an unknown home and says when notes cannot be opened", async () => {
  state.unit = null;
  expect((await open()).status).toBe(404);
  state.unit = { id: "unit-1", accessNotes: sealAccessNotes("Gate 4417", "another-home") };
  const unreadable = await open();
  expect(unreadable.status).toBe(409); expect((await unreadable.json()).error).toContain("cannot be opened");
});

it("opens notes only after the admin asks", async () => {
  const fetch = vi.fn(async () => Response.json({ accessNotes: "Gate 4417" }));
  vi.stubGlobal("fetch", fetch);
  render(<AdminAccessNotes communityId="hoa-1" unitId="unit-1" />);
  expect(screen.getByText(/Your name and the time are recorded/)).toBeTruthy();
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Show access notes" }));
  expect(await screen.findByText("Gate 4417")).toBeTruthy();
  expect(fetch).toHaveBeenCalledWith("/api/admin/communities/hoa-1/units/unit-1/access-notes", expect.objectContaining({ method: "POST" }));
  fireEvent.click(screen.getByRole("button", { name: "Hide" }));
  expect(screen.queryByText("Gate 4417")).toBeNull();
});
