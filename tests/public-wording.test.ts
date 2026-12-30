import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** Everything a visitor, HOA, resident or provider can read. Generated code and admin-only screens are left out. */
function files(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).flatMap((name) => files(join(path, name)));
}
const PUBLIC = ["src/app", "src/components", "src/content", "src/lib", "public"].flatMap(files)
  .filter((file) => /\.(tsx?|html|js|css)$/.test(file))
  .filter((file) => !/components\/admin\/|app\/admin\/|lib\/server\/(price-ladder|stripe-test-connect)\.ts$/.test(file));

describe("wording visitors see", () => {
  it("never calls the program a pilot, a trial HOA or a first community", () => {
    const hits = PUBLIC.flatMap((file) => readFileSync(file, "utf8").split("\n")
      .filter((line) => /\bpilots?\b|trial (hoa|community)|(our|your|the) first (hoa|community|customer)|pending legal review/i.test(line))
      .map((line) => `${file}: ${line.trim().slice(0, 120)}`));
    expect(hits).toEqual([]);
  });

  it("keeps board packet links that were already sent working", async () => {
    const { default: nextConfig } = await import(resolve(import.meta.dirname, "../next.config.mjs"));
    expect(await nextConfig.redirects()).toEqual([
      { source: "/hoa/pilot", destination: "/hoa/board-packet", permanent: true },
      { source: "/hoa/pilot/board-packet.pdf", destination: "/hoa/board-packet/board-packet.pdf", permanent: true },
    ]);
  });
});
