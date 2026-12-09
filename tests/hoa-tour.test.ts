import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import pricingExample from "../src/content/marketing/homepage-example.json";

// The public HOA tour at /test is a static, fictional page (#133). It must show
// the multi-service, tiered model and never talk to the network.
const tourPath = resolve(import.meta.dirname, "../public/hoa-tour.html");
const html = readFileSync(tourPath, "utf8");
const nextConfigSource = readFileSync(resolve(import.meta.dirname, "../next.config.mjs"), "utf8");

// jsdom ships without type declarations; this is the slice the tour test uses.
type TourWindow = Window & typeof globalThis;
const { JSDOM } = createRequire(import.meta.url)("jsdom") as {
  JSDOM: new (markup: string, options: { runScripts: "dangerously"; pretendToBeVisual: boolean }) => { window: TourWindow };
};

function openTour() {
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true });
  const { document } = dom.window;
  // jsdom has no layout; the walkthrough scrolls sections into view.
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  const byId = (id: string) => {
    const node = document.getElementById(id);
    if (!node) throw new Error(`#${id} missing from the tour`);
    return node;
  };
  const text = (id: string) => (byId(id).textContent ?? "").replace(/\s+/g, " ").trim();
  return { dom, document, byId, text };
}

function dollars(cents: number) {
  const digits = cents % 100 === 0 ? 0 : 2;
  return `$${(cents / 100).toFixed(digits)}`;
}

describe("HOA tour (/test)", () => {
  it("is still served at /test as a fictional preview", () => {
    expect(nextConfigSource).toContain('{ source: "/test", destination: "/hoa-tour.html" }');
    expect(openTour().document.body.textContent).toMatch(/fictional/i);
  });

  it("shows the resident Services screen with Active, Gathering and Coming soon groups", () => {
    const { document, text } = openTour();
    expect(document.querySelector("h2#services-title")?.textContent).toMatch(/^Services in /);
    expect(text("active")).toContain("Pool care");
    expect(document.querySelectorAll("#active .service")).toHaveLength(1);
    expect(document.querySelectorAll("#gathering .service")).toHaveLength(1);
    expect(text("gathering")).toMatch(/2 of 3 homes/);
    expect(document.querySelectorAll("#coming-soon .service").length).toBeGreaterThanOrEqual(2);
    expect(text("coming-soon")).toMatch(/I.m interested/);
  });

  it("shows the four group-size tiers with the homepage's all-in example prices", () => {
    const { document, text } = openTour();
    const rows = [...document.querySelectorAll("#tier-ladder li")];
    expect(rows.map(r => r.querySelector(".band")?.textContent)).toEqual(["3–5 homes", "6–9 homes", "10–19 homes", "20+ homes"]);
    rows.forEach((row, i) => expect(row.textContent).toContain(dollars(pricingExample.tiers[i].monthlyAllInCents)));
    expect(text("tiers")).toMatch(/all-in/i);
  });

  it("highlights the current tier and says how many more homes lower the price", () => {
    const { document, byId, text } = openTour();
    const current = document.querySelector("#tier-ladder li[aria-current=true]");
    expect(current?.querySelector(".band")?.textContent).toBe("6–9 homes");
    expect(text("tier-status")).toBe("7 homes joined. 3 more homes to lower the price to $148.50/month.");

    // Joining moves the fictional count; the next-tier message is computed, not copy.
    byId("join-pool").click();
    expect(text("tier-status")).toBe("8 homes joined. 2 more homes to lower the price to $148.50/month.");
    expect(text("join-pool-status")).toMatch(/cancel any time/i);
    expect(text("active")).toContain("8 homes · $170.50/month all-in");
    byId("cancel-pool").click();
    expect(text("tier-status")).toBe("7 homes joined. 3 more homes to lower the price to $148.50/month.");
    expect(text("join-pool-status")).toMatch(/pay only for visits already completed/);
  });

  it("updates the gathering service when a resident joins it", () => {
    const { byId, text } = openTour();
    expect(text("gathering")).toContain("2 of 3 homes needed to start");
    byId("join-gardener").click();
    expect(byId("join-gardener").getAttribute("aria-pressed")).toBe("true");
    expect(byId("join-gardener").textContent).toBe("Join");
    expect(text("gathering")).toContain("3 of 3 homes joined, ready to start");
    expect(text("join-gardener-status")).toBe("You joined the gardener in this preview. 3 of 3 homes joined, ready to start.");
    byId("start").click();
    byId("askServices").click();
    expect(text("reply")).toContain("The gardener has 3 of 3 homes and is ready to start.");
    expect(text("reply")).toContain("3 services are coming soon.");
    byId("join-gardener").click();
    expect(text("gathering")).toContain("2 of 3 homes needed to start");
  });

  it("toggles interest without changing the button label", () => {
    const { document } = openTour();
    const button = document.querySelector<HTMLButtonElement>("#coming-soon .interest")!;
    button.click();
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.textContent).toBe("I’m interested");
    button.click();
    expect(button.getAttribute("aria-pressed")).toBe("false");
  });

  it("shows join any time, cancel any time and the 48-hour report, labelled as the planned pilot", () => {
    const { byId, text } = openTour();
    const terms = text("terms");
    expect(terms).toMatch(/planned (for the first )?pilot/i);
    expect(terms).toMatch(/join any time/i);
    expect(terms).toMatch(/cancel any time/i);
    expect(terms).toMatch(/48 hours/);
    expect(byId("report").textContent).toMatch(/Report a problem/);
    byId("report").click();
    expect(text("report-status")).toMatch(/preview/i);
  });

  it("keeps the mascot walkthrough working for the new sections", () => {
    const { document, byId, text } = openTour();
    byId("start").click();
    expect(byId("panel").hidden).toBe(false);
    for (const [ask, section] of [["askServices", "services"], ["askTiers", "tiers"], ["askTerms", "terms"]]) {
      byId(ask).click();
      expect(byId(section).classList.contains("marked")).toBe(true);
      expect(text("reply")).not.toBe("");
    }
    document.dispatchEvent(new document.defaultView!.KeyboardEvent("keydown", { key: "Escape" }));
    expect(byId("panel").hidden).toBe(true);
    byId("cancel").click();
    expect(byId("guide").hidden).toBe(true);
    byId("restore").click();
    expect(byId("guide").hidden).toBe(false);
  });

  it("makes no network calls and submits nothing", () => {
    expect(html).toMatch(/connect-src 'none'/);
    expect(html).toMatch(/form-action 'none'/);
    expect(html).not.toMatch(/fetch\(|XMLHttpRequest|<form|https?:\/\//);
  });
});
