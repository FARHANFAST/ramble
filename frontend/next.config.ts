import type { NextConfig } from "next";
import path from "path";

const isDevelopment = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  // Use a separate dev output directory on Windows to avoid .next trace file locks.
  distDir: isDevelopment ? ".next-dev" : ".next",
};

export default nextConfig;
