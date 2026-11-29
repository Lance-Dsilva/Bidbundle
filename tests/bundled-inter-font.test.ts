import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import * as fontkit from "fontkit";
import { expect, it } from "vitest";

const asset = new URL("../src/assets/fonts/inter/InterVariable.woff2", import.meta.url);
it("bundles the unmodified pinned official Inter WOFF2 and matching license", async () => {
  const bytes = await readFile(asset);
  expect(bytes.subarray(0, 4).toString()).toBe("wOF2");
  expect(createHash("sha256").update(bytes).digest("hex")).toBe("693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3");
  const license = await readFile(new URL("../src/assets/fonts/inter/LICENSE.txt", import.meta.url));
  expect(createHash("sha256").update(license).digest("hex")).toBe("262481e844521b326f5ecd053e59b98c8b2da78c8ee1bdbb6e8174305e54935a");
  expect(license.toString()).toContain("The Inter Project Authors");
  expect(license.toString()).toContain("SIL OPEN FONT LICENSE Version 1.1");
});
it.each([400, 500, 600, 700, 800])("declares variable-weight coverage for requested weight %s", async weight => {
  const font = fontkit.create(await readFile(asset));
  if (!("variationAxes" in font)) throw new Error("Expected a variable font, not a collection");
  expect(font.familyName).toBe("Inter Variable");
  expect(font.subfamilyName).toBe("Regular");
  expect(font.variationAxes.wght?.min).toBeLessThanOrEqual(weight);
  expect(font.variationAxes.wght?.max).toBeGreaterThanOrEqual(weight);
});
it("parses base-font Latin glyphs and shapes the app's text", async () => {
  const font = fontkit.create(await readFile(asset));
  if (!("variationAxes" in font)) throw new Error("Expected a variable font, not a collection");
  for (const character of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789éñÅüŒœ’–—€£$%") {
    expect(font.glyphForCodePoint(character.codePointAt(0)!).id, `Missing ${character}`).toBeGreaterThan(0);
  }
  const shaped = font.layout("Bundleen Community Services");
  expect(shaped.glyphs.every(glyph => glyph.id > 0)).toBe(true);
  expect(shaped.positions.reduce((sum, position) => sum + position.xAdvance, 0)).toBeGreaterThan(0);
});
