import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  viewer: { communityId: "hoa-1", userId: "neighbor", canManage: false },
  asset: {} as Record<string, unknown>,
  update: vi.fn(),
  del: vi.fn(),
}));

vi.mock("@vercel/blob", () => ({ put: vi.fn(), del: state.del }));
vi.mock("@/lib/server/db", () => ({
  db: {
    mediaAsset: {
      findFirst: async () => state.asset,
      findUnique: async () => state.asset,
      update: state.update,
    },
  },
}));
vi.mock("@/lib/server/amenity-api", () => ({
  amenityErrorResponse: vi.fn(),
  requireViewerScope: async () => ({ ok: true, scope: state.viewer }),
}));

const { DELETE } = await import("@/app/api/hoa/amenities/media/[mediaId]/route");

const remove = () =>
  DELETE(new Request("https://bundleen.test/x", { method: "DELETE" }), {
    params: Promise.resolve({ mediaId: "photo-1" }),
  });

beforeEach(() => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token");
  state.update.mockReset().mockResolvedValue({});
  state.del.mockReset().mockResolvedValue(undefined);
  state.viewer = { communityId: "hoa-1", userId: "neighbor", canManage: false };
  state.asset = {
    id: "photo-1", status: "active", communityId: "hoa-1", uploaderUserId: "uploader",
    purpose: "amenity_review", amenityId: null, reviewId: "review-1", issueId: null,
    contentType: "image/jpeg", storageUrl: "https://blob.example/p", storagePath: "hoa-media/p",
    issue: null, review: { status: "published", amenity: { status: "published" } }, amenity: null,
  };
});

describe("DELETE /api/hoa/amenities/media/[mediaId]", () => {
  it.each(["amenity_review", "amenity_gallery"])("refuses a resident who can see but did not add a %s photo", async (purpose) => {
    state.asset.purpose = purpose;
    expect((await remove()).status).toBe(404);
    expect(state.update).not.toHaveBeenCalled();
    expect(state.del).not.toHaveBeenCalled();
  });

  it("lets the person who added the photo delete it", async () => {
    state.viewer.userId = "uploader";
    expect((await remove()).status).toBe(200);
    expect(state.update).toHaveBeenCalledOnce();
    expect(state.del).toHaveBeenCalledOnce();
  });

  it("lets staff of that HOA delete it, but not staff of another", async () => {
    state.viewer = { communityId: "hoa-2", userId: "manager", canManage: true };
    expect((await remove()).status).toBe(404);
    expect(state.update).not.toHaveBeenCalled();
    state.viewer.communityId = "hoa-1";
    expect((await remove()).status).toBe(200);
    expect(state.update).toHaveBeenCalledOnce();
  });
});
