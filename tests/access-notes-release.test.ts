import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

describe("access-note release configuration", () => {
  function verify(value: string) {
    return spawnSync(process.execPath, ["scripts/verify-access-notes-key.mjs"], {
      encoding: "utf8", env: { ...process.env, ACCESS_NOTES_ENCRYPTION_KEY: value },
    });
  }
  it.each(["", "invalid", Buffer.alloc(16).toString("base64"), Buffer.alloc(32).toString("base64") + "!"])("blocks an absent or malformed key without printing it", (value) => {
    const result = verify(value);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Release blocked");
    if (value) expect(result.stdout + result.stderr).not.toContain(value);
  });
  it("accepts a 32-byte key without disclosing it", () => {
    const value = randomBytes(32).toString("base64");
    const result = verify(value);
    expect(result.status).toBe(0);
    expect(result.stdout + result.stderr).not.toContain(value);
  });
});
