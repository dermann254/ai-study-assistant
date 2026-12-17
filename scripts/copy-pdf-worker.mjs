import { readFileSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const src = join(process.cwd(), "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs");
const destDir = join(process.cwd(), "public");
const dest = join(destDir, "pdf.worker.min.mjs");

try {
  if (!existsSync(src)) {
    // Fallback: look for the worker in other common locations.
    const alt = join(process.cwd(), "node_modules", "pdfjs-dist", "build", "pdf.worker.mjs");
    if (existsSync(alt)) {
      copyFileSync(alt, dest);
      console.log("Copied pdf worker to public/pdf.worker.min.mjs");
      process.exit(0);
    }
    console.error("pdf.worker.mjs not found in pdfjs-dist. Skipping worker copy.");
    process.exit(0);
  }
  mkdirSync(destDir, { recursive: true });
  copyFileSync(src, dest);
  console.log("Copied pdf worker to public/pdf.worker.min.mjs");
} catch (error) {
  console.error("Failed to copy pdf worker:", error instanceof Error ? error.message : String(error));
  process.exit(0); // Non-fatal; the app can still run without the worker.
}
