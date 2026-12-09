/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [{ source: "/test", destination: "/hoa-tour.html" }];
  },
  async headers() {
    return ["/test", "/hoa-tour.html", "/c/:path*", "/bid/:path*", "/vendor-unsubscribe/:path*", "/sign-in/:path*", "/get-started/:path*"].map(source => ({
      source,
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }));
  },
  outputFileTracingIncludes: {
    "/api/board/requests/*/rounds/*/minutes": ["./src/assets/fonts/board-minutes/**/*"],
    "/api/hoa/communities/*/revenue-share/statements/*": ["./src/assets/fonts/board-minutes/**/*"],
    "/api/admin/communities/*/revenue-share/statements/*": ["./src/assets/fonts/board-minutes/**/*"],
    "/hoa/pilot/board-packet.pdf": ["./src/assets/fonts/board-minutes/**/*"],
  },
};

export default nextConfig;
