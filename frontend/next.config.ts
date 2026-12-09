import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Never cache the HTML shells: Cloudflare Tunnel & browsers must pick up every new build immediately.
  async headers() {
    const fresh = [{ key: "Cache-Control", value: "no-store, must-revalidate" }];
    return ["/", "/app", "/studio"].map((source) => ({ source, headers: fresh }));
  },
  async rewrites() {
    const target = (process.env.BFF_INTERNAL_URL || "http://127.0.0.1:3001").replace(/\/$/, "");
    return [{ source: "/bff/:path*", destination: `${target}/bff/:path*` }];
  },
};

export default nextConfig;
