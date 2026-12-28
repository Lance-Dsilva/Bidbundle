import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getRewrittenUrl, unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";

const configPath = resolve(import.meta.dirname, "../next.config.mjs");

async function request(path: string) {
  const { default: nextConfig } = await import(configPath);
  return unstable_getResponseFromNextConfig({ url: "https://bundleen.com" + path, nextConfig });
}

describe("Bundleen 3D homepage", () => {
  it("serves the static walkthrough at / without a redirect", async () => {
    const response = await request("/");
    expect(getRewrittenUrl(response)).toBe("https://bundleen.com/bundleen-home/index.html");
    const html = readFileSync(resolve(import.meta.dirname, "../public/bundleen-home/index.html"), "utf8");
    expect(html.match(/<section id=/g)).toHaveLength(11);
    expect(html).toContain("Same street.");
    expect(html).toContain("Better rates.");
  });

  it("lets existing members sign in from both versions", () => {
    for (const file of ["index.html", "overview.html"]) {
      const html = readFileSync(resolve(import.meta.dirname, "../public/bundleen-home", file), "utf8");
      const header = html.slice(html.indexOf("<header>"), html.indexOf("</header>"));
      expect(header).toContain('href="/sign-in"');
    }
  });

  it("keeps submissions disconnected on both versions", async () => {
    for (const path of ["/", "/overview.html", "/bundleen-home/index.html", "/bundleen-home/overview.html"]) {
      const policy = (await request(path)).headers.get("Content-Security-Policy");
      expect(policy).toContain("connect-src 'none'");
      expect(policy).toContain("form-action 'none'");
    }
  });

  it("resolves the local scene assets and leaves the existing app and tour alone", async () => {
    for (const path of ["/assets/story.js", "/mobile/scene-0.webp", "/grass.webp", "/privacy.html"]) {
      expect(getRewrittenUrl(await request(path))).toBe("https://bundleen.com/bundleen-home" + path);
    }
    expect(getRewrittenUrl(await request("/test"))).toBe("https://bundleen.com/hoa-tour.html");
    for (const path of ["/app", "/providers", "/residents", "/sign-in", "/api/requests"]) {
      const response = await request(path);
      expect(getRewrittenUrl(response)).toBeNull();
      expect(response.headers.has("Content-Security-Policy")).toBe(false);
    }
  });
});
