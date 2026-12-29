// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ gate: vi.fn(), approve: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: m.refresh }) }));
vi.mock("@/lib/server/announcement-kit", () => ({ approveAnnouncementKit: m.approve }));
vi.mock("@/lib/server/hoa-api", () => ({
  requireHoaMutation: m.gate,
  readHoaBody: async (request: Request) => ({ ok: true, value: await request.json() }),
  hoaErrorResponse: () => new Response("{}", { status: 409 }),
}));

import { POST } from "@/app/api/hoa/announcement-kit/approve/route";
import { AnnouncementApproval } from "@/components/hoa/AnnouncementApproval";
import type { AnnouncementReview } from "@/lib/announcement-kit";

const textHash = "a".repeat(64);
const approval = { approvedByName: "Morgan Lee", approvedAt: "2027-01-05T20:00:00.000Z" };
const review: AnnouncementReview = { textHash, canApprove: true, approval: null, earlierApproval: null };
const show = (over: Partial<AnnouncementReview> = {}) => render(<AnnouncementApproval communityId="A" serviceKey="pool_care" review={{ ...review, ...over }} />);

beforeEach(() => { vi.resetAllMocks(); m.gate.mockResolvedValue({ ok: true, user: { id: "manager" } }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("approval section", () => {
  it("saves the approval of the text on screen and then shows the name and date", async () => {
    const send = vi.fn().mockResolvedValue(Response.json({ approval }));
    vi.stubGlobal("fetch", send);
    show();
    expect(screen.getByText(/Nothing is sent/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve this announcement" }));
    expect(await screen.findByText("Approved by Morgan Lee on January 5, 2027.")).toBeInTheDocument();
    expect(JSON.parse(send.mock.calls[0][1].body)).toEqual({ communityId: "A", serviceKey: "pool_care", textHash });
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("loads the new text when it changed while the page was open", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "The announcement changed." }, { status: 409 })));
    show();
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("The announcement changed.");
    await waitFor(() => expect(m.refresh).toHaveBeenCalled());
  });
  it("asks for a new review after the text changes", () => {
    show({ earlierApproval: approval });
    expect(screen.getByText(/text changed since Morgan Lee approved it on January 5, 2027/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve this announcement" })).toBeInTheDocument();
  });
  it("gives team members and Bundleen admins no approve button", () => {
    show({ canApprove: false });
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Only a manager of this HOA can approve it.")).toBeInTheDocument();
  });
});

describe("approval route", () => {
  const post = (body: unknown) => POST(new Request("https://bundleen.test/api", { method: "POST", body: JSON.stringify(body) }));
  it("approves as the signed-in person", async () => {
    m.approve.mockResolvedValue(approval);
    const response = await post({ communityId: "A", serviceKey: "pool_care", textHash });
    expect(await response.json()).toEqual({ approval });
    expect(m.approve).toHaveBeenCalledWith({ id: "manager" }, { communityId: "A", serviceKey: "pool_care", textHash });
  });
  it("refuses signed-out requests, bad input and a name sent by the browser", async () => {
    expect((await post({ communityId: "A", serviceKey: "pool_care", textHash: "short" })).status).toBe(400);
    expect((await post({ communityId: "A", serviceKey: "pool_care", textHash, approvedByName: "Someone else" })).status).toBe(400);
    m.gate.mockResolvedValue({ ok: false, response: new Response("unauthorized", { status: 401 }) });
    expect((await post({ communityId: "A", serviceKey: "pool_care", textHash })).status).toBe(401);
    expect(m.approve).not.toHaveBeenCalled();
  });
});
