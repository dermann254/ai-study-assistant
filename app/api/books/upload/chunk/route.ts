import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { s3Upload } from "@/lib/s3";
import { cleanupStaleUploadChunks } from "@/lib/upload-cleanup";
import {
  MAX_UPLOAD_CHUNKS,
  UPLOAD_CHUNK_BYTES,
  isUploadId,
  uploadChunkKey,
} from "@/lib/upload-chunks";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Upload one chunk of a book PDF (raw binary body, at most 4 MiB).
 * The chunk is stored as a temporary R2 object until the upload completes.
 */
export async function PUT(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in or continue as guest to upload books.");

  const { searchParams } = new URL(request.url);
  const uploadId = searchParams.get("uploadId");
  const indexParam = searchParams.get("index");
  const index = indexParam === null || !/^\d+$/.test(indexParam) ? NaN : Number(indexParam);
  if (!isUploadId(uploadId)) return apiError(400, "invalid_upload", "The upload session is not valid.");
  if (!Number.isInteger(index) || index < 0 || index >= MAX_UPLOAD_CHUNKS) {
    return apiError(400, "invalid_chunk", "The chunk index is not valid.");
  }

  let body: Buffer;
  try {
    body = Buffer.from(await request.arrayBuffer());
  } catch {
    return apiError(400, "invalid_chunk", "The chunk could not be read.");
  }
  if (body.length === 0) return apiError(400, "invalid_chunk", "The chunk is empty.");
  if (body.length > UPLOAD_CHUNK_BYTES) {
    return apiError(413, "chunk_too_large", "The chunk is too large.");
  }

  // When a chunked upload starts, remove chunks of abandoned uploads so the
  // _tmp/ folder does not grow forever.
  if (index === 0) {
    await cleanupStaleUploadChunks(user.id);
  }

  try {
    await s3Upload(uploadChunkKey(user.id, uploadId, index), body, "application/octet-stream");
  } catch (error) {
    return apiError(500, "upload_failed", error instanceof Error ? error.message : "Could not store the upload chunk.");
  }
  return NextResponse.json({ ok: true, index, size: body.length });
}
