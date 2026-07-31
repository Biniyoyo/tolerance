import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The YouCam API key is server-only and must never be inlined into client JS.
  serverExternalPackages: [],
};

export default nextConfig;
