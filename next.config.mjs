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

// File tracing cannot see pdfkit's runtime font requires, so list them here.
const pdfFiles = ["./src/assets/fonts/board-minutes/**/*", "./node_modules/pdfkit/js/standard-fonts/**/*.cjs"];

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
    const privateRoutes = ["/test", "/hoa-tour.html", "/c/:path*", "/bid/:path*", "/vendor-unsubscribe/:path*", "/email-unsubscribe/:path*", "/sign-in/:path*", "/get-started/:path*"].map(source => ({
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
  // The board packet moved. Links already sent to boards must keep working.
  async redirects() {
    return [
      { source: "/hoa/pilot", destination: "/hoa/board-packet", permanent: true },
      { source: "/hoa/pilot/board-packet.pdf", destination: "/hoa/board-packet/board-packet.pdf", permanent: true },
    ];
  },
  // pdfkit requires its built-in fonts at runtime. Bundled, it looks for them at
  // the build machine's path, so load it from node_modules (and trace the fonts).
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/board/requests/*/rounds/*/minutes": pdfFiles,
    "/api/hoa/communities/*/revenue-share/statements/*": pdfFiles,
    "/api/admin/communities/*/revenue-share/statements/*": pdfFiles,
    "/hoa/board-packet/board-packet.pdf": pdfFiles,
  },
};

export default nextConfig;
