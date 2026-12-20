import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";

export const runtime = "nodejs";
export const maxDuration = 60;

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

function resolveOpenCoursebookUrl(id: string): string | null {
  const key = id.startsWith("open_") ? id.slice(5) : id;
  const book = OPEN_COURSEBOOKS.find((item) => item.id === key);
  return book?.pdfUrl?.trim() || null;
}

async function proxyOpenCoursebook(url: string, request: Request, headOnly: boolean): Promise<Response> {
  const upstreamHeaders = new Headers();
  const range = request.headers.get("range");
  if (range) upstreamHeaders.set("Range", range);
  upstreamHeaders.set("Accept", "application/pdf,*/*");

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: headOnly ? "HEAD" : "GET",
      headers: upstreamHeaders,
      redirect: "follow",
      cache: "no-store",
    });
  } catch {
    return apiError(502, "pdf_upstream_failed", "Could not reach this book file. Try again.", true);
  }

  if (!upstream.ok && upstream.status !== 206 && upstream.status !== 416) {
    return apiError(502, "pdf_upstream_failed", "Could not load this book file right now.", true);
  }

  const responseHeaders = new Headers();
  responseHeaders.set("Content-Type", upstream.headers.get("content-type") || "application/pdf");
  for (const name of ["content-range", "accept-ranges", "last-modified", "etag"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  let contentLength = upstream.headers.get("content-length");
  if (!contentLength) {
    const contentRange = upstream.headers.get("content-range");
    const match = contentRange ? /bytes (\d+)-(\d+)\//.exec(contentRange) : null;
    if (match) contentLength = String(Number(match[2]) - Number(match[1]) + 1);
  }
  if (contentLength) responseHeaders.set("Content-Length", contentLength);
  responseHeaders.set("Cache-Control", "public, max-age=3600");
  responseHeaders.set("X-Content-Type-Options", "nosniff");

  return new Response(headOnly ? null : upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

async function serveFile(filePath: string, fileName: string, range: string | null) {
  let stat: fs.Stats | null = null;
  try {
    if (!fs.existsSync(filePath)) {
      return apiError(404, "pdf_not_found", "PDF file not found on this server.");
    }
    stat = fs.statSync(filePath);
  } catch {
    return apiError(404, "pdf_not_found", "PDF file not found on this server.");
  }

  const contentLength = stat!.size.toString();
  let fileBuffer: Buffer | null = null;
  let contentRange: string | null = null;
  let status = 200;

  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? parseInt(match[2], 10) : stat!.size - 1;
      try {
        fileBuffer = fs.readFileSync(filePath).subarray(start, end + 1);
      } catch {
        return apiError(404, "pdf_not_found", "PDF file not found on this server.");
      }
      contentRange = `bytes ${start}-${end}/${stat!.size}`;
      status = 206;
    }
  }

  if (!fileBuffer) {
    try {
      fileBuffer = fs.readFileSync(filePath);
    } catch {
      return apiError(404, "pdf_not_found", "PDF file not found on this server.");
    }
  }

  const responseHeaders: Record<string, string> = {
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${fileName}"`,
    "Accept-Ranges": "bytes",
    "Content-Length": contentLength,
    "Cache-Control": "public, max-age=3600",
  };

  if (contentRange) {
    responseHeaders["Content-Range"] = contentRange;
  }

  return new Response(fileBuffer as any, { status, headers: responseHeaders });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError(400, "missing_id", "Provide a book id.");

    // Look up the R2 public URL by fileName from the mapping file.
    const fileUrl = URL_MAP.get(id);

    // Redirect to external storage (R2) so large PDFs are not buffered through Vercel.
    if (fileUrl) {
      return NextResponse.redirect(fileUrl);
    }

    // Open coursebooks (ids like open_oer-11) live on archive.org, which has no
    // CORS headers for the browser PDF viewer. Stream them through this route.
    const openUrl = resolveOpenCoursebookUrl(id);
    if (openUrl) {
      return await proxyOpenCoursebook(openUrl, request, false);
    }

    // Fallback: try serving a local file (development only).
    const range = request.headers.get("range");
    return await serveFile(id, id, range);
  } catch {
    return apiError(500, "file_failed", "Could not open this PDF file. Try again.", true);
  }
}

export async function HEAD(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return apiError(400, "missing_id", "Provide a book id.");

  const fileUrl = URL_MAP.get(id);

  if (fileUrl) {
    return NextResponse.redirect(fileUrl);
  }

  const openUrl = resolveOpenCoursebookUrl(id);
  if (openUrl) {
    return await proxyOpenCoursebook(openUrl, request, true);
  }

  try {
    const stat = fs.statSync(id);
    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${id}"`,
        "Accept-Ranges": "bytes",
        "Content-Length": stat.size.toString(),
      },
    });
  } catch {
    return apiError(404, "pdf_not_found", "PDF file not found on this server.");
  }
}
