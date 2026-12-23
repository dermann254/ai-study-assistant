/**
 * Chunked upload settings shared by the upload API routes.
 *
 * Vercel limits each serverless request body to 4.5 MB, so the browser sends
 * any PDF in chunks of 4 MiB. Each chunk is stored in R2 as a temporary object,
 * then the complete route streams the temporary chunks into the final R2
 * object (single PUT for small files, multipart for larger ones).
 */

/** Size of one browser upload request. Must stay below Vercel's 4.5 MB limit. */
export const UPLOAD_CHUNK_BYTES = 4 * 1024 * 1024;

/**
 * Size of one R2 multipart part: two chunks (8 MiB). R2 requires every part
 * except the last one to be at least 5 MiB.
 */
export const UPLOAD_PART_BYTES = 2 * UPLOAD_CHUNK_BYTES;

/** Maximum size of a user-uploaded PDF. */
export const MAX_UPLOAD_BYTES = 300 * 1024 * 1024;

/** Maximum number of chunks a single upload can have. */
export const MAX_UPLOAD_CHUNKS = Math.ceil(MAX_UPLOAD_BYTES / UPLOAD_CHUNK_BYTES);

const UPLOAD_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUploadId(value: unknown): value is string {
  return typeof value === "string" && UPLOAD_ID_PATTERN.test(value);
}

/** Keep the file name safe for an R2 object key. */
export function sanitizeUploadFileName(name: string): string {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-200);
  return safe || "book.pdf";
}

/** Final R2 key of an uploaded book. */
export function uploadFinalKey(userId: string, uploadId: string, fileName: string): string {
  return `user-uploads/${userId}/${uploadId}-${sanitizeUploadFileName(fileName)}`;
}

/** Temporary R2 key of one uploaded chunk. */
export function uploadChunkKey(userId: string, uploadId: string, index: number): string {
  return `user-uploads/${userId}/_tmp/${uploadId}/${index}`;
}

/** Size expected for chunk `index` of an upload with `size` bytes. */
export function expectedChunkSize(index: number, size: number): number {
  const totalChunks = Math.ceil(size / UPLOAD_CHUNK_BYTES);
  if (index === totalChunks - 1) {
    return size - (totalChunks - 1) * UPLOAD_CHUNK_BYTES;
  }
  return UPLOAD_CHUNK_BYTES;
}
