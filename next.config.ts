import type { NextConfig } from "next";

const isStandaloneBuild =
  process.env.BUILD_STANDALONE === "true" ||
  process.env.BUILD_STANDALONE === "1";

const nextConfig: NextConfig = {
  /* Enable self-contained .next/standalone output for VPS deployments while keeping Vercel native builds untouched */
  output: isStandaloneBuild ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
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
