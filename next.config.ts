import type { NextConfig } from "next";

const PDF_RUNTIME_FILES = [
  "./node_modules/pdf-parse/**/*",
  "./node_modules/@napi-rs/canvas/**/*",
  "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      {
        source: "/tools/salary",
        destination: "/tools/net-salary",
        permanent: true,
      },
    ];
  },
  agentRules: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  // Allow the embedded preview browser to load dev resources over both loopback hosts.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["@grpc/grpc-js", "@grpc/proto-loader", "pdf-parse", "@napi-rs/canvas", "tesseract.js", "tesseract.js-core"],
  outputFileTracingIncludes: {
    "/api/stt": ["./lib/proto/**/*"],
    "/api/materials/guide": ["./node_modules/tesseract.js/**/*", "./node_modules/tesseract.js-core/**/*", ...PDF_RUNTIME_FILES],
    "/api/materials/audio": ["./data/audio-manifest.json", ...PDF_RUNTIME_FILES],
    "/api/materials/page-image": PDF_RUNTIME_FILES,
    "/api/ocr": ["./node_modules/tesseract.js/**/*", "./node_modules/tesseract.js-core/**/*", ...PDF_RUNTIME_FILES],
  },
};

export default nextConfig;
