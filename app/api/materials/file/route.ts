import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { dbSelectOne } from "@/lib/db";

export const runtime = "nodejs";

const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

function resolveBlobUrl(fileName: string): string | null {
  try {
    const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf8"));
    if (Array.isArray(mapping)) {
      for (const entry of mapping) {
        if (entry?.fileName === fileName && entry?.url) return String(entry.url);
      }
    }
  } catch {
    // mapping file not available
  }
  return null;
}

async function serveFile(fileUrl: string, fileName: string, range: string | null) {
  const isHttp = fileUrl.startsWith("http://") || fileUrl.startsWith("https://");

  let fileBuffer: Buffer;
  let contentLength: string;
  let contentRange: string | null = null;
  let status = 200;

  if (isHttp) {
    const headers: Record<string, string> = {};
    if (range) headers["Range"] = range;
    const fileRes = await fetch(fileUrl, { headers });
    if (!fileRes.ok) {
      throw new Error("fetch_failed");
    }
    fileBuffer = Buffer.from(await fileRes.arrayBuffer());
    contentLength = fileRes.headers.get("content-length") || fileBuffer.byteLength.toString();
    if (range && fileRes.headers.get("content-range")) {
      contentRange = fileRes.headers.get("content-range")!;
      status = 206;
    }
  } else {
    // Local file path (development / serverless fallback)
    let stat: fs.Stats | null = null;
    try {
      if (!fs.existsSync(fileUrl)) {
        return apiError(404, "pdf_not_found", "PDF file not found on this server.");
      }
      stat = fs.statSync(fileUrl);
    } catch {
      return apiError(404, "pdf_not_found", "PDF file not found on this server.");
    }
    contentLength = stat!.size.toString();

    if (range) {
      const match = range.match(/bytes=(\d+)-(\d*)/);
      if (match) {
        const start = parseInt(match[1], 10);
        const end = match[2] ? parseInt(match[2], 10) : stat!.size - 1;
        let full: Buffer;
        try {
          full = fs.readFileSync(fileUrl);
        } catch {
          return apiError(404, "pdf_not_found", "PDF file not found on this server.");
        }
        fileBuffer = full.subarray(start, end + 1);
        contentRange = `bytes ${start}-${end}/${stat!.size}`;
        status = 206;
      } else {
        try {
          fileBuffer = fs.readFileSync(fileUrl);
        } catch {
          return apiError(404, "pdf_not_found", "PDF file not found on this server.");
        }
      }
    } else {
      try {
        fileBuffer = fs.readFileSync(fileUrl);
      } catch {
        return apiError(404, "pdf_not_found", "PDF file not found on this server.");
      }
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

    const material = await dbSelectOne("materials", "*", "id", id);
    if (!material) return apiError(404, "pdf_not_found", "No PDF file was found for this book.");

    const fileUrl = material.file_path;
    if (!fileUrl) return apiError(404, "pdf_not_found", "No PDF file path configured.");

    // If the configured path is local but missing on serverless, fall back to
    // a Vercel Blob URL from the upload mapping file.
    const isHttp = fileUrl.startsWith("http://") || fileUrl.startsWith("https://");
    let resolvedUrl = fileUrl;
    if (!isHttp) {
      try {
        if (!fs.existsSync(fileUrl)) {
          const blobUrl = resolveBlobUrl(material.file_name);
          if (blobUrl) resolvedUrl = blobUrl;
        }
      } catch {
        // ignore filesystem errors; fall through to serveFile which will 404
      }
    }

    // For external storage URLs (R2, Supabase, Vercel Blob), redirect the
    // browser directly so large PDFs are not buffered through Vercel.
    if (resolvedUrl.startsWith("http://") || resolvedUrl.startsWith("https://")) {
      return NextResponse.redirect(resolvedUrl);
    }

    const range = request.headers.get("range");

    try {
      return await serveFile(resolvedUrl, material.file_name, range);
    } catch {
      return apiError(502, "file_error", "Could not retrieve PDF from storage.");
    }
  } catch {
    return apiError(500, "file_failed", "Could not open this PDF file. Try again.", true);
  }
}

export async function HEAD(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return apiError(400, "missing_id", "Provide a book id.");

  const material = await dbSelectOne("materials", "*", "id", id);
  if (!material) return apiError(404, "pdf_not_found", "No PDF file was found for this book.");

  const fileUrl = material.file_path;
  if (!fileUrl) return apiError(404, "pdf_not_found", "No PDF file path configured.");

  const isHttp = fileUrl.startsWith("http://") || fileUrl.startsWith("https://");
  let resolvedUrl = fileUrl;
  if (!isHttp) {
    try {
      if (!fs.existsSync(fileUrl)) {
        const blobUrl = resolveBlobUrl(material.file_name);
        if (blobUrl) resolvedUrl = blobUrl;
      }
    } catch {
      // ignore filesystem errors
    }
  }

  // For external storage URLs, redirect the browser directly.
  if (resolvedUrl.startsWith("http://") || resolvedUrl.startsWith("https://")) {
    return NextResponse.redirect(resolvedUrl);
  } else {
    try {
      const stat = fs.statSync(resolvedUrl);
      return new Response(null, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${material.file_name}"`,
          "Accept-Ranges": "bytes",
          "Content-Length": stat.size.toString(),
        },
      });
    } catch {
      return apiError(404, "pdf_not_found", "PDF file not found on this server.");
    }
  }
}
