import { BOARD_PACKET_PDF_FILENAME } from "@/content/marketing/board-packet";
import { renderBoardPacket } from "@/lib/server/board-packet-pdf";

// pdfkit and the bundled fonts need Node. The packet is public and has no user
// data; the route is listed in next.config.mjs so Vercel deploys the fonts.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let packet: Promise<Uint8Array> | undefined;

export async function GET() {
  // The content is static, so render once per server instance; retry after a failure.
  const bytes = await (packet ??= renderBoardPacket().catch(error => { packet = undefined; throw error; }));
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${BOARD_PACKET_PDF_FILENAME}"`,
      "Content-Security-Policy": "sandbox",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
