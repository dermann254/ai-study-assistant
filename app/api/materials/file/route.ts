import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { dbSelectOne } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError(400, "missing_id", "Provide a book id.");

    const material = await dbSelectOne("materials", "*", "id", id);
    if (!material) return apiError(404, "pdf_not_found", "No PDF file was found for this book.");

    const fileUrl = material.file_path;
    if (!fileUrl) return apiError(404, "pdf_not_found", "No PDF file path configured.");

    // Proxy the PDF from cloud storage with range request support
    const range = request.headers.get("range");
    const headers: Record<string, string> = {};
    if (range) headers["Range"] = range;

    const fileRes = await fetch(fileUrl, { headers });

    if (!fileRes.ok) {
      return apiError(502, "file_error", "Could not retrieve PDF from storage.");
    }

    const fileBuffer = await fileRes.arrayBuffer();
    const contentLength =
      fileRes.headers.get("content-length") || fileBuffer.byteLength.toString();

    const responseHeaders: Record<string, string> = {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${material.file_name}"`,
      "Accept-Ranges": "bytes",
      "Content-Length": contentLength,
      "Cache-Control": "public, max-age=3600",
    };

    if (range && fileRes.headers.get("content-range")) {
      responseHeaders["Content-Range"] = fileRes.headers.get("content-range")!;
      return new Response(fileBuffer, {
        status: 206,
        headers: responseHeaders,
      });
    }

    return new Response(fileBuffer, {
      status: 200,
      headers: responseHeaders,
    });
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
}
