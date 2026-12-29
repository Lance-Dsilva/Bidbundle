// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ gate: vi.fn(), set: vi.fn(), move: vi.fn(), forRequest: vi.fn(), respond: vi.fn(), start: vi.fn() }));
vi.mock("@/lib/server/home-residency", () => ({ setHomeResidency: m.set, moveOutOfHome: m.move, requireHomeResidencyForRequest: m.forRequest }));
vi.mock("@/lib/server/hoa-market", () => ({ respondToOptionalRequest: m.respond }));
vi.mock("@/lib/server/enrollment-billing", () => ({ startEnrollmentBilling: m.start, confirmEnrollmentBilling: vi.fn() }));
vi.mock("@/lib/server/hoa", () => ({ HoaWorkflowError: class extends Error { constructor(message: string, readonly status = 409) { super(message); } } }));
vi.mock("@/lib/server/hoa-api", () => ({
  requireHoaMutation: m.gate,
  readHoaBody: async (request: Request) => ({ ok: true, value: await request.json() }),
  validationErrorResponse: () => new Response("Invalid", { status: 400 }),
  hoaErrorResponse: (_scope: string, error: { status?: number }) => new Response("{}", { status: error.status ?? 500 }),
}));

import { DELETE, POST } from "@/app/api/hoa/communities/[communityId]/my-home/route";
import { POST as startCard } from "@/app/api/hoa/requests/[requestId]/enrollment/route";
import { POST as join } from "@/app/api/hoa/requests/[requestId]/join/route";
import { HomeResidencyCard } from "@/components/hoa/HomeResidencyCard";
import { RENTER_CONFIRMATION } from "@/lib/home-residency";

beforeEach(() => { vi.resetAllMocks(); m.gate.mockResolvedValue({ ok: true, user: { id: "resident" } }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("asks a renter to confirm before saving, and tells them the HOA does not see it", async () => {
  const send = vi.fn().mockResolvedValue(Response.json({ ok: true })), changed = vi.fn();
  vi.stubGlobal("fetch", send);
  render(<HomeResidencyCard communityId="A" residency={null} onChanged={changed} />);
  expect(screen.getByText("Your HOA does not see this answer.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  fireEvent.click(screen.getByLabelText("I rent"));
  fireEvent.click(screen.getByRole("checkbox", { name: RENTER_CONFIRMATION }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("You rent this home.")).toBeInTheDocument();
  expect(JSON.parse(send.mock.calls[0][1].body)).toEqual({ residency: "rent", confirmation: RENTER_CONFIRMATION });
  expect(changed).toHaveBeenCalled();
});

it("ends the membership only after a second step that says what happens", async () => {
  const send = vi.fn().mockResolvedValue(Response.json({ error: "Cancel your recurring plan first." }, { status: 409 })), changed = vi.fn();
  vi.stubGlobal("fetch", send);
  render(<HomeResidencyCard communityId="A" residency="own" onChanged={changed} />);
  fireEvent.click(screen.getByRole("button", { name: "I moved out" }));
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByText(/You pay only for completed visits/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Yes, I moved out" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Cancel your recurring plan first.");
  expect(changed).not.toHaveBeenCalled();
  send.mockResolvedValue(Response.json({ ok: true }));
  fireEvent.click(screen.getByRole("button", { name: "Yes, I moved out" }));
  await waitFor(() => expect(changed).toHaveBeenCalled());
  expect(send.mock.calls[1][1].method).toBe("DELETE");
});

it("acts for the signed-in resident only and needs the renter's confirmation", async () => {
  const context = { params: Promise.resolve({ communityId: "A" }) };
  const post = (body: unknown) => POST(new Request("https://bundleen.test", { method: "POST", body: JSON.stringify(body) }), context);
  expect((await post({ residency: "rent" })).status).toBe(400);
  expect((await post({ residency: "own", userId: "someone-else" })).status).toBe(400);
  expect(m.set).not.toHaveBeenCalled();
  expect((await post({ residency: "own" })).status).toBe(200);
  expect(m.set).toHaveBeenCalledWith("resident", "A", { residency: "own" });
  expect((await DELETE(new Request("https://bundleen.test", { method: "DELETE" }), context)).status).toBe(200);
  expect(m.move).toHaveBeenCalledWith("resident", "A");
});

it("stops a join or card setup without an answer, but not a decline", async () => {
  const context = { params: Promise.resolve({ requestId: "request" }) };
  const call = (route: typeof join | typeof startCard, body: unknown) => route(new Request("https://bundleen.test", { method: "POST", body: JSON.stringify(body) }), context);
  m.forRequest.mockRejectedValue(Object.assign(new Error("Answer first"), { status: 409 }));
  expect((await call(join, { response: "joined" })).status).toBe(409);
  expect(m.respond).not.toHaveBeenCalled();
  expect((await call(join, { response: "declined" })).status).toBe(200);
  expect((await call(startCard, { action: "start", consentId: "11111111-1111-4111-8111-111111111111", accepted: true, termsToken: "a".repeat(64) })).ok).toBe(false);
  expect(m.start).not.toHaveBeenCalled();
});
