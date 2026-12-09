import { afterEach, describe, expect, it, vi } from "vitest";
import PDFDocument from "pdfkit";

import { BOARD_PACKET_DRAFT_MARKER, boardPacketSections } from "@/content/marketing/board-packet";
import { renderBoardPacket } from "@/lib/server/board-packet-pdf";

afterEach(() => vi.restoreAllMocks());

describe("board packet PDF", () => {
  it("renders one real PDF containing every packet section and the draft marker", async () => {
    const text = vi.spyOn(PDFDocument.prototype, "text");
    const bytes = await renderBoardPacket();
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(2000);
    const content = text.mock.calls.map((args) => args[0]).join("\n");
    expect(boardPacketSections.map((section) => section.id)).toEqual(["overview", "pilot-agreement", "resident-announcement", "insurance-certificate", "reserve-share"]);
    for (const section of boardPacketSections) expect(content).toContain(section.title);
    expect(content).toContain("Draft — pending legal review");
    expect(BOARD_PACKET_DRAFT_MARKER).toBe("Draft — pending legal review");
    expect(content).toContain("SAMPLE");
    expect(content).toContain("managers and management companies receive nothing");
  });

  it("marks every page as a draft pending legal review", async () => {
    const text = vi.spyOn(PDFDocument.prototype, "text");
    const pages = vi.spyOn(PDFDocument.prototype, "addPage");
    await renderBoardPacket();
    const markers = text.mock.calls.filter((args) => String(args[0]).toUpperCase().includes("DRAFT — PENDING LEGAL REVIEW") && String(args[0]).includes("BUNDLEEN"));
    expect(pages.mock.calls.length).toBeGreaterThan(1);
    expect(markers).toHaveLength(pages.mock.calls.length);
  });

  it("uses only black text so the packet prints cleanly in black and white", async () => {
    const fill = vi.spyOn(PDFDocument.prototype, "fillColor");
    const stroke = vi.spyOn(PDFDocument.prototype, "strokeColor");
    await renderBoardPacket();
    expect(fill).toHaveBeenCalled();
    for (const [color] of [...fill.mock.calls, ...stroke.mock.calls]) expect(String(color).toLowerCase()).toMatch(/^(#000000|#000|black)$/);
  });
});
