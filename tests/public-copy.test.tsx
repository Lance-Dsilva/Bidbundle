// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import InformationPage from "@/app/[info]/page";
import { AuthShowcase } from "@/components/auth/AuthShowcase";
import { boardPacketSections } from "@/content/marketing/board-packet";
import { announcementKitText, buildAnnouncementKit } from "@/lib/announcement-kit";

afterEach(cleanup);

describe("public copy", () => {
  it("claims no customer numbers beside the sign-in form", () => {
    const { container } = render(<AuthShowcase />);
    expect(container.textContent).not.toMatch(/thousands|hundreds|millions/i);
  });

  it("offers only the support address on the help page, not a placeholder phone number", async () => {
    const { container } = render(await InformationPage({ params: Promise.resolve({ info: "help" }) }));
    expect(container.textContent).toContain("support@bundleen.com");
    expect(container.textContent).not.toMatch(/555-\d{4}/);
  });

  it("names Bundleen as the company residents pay, on both terms pages", async () => {
    const { container } = render(await InformationPage({ params: Promise.resolve({ info: "terms" }) }));
    expect(container.textContent).toContain("Bundleen charges you after completed visits and pays the provider");
    expect(container.textContent).not.toMatch(/provider and customer remain responsible/i);
    const html = readFileSync(resolve(import.meta.dirname, "../public/bundleen-home/terms.html"), "utf8");
    expect(html).toContain("Residents pay Bundleen");
  });

  it("lets existing members sign in from both versions", () => {
    for (const file of ["index.html", "overview.html"]) {
      const html = readFileSync(resolve(import.meta.dirname, "../public/bundleen-home", file), "utf8");
      const header = html.slice(html.indexOf("<header>"), html.indexOf("</header>"));
      expect(header).toContain('href="/sign-in"');
    }
  });

  it("does not call providers licensed, because routine pool care may need no contractor license", () => {
    const read = (file: string) => readFileSync(resolve(import.meta.dirname, "..", file), "utf8");
    const kit = JSON.stringify(announcementKitText(buildAnnouncementKit({ communityName: "Example Ranch", serviceKey: "pool_care", signUpUrl: "https://bundleen.com/c/example" })));
    const claim = /licensed(,| and) insured/i;
    expect(JSON.stringify(boardPacketSections)).not.toMatch(claim);
    expect(kit).not.toMatch(claim);
    for (const file of ["src/app/page.tsx", "public/bundleen-home/index.html", "public/bundleen-home/overview.html"]) expect(read(file)).not.toMatch(claim);
    // The provider sign-up form still asks a provider for its own credential status.
    expect(read("public/bundleen-home/assets/requests.js")).not.toMatch(/Licensed, insured/);
  });

  it("tells boards and residents that Bundleen sells the service and hires the provider", () => {
    const overview = JSON.stringify(boardPacketSections.find((section) => section.id === "overview"));
    expect(overview).toContain("buy them from Bundleen");
    expect(overview).toContain("Bundleen hires and pays the local provider");
    const kit = buildAnnouncementKit({ communityName: "Example Ranch", serviceKey: "pool_care", signUpUrl: "https://bundleen.com/c/example" });
    for (const text of [JSON.stringify(boardPacketSections), kit.email.body]) expect(text).toContain("you buy your own service from Bundleen, which hires the local provider that does the work");
  });

  it("uses Bundleen as a brand name only, because the registered company is BidBundle, Inc.", () => {
    for (const file of ["src/components/marketing/Footer.tsx", "src/components/marketing/AudienceLanding.tsx"]) {
      expect(readFileSync(resolve(import.meta.dirname, "..", file), "utf8")).not.toMatch(/Bundleen,? (Inc|Corp)\b/);
    }
  });
});
