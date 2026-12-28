import type { NextConfig } from "next";

const PDF_RUNTIME_FILES = [
  "./node_modules/pdf-parse/**/*",
  "./node_modules/@napi-rs/canvas/**/*",
  "./node_modules/@napi-rs/canvas-linux-x64-gnu/**/*",
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  async redirects() {
    return [
      {
        source: "/tools/salary",
        destination: "/tools/net-salary",
        permanent: true,
      },
      {
        source: "/hoeren",
        destination: "/listening",
        permanent: true,
      },
      {
        source: "/hören",
        destination: "/listening",
        permanent: true,
      },
      {
        source: "/lesen",
        destination: "/reading",
        permanent: true,
      },
      {
        source: "/schreiben",
        destination: "/writing",
        permanent: true,
      },
      {
        source: "/sprechen",
        destination: "/speaking",
        permanent: true,
      },
    ];
  },
  agentRules: false,
  // Allow the embedded preview browser to load dev resources over both loopback hosts.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["pdf-parse", "@napi-rs/canvas", "tesseract.js", "tesseract.js-core"],
  outputFileTracingIncludes: {
    "/api/materials/guide": ["./node_modules/tesseract.js/**/*", "./node_modules/tesseract.js-core/**/*", ...PDF_RUNTIME_FILES],
    "/api/materials/audio": ["./data/audio-manifest.json", ...PDF_RUNTIME_FILES],
    "/api/materials/page-image": PDF_RUNTIME_FILES,
    "/api/ocr": ["./node_modules/tesseract.js/**/*", "./node_modules/tesseract.js-core/**/*", ...PDF_RUNTIME_FILES],
  },
};

export default nextConfig;
