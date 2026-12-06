import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't generate AGENTS.md; agent instructions live in claude/.
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Recipe photos are stored in Vercel Blob.
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  // Also covers responses without HTML (API, images): never index anything.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
