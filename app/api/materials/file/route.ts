import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";

export const runtime = "nodejs";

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
