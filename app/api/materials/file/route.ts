import { apiError } from "@/lib/http";
import { buildRangeResponse, getPdfFileInfo, parseByteRange, type ByteRange } from "@/lib/materials";

export const runtime = "nodejs";

function rangeHeaders(size: number, range: ByteRange, fileName: string): Headers {
  const length = range.end - range.start + 1;
  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": `inline; filename="${fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"`,
    "Accept-Ranges": "bytes",
    "Content-Length": String(length),
    "Cache-Control": "private, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  if (range.partial) headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  return headers;
}

function handle(request: Request, headOnly: boolean): Response {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError(400, "missing_id", "Provide a book id.");
    const info = getPdfFileInfo(id);
    if (!info) return apiError(404, "pdf_not_found", "No PDF file was found for this book.");

    const range = parseByteRange(request.headers.get("range"), info.size);
    if (range === "invalid") {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${info.size}`, "Accept-Ranges": "bytes" },
      });
    }
    if (headOnly) {
      return new Response(null, { status: range.partial ? 206 : 200, headers: rangeHeaders(info.size, range, info.fileName) });
    }
    return buildRangeResponse(info.filePath, info.size, range, {
      contentType: "application/pdf",
      fileName: info.fileName,
    });
  } catch {
    return apiError(500, "file_failed", "Could not open this PDF file. Try again.", true);
  }
}

export async function GET(request: Request) {
  return handle(request, false);
}

export async function HEAD(request: Request) {
  return handle(request, true);
}
