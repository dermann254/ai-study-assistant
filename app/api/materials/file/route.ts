import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { dbSelectOne } from "@/lib/db";

export const runtime = "nodejs";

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

    const material = await dbSelectOne("materials", "*", "id", id);
    if (!material) return apiError(404, "pdf_not_found", "No PDF file was found for this book.");

    const fileUrl = material.file_path;
    if (!fileUrl) return apiError(404, "pdf_not_found", "No PDF file path configured.");

    // Redirect to external storage (R2) so large PDFs are not buffered through Vercel.
    if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
      return NextResponse.redirect(fileUrl);
    }

    const range = request.headers.get("range");
    return await serveFile(fileUrl, material.file_name, range);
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

  // Redirect to external storage (R2).
  if (fileUrl.startsWith("http://") || fileUrl.startsWith("https://")) {
    return NextResponse.redirect(fileUrl);
  }

  try {
    const stat = fs.statSync(fileUrl);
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
