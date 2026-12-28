import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";
import { Readable } from "node:stream";
import { PDFParse } from "pdf-parse";
import { getSource } from "@/lib/library";
import { getMaterialSource } from "@/lib/materials-store";
import { ocrPageImage } from "@/lib/ocr";
import { findPdfFileInDir, normalizePdfName } from "@/lib/pdf-utils";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";
import type { LibrarySource, MaterialAudioTrack } from "@/lib/types";

export const MATERIALS_DIR = path.join(process.cwd(), "study materials");
const WORKER_PATH = path.join(process.cwd(), "node_modules", "pdf-parse", "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs");

const MAX_CACHED_PARSERS = 2;
const TEXT_TIMEOUT_MS = 35_000;
const SCREENSHOT_TIMEOUT_MS = 45_000;
const OCR_TIMEOUT_MS = 90_000;

const AUDIO_CONTENT_TYPES: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wma": "audio/x-ms-wma",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
};
const PLAYABLE_AUDIO_EXTENSIONS = new Set([".mp3", ".m4a", ".ogg", ".wav", ".aac"]);

/** Open coursebooks (ids like open_oer-11) are not in data/library.json. */
export function resolveOpenSource(sourceId: string): LibrarySource | null {
  if (!sourceId.startsWith("open_")) return null;
  const book = OPEN_COURSEBOOKS.find((item) => `open_${item.id}` === sourceId);
  if (!book) return null;
  return {
    id: sourceId,
    title: book.title,
    level: book.cefrLevel,
    kind: "coursebook",
    status: "ready",
    pageCount: 0,
    topicCount: 0,
    topics: [],
    targetLanguage: book.language,
  };
}

function parseAudioFilename(filename: string): { track: number; cd: number | null } {
  const clean = filename.replace(/\.[^/.]+$/, "");
  // Extract leading digits as track number
  const trackMatch = clean.match(/^(\d+)/);
  const track = trackMatch ? Math.max(1, Math.trunc(Number(trackMatch[1]))) : 1;
  // Look for CD markers: CD1, CD-1, CD 1 after track number or in parenthesis
  const cdMatch = clean.match(/(?:CD[\s-]?)?(\d+)/i);
  const cd = cdMatch ? Math.max(1, Math.trunc(Number(cdMatch[1]))) : null;
  return { track, cd };
}

let workerConfigured = false;

function ensureWorker(): void {
  if (workerConfigured) return;
  workerConfigured = true;
  try {
    PDFParse.setWorker(pathToFileURL(WORKER_PATH).href);
  } catch {
    // PDFParse can still use the bundled worker in most environments.
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  }) as Promise<T>;
}

interface CachedParser {
  parser: PDFParse;
  totalPages: number;
  lastUsed: number;
}

const parserCache = new Map<string, CachedParser>();
const parserLoading = new Map<string, Promise<CachedParser>>();

export interface PageTextResult {
  sourceId: string;
  page: number;
  totalPages: number;
  text: string;
  textSource: "native" | "ocr" | "none";
  needsOcr: boolean;
  warning?: string;
  ocrUnavailable?: boolean;
}

const pageTextCache = new Map<string, PageTextResult>();
const audioCache = new Map<string, MaterialAudioTrack[]>();

export function resolveMaterialPath(source: LibrarySource): string | null {
  try {
    if (source.filePath && fs.existsSync(source.filePath) && fs.statSync(source.filePath).isFile()) {
      return source.filePath;
    }
    const candidateFile = source.file;
    if (candidateFile && !candidateFile.includes("/") && !candidateFile.includes("\\")) {
      const candidate = path.join(MATERIALS_DIR, candidateFile);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
    const entries = fs.readdirSync(MATERIALS_DIR);
    const pdfs = entries.filter((name) => name.toLowerCase().endsWith(".pdf"));
    const wanted = normalizePdfName(candidateFile ?? source.title);
    for (const name of pdfs) {
      if (normalizePdfName(name) === wanted) return path.join(MATERIALS_DIR, name);
    }
    const matched = findPdfFileInDir(entries, candidateFile ?? source.title);
    return matched ? path.join(MATERIALS_DIR, matched) : null;
  } catch {
    return null;
  }
}

async function destroyParser(sourceId: string): Promise<void> {
  const cached = parserCache.get(sourceId);
  parserCache.delete(sourceId);
  if (cached) {
    await cached.parser.destroy().catch(() => undefined);
  }
}

async function loadParser(source: LibrarySource): Promise<CachedParser> {
  const existing = parserCache.get(source.id);
  if (existing) {
    existing.lastUsed = Date.now();
    return existing;
  }
  const loading = parserLoading.get(source.id);
  if (loading) return loading;

  const promise = (async () => {
    ensureWorker();
    const filePath = resolveMaterialPath(source);
    // Local PDFs are intentionally excluded from production deployments.
    // Reuse the trusted catalog CDN URL so extraction/OCR works on Vercel too.
    const remoteUrl = getMaterialSource(source.id)?.filePath;
    if (!filePath && (!remoteUrl || !remoteUrl.startsWith("https://"))) {
      throw new Error("The PDF file for this book was not found.");
    }
    const parser = filePath
      ? new PDFParse({ data: await fsp.readFile(/*turbopackIgnore: true*/ filePath) })
      : new PDFParse({ url: remoteUrl! });
    let totalPages = source.pageCount || 0;
    if (!totalPages) {
      try {
        const info = await withTimeout(parser.getInfo(), 15_000, "PDF page count timed out.");
        totalPages = info.total ?? 0;
      } catch {
        totalPages = 1;
      }
    }
    while (parserCache.size >= MAX_CACHED_PARSERS) {
      const oldest = Array.from(parserCache.entries()).sort((a, b) => a[1].lastUsed - b[1].lastUsed)[0];
      if (!oldest) break;
      await destroyParser(oldest[0]);
    }
    const cached: CachedParser = { parser, totalPages: Math.max(1, totalPages), lastUsed: Date.now() };
    parserCache.set(source.id, cached);
    return cached;
  })();

  parserLoading.set(source.id, promise);
  try {
    return await promise;
  } finally {
    parserLoading.delete(source.id);
  }
}

export function cleanPageText(raw: string): string {
  return raw
    .replace(/\r/g, "")
    .replace(/\u00a0/g, " ")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => {
      if (!line) return false;
      if (/The German Bookstore/i.test(line)) return false;
      // Drop Arabic-only watermark lines from scanned Lagune PDFs.
      if (/^[\u0600-\u06ff\s|]+$/.test(line)) return false;
      return true;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function hasUsablePageText(text: string): boolean {
  const words = text.split(/\s+/).filter((word) => /[A-Za-zÄÖÜäöüß]{2,}/.test(word));
  const letters = (text.match(/[A-Za-zÄÖÜäöüß]/g) ?? []).length;
  return words.length >= 12 && letters >= 50;
}

export async function renderMaterialPageImage(sourceId: string, page: number): Promise<{ buffer: Buffer; contentType: string } | null> {
  const source = getSource(sourceId);
  if (!source) return null;
  const cached = await loadParser(source);
  const safePage = clampPage(page, cached.totalPages);
  const safeId = String(sourceId).replace(/[^a-zA-Z0-9_-]/g, "_");
  const cacheDir = path.join(os.tmpdir(), "say-it-again", "pdf-pages", safeId);
  const cacheFile = path.join(cacheDir, `page-${safePage}.png`);
  if (fs.existsSync(cacheFile)) {
    return { buffer: await fsp.readFile(cacheFile), contentType: "image/png" };
  }
  const shot = await withTimeout(
    cached.parser.getScreenshot({ first: safePage, last: safePage, scale: 1.75, imageDataUrl: false, imageBuffer: true }),
    SCREENSHOT_TIMEOUT_MS,
    "Rendering this page took too long.",
  );
  const pageImage = shot.pages?.[0];
  if (!pageImage?.data) return null;
  const buffer = Buffer.from(pageImage.data);
  // Cache writes are optional, including on read-only serverless filesystems.
  try {
    await fsp.mkdir(cacheDir, { recursive: true });
    await fsp.writeFile(cacheFile, buffer);
  } catch { /* best-effort cache */ }
  return { buffer, contentType: "image/png" };
}

export function clampPage(page: number, totalPages: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(1, Math.trunc(page)), Math.max(1, totalPages));
}

/**
 * Extract one page's text. Native embedded text is always tried first.
 * Only when a page has no usable text layer and allowOcr is true do we render
 * that single page and send it to Vision OCR. Never throws.
 */
export async function getPageText(
  sourceId: string,
  requestedPage: number,
  options: { allowOcr?: boolean } = {},
): Promise<PageTextResult | null> {
  const source = getSource(sourceId);
  if (!source) return null;

  const totalPages = Math.max(1, source.pageCount || 1);
  const page = clampPage(requestedPage, totalPages);
  const cacheKey = `${sourceId}:${page}`;
  const cached = pageTextCache.get(cacheKey);
  if (cached && (cached.textSource !== "none" || !options.allowOcr)) return cached;

  let nativeText = "";
  let nativeError: string | undefined;
  try {
    const cachedParser = await loadParser(source);
    const textResult = await withTimeout(
      cachedParser.parser.getText({ partial: [page], pageJoiner: "" }),
      TEXT_TIMEOUT_MS,
      "Reading the page text took too long.",
    );
    const pageResult = textResult.pages?.find((item) => item.num === page) ?? textResult.pages?.[0];
    nativeText = cleanPageText(pageResult?.text ?? "");
  } catch (error) {
    nativeError = error instanceof Error ? error.message : "Could not read embedded page text.";
    await destroyParser(sourceId);
  }

  if (hasUsablePageText(nativeText)) {
    const result: PageTextResult = {
      sourceId,
      page,
      totalPages,
      text: nativeText,
      textSource: "native",
      needsOcr: false,
    };
    pageTextCache.set(cacheKey, result);
    return result;
  }

  if (!options.allowOcr) {
    return {
      sourceId,
      page,
      totalPages,
      text: nativeText,
      textSource: nativeText ? "native" : "none",
      needsOcr: true,
      warning: nativeError ?? "This page has no embedded text layer.",
    };
  }

  try {
    const cachedParser = await loadParser(source);
    const shot = await withTimeout(
      cachedParser.parser.getScreenshot({
        first: page,
        last: page,
        scale: 1.4,
        imageDataUrl: true,
        imageBuffer: false,
      }),
      SCREENSHOT_TIMEOUT_MS,
      "Rendering this scanned page took too long.",
    );
    const pageImage = shot.pages?.[0];
    if (!pageImage?.dataUrl) {
      return {
        sourceId,
        page,
        totalPages,
        text: nativeText,
        textSource: "none",
        needsOcr: true,
        warning: "This page could not be rendered for OCR.",
      };
    }
    const level = source.level && source.level !== "ALL" ? source.level : "B1";
    const ocr = await withTimeout(ocrPageImage(pageImage.dataUrl, source.targetLanguage || "German"), OCR_TIMEOUT_MS, "AI OCR took too long on this page.");
    const ocrText = cleanPageText(ocr.text || ocr.topics.map((topic) => topic.text).join("\n\n"));
    if (!ocrText.trim()) {
      return {
        sourceId,
        page,
        totalPages,
        text: nativeText,
        textSource: "none",
        needsOcr: true,
        warning: "AI OCR did not find readable text on this page.",
      };
    }
    const result: PageTextResult = {
      sourceId,
      page,
      totalPages,
      text: ocrText,
      textSource: "ocr",
      needsOcr: false,
    };
    pageTextCache.set(cacheKey, result);
    return result;
  } catch (error) {
    await destroyParser(sourceId);
    const message = error instanceof Error ? error.message : "AI OCR could not read this page.";
    return {
      sourceId,
      page,
      totalPages,
      text: nativeText,
      textSource: nativeText ? "native" : "none",
      needsOcr: true,
      warning: `${message} You can retry this page.`,
    };
  }
}

// ---------------------------------------------------------------------------
// Byte-range streaming helpers

export interface PdfFileInfo {
  source: LibrarySource;
  filePath: string;
  fileName: string;
  size: number;
}

export function getPdfFileInfo(sourceId: string): PdfFileInfo | null {
  const source = getSource(sourceId);
  if (!source) return null;
  const filePath = resolveMaterialPath(source);
  if (!filePath) return null;
  try {
    const stat = fs.statSync(/*turbopackIgnore: true*/ filePath);
    if (!stat.isFile()) return null;
    return { source, filePath, fileName: path.basename(filePath), size: stat.size };
  } catch {
    return null;
  }
}

export interface ByteRange {
  start: number;
  end: number;
  partial: boolean;
}

export function parseByteRange(rangeHeader: string | null, size: number): ByteRange | "invalid" {
  if (size <= 0) return "invalid";
  if (!rangeHeader) return { start: 0, end: size - 1, partial: false };
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return "invalid";
  const [, startRaw, endRaw] = match;
  if (!startRaw && !endRaw) return "invalid";
  if (!startRaw) {
    const suffix = Number(endRaw);
    if (!Number.isFinite(suffix) || suffix <= 0) return "invalid";
    const start = Math.max(0, size - suffix);
    return { start, end: size - 1, partial: true };
  }
  const start = Number(startRaw);
  if (!Number.isFinite(start) || start < 0 || start >= size) return "invalid";
  const end = endRaw ? Math.min(Number(endRaw), size - 1) : size - 1;
  if (!Number.isFinite(end) || end < start) return "invalid";
  return { start, end, partial: true };
}

export function buildRangeResponse(
  filePath: string,
  size: number,
  range: ByteRange,
  headers: { contentType: string; fileName: string },
): Response {
  const length = range.end - range.start + 1;
  const responseHeaders = new Headers({
    "Content-Type": headers.contentType,
    "Content-Disposition": `inline; filename="${headers.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"`,
    "Accept-Ranges": "bytes",
    "Content-Length": String(length),
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  if (range.partial) {
    responseHeaders.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  }
  const stream = fs.createReadStream(filePath, { start: range.start, end: range.end });
  const webStream = Readable.toWeb(stream) as unknown as BodyInit;
  return new Response(webStream, { status: range.partial ? 206 : 200, headers: responseHeaders });
}

// ---------------------------------------------------------------------------
// Companion audio tracks

function collectAudioFiles(dir: string, base = dir): string[] {
  const result: string[] = [];
  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return result;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...collectAudioFiles(fullPath, base));
    } else if (entry.isFile() && AUDIO_CONTENT_TYPES[path.extname(entry.name).toLowerCase()]) {
      result.push(fullPath);
    }
  }
  return result;
}

function resolveAudioFolder(source: LibrarySource): string | null {
  if (source.audioFolderPath && fs.existsSync(source.audioFolderPath)) return source.audioFolderPath;
  const folderName = source.audio?.folder;
  if (!folderName || folderName.includes("/") || folderName.includes("\\")) return null;
  const folderPath = path.join(MATERIALS_DIR, folderName);
  return fs.existsSync(folderPath) && fs.statSync(folderPath).isDirectory() ? folderPath : null;
}

import audioManifest from "@/lib/audio-manifest";
const audioManifestCache: Record<string, { folder: string; tracks: MaterialAudioTrack[] }> = audioManifest as any;

export function listAudioTracks(sourceId: string): { folder: string; tracks: MaterialAudioTrack[] } | null {
  const source = getSource(sourceId) ?? resolveOpenSource(sourceId);
  if (!source) return null;
  if (!source.audio) return { folder: "", tracks: [] };
  const cached = audioCache.get(sourceId);
  if (cached) return { folder: source.audio.folder, tracks: cached };
  const folderPath = resolveAudioFolder(source);
  if (!folderPath) {
    const entry = audioManifestCache[sourceId];
    if (entry) {
      audioCache.set(sourceId, entry.tracks);
      return { folder: entry.folder || source.audio.folder, tracks: entry.tracks };
    }
    return { folder: source.audio.folder, tracks: [] };
  }
  const files = collectAudioFiles(folderPath).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
  );
  const tracks: MaterialAudioTrack[] = files.map((filePath, index) => {
    const ext = path.extname(filePath).toLowerCase();
    const relative = path.relative(folderPath, filePath);
    const parent = path.dirname(relative);
    const name = path.basename(filePath, path.extname(filePath));
    const { track, cd } = parseAudioFilename(name);
    return {
      index,
      name,
      group: parent === "." ? source.audio!.folder : parent,
      ext,
      playable: PLAYABLE_AUDIO_EXTENSIONS.has(ext),
      track,
      cd,
      url: `/api/materials/audio?id=${encodeURIComponent(sourceId)}&track=${index}`,
    };
  });
  audioCache.set(sourceId, tracks);
  return { folder: source.audio.folder, tracks };
}

export interface AudioTrackFile {
  filePath: string;
  name: string;
  contentType: string;
  size: number;
}

export function getAudioTrackFile(
  sourceId: string,
  trackIndex: number,
): AudioTrackFile | null {
  const source = getSource(sourceId) ?? resolveOpenSource(sourceId);
  if (!source || !source.audio) return null;
  const folderPath = resolveAudioFolder(source);
  if (!folderPath) return null;
  try {
    const listing = listAudioTracks(sourceId);
    const track = listing?.tracks[trackIndex];
    if (!track) return null;
    const files = collectAudioFiles(folderPath).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
    );
    const filePath = files[trackIndex];
    if (!filePath) return null;
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return null;
    let ext = path.extname(filePath).toLowerCase();
    let contentType = AUDIO_CONTENT_TYPES[ext] ?? "application/octet-stream";
    // Browsers cannot play .WMA natively: try to map to .MP3 if available
    let finalFilePath = filePath;
    if (ext === ".wma") {
      const mp3Path = filePath.replace(/\.wma$/i, ".mp3");
      if (fs.existsSync(mp3Path)) {
        finalFilePath = mp3Path;
        ext = ".mp3";
        contentType = "audio/mpeg";
      }
    }
    return {
      filePath: finalFilePath,
      name: path.basename(filePath),
      contentType,
      size: fs.statSync(finalFilePath).size,
    };
  } catch {
    return null;
  }
}
