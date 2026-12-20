import { copyFileSync, cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const pdfjsRoot = join(process.cwd(), "node_modules", "pdfjs-dist");
const publicDir = join(process.cwd(), "public");

mkdirSync(publicDir, { recursive: true });

// Copy the pdf.js worker.
const workerCandidates = [
  join(pdfjsRoot, "legacy", "build", "pdf.worker.mjs"),
  join(pdfjsRoot, "build", "pdf.worker.mjs"),
];
const workerSrc = workerCandidates.find((candidate) => existsSync(candidate));
if (workerSrc) {
  copyFileSync(workerSrc, join(publicDir, "pdf.worker.min.mjs"));
  console.log("Copied pdf worker to public/pdf.worker.min.mjs");
} else {
  console.error("pdf.worker.mjs not found in pdfjs-dist. Skipping worker copy.");
}

// Copy decoder WASM files, CMaps, standard fonts and ICC profiles.
// Scanned PDFs use JBIG2 / JPEG 2000 images, which pdf.js decodes with these WASM files.
const assets = [
  ["wasm", "pdf-wasm"],
  ["cmaps", "pdf-cmaps"],
  ["standard_fonts", "pdf-standard_fonts"],
  ["iccs", "pdf-icc"],
];

for (const [from, to] of assets) {
  const src = join(pdfjsRoot, from);
  const dest = join(publicDir, to);
  if (!existsSync(src)) {
    console.error(`pdfjs-dist/${from} not found. Skipping copy to public/${to}.`);
    continue;
  }
  try {
    cpSync(src, dest, { recursive: true });
    console.log(`Copied pdfjs-dist/${from} to public/${to}`);
  } catch (error) {
    console.error(
      `Failed to copy pdfjs-dist/${from} to public/${to}:`,
      error instanceof Error ? error.message : String(error)
    );
  }
}
