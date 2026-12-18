import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  agentRules: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  // Allow the embedded preview browser to load dev resources over both loopback hosts.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["@grpc/grpc-js", "@grpc/proto-loader"],
  outputFileTracingIncludes: {
    "/api/stt": ["./lib/proto/**/*"],
  },
};

export default nextConfig;
