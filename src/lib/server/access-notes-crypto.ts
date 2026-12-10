import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Home access notes (gate codes, pets, #142).
 *
 * Stored encrypted in `CommunityUnit.accessNotes` with AES-256-GCM, bound to
 * the home's id so a ciphertext copied onto another home will not open. Rows
 * written before encryption are plain text and are sealed by the daily job.
 */
export const ACCESS_NOTES_PREFIX = "enc:v1:";
const PREFIX = ACCESS_NOTES_PREFIX;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export class AccessNotesUnavailableError extends Error {
  constructor() {
    super("Access notes are not available right now.");
    this.name = "AccessNotesUnavailableError";
  }
}

export function accessNotesKey(): Buffer | null {
  const raw = process.env.ACCESS_NOTES_ENCRYPTION_KEY?.trim();
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

export function isSealedAccessNotes(stored: string | null | undefined): boolean {
  return typeof stored === "string" && stored.startsWith(PREFIX);
}

/** Encrypts notes for one home. Refuses rather than storing plain text. */
export function sealAccessNotes(plain: string | null, unitId: string): string | null {
  const text = plain?.trim();
  if (!text) return null;
  const key = accessNotesKey();
  if (!key) throw new AccessNotesUnavailableError();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(unitId));
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

/** Decrypts notes for one home; `null` when missing, tampered or the key is unset. */
export function openAccessNotes(stored: string | null | undefined, unitId: string | null | undefined): string | null {
  if (!stored) return null;
  if (!isSealedAccessNotes(stored)) return stored;
  const key = accessNotesKey();
  if (!key || !unitId) return null;
  try {
    const packed = Buffer.from(stored.slice(PREFIX.length), "base64");
    const iv = packed.subarray(0, IV_BYTES);
    const tag = packed.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAAD(Buffer.from(unitId));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(packed.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
