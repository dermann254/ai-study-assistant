import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { s3PresignedPutUrl } from "@/lib/s3";
import { cleanupStaleUploadChunks } from "@/lib/upload-cleanup";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_CHUNK_BYTES,
  UPLOAD_CONTENT_TYPE,
  UPLOAD_URL_TTL_SECONDS,
  uploadFinalKey,
} from "@/lib/upload-chunks";

export const runtime = "nodejs";

/**
 * Start a book upload.
 *
 * The response includes a presigned PUT URL so the browser can send the PDF
 * directly to R2. If the browser cannot use it (bucket CORS does not allow the
 * cross-origin PUT), the same upload can be completed in 4 MiB chunks through
 * /api/books/upload/chunk. POST /api/books/upload verifies either result and
 * registers the book.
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

  // Remove chunks of abandoned uploads so the _tmp/ folder does not grow forever.
  await cleanupStaleUploadChunks(user.id);

  const uploadId = crypto.randomUUID();
  const key = uploadFinalKey(user.id, uploadId, fileName);

  let presignedPutUrl: string | null = null;
  try {
    presignedPutUrl = await s3PresignedPutUrl(key, UPLOAD_CONTENT_TYPE, UPLOAD_URL_TTL_SECONDS);
  } catch (error) {
    // The chunked fallback still works without a presigned URL.
    console.error("[upload] presign failed:", error instanceof Error ? error.message : error);
  }

  return NextResponse.json({
    ok: true,
    uploadId,
    key,
    chunkSize: UPLOAD_CHUNK_BYTES,
    totalChunks: Math.ceil(size / UPLOAD_CHUNK_BYTES),
    presignedPutUrl,
    presignedPutHeaders: { "Content-Type": UPLOAD_CONTENT_TYPE },
    presignedPutExpiresIn: UPLOAD_URL_TTL_SECONDS,
  });
}
