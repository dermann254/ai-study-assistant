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

/** Content type stored for uploaded PDFs. */
export const UPLOAD_CONTENT_TYPE = "application/pdf";

/** Lifetime of a presigned direct-to-R2 upload URL, in seconds. */
export const UPLOAD_URL_TTL_SECONDS = 900;

/** Temporary chunks of abandoned uploads older than this are deleted. */
export const UPLOAD_TMP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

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

const UPLOAD_ID_PREFIX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i;

/**
 * Display name of an uploaded book. Prefers the saved original file name;
 * older rows stored the key's file name, which starts with the upload id.
 * The storage key itself keeps its unique prefix.
 */
export function uploadDisplayName(fileName: unknown, key?: unknown): string {
  const keyBase = typeof key === "string" ? key.split("/").pop() ?? key : "";
  const raw = typeof fileName === "string" && fileName.trim() ? fileName.trim() : keyBase;
  const stripped = raw.replace(UPLOAD_ID_PREFIX, "").trim();
  return stripped || raw || "book.pdf";
}

/** Final R2 key of an uploaded book. */
export function uploadFinalKey(userId: string, uploadId: string, fileName: string): string {
  return `user-uploads/${userId}/${uploadId}-${sanitizeUploadFileName(fileName)}`;
}

/** Prefix of the temporary upload chunks of one user. */
export function uploadTmpPrefix(userId: string): string {
  return `user-uploads/${userId}/_tmp/`;
}

/** Temporary R2 key of one uploaded chunk. */
export function uploadChunkKey(userId: string, uploadId: string, index: number): string {
  return `${uploadTmpPrefix(userId)}${uploadId}/${index}`;
}

/** Size expected for chunk `index` of an upload with `size` bytes. */
export function expectedChunkSize(index: number, size: number): number {
  const totalChunks = Math.ceil(size / UPLOAD_CHUNK_BYTES);
  if (index === totalChunks - 1) {
    return size - (totalChunks - 1) * UPLOAD_CHUNK_BYTES;
  }
  return UPLOAD_CHUNK_BYTES;
}
