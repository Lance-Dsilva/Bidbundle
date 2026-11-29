import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const dynamic = "force-static";

/** One generic card: neither tokens nor community/request data enter the image. */
export function GET() {
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: "#f0fdfa", color: "#134e4a", padding: "64px 76px", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", fontSize: 36, fontWeight: 700, color: "#0f766e" }}>Bundleen</div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 64, fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>
        <span>Better services.</span><span>Together.</span>
      </div>
      <div style={{ display: "flex", marginTop: 30, fontSize: 29, maxWidth: 920 }}>Explore shared services with your neighbors.</div>
      <div style={{ display: "flex", marginTop: "auto", fontSize: 23, color: "#475569" }}>Community services · bundleen.com</div>
    </div>,
    { width: 1200, height: 630, headers: { "X-Robots-Tag": "noindex", "Cache-Control": "public, max-age=86400" } },
  );
}
