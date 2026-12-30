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

  it("says the provider sells the service and Bundleen charges for it, on both terms pages (#146)", async () => {
    const { container } = render(await InformationPage({ params: Promise.resolve({ info: "terms" }) }));
    expect(container.textContent).toContain("Your service contract is with the provider.");
    expect(container.textContent).toContain("Bundleen charges your card for the provider after completed visits");
    const html = readFileSync(resolve(import.meta.dirname, "../public/bundleen-home/terms.html"), "utf8");
    expect(html).toContain("Bundleen charges residents’ cards for the provider");
    expect(html).toContain("The provider sells the service");
  });

  it("never says an HOA picks the provider or shares revenue (#146)", () => {
    const files = ["public/bundleen-home/index.html", "public/bundleen-home/overview.html", "public/bundleen-home/terms.html", "public/bundleen-home/assets/requests.js",
      "src/components/marketing/HoaHomePage.tsx", "src/app/residents/page.tsx", "src/app/providers/page.tsx", "src/content/marketing/board-packet.ts"];
    for (const file of files) {
      expect(readFileSync(resolve(import.meta.dirname, "..", file), "utf8"), file).not.toMatch(/manager (?:compares|selects|chooses|picks|reviews them)|One wins|winning (?:bid|provider)|reserve.fund|pending legal review/i);
    }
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

  it("uses Bundleen as a brand name only, because the registered company is BidBundle, Inc.", () => {
    for (const file of ["src/components/marketing/Footer.tsx", "src/components/marketing/AudienceLanding.tsx"]) {
      expect(readFileSync(resolve(import.meta.dirname, "..", file), "utf8")).not.toMatch(/Bundleen,? (Inc|Corp)\b/);
    }
  });
});
