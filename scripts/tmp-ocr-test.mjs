import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PDFParse } from "pdf-parse";
import { createWorker } from "tesseract.js";

const PDF_PATH = path.join(process.cwd(), "study materials", "Lagune 1 Kursbuch.pdf");
const PAGE = Number(process.argv[2] || 12);
const WORKER_PATH = path.join(process.cwd(), "node_modules", "pdf-parse", "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs");
PDFParse.setWorker(pathToFileURL(WORKER_PATH).href);

const data = await fsp.readFile(PDF_PATH);
const parser = new PDFParse({ data });
const shot = await parser.getScreenshot({ first: PAGE, last: PAGE, scale: 1.4, imageDataUrl: true, imageBuffer: false });
const pageImage = shot.pages?.[0];
await parser.destroy();
if (!pageImage?.dataUrl) throw new Error("no page image");
console.log("image chars:", pageImage.dataUrl.length);

const cachePath = path.join(os.tmpdir(), "tess-cache-test");
fs.mkdirSync(cachePath, { recursive: true });
const t0 = Date.now();
let lastStatus = "";
const worker = await createWorker(["deu", "eng"], 1, {
  cachePath,
  logger: (m) => {
    if (m.status !== lastStatus) {
      lastStatus = m.status;
      console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m.status} ${Math.round((m.progress || 0) * 100)}%`);
    }
  },
});
console.log(`worker ready in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
const { data: result } = await worker.recognize(pageImage.dataUrl);
await worker.terminate();
console.log(`ocr done in ${((Date.now() - t0) / 1000).toFixed(1)}s, confidence ${result.confidence}`);
console.log("---TEXT---");
console.log(result.text.slice(0, 1500));
