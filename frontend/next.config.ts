import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    const target = (process.env.BFF_INTERNAL_URL || "http://127.0.0.1:3001").replace(/\/$/, "");
    return [{ source: "/bff/:path*", destination: `${target}/bff/:path*` }];
  },
};

export default nextConfig;
