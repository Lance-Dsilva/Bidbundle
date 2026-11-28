/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [{ source: "/c/:path*", headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Cache-Control", value: "private, no-store" },
    ] }];
  },
  outputFileTracingIncludes: {
    "/api/hoa/communities/*/revenue-share/statements/*": ["./src/assets/fonts/board-minutes/**/*"],
    "/api/admin/communities/*/revenue-share/statements/*": ["./src/assets/fonts/board-minutes/**/*"],
  },
};

export default nextConfig;
