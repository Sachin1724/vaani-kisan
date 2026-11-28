import type { NextConfig } from "next";

// The parent folder has its own lockfile; pin the root so Next doesn't trace from there.
const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  turbopack: { root: __dirname },
};

export default nextConfig;
