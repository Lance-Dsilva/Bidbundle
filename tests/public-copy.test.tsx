// @vitest-environment jsdom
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
});
