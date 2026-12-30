// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/hoa-market", () => ({ createHoaRequest: m.create }));
vi.mock("@/lib/server/hoa-api", () => ({
  requireHoaMutation: async () => ({ ok: true, user: { id: "manager" } }),
  readHoaBody: async (request: Request) => ({ ok: true, value: await request.json() }),
  validationErrorResponse: (fields: unknown) => Response.json({ fields }, { status: 400 }),
  hoaErrorResponse: () => Response.json({}, { status: 500 }),
}));
import { POST } from "@/app/api/hoa/communities/[communityId]/requests/route";
import NotFound from "@/app/not-found";
import { LocalDate } from "@/components/ui/LocalDate";
import { servicePresentable } from "@/lib/sales-tax";
import { RESIDENTS_CHOOSE } from "@/lib/validation/hoa";

beforeEach(() => { m.create.mockReset().mockResolvedValue("request-1"); });
afterEach(cleanup);

const send = (body: unknown) => POST(new Request("https://bundleen.test", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ communityId: "hoa-1" }) });
const base = { title: "Pool care", category: "pool_care", description: "Weekly care", totalOccurrences: 1, publish: false };

it("refuses a new service that would cover every home", async () => {
  const response = await send({ ...base, kind: "compulsory_recurring", recurrenceLabel: "Weekly" });
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ fields: { kind: RESIDENTS_CHOOSE } });
  expect(m.create).not.toHaveBeenCalled();
});

it("still creates a service residents choose to join", async () => {
  expect((await send({ ...base, kind: "optional_group" })).status).toBe(201);
  expect(m.create).toHaveBeenCalledOnce();
});

it("announces only services a provider can be presented for", () => {
  expect(["pool_care", "gardener"].every(servicePresentable)).toBe(true);
  expect(servicePresentable("pest_control")).toBe(false);
});

it("offers a way back from a missing page", () => {
  render(<NotFound />);
  expect(screen.getByRole("heading", { name: "We could not find that page" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Go to Bundleen" }).getAttribute("href")).toBe("/");
});

it("hydrates a date without a mismatch, then shows it in the reader's zone", async () => {
  const iso = "2026-12-07T02:00:00.000Z";
  const box = document.createElement("div");
  box.innerHTML = renderToString(<LocalDate iso={iso} />);
  expect(box.textContent).toBe("12/7/2026");
  const onRecoverableError = vi.fn();
  const spy = vi.spyOn(Date.prototype, "toLocaleDateString").mockImplementation(function (this: Date, _locale?: unknown, options?: Intl.DateTimeFormatOptions) {
    return options?.timeZone === "UTC" ? "12/7/2026" : "12/6/2026";
  });
  let root: ReturnType<typeof hydrateRoot>;
  await act(async () => { root = hydrateRoot(box, <LocalDate iso={iso} />, { onRecoverableError }); });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(box.textContent).toBe("12/6/2026");
  spy.mockRestore();
  await act(async () => { root.unmount(); });
});
