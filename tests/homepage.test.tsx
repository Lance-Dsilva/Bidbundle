// @vitest-environment jsdom
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import serviceCatalogData from "@/content/marketing/service-catalog.json";
import { catalogStatus } from "@/components/marketing/ServiceCatalog";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";

import HomePage, { metadata as hoaMetadata } from "@/app/page";
import ResidentsPage, { metadata as residentMetadata } from "@/app/residents/page";
import ProvidersPage, { metadata as providerMetadata } from "@/app/providers/page";
import { installMatchMediaStub } from "./stubs/match-media";

const ROOT = resolve(import.meta.dirname, "..");
const NAVIGATION = [
  ["For HOA boards", "/"],
  ["For residents", "/residents"],
  ["For providers", "/providers"],
  ["Sign in", "/sign-in"],
] as const;
const AUDIENCES = [
  { name: "HOA", Page: HomePage, heading: "One route per service. Residents will just text.", action: "Bring Bundleen to your community", href: "/community-onboarding" },
  { name: "resident", Page: ResidentsPage, heading: "Your neighbors. Your next service.", action: "Open my community", href: "/app/homeowner/community" },
  { name: "provider", Page: ProvidersPage, heading: "Nearby homes. Better routes.", action: "Apply as a provider", href: "/get-started?role=provider" },
] as const;

function mobileMenu() {
  const button = screen.getByRole("button", { name: /^(Open|Close) menu$/ });
  const menu = document.getElementById(button.getAttribute("aria-controls")!)!;
  expect(menu).not.toBeNull();
  return { button, menu };
}

function section(id: string) {
  const element = document.getElementById(id);
  expect(element, `Missing destination #${id}`).not.toBeNull();
  return element!;
}

let media: ReturnType<typeof installMatchMediaStub>;
beforeEach(() => { media = installMatchMediaStub(false); });
afterEach(cleanup);

describe("audience-specific entry points", () => {
  it.each(AUDIENCES)("gives the $name page one audience's conversion destination", ({ Page, heading, action, href }) => {
    render(<Page />);
    const hero = screen.getByRole("heading", { level: 1, name: heading }).closest("section")!;
    expect(within(hero).getByRole("link", { name: action })).toHaveAttribute("href", href);
    expect(within(hero).getByRole("link", { name: "See how it works" })).toHaveAttribute("href", "#how-it-works");
    const start = section("start");
    const bottomLinks = within(start).getAllByRole("link");
    expect(bottomLinks).toHaveLength(1);
    expect(bottomLinks[0]).toHaveAccessibleName(action);
    expect(bottomLinks[0]).toHaveAttribute("href", href);
    expect(within(screen.getByRole("banner")).getByRole("link", { name: action })).toHaveAttribute("href", href);
    for (const other of AUDIENCES.filter((audience) => audience.action !== action)) {
      expect(within(screen.getByRole("main")).queryByRole("link", { name: other.action })).not.toBeInTheDocument();
    }
    expect(hero).not.toHaveTextContent(/prepaid|refund|guarantee|revenue sharing|10%/i);
    expect(start).not.toHaveTextContent(/prepaid|refund|guarantee|revenue sharing|10%/i);
  });

  it("introduces the HOA offer without a homeowner-address entry point", () => {
    render(<HomePage />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(hero).toHaveTextContent("For HOA boards and community managers");
    expect(hero).toHaveTextContent("at no cost to your HOA");
    expect(hero).not.toHaveTextContent(/start with your address|address check/i);
    expect(screen.getByRole("main")).not.toHaveTextContent(/I’m a homeowner|I’m a service provider|I manage an HOA/);
  });

  it("distinguishes existing resident access from joining through an emailed invitation", () => {
    render(<ResidentsPage />);
    for (const target of [screen.getByRole("heading", { level: 1 }).closest("section")!, section("start")]) {
      expect(target).toHaveTextContent("Already joined through your HOA? Open your community.");
      expect(target).toHaveTextContent("New here? Open the invitation link in your HOA’s email to join the right community.");
      expect(within(target).getByRole("link", { name: "Open my community" })).toHaveAttribute("href", "/app/homeowner/community");
    }
    expect(screen.getByRole("main")).not.toHaveTextContent(/start with your address|find communities near|search communities/i);
    const pricingBenefit = screen.getByRole("heading", { name: "A clear shared price" }).parentElement!;
    expect(pricingBenefit).toHaveTextContent("Compare provider bids and see the agreed price on your community’s request.");
    expect(pricingBenefit).not.toHaveTextContent(/price before (?:committing|joining)/i);
    expect(document.querySelector("form,input,select")).toBeNull();
  });

  it("keeps provider applications on the supported route and avoids resident pricing promises", () => {
    render(<ProvidersPage />);
    expect(screen.getAllByRole("link", { name: "Apply as a provider" }).every((link) => link.getAttribute("href") === "/get-started?role=provider")).toBe(true);
    expect(screen.queryByText("Example · Weekly pool care")).not.toBeInTheDocument();
    expect(screen.getByRole("main")).not.toHaveTextContent(/prepaid jobs|guaranteed work|guaranteed volume/i);
    expect(screen.getByRole("main")).toHaveTextContent("creating a profile alone does not establish verification");
  });

  it("publishes distinct, audience-specific metadata", () => {
    const metadata = [hoaMetadata, residentMetadata, providerMetadata];
    expect(new Set(metadata.map((item) => item.title)).size).toBe(3);
    expect(new Set(metadata.map((item) => item.description)).size).toBe(3);
    expect(hoaMetadata.title).toMatch(/HOAs/);
    expect(hoaMetadata.description).toMatch(/HOA|association/);
    expect(residentMetadata.title).toMatch(/residents/);
    expect(residentMetadata.description).toMatch(/invitation/);
    expect(providerMetadata.title).toMatch(/providers/);
    expect(providerMetadata.description).toMatch(/Apply|provider/);
  });
});

describe("qualified examples and planned terms", () => {
  it.each(AUDIENCES.slice(0, 2))("retains the complete illustrative pricing example on the $name page", ({ Page }) => {
    render(<Page />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    const example = within(hero).getByText("Example · Weekly pool care").parentElement!;
    // All-in (#118): an example provider quote of $170/$155/$135/$115 plus Bundleen's 10% fee.
    for (const [homes, price] of [["3–5 homes", "$187"], ["6–9 homes", "$170.50"], ["10–19 homes", "$148.50"], ["20+ homes", "$126.50"]]) {
      const tier = within(example).getByText(homes).parentElement!;
      expect(within(tier).getByText(price)).toBeInTheDocument();
      expect(within(tier).getByText("/month per home, all-in")).toBeInTheDocument();
    }
    // Owner decision: service starts with the first homes, at the 3–5 home price.
    expect(example).toHaveTextContent("Service starts with the first homes at the 3–5 home price, and drops as the group grows.");
    expect(example).toHaveTextContent("Example pricing: one all-in monthly price per home, with no other fees. Your community’s price is set by real provider quotes.");
    expect(screen.getAllByText("Example pricing: one all-in monthly price per home, with no other fees. Your community’s price is set by real provider quotes.")).toHaveLength(1);
    expect(example.getAttribute("role")).toBe("group");
    expect(document.body).not.toHaveTextContent(/not guaranteed|opportunity for better pricing/i);
  });

  it.each(AUDIENCES)("labels unavailable payment/guarantee/share terms as planned on the $name page", ({ Page, name }) => {
    render(<Page />);
    const terms = screen.getByRole("heading", { name: "Planned pilot terms" }).parentElement!;
    expect(terms).toHaveTextContent(/planned/);
    expect(terms).toHaveTextContent(/before|will be/);
    if (name === "HOA") expect(terms).toHaveTextContent(/Reserve-fund revenue sharing is planned/);
    if (name === "resident") expect(terms).toHaveTextContent(/payments after completed visits and a redo-or-refund policy are planned/);
    if (name === "provider") { expect(terms).toHaveTextContent(/planned with no lead fees and nothing taken out of your price: residents pay Bundleen’s fee on top, so the fee is never deducted from your quoted price/); expect(terms).not.toHaveTextContent(/10% platform fee/); }
  });

  it.each(AUDIENCES)("makes no fabricated numeric proof or operational promises on the $name page", ({ Page }) => {
    render(<Page />);
    const example = screen.queryByText("Example · Weekly pool care")?.parentElement;
    const planned = screen.getByRole("heading", { name: "Planned pilot terms" }).parentElement!;
    const text = (document.body.textContent ?? "").replace(example?.textContent ?? "", "").replace(planned.textContent!, "");
    expect(text).not.toMatch(/\d+\s?%|\$\d|\d(?:\.\d)?\s?[★⭐]/);
    for (const phrase of ["guaranteed volume", "zero marketing", "48-hour opt-out", "without lifting a finger", "do almost nothing", "pre-qualified", "auto-enrolled", "background-checked", "vetted providers", "guaranteed savings", "prepaid jobs", "book now", "join for free"]) {
      expect(text.toLowerCase()).not.toContain(phrase);
    }
  });
});

describe("service catalog", () => {
  it("lists recurring services from the catalog data with pool care launching first", () => {
    render(<HomePage />);
    const catalog = section("services");
    const items = within(catalog).getAllByRole("listitem");
    expect(items.map((item) => within(item).getByRole("heading").textContent)).toEqual(serviceCatalogData.services.map((service) => service.name));
    // Owner decision: pool care and a gardener launch first, in California.
    const launching = items.filter((item) => item.textContent!.includes("Launching first in California"));
    expect(launching.map((item) => within(item).getByRole("heading").textContent)).toEqual(["Pool care", "Gardener"]);
    expect(launching[0]).toHaveTextContent("Weekly");
    expect(launching[1]).toHaveTextContent("Every two weeks");
    // Owner decision: mowing is part of the gardener, not a separate card.
    expect(launching[1]).toHaveTextContent("Mow");
    expect(within(catalog).queryByRole("heading", { name: "Lawn mowing" })).toBeNull();
    // Owner decision: pests and mosquitoes are one service.
    expect(within(catalog).getByRole("heading", { name: "Pest & mosquito control" })).toBeInTheDocument();
    expect(within(catalog).queryByRole("heading", { name: "Mosquito control" })).toBeNull();
    for (const item of items.filter((entry) => !launching.includes(entry))) expect(item).toHaveTextContent("Coming soon");
    // #127: the only control is "I'm interested", on each coming-soon card.
    expect(catalog.querySelector("a,input,select,form")).toBeNull();
    for (const item of items) {
      const buttons = within(item).queryAllByRole("button");
      expect(buttons.map((button) => button.textContent)).toEqual(launching.includes(item) ? [] : ["I'm interested"]);
    }
  });

  it("keeps the catalog off the resident and provider pages", () => {
    for (const Page of [ResidentsPage, ProvidersPage]) {
      render(<Page />);
      expect(document.getElementById("services")).toBeNull();
      cleanup();
    }
  });
});

describe("audience content and progressive rendering", () => {
  it.each(AUDIENCES)("uses ordered service steps and native FAQ disclosures on the $name page", ({ Page, name }) => {
    const { container } = render(<Page />);
    const process = section("how-it-works");
    const list = within(process).getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
    const disclosures = [...container.querySelectorAll("details")];
    // The HOA page adds a fifth question that links to the board packet (#123).
    expect(disclosures).toHaveLength(name === "HOA" ? 5 : 4);
    for (const disclosure of disclosures) {
      expect(disclosure.querySelector("summary")?.textContent?.trim().length).toBeGreaterThan(5);
      expect(disclosure.querySelector("p")?.textContent?.trim().length).toBeGreaterThan(40);
      expect(disclosure).not.toHaveAttribute("open");
    }
    const benefits = section("benefits");
    expect(within(benefits).getAllByRole("listitem")).toHaveLength(3);
    expect(benefits.querySelector("a,button,input,select,[role='button'],[tabindex]")).toBeNull();
  });

  it.each(AUDIENCES)("renders the $name page without client effects or reveal observers", ({ Page }) => {
    const server = document.createElement("div");
    server.innerHTML = renderToStaticMarkup(<Page />);
    for (const id of ["benefits", "how-it-works", "start"]) {
      const target = server.querySelector(`#${id}`)!;
      expect(target).not.toBeNull();
      expect(target.closest('[hidden],[aria-hidden="true"]')).toBeNull();
      expect(target.textContent!.length).toBeGreaterThan(40);
    }
    expect(server.querySelector('main[hidden],section[hidden],article[hidden],[data-reveal]')).toBeNull();
    expect(server.querySelector("dialog,[role='dialog'],[data-preview-path],form,input,select")).toBeNull();
    expect(server.textContent).not.toMatch(/Homepage design proposal|Design preview|Back to the preview|preview ends here/i);
  });
});

describe("navigation and mobile menu", () => {
  it("uses the four shared destinations in desktop/mobile navigation and valid fragment targets", () => {
    const { container } = render(<HomePage />);
    const mobile = mobileMenu().menu;
    expect(mobile.tagName).toBe("NAV");
    expect(mobile).toHaveAttribute("aria-label", "Mobile navigation");
    for (const navigation of [screen.getByRole("navigation", { name: "Main navigation" }), mobile]) {
      expect(within(navigation).getAllByRole("link", { hidden: true })).toHaveLength(4);
      for (const [label, href] of NAVIGATION) {
        expect(within(navigation).getByRole("link", { name: label, hidden: true })).toHaveAttribute("href", href);
      }
    }
    expect(mobileMenu().menu).toHaveAttribute("hidden");
    for (const link of container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
      const href = link.getAttribute("href")!;
      expect(href.length).toBeGreaterThan(1);
      expect(document.getElementById(href.slice(1)), `${href} has no destination`).not.toBeNull();
    }
  });

  it("toggles visibility, expanded state and accessible control name", () => {
    render(<HomePage />);
    const { button, menu } = mobileMenu();
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(button).toHaveAccessibleName("Close menu");
    expect(menu).not.toHaveAttribute("hidden");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAccessibleName("Open menu");
    expect(menu).toHaveAttribute("hidden");
  });

  it("keeps the menu closed when crossing desktop width and returning to phone width", () => {
    render(<HomePage />);
    const { button, menu } = mobileMenu();
    fireEvent.click(button);
    media.setMatches(true);
    expect(menu).toHaveAttribute("hidden");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAccessibleName("Open menu");
    media.setMatches(false);
    expect(menu).toHaveAttribute("hidden");
  });

  it("Escape closes an open menu and returns focus to its opener", () => {
    render(<HomePage />);
    const { button, menu } = mobileMenu();
    fireEvent.click(button);
    within(menu).getByRole("link", { name: "For residents" }).focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu).toHaveAttribute("hidden");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAccessibleName("Open menu");
    expect(button).toHaveFocus();
  });

  it.each(["For residents", "Sign in"])("following %s closes the menu", (name) => {
    render(<HomePage />);
    const { button, menu } = mobileMenu();
    fireEvent.click(button);
    menu.addEventListener("click", (event) => event.preventDefault(), { once: true });
    fireEvent.click(within(menu).getByRole("link", { name }));
    expect(menu).toHaveAttribute("hidden");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAccessibleName("Open menu");
  });

  it("resets and rebinds one set of controls when the shared page changes audience", () => {
    // Calling these pure server page functions keeps AudienceLanding mounted
    // while changing its audience props, matching the component-reuse risk.
    const view = render(HomePage());
    const original = mobileMenu();
    fireEvent.click(original.button);
    expect(original.menu).not.toHaveAttribute("hidden");
    for (const page of [ResidentsPage, ProvidersPage, HomePage]) {
      view.rerender(page());
      const current = mobileMenu();
      expect(current.button).toBe(original.button);
      expect(current.menu).toBe(original.menu);
      expect(current.menu).toHaveAttribute("hidden");
      expect(current.button).toHaveAttribute("aria-expanded", "false");
      expect(current.button).toHaveAccessibleName("Open menu");
      fireEvent.click(current.button);
      expect(current.menu).not.toHaveAttribute("hidden");
      expect(current.button).toHaveAttribute("aria-expanded", "true");
    }
    view.unmount();
    // Detached controls must no longer retain the imperative listeners.
    fireEvent.click(original.button);
    expect(original.button).toHaveAttribute("aria-expanded", "true");
  });
});

describe("semantics and original scenes", () => {
  it.each(AUDIENCES)("gives the $name page one h1, valid heading order and named controls", ({ Page }) => {
    const { container } = render(<Page />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const main = screen.getByRole("main");
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", `#${main.id}`);
    let previous = 0;
    for (const heading of screen.getAllByRole("heading", { hidden: true })) {
      const level = Number(heading.tagName.slice(1));
      expect(level - previous, `jumped from h${previous} to h${level}`).toBeLessThanOrEqual(1);
      previous = level;
    }
    for (const element of [...screen.getAllByRole("link", { hidden: true }), ...screen.getAllByRole("button", { hidden: true })]) expect(element).toHaveAccessibleName();
    for (const svg of container.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(main).not.toHaveTextContent(/\bAI\b/i);
    expect(screen.getByRole("banner")).not.toHaveTextContent(/\bAI\b/i);
    expect(screen.getByRole("contentinfo")).toHaveTextContent("AI-generated scenes are illustrative and do not show actual customers.");
  });

  it("retains the approved original images, proportions and informative alternatives", () => {
    render(<HomePage />);
    const scenes = [
      ["Illustrative scene of a homeowner and a service professional outside a home.", "b62085be7b325c21453530b020a9adddf1d600f1506a6b2c1f1a7cba713815a3"],
      ["Illustrative scene of a service professional tending a home garden.", "73aa62e2cbfbddae1afddcc1bf4027ff34828e794c10c18f98d51cde7e01e876"],
    ];
    for (const [name, hash] of scenes) {
      const image = screen.getByRole("img", { name });
      const imageUrl = new URL(image.getAttribute("src")!, "http://localhost");
      const src = imageUrl.pathname === "/_next/image" ? imageUrl.searchParams.get("url")! : imageUrl.pathname;
      expect(src).toMatch(/^\/(?!\/)/);
      expect(createHash("sha256").update(readFileSync(resolve(ROOT, "public", src.slice(1)))).digest("hex")).toBe(hash);
      expect(image).toHaveAttribute("width", "1536");
      expect(image).toHaveAttribute("height", "1024");
      expect(image.closest("figure")?.querySelector("figcaption")).toBeNull();
    }
  });
});

describe("group pricing copy matches the service rules", () => {
  it("says service starts with the first homes and prices drop by size band", () => {
    render(<HomePage />);
    expect(screen.getByText("Service starts with the first homes.")).toBeInTheDocument();
    expect(screen.getByText("Prices drop as the group grows.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/starts at (3|three) homes|once three neighbors|each new home lowers|every neighbor who joins lowers/i);
  });

  it("promises one all-in monthly price with no other fees, without describing billing that is not live", () => {
    render(<HomePage />);
    const faq = screen.getByText("What sets the residents’ price?").closest("details, div, li")!;
    expect(faq).toHaveTextContent("one all-in monthly price, with no other fees");
    const benefits = screen.getByRole("heading", { name: "Light work for your HOA" }).parentElement!;
    expect(benefits).not.toHaveTextContent(/billing/i);
  });
});

describe("service catalog data", () => {
  it("uses only known statuses and unique keys", () => {
    expect(new Set(serviceCatalogData.services.map((service) => service.key)).size).toBe(serviceCatalogData.services.length);
    for (const service of serviceCatalogData.services) expect(() => catalogStatus(service.status)).not.toThrow();
    expect(() => catalogStatus("soon")).toThrow("Unknown service status");
  });

  it("describes scope only for services that are launching or live", () => {
    render(<HomePage />);
    for (const service of serviceCatalogData.services.filter((entry) => entry.status === "coming_soon")) {
      const card = within(section("services")).getByRole("heading", { name: service.name }).closest("li")!;
      expect(card.querySelectorAll("p")).toHaveLength(1);
      expect(card).toHaveTextContent("Coming soon");
    }
  });

  it("points the hero link at the catalog on the HOA page", () => {
    render(<HomePage />);
    expect(screen.getByRole("link", { name: /See the services/ }).getAttribute("href")).toBe("#services");
  });
});

describe("board packet link (#123)", () => {
  it("links the HOA FAQ to the board packet page", () => {
    const { container } = render(<HomePage />);
    const faq = [...container.querySelectorAll("details")].find((item) => item.querySelector("summary")?.textContent?.includes("What do we bring to our board?"));
    expect(faq, "Missing board packet FAQ").toBeDefined();
    expect(within(faq!).getByRole("link", { name: /board packet/i })).toHaveAttribute("href", "/hoa/pilot");
  });

  it("keeps board packet links off the resident and provider FAQs", () => {
    for (const Page of [ResidentsPage, ProvidersPage]) {
      const { container } = render(<Page />);
      expect(container.querySelector(".faq-list a")).toBeNull();
      cleanup();
    }
  });
});

describe("route-day HOA homepage (#135)", () => {
  it("lists car wash as a coming-soon service residents can ask for", () => {
    render(<HomePage />);
    const catalog = section("services");
    const carWash = within(catalog).getByRole("heading", { name: "Car wash" }).closest("li")!;
    expect(carWash).toHaveTextContent("Coming soon");
    expect(within(carWash).getByRole("button", { name: "I'm interested" })).toBeInTheDocument();
    expect(serviceCatalogData.services.find((service) => service.key === "car_wash")?.status).toBe("coming_soon");
  });

  it("labels the resident text agent as planned for the pilot, in the hero and in its example", () => {
    render(<HomePage />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    const note = within(hero).getByText("Planned for the pilot").parentElement!;
    expect(note).toHaveTextContent(/confirm tomorrow’s visit/);
    expect(note).toHaveTextContent(/report a problem/);
    const agent = section("agent");
    const thread = within(agent).getByRole("group", { name: "Planned pilot experience: example conversation" });
    expect(thread).toHaveTextContent("I opened a ticket");
    // Owner decision: money decisions in the pilot are made by a person.
    expect(agent).toHaveTextContent("decided by a person on our team, never by the agent");
  });

  it("shows the example street as an illustration, not a live schedule", () => {
    render(<HomePage />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(within(hero).getByText(/^Example street\. Each service runs its own route with one provider\./)).toBeInTheDocument();
    for (const svg of hero.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
  });

  it("runs one service per route: the pool route only takes homes with a pool", () => {
    render(<HomePage />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    const services = within(hero).getByRole("group", { name: "Choose a service route" });
    expect(within(services).getByRole("button", { name: "Pool care" })).toHaveAttribute("aria-pressed", "true");
    const homes = within(hero).getAllByRole("button", { pressed: false }).concat(within(hero).getAllByRole("button", { pressed: true })).filter((button) => /^14\d\d/.test(button.getAttribute("aria-label") ?? ""));
    expect(homes.length).toBe(7);
    for (const home of homes) expect(home).toHaveAccessibleName(/has a pool$/);
    expect(within(hero).getByText(/3 homes on the pool route\./)).toBeInTheDocument();

    fireEvent.click(within(services).getByRole("button", { name: "Gardener" }));
    expect(within(services).getByRole("button", { name: "Gardener" })).toHaveAttribute("aria-pressed", "true");
    expect(within(services).getByRole("button", { name: "Pool care" })).toHaveAttribute("aria-pressed", "false");
    expect(within(hero).getByText(/4 homes on the gardener route\./)).toBeInTheDocument();
    expect(within(hero).queryByText(/on the pool route/)).toBeNull();
    const gardenHomes = within(hero).getAllByRole("button").filter((button) => /^14\d\d/.test(button.getAttribute("aria-label") ?? ""));
    expect(gardenHomes).toHaveLength(12);
  });

  it("adds a home to the pool route and marks the example price band it reaches", () => {
    render(<HomePage />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    const tier = (homes: string) => within(hero).getByText(homes).parentElement!;
    expect(tier("3–5 homes")).toHaveAttribute("aria-current", "true");
    for (const number of ["1410", "1422", "1415"]) fireEvent.click(within(hero).getByRole("button", { name: `${number}, has a pool` }));
    expect(within(hero).getByRole("button", { name: "1410, has a pool" })).toHaveAttribute("aria-pressed", "true");
    expect(hero.querySelector(".route-readout")).toHaveTextContent("6 homes on the pool route. The 6–9 home example price applies.");
    expect(tier("6–9 homes")).toHaveAttribute("aria-current", "true");
    expect(tier("3–5 homes")).not.toHaveAttribute("aria-current");
    fireEvent.click(within(hero).getByRole("button", { name: "1410, has a pool" }));
    expect(within(hero).getByText(/5 homes on the pool route\./)).toBeInTheDocument();
  });

  it("shows car wash without a route while it is coming soon", () => {
    render(<HomePage />);
    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    fireEvent.click(within(hero).getByRole("button", { name: /^Car wash/ }));
    expect(within(hero).getByText(/Car wash is coming soon\./)).toBeInTheDocument();
    expect(within(hero).queryAllByRole("button").filter((button) => /^14\d\d/.test(button.getAttribute("aria-label") ?? ""))).toHaveLength(0);
  });

  it("keeps the agent section off the resident and provider pages", () => {
    for (const Page of [ResidentsPage, ProvidersPage]) {
      render(<Page />);
      expect(document.getElementById("agent")).toBeNull();
      expect(screen.queryByText("Planned for the pilot")).toBeNull();
      cleanup();
    }
  });
});
