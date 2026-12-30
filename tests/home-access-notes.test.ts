import { randomBytes } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** #142: home access notes are encrypted, resident-entered and kept from HOA/admin lists. */

const state = vi.hoisted(() => ({
  session: "clerk-1" as string | null,
  role: "homeowner",
  membership: null as Record<string, unknown> | null,
  membershipWhere: null as unknown,
  unitUpdates: [] as Array<Record<string, unknown>>,
  updateMany: [] as Array<Record<string, unknown>>,
  maintenance: [] as string[],
  enrolled: [] as string[],
  saveCounts: [] as number[],
  legacy: [] as Array<{ id: string; accessNotes: string }>,
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: state.session }) }));
vi.mock("@/lib/server/hoa", () => ({ isHoaManager: async () => false, HoaWorkflowError: class extends Error {} }));
vi.mock("@/lib/server/db", () => ({
  db: {
    $transaction: async (run: (tx: unknown) => Promise<unknown>) => run({
      $executeRawUnsafe: async (sql: string) => { state.maintenance.push(sql); },
      communityUnit: {
        findMany: async () => [{ id: "unit-1" }],
        updateMany: async (args: Record<string, unknown>) => { state.updateMany.push(args); return { count: 1 }; },
      },
    }),
    user: { findUnique: async () => ({ id: "user-1", clerkUserId: state.session, email: "res@example.com", fullName: "Res", role: state.role, isVerified: true, adminAccess: null }) },
    communityMembership: {
      findFirst: async (args: { where: unknown }) => { state.membershipWhere = args.where; return state.membership; },
    },
    communityUnit: {
      updateMany: async (args: Record<string, unknown>) => {
        state.updateMany.push(args);
        state.unitUpdates.push(args);
        return { count: state.saveCounts.shift() ?? 1 };
      },
      findMany: async () => state.legacy,
    },
    serviceTemplateEnrollment: { findMany: async () => state.enrolled.map((serviceTemplateKey) => ({ agreement: { request: { serviceTemplateKey } } })) },
  },
}));

import { accessNotesKey, openAccessNotes, sealAccessNotes, AccessNotesUnavailableError } from "@/lib/server/access-notes-crypto";
import { getResidentAccessNotes, purgeStaleAccessNotes, saveResidentAccessNotes, sealLegacyAccessNotes } from "@/lib/server/access-notes";
import { accessNotesForService, formatAccessNotes, parseAccessNotes } from "@/lib/access-notes-document";
import * as route from "@/app/api/homeowner/access-notes/route";
import { unitCreateSchema, unitUpdateSchema } from "@/lib/validation/hoa";

const KEY = randomBytes(32).toString("base64");

function put(body: unknown) {
  return new Request("https://bundleen.test/api/homeowner/access-notes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

beforeEach(() => {
  vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", KEY);
  state.session = "clerk-1";
  state.role = "homeowner";
  state.membership = { unit: { id: "unit-1", label: "12 Maple Ct", accessNotes: null } };
  state.unitUpdates = [];
  state.updateMany = [];
  state.legacy = [];
  state.maintenance = [];
  state.enrolled = [];
  state.saveCounts = [];
});
afterEach(() => vi.unstubAllEnvs());

describe("encryption at rest", () => {
  it("round-trips notes and never stores the plain text", () => {
    const sealed = sealAccessNotes("Gate 4417, dog in yard", "unit-1")!;
    expect(sealed).toMatch(/^enc:v1:/);
    expect(sealed).not.toContain("4417");
    expect(openAccessNotes(sealed, "unit-1")).toBe("Gate 4417, dog in yard");
    expect(sealAccessNotes("same", "unit-1")).not.toBe(sealAccessNotes("same", "unit-1"));
  });

  it("will not open a ciphertext moved to another home or tampered with", () => {
    const sealed = sealAccessNotes("Gate 4417", "unit-1")!;
    expect(openAccessNotes(sealed, "unit-2")).toBeNull();
    const bytes = Buffer.from(sealed.slice(7), "base64");
    bytes[bytes.length - 1] ^= 1;
    expect(openAccessNotes(`enc:v1:${bytes.toString("base64")}`, "unit-1")).toBeNull();
  });

  it("refuses to write without a key instead of storing plain text", () => {
    vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", "");
    expect(accessNotesKey()).toBeNull();
    expect(() => sealAccessNotes("Gate 4417", "unit-1")).toThrow(AccessNotesUnavailableError);
    vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", Buffer.alloc(16).toString("base64"));
    expect(accessNotesKey()).toBeNull();
  });

  it("treats blank notes as cleared and reads legacy plain text", () => {
    expect(sealAccessNotes("   ", "unit-1")).toBeNull();
    expect(openAccessNotes("Dog in the yard", "unit-1")).toBe("Dog in the yard");
    expect(openAccessNotes(null, "unit-1")).toBeNull();
  });
});

describe("resident notes", () => {
  it("reads the resident's own home from their active membership", async () => {
    state.membership = { unit: { id: "unit-1", label: "12 Maple Ct", accessNotes: sealAccessNotes("Gate 4417", "unit-1") } };
    expect(await getResidentAccessNotes("user-1")).toEqual({ home: { label: "12 Maple Ct", accessNotes: "Gate 4417", services: [] }, available: true });
    expect(state.membershipWhere).toMatchObject({ userId: "user-1", status: "active", unitId: { not: null } });
  });

  it("stores sealed notes on that home only", async () => {
    expect(await saveResidentAccessNotes("user-1", "Side gate")).toBe("saved");
    const [update] = state.unitUpdates as Array<{ where: { id: string }; data: { accessNotes: string } }>;
    expect(update.where).toEqual({ id: "unit-1", accessNotes: null });
    expect(openAccessNotes(update.data.accessNotes, "unit-1")).toBe("Side gate");
  });

  it("reports when the resident has no home on file", async () => {
    state.membership = null;
    expect(await saveResidentAccessNotes("user-1", "x")).toBe("no_home");
    expect(state.unitUpdates).toHaveLength(0);
  });
});

describe("notes for one service", () => {
  const stored = () => (state.unitUpdates.at(-1) as { data: { accessNotes: string } }).data.accessNotes;
  const own = (accessNotes: string | null) => { state.membership = { unit: { id: "unit-1", label: "12 Maple Ct", accessNotes } }; };

  it("shows each provider the home notes and its own, never another service's", async () => {
    await saveResidentAccessNotes("user-1", "Gate 4417", { pool_care: "Pump by the shed", gardener: "Skip the roses" });
    expect(stored()).toMatch(/^enc:v1:/);
    const document = parseAccessNotes(openAccessNotes(stored(), "unit-1"));
    expect(accessNotesForService(document, "pool_care")).toBe("Gate 4417\nPump by the shed");
    expect(accessNotesForService(document, "gardener")).toBe("Gate 4417\nSkip the roses");
    expect(accessNotesForService(document, null)).toBe("Gate 4417");
    expect(accessNotesForService(document, "constructor")).toBe("Gate 4417");
  });

  it("offers a box per enrolled service and keeps the notes of a service left out", async () => {
    await saveResidentAccessNotes("user-1", "Gate 4417", { pool_care: "Pump by the shed" });
    own(stored());
    state.enrolled = ["gardener"];
    expect((await getResidentAccessNotes("user-1")).home!.services.map(({ serviceKey, notes }) => [serviceKey, notes]).sort()).toEqual([["gardener", null], ["pool_care", "Pump by the shed"]]);
    await saveResidentAccessNotes("user-1", "New gate");
    expect(parseAccessNotes(openAccessNotes(stored(), "unit-1"))).toEqual({ home: "New gate", services: { pool_care: "Pump by the shed" } });
    own(stored());
    await saveResidentAccessNotes("user-1", null, { pool_care: null });
    expect(stored()).toBeNull();
  });

  it("reads again when the notes changed during a save, and won't overwrite notes it can't read", async () => {
    state.saveCounts = [0, 1];
    expect(await saveResidentAccessNotes("user-1", "Gate 1")).toBe("saved");
    expect(state.unitUpdates).toHaveLength(2);
    own(sealAccessNotes("Gate 1", "unit-1"));
    vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", "");
    await expect(saveResidentAccessNotes("user-1", null)).rejects.toThrow(AccessNotesUnavailableError);
  });

  it("shows nothing from a damaged document and keeps odd plain text", () => {
    expect(parseAccessNotes('bundleen-notes:v1:{"home":"a","services":{"gardener":"secr')).toEqual({ home: null, services: {} });
    const odd = "bundleen-notes:v1: hello";
    expect(parseAccessNotes(formatAccessNotes({ home: odd, services: {} }))).toEqual({ home: odd, services: {} });
  });

  it("accepts known services only", async () => {
    expect((await route.PUT(put({ accessNotes: "Gate", serviceNotes: { pool_care: "Pump" } }))).status).toBe(200);
    expect((await route.PUT(put({ accessNotes: "Gate", serviceNotes: { made_up: "x" } }))).status).toBe(400);
    expect((await route.PUT(put({ accessNotes: "Gate", serviceNotes: { pool_care: "x".repeat(501) } }))).status).toBe(400);
  });
});

describe("retention and backfill", () => {
  it("deletes on the live site without a setting", async () => {
    vi.stubEnv("ACCESS_NOTES_RETENTION_ENABLED", "");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await purgeStaleAccessNotes(new Date("2026-12-10"))).toBe(1);
  });

  it.each([["", "preview"], ["", ""], ["false", "production"], ["0", "production"]])("does not delete with setting %j on %j", async (setting, environment) => {
    vi.stubEnv("ACCESS_NOTES_RETENTION_ENABLED", setting);
    vi.stubEnv("VERCEL_ENV", environment);
    expect(await purgeStaleAccessNotes()).toBe(0);
    expect(state.maintenance).toEqual([]);
    expect(state.updateMany).toEqual([]);
  });

  it("bounds enabled cleanup and locks lifecycle writers before deleting", async () => {
    vi.stubEnv("ACCESS_NOTES_RETENTION_ENABLED", "true");
    expect(await purgeStaleAccessNotes(new Date("2026-12-10"))).toBe(1);
    expect(state.maintenance[0]).toContain("lock_timeout = '100ms'");
    expect(state.maintenance[1]).toContain("statement_timeout = '2s'");
    expect(state.maintenance[2]).toContain('"ServiceVisit" IN SHARE ROW EXCLUSIVE MODE');
    expect(state.updateMany[0]).toMatchObject({ where: { id: { in: ["unit-1"] } }, data: { accessNotes: null } });
  });

  it("encrypts legacy plain-text notes once a key is set", async () => {
    state.legacy = [{ id: "unit-9", accessNotes: "Dog" }];
    expect(await sealLegacyAccessNotes()).toBe(1);
    const [call] = state.updateMany as Array<{ where: Record<string, unknown>; data: { accessNotes: string } }>;
    expect(call.where).toEqual({ id: "unit-9", accessNotes: "Dog" });
    expect(openAccessNotes(call.data.accessNotes, "unit-9")).toBe("Dog");

    vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", "");
    expect(await sealLegacyAccessNotes()).toBe(0);
  });
});

describe("/api/homeowner/access-notes", () => {
  it("requires a resident session", async () => {
    state.session = null;
    expect((await route.GET()).status).toBe(401);
    state.session = "clerk-1";
    state.role = "provider";
    expect((await route.PUT(put({ accessNotes: "x" }))).status).toBe(403);
  });

  it("saves for the session's home and ignores any home id in the body", async () => {
    expect((await route.PUT(put({ accessNotes: "Gate 4417" }))).status).toBe(200);
    expect((await route.PUT(put({ accessNotes: "x", unitId: "unit-2" }))).status).toBe(400);
    expect((await route.PUT(put({ accessNotes: "x".repeat(501) }))).status).toBe(400);
    expect(state.unitUpdates).toHaveLength(1);
  });

  it("returns 503 without a key and 404 without a home", async () => {
    vi.stubEnv("ACCESS_NOTES_ENCRYPTION_KEY", "");
    expect((await route.PUT(put({ accessNotes: "Gate" }))).status).toBe(503);
    state.membership = null;
    expect((await route.PUT(put({ accessNotes: "Gate" }))).status).toBe(404);
  });
});

describe("HOA and admin unit forms", () => {
  it("no longer accept access notes", () => {
    expect(unitCreateSchema.safeParse({ label: "Home 1", accessNotes: "Gate" }).success).toBe(false);
    expect(unitUpdateSchema.safeParse({ accessNotes: "Gate" }).success).toBe(false);
  });
});
