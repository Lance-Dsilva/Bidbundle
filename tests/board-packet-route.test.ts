import { describe, expect, it } from "vitest";

import * as route from "@/app/hoa/board-packet/board-packet.pdf/route";

describe("GET /hoa/board-packet/board-packet.pdf", () => {
  it("serves the public board packet as a downloadable, sandboxed PDF", async () => {
    expect(route.runtime).toBe("nodejs");
    const response = await route.GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="bundleen-board-packet.pdf"');
    expect(response.headers.get("Content-Security-Policy")).toBe("sandbox");
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
