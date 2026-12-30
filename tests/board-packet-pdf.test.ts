import { afterEach, describe, expect, it, vi } from "vitest";
import PDFDocument from "pdfkit";

import { boardPacketSections } from "@/content/marketing/board-packet";
import { renderBoardPacket } from "@/lib/server/board-packet-pdf";

afterEach(() => vi.restoreAllMocks());

describe("board packet PDF", () => {
  it("renders one real PDF containing every packet section, with no draft wording", async () => {
    const text = vi.spyOn(PDFDocument.prototype, "text");
    const bytes = await renderBoardPacket();
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(2000);
    const content = text.mock.calls.map((args) => args[0]).join("\n");
    expect(boardPacketSections.map((section) => section.id)).toEqual(["overview", "service-agreement", "resident-announcement", "insurance-certificate"]);
    for (const section of boardPacketSections) expect(content).toContain(section.title);
    expect(content).not.toMatch(/draft|legal review/i);
    expect(content).toContain("The signed Bundleen Community Service Agreement controls.");
    expect(content).toContain("SAMPLE");
  });

  it("uses only black text so the packet prints cleanly in black and white", async () => {
    const fill = vi.spyOn(PDFDocument.prototype, "fillColor");
    const stroke = vi.spyOn(PDFDocument.prototype, "strokeColor");
    await renderBoardPacket();
    expect(fill).toHaveBeenCalled();
    for (const [color] of [...fill.mock.calls, ...stroke.mock.calls]) expect(String(color).toLowerCase()).toMatch(/^(#000000|#000|black)$/);
  });
});
