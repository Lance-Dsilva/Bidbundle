import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("PDF routes on the deployed server", () => {
  // The bundled copy looks for its fonts at the build machine's path, so every
  // PDF download failed on Vercel while working locally (#123).
  it("loads pdfkit from node_modules instead of bundling it", async () => {
    const { default: nextConfig } = await import(resolve(import.meta.dirname, "../next.config.mjs"));
    expect(nextConfig.serverExternalPackages).toContain("pdfkit");
  });

  it("ships pdfkit's built-in fonts with every PDF route", async () => {
    const { default: nextConfig } = await import(resolve(import.meta.dirname, "../next.config.mjs"));
    const routes = Object.entries<string[]>(nextConfig.outputFileTracingIncludes);
    expect(routes.map(([route]) => route)).toContain("/hoa/board-packet/board-packet.pdf");
    for (const [, files] of routes) expect(files).toContain("./node_modules/pdfkit/js/standard-fonts/**/*.cjs");
  });
});
