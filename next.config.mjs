import { readdirSync } from "node:fs";

// The exported walkthrough uses root-relative URLs. Only map files in its
// directory, so unrelated app paths and APIs stay on their existing routes.
const homeRoutes = readdirSync(new URL("./public/bundleen-home/", import.meta.url), { recursive: true })
  .filter(name => /\.(html|js|css|woff2|svg|webp)$/.test(name))
  .map(name => {
    const file = name.replaceAll("\\", "/");
    return {
      source: file === "index.html" ? "/" : "/" + file,
      destination: "/bundleen-home/" + file,
      // Other app pages retain the existing Next.js icon.
      ...(file === "icon.svg" && {
        has: [{ type: "header", key: "referer", value: "https?://[^/]+/(?:overview[.]html|privacy[.]html|terms[.]html)?(?:[?].*)?" }],
      }),
    };
  });

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return {
      beforeFiles: homeRoutes,
      afterFiles: [{ source: "/test", destination: "/hoa-tour.html" }],
      fallback: [],
    };
  },
  async headers() {
    const privateRoutes = ["/test", "/hoa-tour.html", "/c/:path*", "/bid/:path*", "/vendor-unsubscribe/:path*", "/sign-in/:path*", "/get-started/:path*"].map(source => ({
      source,
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }));
    // The exported pages may only call this site's own API (homepage inquiries).
    // Forms are sent by script, so native form submissions stay blocked.
    const homepageForms = ["/", "/overview.html", "/bundleen-home/index.html", "/bundleen-home/overview.html"].map(source => ({
      source,
      headers: [{ key: "Content-Security-Policy", value: "connect-src 'self'; form-action 'none'" }],
    }));
    return [...privateRoutes, ...homepageForms];
  },
  outputFileTracingIncludes: {
    "/api/board/requests/*/rounds/*/minutes": ["./src/assets/fonts/board-minutes/**/*"],
    "/api/hoa/communities/*/revenue-share/statements/*": ["./src/assets/fonts/board-minutes/**/*"],
    "/api/admin/communities/*/revenue-share/statements/*": ["./src/assets/fonts/board-minutes/**/*"],
    "/hoa/pilot/board-packet.pdf": ["./src/assets/fonts/board-minutes/**/*"],
  },
};

export default nextConfig;
