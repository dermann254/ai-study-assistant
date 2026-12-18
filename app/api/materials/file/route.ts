import fs from "node:fs";
import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { dbSelectOne } from "@/lib/db";

export const runtime = "nodejs";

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

    const range = request.headers.get("range");

    try {
      return await serveFile(fileUrl, material.file_name, range);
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

  if (isHttp) {
    const fileRes = await fetch(fileUrl, { method: "HEAD" });
    if (!fileRes.ok) return apiError(502, "file_error", "Could not retrieve PDF metadata.");
    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${material.file_name}"`,
        "Accept-Ranges": "bytes",
        "Content-Length": fileRes.headers.get("content-length") || "0",
      },
    });
  } else {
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
}
