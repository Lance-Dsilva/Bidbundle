import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("retired public Chatty workspace", () => {
  it.each(["src/app/chatty", "src/app/api/chatty", "public/chatty"])(
    "removes the public entry point %s",
    (path) => expect(existsSync(path)).toBe(false),
  );

  it("keeps the mascot available independently of the workspace", () => {
    expect(existsSync("public/ai/mascot.png")).toBe(true);
  });
});
