import "server-only";

import { del, get, put } from "@vercel/blob";
import sharp from "sharp";

import { buildAvatarPath, isOwnedAvatarPath } from "@/lib/server/avatar";
import { db } from "@/lib/server/db";
import { normalizeUpload } from "@/lib/server/media";

/**
 * One-off maintenance: re-encodes profile photos stored before uploads were
 * normalized, so the public object carries only the picture.
 *
 * Works in small pages so each request stays well inside the function time
 * limit, and is safe to repeat: a photo with no embedded metadata is skipped.
 */
export const AVATAR_CLEANUP_BATCH = 10;

export type AvatarCleanupMode = "preview" | "apply";

export type AvatarCleanupFailure = {
  userId: string;
  /**
   * `missing`/`unreadable`/`unexpected-path`/`error`: the original object was
   * not touched. `old-copy-remains`: the profile uses the clean photo, but the
   * previous object at `path` still has to be removed by hand.
   */
  reason: "missing" | "unreadable" | "unexpected-path" | "error" | "old-copy-remains";
  path: string;
};

export type AvatarCleanupResult = {
  mode: AvatarCleanupMode;
  checked: number;
  alreadyClean: number;
  /** Photos carrying metadata. In `apply`, `cleaned` of them were replaced. */
  needsCleaning: number;
  cleaned: number;
  /** The owner replaced or removed the photo while it was being processed. */
  changedMeanwhile: number;
  failures: AvatarCleanupFailure[];
  /** Pass back as `cursor` for the next page; null when finished. */
  nextCursor: string | null;
};

/** True when the file embeds anything beyond pixels and a colour profile. */
async function carriesMetadata(bytes: Buffer): Promise<boolean> {
  const meta = await sharp(bytes).metadata();
  return Boolean(
    meta.exif || meta.xmp || meta.iptc || meta.tifftagPhotoshop || meta.comments?.length,
  );
}

async function deleteWithRetry(path: string, token: string): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await del(path, { token });
      return true;
    } catch (error) {
      console.warn("[avatar-cleanup] delete failed", {
        name: error instanceof Error ? error.name : "UnknownError",
      });
    }
  }
  return false;
}

/**
 * After an error, decides what happened to the new object. An update can commit
 * and still report a lost connection, so the row is read again: true when the
 * profile already uses the new photo. Otherwise the unused copy is removed. If
 * the read fails too, that copy is kept rather than risking a broken profile.
 */
async function savedDespiteError(userId: string, path: string, token: string): Promise<boolean> {
  try {
    const row = await db.user.findUnique({ where: { id: userId }, select: { avatarPath: true } });
    if (row?.avatarPath === path) return true;
    await deleteWithRetry(path, token);
  } catch {
    console.warn("[avatar-cleanup] kept an unconfirmed copy");
  }
  return false;
}

export async function cleanStoredAvatars(
  mode: AvatarCleanupMode,
  cursor: string | null,
  token: string,
): Promise<AvatarCleanupResult> {
  const users = await db.user.findMany({
    where: { avatarPath: { not: null }, ...(cursor ? { id: { gt: cursor } } : {}) },
    orderBy: { id: "asc" },
    take: AVATAR_CLEANUP_BATCH,
    select: { id: true, avatarPath: true },
  });

  const result: AvatarCleanupResult = {
    mode,
    checked: 0,
    alreadyClean: 0,
    needsCleaning: 0,
    cleaned: 0,
    changedMeanwhile: 0,
    failures: [],
    nextCursor: users.length === AVATAR_CLEANUP_BATCH ? users[users.length - 1].id : null,
  };

  // One at a time: a decoded photo can take over 100MB of memory.
  for (const user of users) {
    const oldPath = user.avatarPath;
    if (!oldPath) continue;
    result.checked += 1;
    const fail = (reason: AvatarCleanupFailure["reason"]) =>
      result.failures.push({ userId: user.id, reason, path: oldPath });

    if (!isOwnedAvatarPath(oldPath, user.id)) {
      fail("unexpected-path");
      continue;
    }

    let newPath: string | null = null;
    try {
      const stored = await get(oldPath, { access: "public", token, useCache: false });
      if (!stored || stored.statusCode !== 200) {
        fail("missing");
        continue;
      }
      const bytes = Buffer.from(await new Response(stored.stream).arrayBuffer());

      let dirty: boolean;
      try {
        dirty = await carriesMetadata(bytes);
      } catch {
        fail("unreadable");
        continue;
      }
      if (!dirty) {
        result.alreadyClean += 1;
        continue;
      }
      result.needsCleaning += 1;

      // Also done in preview, so it reports the photos that cannot be cleaned.
      const normalized = await normalizeUpload(new Blob([new Uint8Array(bytes)]));
      if (!normalized.ok) {
        fail("unreadable");
        continue;
      }
      if (mode === "preview") continue;

      const { image } = normalized;
      newPath = buildAvatarPath(user.id, image.extension, crypto.randomUUID());
      const uploaded = await put(newPath, image.bytes, {
        access: "public",
        contentType: image.contentType,
        addRandomSuffix: false,
        token,
      });

      // Conditional on the old path: a photo the owner changes during the run
      // must win over the cleaned copy of the previous one.
      const updated = await db.user.updateMany({
        where: { id: user.id, avatarPath: oldPath },
        data: { avatarUrl: uploaded.url, avatarPath: newPath },
      });
      if (updated.count === 0) {
        await deleteWithRetry(newPath, token);
        result.changedMeanwhile += 1;
        continue;
      }

      result.cleaned += 1;
      // Last, so no failure above can leave a profile without its photo.
      if (!(await deleteWithRetry(oldPath, token))) fail("old-copy-remains");
    } catch (error) {
      console.error("[avatar-cleanup] photo failed", {
        name: error instanceof Error ? error.name : "UnknownError",
      });
      if (newPath && (await savedDespiteError(user.id, newPath, token))) {
        result.cleaned += 1;
        if (!(await deleteWithRetry(oldPath, token))) fail("old-copy-remains");
      } else {
        fail("error");
      }
    }
  }

  return result;
}
