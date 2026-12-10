import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import { create, type Font } from "fontkit";

import {
  BOARD_PACKET_DRAFT_MARKER,
  boardPacketIntro,
  boardPacketSections,
  type BoardPacketBlock,
} from "@/content/marketing/board-packet";

// Same licensed repository fonts as the board minutes export. The PDF route is
// listed in next.config.mjs `outputFileTracingIncludes` so they are deployed.
const FONT_FILES = ["NotoSans-Regular.ttf", "NotoSansCJKsc-Regular.otf"] as const;
// Pure black only: the packet must stay legible on black-and-white printers.
const INK = "#000000";
const WIDTH = 516;
const LEFT = 48;
const PAGE_MARK = `BUNDLEEN BOARD PACKET  /  ${BOARD_PACKET_DRAFT_MARKER.toUpperCase()}`;

type EmbeddedFont = { name: string; bytes: Buffer; font: Font };
let fontPromise: Promise<EmbeddedFont[]> | undefined;
function loadFonts() {
  return fontPromise ??= Promise.all(FONT_FILES.map(async (file, i) => {
    const bytes = await readFile(path.join(process.cwd(), "src/assets/fonts/board-minutes", file));
    return { name: `packet-${i}`, bytes, font: create(bytes) as Font };
  })).catch(error => { fontPromise = undefined; throw error; });
}

/** Renders the public board packet. The content is static and contains no user data. */
export async function renderBoardPacket(): Promise<Uint8Array> {
  const fonts = await loadFonts();
  const doc = new PDFDocument({ size: "LETTER", margins: { top: 64, bottom: 58, left: LEFT, right: 48 },
    bufferPages: true, autoFirstPage: false, tagged: true, lang: "en-US", displayTitle: true,
    info: { Title: "Bundleen board packet (draft, pending legal review)", Author: "Bundleen", Creator: "Bundleen" } });
  for (const font of fonts) doc.registerFont(font.name, font.bytes);
  const chunks: Buffer[] = [];
  const output = new Promise<Uint8Array>((resolve, reject) => {
    doc.on("data", chunk => chunks.push(Buffer.from(chunk)));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  void output.catch(() => {});

  const runs = (text: string) => {
    const result: Array<{ text: string; font: string }> = [];
    for (const character of text) {
      const font = fonts.find(item => character === "\n" || item.font.hasGlyphForCodePoint(character.codePointAt(0)!));
      if (!font) throw new Error(`Board packet character U+${character.codePointAt(0)!.toString(16)} has no bundled glyph.`);
      const previous = result[result.length - 1];
      if (previous?.font === font.name) previous.text += character;
      else result.push({ text: character, font: font.name });
    }
    return result;
  };
  const write = (text: string, size = 10, options: { indent?: number; gap?: number } = {}) => {
    const parts = runs(text);
    doc.fillColor(INK).fontSize(size);
    parts.forEach((part, index) => doc.font(part.font).text(part.text, {
      width: WIDTH - (options.indent ?? 0), lineGap: 3, continued: index < parts.length - 1,
    }));
    doc.moveDown(options.gap ?? 0.5);
  };
  const block = (item: BoardPacketBlock) => {
    if (item.kind === "paragraph") return write(item.text);
    if (item.kind === "list") {
      if (item.heading) write(item.heading, 11, { gap: 0.2 });
      for (const entry of item.items) write(`•  ${entry}`, 10, { gap: 0.3 });
      return doc.moveDown(0.3);
    }
    if (item.kind === "fields") {
      for (const row of item.rows) write(`${row.label}: ${row.value}`, 10, { gap: 0.25 });
      return doc.moveDown(0.3);
    }
    const top = doc.y;
    doc.x = LEFT + 14;
    for (const line of item.lines) write(line, 10, { indent: 14, gap: 0.4 });
    // A plain black rule marks the copyable text without relying on colour.
    doc.save().strokeColor(INK).lineWidth(1).moveTo(LEFT + 4, top).lineTo(LEFT + 4, doc.y - 4).stroke().restore();
    doc.x = LEFT;
    doc.moveDown(0.3);
  };

  try {
    doc.addPage();
    write(boardPacketIntro.title, 22, { gap: 0.4 });
    write(boardPacketIntro.description, 11);
    write(`${BOARD_PACKET_DRAFT_MARKER}. ${boardPacketIntro.draftNotice}`, 10);
    write("Contents", 13, { gap: 0.2 });
    boardPacketSections.forEach((section, index) => write(`${index + 1}. ${section.title}`, 10, { gap: 0.2 }));

    for (const section of boardPacketSections) {
      // Each section starts on its own page so a board can file them separately.
      doc.addPage();
      write(section.title, 17, { gap: 0.2 });
      if (section.legalDraft) write(BOARD_PACKET_DRAFT_MARKER.toUpperCase(), 10, { gap: 0.2 });
      write(section.summary, 11);
      for (const item of section.blocks) block(item);
    }

    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      // Writing in the margins must not trigger pdfkit's automatic page break.
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.font(fonts[0].name).fontSize(8).fillColor(INK);
      doc.text(PAGE_MARK, LEFT, 30, { lineBreak: false });
      doc.text(`Page ${i + 1} of ${range.count}`, LEFT, 758, { lineBreak: false });
      doc.page.margins.bottom = bottom;
    }
    doc.end();
    return await output;
  } catch (error) {
    doc.destroy();
    throw error;
  }
}
