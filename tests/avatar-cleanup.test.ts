import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  rows: new Map<string, { avatarPath: string | null; avatarUrl: string | null }>(),
  blobs: new Map<string, Buffer>(),
  level: "owner" as string | null,
  staff: false,
  failDelete: new Set<string>(),
  beforeUpdate: null as null | (() => void),
  updateThrows: null as null | "before" | "after",
}));

vi.mock("@vercel/blob", () => ({
  get: async (path: string) => {
    const bytes = state.blobs.get(path);
    return bytes ? { statusCode: 200, stream: new Blob([new Uint8Array(bytes)]).stream(), blob: {} } : null;
  },
  put: async (path: string, body: Buffer) => {
    state.blobs.set(path, body);
    return { url: `https://blob.example/${path}` };
  },
  del: async (path: string) => {
    if (state.failDelete.has(path)) throw new Error("storage unavailable");
    state.blobs.delete(path);
  },
}));

vi.mock("@/lib/server/db", () => ({
  db: {
    user: {
      findMany: async ({ where, take }: { where: { id?: { gt: string } }; take: number }) =>
        [...state.rows]
          .filter(([id, row]) => row.avatarPath !== null && (!where.id || id > where.id.gt))
          .sort(([a], [b]) => (a < b ? -1 : 1))
          .slice(0, take)
          .map(([id, row]) => ({ id, avatarPath: row.avatarPath })),
      findUnique: async ({ where }: { where: { id: string } }) => state.rows.get(where.id) ?? null,
      updateMany: async ({ where, data }: {
        where: { id: string; avatarPath: string };
        data: { avatarUrl: string; avatarPath: string };
      }) => {
        state.beforeUpdate?.();
        if (state.updateThrows === "before") throw new Error("connection lost");
        const row = state.rows.get(where.id);
        if (row?.avatarPath !== where.avatarPath) return { count: 0 };
        Object.assign(row, data);
        if (state.updateThrows === "after") throw new Error("connection lost");
        return { count: 1 };
      },
    },
  },
}));

vi.mock("@/lib/server/auth", () => ({
  authorizeRequest: async () =>
    state.level
      ? { ok: true, user: { id: "admin_1", role: "admin", adminAccessLevel: state.level, adminIsStaffAccount: state.staff, adminPermissions: [] } }
      : { ok: false, response: Response.json({ error: "Authentication required." }, { status: 401 }) },
}));
vi.mock("@/lib/server/auth-guard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/server/auth-guard")>()),
  guardAdminMutation: async () => null,
}));

const { AVATAR_CLEANUP_BATCH, cleanStoredAvatars } = await import("@/lib/server/avatar-cleanup");
const { POST } = await import("@/app/api/admin/maintenance/profile-photos/route");

const base = () => sharp({ create: { width: 40, height: 20, channels: 3, background: "red" } });
const tagged = await base()
  .withExif({ IFD0: { Make: "TestCam" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "30/1 16/1 0/1" } })
  .jpeg()
  .toBuffer();
const plain = await base().jpeg().toBuffer();

function addUser(id: string, bytes: Buffer | null, path = `avatars/${id}/old.jpg`) {
  state.rows.set(id, { avatarPath: path, avatarUrl: `https://blob.example/${path}` });
  if (bytes) state.blobs.set(path, bytes);
  return path;
}

beforeEach(() => {
  state.rows.clear();
  state.blobs.clear();
  state.failDelete.clear();
  state.level = "owner";
  state.staff = false;
  state.beforeUpdate = null;
  state.updateThrows = null;
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token");
  for (const method of ["info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation(() => {});
});

describe("cleanStoredAvatars", () => {
  it("replaces a tagged photo with a clean one and removes the original", async () => {
    const old = addUser("u1", tagged);
    const result = await cleanStoredAvatars("apply", null, "token");

    expect(result).toMatchObject({ checked: 1, needsCleaning: 1, cleaned: 1, failures: [], nextCursor: null });
    const row = state.rows.get("u1")!;
    expect(row.avatarPath).not.toBe(old);
    expect(row.avatarUrl).toBe(`https://blob.example/${row.avatarPath}`);
    expect([...state.blobs.keys()]).toEqual([row.avatarPath]);
    const meta = await sharp(state.blobs.get(row.avatarPath!)!).metadata();
    expect(meta).toMatchObject({ format: "jpeg", width: 40, height: 20 });
    expect(meta.exif).toBeUndefined();

    // Safe to repeat.
    expect(await cleanStoredAvatars("apply", null, "token")).toMatchObject({ alreadyClean: 1, cleaned: 0 });
  });

  it("changes nothing in preview", async () => {
    const old = addUser("u1", tagged);
    const result = await cleanStoredAvatars("preview", null, "token");
    expect(result).toMatchObject({ needsCleaning: 1, cleaned: 0 });
    expect(state.rows.get("u1")!.avatarPath).toBe(old);
    expect([...state.blobs.keys()]).toEqual([old]);
  });

  it("leaves clean, missing, unreadable and foreign photos alone", async () => {
    addUser("a", plain);
    addUser("b", null);
    addUser("c", Buffer.from("not an image"));
    addUser("d", tagged, "avatars/someone-else/old.jpg");
    const before = new Map(state.blobs);
    const result = await cleanStoredAvatars("apply", null, "token");
    expect(result).toMatchObject({ checked: 4, alreadyClean: 1, cleaned: 0 });
    expect(result.failures.map((failure) => failure.reason)).toEqual(["missing", "unreadable", "unexpected-path"]);
    expect(state.blobs).toEqual(before);
  });

  it("keeps a photo the owner uploads during the run", async () => {
    addUser("u1", tagged);
    state.beforeUpdate = () => {
      state.rows.get("u1")!.avatarPath = "avatars/u1/newer.jpg";
      state.blobs.delete("avatars/u1/old.jpg");
      state.blobs.set("avatars/u1/newer.jpg", plain);
    };
    expect(await cleanStoredAvatars("apply", null, "token")).toMatchObject({ cleaned: 0, changedMeanwhile: 1 });
    expect(state.rows.get("u1")!.avatarPath).toBe("avatars/u1/newer.jpg");
    expect([...state.blobs.keys()]).toEqual(["avatars/u1/newer.jpg"]);
  });

  it("reports an original that could not be removed", async () => {
    const old = addUser("u1", tagged);
    state.failDelete.add(old);
    const result = await cleanStoredAvatars("apply", null, "token");
    expect(result).toMatchObject({
      cleaned: 1,
      failures: [{ userId: "u1", reason: "old-copy-remains", path: old }],
    });
  });

  it.each(["before", "after"] as const)("never leaves a broken photo when the save fails %s committing", async (when) => {
    addUser("u1", tagged);
    state.updateThrows = when;
    const result = await cleanStoredAvatars("apply", null, "token");
    expect(result.cleaned).toBe(when === "after" ? 1 : 0);
    expect(result.failures.map((failure) => failure.reason)).toEqual(when === "after" ? [] : ["error"]);
    // Exactly one object is left, and it is the one the profile points at.
    expect([...state.blobs.keys()]).toEqual([state.rows.get("u1")!.avatarPath]);
  });

  it("walks every photo across pages", async () => {
    for (let i = 0; i < AVATAR_CLEANUP_BATCH + 3; i += 1) addUser(`u${String(i).padStart(2, "0")}`, tagged);
    const first = await cleanStoredAvatars("apply", null, "token");
    const second = await cleanStoredAvatars("apply", first.nextCursor, "token");
    expect([first.cleaned, second.cleaned, second.nextCursor]).toEqual([AVATAR_CLEANUP_BATCH, 3, null]);
  });
});

describe("POST /api/admin/maintenance/profile-photos", () => {
  const post = (body: unknown) =>
    POST(new Request("https://bundleen.test/x", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }));

  it("refuses signed-out callers and operations staff", async () => {
    addUser("u1", tagged);
    state.level = null;
    expect((await post({ mode: "apply" })).status).toBe(401);
    state.level = "admin";
    state.staff = true;
    expect((await post({ mode: "apply" })).status).toBe(403);
    expect(state.blobs.has("avatars/u1/old.jpg")).toBe(true);
  });

  it("requires an explicit mode", async () => {
    addUser("u1", tagged);
    expect((await post({})).status).toBe(400);
    expect(state.blobs.has("avatars/u1/old.jpg")).toBe(true);
  });

  it.each(["owner", "admin"])("runs one page for an administrator (%s)", async (level) => {
    addUser("u1", tagged);
    state.level = level;
    const response = await post({ mode: "apply" });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ mode: "apply", cleaned: 1 });
  });
});
