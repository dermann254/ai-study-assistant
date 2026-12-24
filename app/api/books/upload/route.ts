import { NextResponse } from "next/server";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getLanguage, LANGUAGES } from "@/lib/languages";
import { BUCKET, s3, s3PresignedUrl, s3Upload } from "@/lib/s3";
import { upsertMaterial } from "@/lib/materials-store";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_CHUNK_BYTES,
  UPLOAD_CONTENT_TYPE,
  UPLOAD_PART_BYTES,
  expectedChunkSize,
  isUploadId,
  uploadChunkKey,
  uploadFinalKey,
} from "@/lib/upload-chunks";

export const runtime = "nodejs";
export const maxDuration = 300;

const PDF_MAGIC = "%PDF-";
const CACHE_CONTROL = "public, max-age=31536000, immutable";
const CHUNKS_PER_PART = UPLOAD_PART_BYTES / UPLOAD_CHUNK_BYTES;

/** An upload problem caused by the request; reported as HTTP 400. */
class UploadInputError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

function languageName(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Accept a language code (e.g. "fr") or a language name (e.g. "French").
  const byCode = getLanguage(trimmed.toLowerCase());
  if (byCode) return byCode.name;
  const byName = LANGUAGES.find((l) => l.name.toLowerCase() === trimmed.toLowerCase());
  if (byName) return byName.name;
  return trimmed;
}

function cefrLevel(value: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().toUpperCase();
  return /^(A1|A2|B1|B2|C1|C2)$/.test(trimmed) ? trimmed : undefined;
}

function isNotFound(error: unknown): boolean {
  const err = error as { name?: string; $metadata?: { httpStatusCode?: number } } | null;
  return err?.name === "NotFound" || err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404;
}

async function readChunk(key: string): Promise<Buffer> {
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  if (!res.Body) throw new Error("The upload chunk has no content.");
  const bytes = await res.Body.transformToByteArray();
  return Buffer.from(bytes);
}

async function readPdfMagic(key: string): Promise<string> {
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key, Range: "bytes=0-4" }));
  if (!res.Body) throw new Error("The uploaded file has no content.");
  return Buffer.from(await res.Body.transformToByteArray()).toString("latin1");
}

async function deleteKeys(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  try {
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true },
      }),
    );
  } catch {
    // Best effort: temporary objects are ignored by the library.
  }
}

/**
 * Finish a book upload.
 *
 * Two upload paths are accepted, both started by POST /api/books/upload/init:
 * 1. Direct-to-R2: the browser PUT the PDF to the presigned URL. The server
 *    checks the object (size, content type, PDF signature) and registers it.
 * 2. Chunked fallback (used when bucket CORS blocks the direct PUT): the
 *    browser sent 4 MiB chunks to /api/books/upload/chunk. The server checks
 *    the temporary chunks and streams them into the final R2 object (single
 *    PUT up to 8 MiB, multipart above that), then deletes the chunks.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in or continue as guest to upload books.");

  const body = await readJson(request);
  if (!body.ok || typeof body.data !== "object" || body.data === null) {
    return apiError(400, "invalid_body", "The request was not valid JSON.");
  }
  const data = body.data as {
    uploadId?: unknown;
    fileName?: unknown;
    size?: unknown;
    language?: unknown;
    level?: unknown;
  };
  const uploadId = data.uploadId;
  const fileName = typeof data.fileName === "string" ? data.fileName.trim() : "";
  const size = typeof data.size === "number" ? data.size : NaN;
  if (!isUploadId(uploadId)) return apiError(400, "invalid_upload", "The upload session is not valid.");
  if (!fileName) return apiError(400, "missing_file", "Upload a PDF file.");
  if (!Number.isInteger(size) || size <= 0) return apiError(400, "empty_file", "The PDF is empty.");
  if (size > MAX_UPLOAD_BYTES) return apiError(413, "file_too_large", "The PDF is too large.");

  const language = languageName(typeof data.language === "string" ? data.language : null) ?? user.targetLanguage;
  const level = cefrLevel(typeof data.level === "string" ? data.level : null);
  const totalChunks = Math.ceil(size / UPLOAD_CHUNK_BYTES);
  const chunkKeys = Array.from({ length: totalChunks }, (_, index) => uploadChunkKey(user.id, uploadId, index));
  const finalKey = uploadFinalKey(user.id, uploadId, fileName);
  const contentType = UPLOAD_CONTENT_TYPE;

  let multipartUploadId: string | undefined;
  try {
    // Direct-to-R2 path: the final object already exists from the presigned PUT.
    let directUpload = false;
    try {
      const finalHead = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: finalKey }));
      directUpload = true;
      if (finalHead.ContentLength !== size) {
        await deleteKeys([finalKey]);
        throw new UploadInputError("upload_incomplete", "The uploaded PDF is incomplete. Try the upload again.");
      }
      const storedType = (finalHead.ContentType ?? "").toLowerCase();
      if (!storedType.startsWith("application/pdf")) {
        await deleteKeys([finalKey]);
        throw new UploadInputError("invalid_pdf", "Only PDF files are supported.");
      }
    } catch (error) {
      if (error instanceof UploadInputError) throw error;
      if (!isNotFound(error)) throw error;
    }

    if (directUpload) {
      if ((await readPdfMagic(finalKey)) !== PDF_MAGIC) {
        await deleteKeys([finalKey]);
        throw new UploadInputError("invalid_pdf", "Only PDF files are supported.");
      }
    } else {
      // Chunked fallback: every chunk must be present with the expected size.
      try {
        await Promise.all(
          chunkKeys.map(async (key, index) => {
            const head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
            if (head.ContentLength !== expectedChunkSize(index, size)) {
              throw new UploadInputError("upload_incomplete", "Some parts of the upload are missing. Try the upload again.");
            }
          }),
        );
      } catch (error) {
        if (error instanceof UploadInputError) throw error;
        if (isNotFound(error)) {
          throw new UploadInputError("upload_incomplete", "Some parts of the upload are missing. Try the upload again.");
        }
        throw error;
      }

      // Only PDF files are accepted: check the file signature on the first bytes.
      if ((await readPdfMagic(chunkKeys[0])) !== PDF_MAGIC) {
        throw new UploadInputError("invalid_pdf", "Only PDF files are supported.");
      }

      if (size <= UPLOAD_PART_BYTES) {
        // Small PDF (up to 8 MiB): one PUT is cheaper than a multipart upload.
        const buffers = await Promise.all(chunkKeys.map(readChunk));
        const bytes = Buffer.concat(buffers);
        if (bytes.length !== size) {
          throw new UploadInputError("upload_incomplete", "Some parts of the upload are missing. Try the upload again.");
        }
        await s3Upload(finalKey, bytes, contentType, CACHE_CONTROL);
      } else {
        // Large PDF: assemble 8 MiB parts from the temporary chunks, then upload
        // them with an R2 multipart upload. Only one part is held in memory.
        const created = await s3.send(
          new CreateMultipartUploadCommand({
            Bucket: BUCKET,
            Key: finalKey,
            ContentType: contentType,
            CacheControl: CACHE_CONTROL,
          }),
        );
        multipartUploadId = created.UploadId;
        if (!multipartUploadId) throw new Error("Storage did not return a multipart upload id.");

        const parts: { PartNumber: number; ETag: string }[] = [];
        let partNumber = 1;
        for (let start = 0; start < totalChunks; start += CHUNKS_PER_PART) {
          const groupKeys = chunkKeys.slice(start, start + CHUNKS_PER_PART);
          const buffers = await Promise.all(groupKeys.map(readChunk));
          const partBody = Buffer.concat(buffers);
          const result = await s3.send(
            new UploadPartCommand({
              Bucket: BUCKET,
              Key: finalKey,
              UploadId: multipartUploadId,
              PartNumber: partNumber,
              Body: partBody,
            }),
          );
          if (!result.ETag) throw new Error("Storage did not return a part ETag.");
          parts.push({ PartNumber: partNumber, ETag: result.ETag });
          partNumber += 1;
        }

        await s3.send(
          new CompleteMultipartUploadCommand({
            Bucket: BUCKET,
            Key: finalKey,
            UploadId: multipartUploadId,
            MultipartUpload: { Parts: parts },
          }),
        );
        multipartUploadId = undefined;
      }
    }
  } catch (error) {
    if (multipartUploadId) {
      try {
        await s3.send(
          new AbortMultipartUploadCommand({ Bucket: BUCKET, Key: finalKey, UploadId: multipartUploadId }),
        );
      } catch {
        // The incomplete multipart upload will expire on its own.
      }
    }
    await deleteKeys(chunkKeys);
    if (error instanceof UploadInputError) {
      return apiError(400, error.code, error.message);
    }
    return apiError(500, "upload_failed", error instanceof Error ? error.message : "Could not upload the file to storage.");
  }

  await deleteKeys(chunkKeys);

  try {
    await upsertMaterial(finalKey, "user", user.id, language, contentType, level, fileName);
  } catch (error) {
    return apiError(500, "classify_failed", error instanceof Error ? error.message : "Could not classify the uploaded book.");
  }

  const fileUrl = await s3PresignedUrl(finalKey);
  const languageCode = getLanguage(language ?? "")?.code ?? null;
  return NextResponse.json({
    ok: true,
    key: finalKey,
    fileUrl,
    targetLanguage: language ?? null,
    languageCode,
    level: level ?? null,
    compression: {
      originalSize: size,
      compressedSize: size,
      compressed: false,
      ratio: 0,
    },
  });
}
