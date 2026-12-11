import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app runs entirely in the browser, so it ships as static files.
  // Cache Components and Partial Prefetching are not supported with static exports.
  output: "export",
};

export default nextConfig;
