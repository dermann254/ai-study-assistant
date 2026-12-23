import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_CHUNK_BYTES,
  uploadFinalKey,
} from "@/lib/upload-chunks";

export const runtime = "nodejs";

/**
 * Start a chunked book upload.
 * The browser sends the PDF in 4 MiB chunks, then calls POST /api/books/upload
 * to assemble them in R2 and register the book.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in or continue as guest to upload books.");

  const body = await readJson(request);
  if (!body.ok || typeof body.data !== "object" || body.data === null) {
    return apiError(400, "invalid_body", "The request was not valid JSON.");
  }
  const data = body.data as { fileName?: unknown; size?: unknown };
  const fileName = typeof data.fileName === "string" ? data.fileName.trim() : "";
  if (!fileName) return apiError(400, "missing_file", "Upload a PDF file.");
  const size = typeof data.size === "number" ? data.size : NaN;
  if (!Number.isInteger(size) || size <= 0) return apiError(400, "empty_file", "The PDF is empty.");
  if (size > MAX_UPLOAD_BYTES) return apiError(413, "file_too_large", "The PDF is too large.");

  const uploadId = crypto.randomUUID();
  const key = uploadFinalKey(user.id, uploadId, fileName);
  return NextResponse.json({
    ok: true,
    uploadId,
    key,
    chunkSize: UPLOAD_CHUNK_BYTES,
    totalChunks: Math.ceil(size / UPLOAD_CHUNK_BYTES),
  });
}
