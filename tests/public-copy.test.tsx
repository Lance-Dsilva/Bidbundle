// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import InformationPage from "@/app/[info]/page";
import { AuthShowcase } from "@/components/auth/AuthShowcase";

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
});
