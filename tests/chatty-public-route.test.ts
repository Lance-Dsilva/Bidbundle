import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const f = vi.hoisted(() => ({
  turns: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  functions: vi.fn(),
  offers: vi.fn(),
  client: vi.fn(),
  query: vi.fn(),
  lock: vi.fn(),
  release: vi.fn(),
}));
vi.mock("@/lib/server/db", () => ({
  db: {
    chattyTurn: f.turns,
    chattyFunction: { findMany: f.functions },
    chattyOffer: { findMany: f.offers },
    chattyLease: { deleteMany: f.release },
    $executeRaw: f.lock,
    $transaction: (cb: (tx: unknown) => unknown) => cb({ $queryRaw: f.query }),
  },
}));
vi.mock("@/lib/server/ai/openai-client", () => ({
  getAiModel: () => "test",
  getOpenAiClient: () => ({ chat: { completions: { create: f.client } } }),
}));
import { GET, POST, PATCH } from "@/app/api/chatty/chat/route";
const url = "https://bundleen.test/api/chatty/chat",
  token = "ab".repeat(32);
const requestId = "4b3daa27-d52d-4efa-b197-08f15efe9999";
function request(
  method: string,
  body?: unknown,
  cookie = token,
  origin = "https://bundleen.test",
) {
  return new NextRequest(url, {
    method,
    headers: {
      origin,
      cookie: "bundleen_chatty=" + cookie,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
describe("public Chatty workspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    f.turns.findMany.mockResolvedValue([]);
    f.lock.mockResolvedValue(1);
    f.query.mockResolvedValue([{ used: 1 }]);
    f.release.mockResolvedValue({ count: 1 });
  });
  it("does not query history with an invalid visitor token", async () => {
    const result = await GET(request("GET", undefined, "other"));
    expect(await result.json()).toEqual({ turns: [] });
    expect(result.headers.get("set-cookie")).toContain("HttpOnly");
    expect(f.turns.findMany).not.toHaveBeenCalled();
  });
  it("rejects a cross-origin mutation before reading data or calling OpenAI", async () => {
    expect(
      (
        await POST(
          request(
            "POST",
            { requestId, message: "test" },
            token,
            "https://other.test",
          ),
        )
      ).status,
    ).toBe(403);
    expect(f.client).not.toHaveBeenCalled();
    expect(f.turns.findUnique).not.toHaveBeenCalled();
  });
  it("returns the existing visitor-scoped turn for retries", async () => {
    f.turns.findUnique.mockResolvedValue({
      requestId,
      question: "Compare",
      answer: "Saved",
      widget: null,
    });
    expect(
      (await POST(request("POST", { requestId, message: "Compare" }))).status,
    ).toBe(200);
    const scope = f.turns.findUnique.mock.calls[0][0].where.workspace_requestId;
    expect(scope.workspace).toMatch(/^[a-f0-9]{64}$/);
    expect(scope.workspace).not.toBe(token);
    expect(scope.requestId).toBe(requestId);
    expect(f.client).not.toHaveBeenCalled();
  });
  it("stops before a paid call when the global quota is exhausted", async () => {
    f.turns.findUnique.mockResolvedValue(null);
    f.query.mockResolvedValue([]);
    expect(
      (await POST(request("POST", { requestId, message: "Compare" }))).status,
    ).toBe(429);
    expect(f.client).not.toHaveBeenCalled();
    expect(f.release).toHaveBeenCalledOnce();
  });
  it("rejects an unregistered tool returned by the model", async () => {
    f.turns.findUnique.mockResolvedValue(null);
    f.functions.mockResolvedValue([
      { name: "compare_bids", description: "Compare sample bids" },
    ]);
    f.client.mockResolvedValue({
      choices: [
        {
          message: {
            tool_calls: [
              {
                type: "function",
                id: "call",
                function: { name: "award_bid", arguments: "{}" },
              },
            ],
          },
        },
      ],
    });
    expect(
      (await POST(request("POST", { requestId, message: "Award it" }))).status,
    ).toBe(503);
    expect(f.offers).not.toHaveBeenCalled();
    expect(f.turns.create).not.toHaveBeenCalled();
  });
  it("protects a saved draft against a stale overwrite", async () => {
    f.turns.findUnique.mockResolvedValue({
      widget: { kind: "draft_board_note", note: "edited elsewhere" },
    });
    f.turns.updateMany.mockResolvedValue({ count: 0 });
    expect(
      (
        await PATCH(
          request("PATCH", { requestId, note: "New", previous: "Old" }),
        )
      ).status,
    ).toBe(409);
    expect(f.turns.updateMany.mock.calls[0][0].where).toMatchObject({
      requestId,
      widget: { path: ["note"], equals: "Old" },
    });
  });
});
