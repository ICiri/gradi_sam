import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone output so the production Docker image ships only the compiled
  // server and its pruned node_modules (see Dockerfile).
  output: "standalone",
};

export default nextConfig;
