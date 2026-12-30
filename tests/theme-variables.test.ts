import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/** An undefined CSS variable fails silently: white initials on a white avatar, or no shadow. */
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "generated") return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : /\.(css|tsx?)$/.test(entry.name) ? [path] : [];
  });
}

const sources = files("src").map((path) => ({ path, text: readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "") }));

it("defines every theme variable the app uses", () => {
  const defined = new Set(
    sources.flatMap(({ text }) => [...text.matchAll(/(--[a-z][\w-]*)["'\]]*\s*:|variable:\s*"(--[\w-]+)"/g)].map((m) => m[1] ?? m[2])),
  );
  const missing = sources.flatMap(({ path, text }) =>
    [...text.matchAll(/var\((--[a-z][\w-]*)\)/g)].filter((m) => !defined.has(m[1])).map((m) => `${path}: ${m[1]}`),
  );
  expect([...new Set(missing)]).toEqual([]);
});

const css = readFileSync("src/app/globals.css", "utf8");

it("keeps the dashboard number cards level with each other", () => {
  expect(css).toMatch(/\.dash-stats-grid > \.bb-card \{ margin-top: 0; \}/);
  expect(css.indexOf(".dash-stats-grid > .bb-card")).toBeGreaterThan(css.indexOf(".bb-card + .bb-card"));
});

it("leaves the invite card out of the side menu when the screen is too short for it", () => {
  const short = css.indexOf("@media (max-height: 880px)");
  expect(css.slice(short, short + 160)).toMatch(/\.dash-invite-card \{ display: none; \}/);
  expect(short).toBeGreaterThan(css.indexOf(".dash-invite-card { position"));
});
