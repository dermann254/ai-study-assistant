import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

function loadUrlMap(): Map<string, string> {
  const map = new Map<string, string>();
  try {
    const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf8"));
    if (Array.isArray(mapping)) {
      for (const entry of mapping) {
        if (entry?.fileName && entry?.url) {
          map.set(String(entry.fileName), String(entry.url));
        }
      }
    }
  } catch {
    // mapping file not available; no external URLs to redirect to
  }
  return map;
}

const URL_MAP = loadUrlMap();

interface OpenCoursebookFile {
  url: string;
  fileName: string;
  title: string;
}

function resolveOpenCoursebook(id: string): OpenCoursebookFile | null {
  const key = id.startsWith("open_") ? id.slice(5) : id;
  const book = OPEN_COURSEBOOKS.find((item) => item.id === key);
  const url = book?.pdfUrl?.trim();
  if (!book || !url) return null;
  return { url, fileName: book.fileName || `${key}.pdf`, title: book.title || key };
}

function attachmentHeader(fileName: string): string {
  const clean = fileName.replace(/[\r\n"]/g, "_");
  const ascii = clean.replace(/[^\x20-\x7E]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(clean)}`;
}

interface ParsedRange {
  start: number;
  end: number | null;
}

function parseRangeHeader(header: string | null): ParsedRange | null {
  if (!header) return null;
  const match = /^bytes=(\d+)-(\d*)$/.exec(header.trim());
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : null;
  if (!Number.isFinite(start) || (end !== null && (!Number.isFinite(end) || end < start))) return null;
  return { start, end };
}

function upstreamFetch(url: string, options: { method?: string; range?: string | null } = {}): Promise<Response> {
  const headers = new Headers();
  headers.set("Accept", "application/pdf,*/*");
  if (options.range) headers.set("Range", options.range);
  return fetch(url, {
    method: options.method ?? "GET",
    headers,
    redirect: "follow",
    cache: "no-store",
  });
}

/**
 * Turn an upstream 200 response into a 206 slice when the source ignored our
 * Range header. Reads from the stream and stops at the last needed byte.
 */
async function sliceUpstream(
  upstream: Response,
  range: ParsedRange,
  extraHeaders: Record<string, string>,
): Promise<Response> {
  const totalHeader = upstream.headers.get("content-length");
  const total = totalHeader !== null && Number.isFinite(Number(totalHeader)) ? Number(totalHeader) : null;
  const last = range.end !== null ? (total !== null ? Math.min(range.end, total - 1) : range.end) : total !== null ? total - 1 : null;
  if (last === null) {
    await upstream.body?.cancel().catch(() => {});
    return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);
  }
  if (total !== null && range.start >= total) {
    await upstream.body?.cancel().catch(() => {});
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${total}`, "Accept-Ranges": "bytes" },
    });
  }
  const length = last - range.start + 1;
  const reader = upstream.body?.getReader();
  if (!reader) return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);

  const chunks: Uint8Array[] = [];
  let collected = 0;
  let received = 0;
  try {
    while (received <= last) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      const chunkStart = received;
      received += value.byteLength;
      if (received <= range.start) continue;
      const from = Math.max(0, range.start - chunkStart);
      const to = Math.min(value.byteLength, last + 1 - chunkStart);
      if (to > from) {
        chunks.push(value.subarray(from, to));
        collected += to - from;
      }
    }
    await reader.cancel().catch(() => {});
  } catch {
    return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);
  }
  if (collected < length) {
    return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);
  }
  const body = new Uint8Array(collected);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Response(body, {
    status: 206,
    headers: {
      ...extraHeaders,
      "Content-Type": "application/pdf",
      "Content-Length": String(collected),
      "Content-Range": `bytes ${range.start}-${last}/${total ?? "*"}`,
      "Accept-Ranges": "bytes",
    },
  });
}

async function proxyExternalPdf(
  url: string,
  request: Request,
  options: { headOnly?: boolean; downloadFileName?: string | null } = {},
): Promise<Response> {
  const headOnly = options.headOnly === true;
  const range = parseRangeHeader(request.headers.get("range"));
  const extraHeaders: Record<string, string> = {
    "Cache-Control": "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  };
  if (options.downloadFileName) {
    extraHeaders["Content-Disposition"] = attachmentHeader(options.downloadFileName);
  }

  let upstream: Response;
  try {
    upstream = await upstreamFetch(url, {
      method: headOnly ? "HEAD" : "GET",
      range: request.headers.get("range"),
    });
  } catch {
    return apiError(502, "pdf_upstream_failed", "Could not reach this book file. Try again.", true);
  }

  if (!headOnly && range && upstream.status === 200) {
    return await sliceUpstream(upstream, range, extraHeaders);
  }
  if (!upstream.ok && upstream.status !== 206 && upstream.status !== 416) {
    await upstream.body?.cancel().catch(() => {});
    return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);
  }

  const responseHeaders = new Headers(extraHeaders);
  responseHeaders.set("Content-Type", "application/pdf");
  const contentRange = upstream.headers.get("content-range");
  if (contentRange) responseHeaders.set("Content-Range", contentRange);
  responseHeaders.set("Accept-Ranges", "bytes");
  const lastModified = upstream.headers.get("last-modified");
  if (lastModified) responseHeaders.set("Last-Modified", lastModified);

  if (headOnly) {
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) responseHeaders.set("Content-Length", contentLength);
    return new Response(null, { status: upstream.status, headers: responseHeaders });
  }

  if (range || upstream.status === 206) {
    // Range responses are small. Buffer them so Content-Length survives and the
    // PDF viewer gets exact byte ranges.
    try {
      const body = new Uint8Array(await upstream.arrayBuffer());
      responseHeaders.set("Content-Length", String(body.byteLength));
      return new Response(body, { status: upstream.status === 206 || upstream.status === 416 ? upstream.status : 200, headers: responseHeaders });
    } catch {
      return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);
    }
  }

  // Full-file stream (used for browser downloads and direct links).
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

async function proxyDownloadFromCdn(url: string, fileName: string): Promise<Response> {
  let upstream: Response;
  try {
    upstream = await upstreamFetch(url);
  } catch {
    return apiError(502, "pdf_upstream_failed", "Could not reach this book file. Try again.", true);
  }
  if (!upstream.ok) {
    await upstream.body?.cancel().catch(() => {});
    return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);
  }
  const headers = new Headers();
  headers.set("Content-Type", "application/pdf");
  headers.set("Content-Disposition", attachmentHeader(fileName));
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  const contentLength = upstream.headers.get("content-length");
  if (contentLength) headers.set("Content-Length", contentLength);
  return new Response(upstream.body, { status: 200, headers });
}

async function serveLocalFile(
  filePath: string,
  fileName: string,
  rangeHeader: string | null,
  downloadFileName: string | null,
): Promise<Response> {
  if (!fs.existsSync(filePath)) {
    return apiError(404, "pdf_not_found", "PDF file not found on this server.");
  }
  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return apiError(404, "pdf_not_found", "PDF file not found on this server.");
  }

  const range = parseRangeHeader(rangeHeader);
  let start = 0;
  let end = stat.size - 1;
  let status = 200;
  if (range) {
    if (range.start >= stat.size) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${stat.size}`, "Accept-Ranges": "bytes" },
      });
    }
    start = range.start;
    end = range.end !== null ? Math.min(range.end, stat.size - 1) : stat.size - 1;
    status = 206;
  }

  let body: Buffer;
  try {
    body = fs.readFileSync(filePath).subarray(start, end + 1);
  } catch {
    return apiError(404, "pdf_not_found", "PDF file not found on this server.");
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/pdf",
    "Content-Disposition": downloadFileName ? attachmentHeader(downloadFileName) : `inline; filename="${fileName.replace(/"/g, "_")}"`,
    "Accept-Ranges": "bytes",
    "Content-Length": String(body.byteLength),
    "Cache-Control": "public, max-age=3600",
  };
  if (status === 206) {
    headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
  }
  return new Response(body as unknown as BodyInit, { status, headers });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError(400, "missing_id", "Provide a book id.");
    const download = searchParams.get("download") === "1" || searchParams.get("download") === "true";

    // Built-in books live on the R2 CDN. Redirect for viewing so pdf.js reads
    // ranges straight from the CDN. Downloads stream through so the browser
    // receives Content-Disposition: attachment.
    const fileUrl = URL_MAP.get(id);
    if (fileUrl) {
      if (download) {
        return await proxyDownloadFromCdn(fileUrl, id);
      }
      return NextResponse.redirect(fileUrl);
    }

    // Open coursebooks (ids like open_oer-11). Serve from R2 when the PDF has
    // been uploaded there, so pdf.js reads byte ranges straight from the CDN.
    // Fall back to streaming archive.org when no R2 copy exists yet.
    const openBook = resolveOpenCoursebook(id);
    if (openBook) {
      const r2Url = URL_MAP.get(openBook.fileName);
      if (r2Url) {
        if (download) {
          return await proxyDownloadFromCdn(r2Url, openBook.fileName);
        }
        return NextResponse.redirect(r2Url);
      }
      return await proxyExternalPdf(openBook.url, request, {
        downloadFileName: download ? openBook.fileName : null,
      });
    }

    // Fallback: local file (development only).
    return await serveLocalFile(id, id, request.headers.get("range"), download ? id : null);
  } catch {
    return apiError(500, "file_failed", "Could not open this PDF file. Try again.", true);
  }
}

export async function HEAD(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError(400, "missing_id", "Provide a book id.");

    const fileUrl = URL_MAP.get(id);
    if (fileUrl) {
      try {
        const upstream = await upstreamFetch(fileUrl, { method: "HEAD" });
        const headers = new Headers({
          "Content-Type": "application/pdf",
          "Accept-Ranges": "bytes",
          "Cache-Control": "public, max-age=3600",
        });
        const contentLength = upstream.headers.get("content-length");
        if (contentLength) headers.set("Content-Length", contentLength);
        await upstream.body?.cancel().catch(() => {});
        return new Response(null, { status: upstream.ok ? 200 : upstream.status, headers });
      } catch {
        return NextResponse.redirect(fileUrl);
      }
    }

    const openBook = resolveOpenCoursebook(id);
    if (openBook) {
      const r2Url = URL_MAP.get(openBook.fileName);
      if (r2Url) {
        try {
          const upstream = await upstreamFetch(r2Url, { method: "HEAD" });
          const headers = new Headers({
            "Content-Type": "application/pdf",
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=3600",
          });
          const contentLength = upstream.headers.get("content-length");
          if (contentLength) headers.set("Content-Length", contentLength);
          await upstream.body?.cancel().catch(() => {});
          return new Response(null, { status: upstream.ok ? 200 : upstream.status, headers });
        } catch {
          return NextResponse.redirect(r2Url);
        }
      }
      return await proxyExternalPdf(openBook.url, request, { headOnly: true });
    }

    const filePath = path.join(process.cwd(), "study materials", id);
    if (!fs.existsSync(filePath)) {
      return apiError(404, "pdf_not_found", "PDF file not found on this server.");
    }
    const stat = fs.statSync(filePath);
    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Accept-Ranges": "bytes",
        "Content-Length": stat.size.toString(),
      },
    });
  } catch {
    return apiError(500, "file_failed", "Could not open this PDF file. Try again.", true);
  }
}
