import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { BUCKET, s3 } from "@/lib/s3";
import { UPLOAD_TMP_MAX_AGE_MS, uploadTmpPrefix } from "@/lib/upload-chunks";

/** DeleteObjects accepts at most 1000 keys per request. */
const DELETE_BATCH = 1000;
/** Safety cap per user call: at most 20,000 listed keys. */
const MAX_LIST_PAGES = 20;
/** Safety cap for the bucket-wide sweep: at most 50,000 listed keys per run. */
const MAX_SWEEP_PAGES = 50;

/** Marker inside every temporary chunk key: user-uploads/<userId>/_tmp/... */
const TMP_MARKER = "/_tmp/";
/** Prefix of all user uploads (final books and temporary chunks). */
const USER_UPLOADS_PREFIX = "user-uploads/";

async function deleteKeys(keys: string[]): Promise<number> {
  let deleted = 0;
  for (let start = 0; start < keys.length; start += DELETE_BATCH) {
    const batch = keys.slice(start, start + DELETE_BATCH);
    await s3.send(
      new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
      }),
    );
    deleted += batch.length;
  }
  return deleted;
}

/**
 * Delete temporary upload chunks of one user that are older than `maxAgeMs`
 * (24 hours by default). This removes chunks left behind by uploads that were
 * started and then abandoned. Final uploaded books are never touched.
 *
 * Best effort: errors are logged and the count of deleted chunks is returned.
 */
export async function cleanupStaleUploadChunks(
  userId: string,
  maxAgeMs: number = UPLOAD_TMP_MAX_AGE_MS,
): Promise<number> {
  const prefix = uploadTmpPrefix(userId);
  const cutoff = Date.now() - maxAgeMs;
  const staleKeys: string[] = [];
  let continuationToken: string | undefined;

  try {
    // First list all stale keys, then delete them: deleting while paging can
    // make a continuation token skip objects.
    for (let page = 0; page < MAX_LIST_PAGES; page += 1) {
      const listed = await s3.send(
        new ListObjectsV2Command({
          Bucket: BUCKET,
          Prefix: prefix,
          ContinuationToken: continuationToken,
          MaxKeys: 1000,
        }),
      );
      for (const item of listed.Contents ?? []) {
        if (item.Key && item.LastModified && item.LastModified.getTime() < cutoff) {
          staleKeys.push(item.Key);
        }
      }
      if (!listed.IsTruncated) break;
      continuationToken = listed.NextContinuationToken;
      if (!continuationToken) break;
    }
    return await deleteKeys(staleKeys);
  } catch (error) {
    console.error(
      "[upload] stale chunk cleanup failed:",
      error instanceof Error ? error.message : error,
    );
    return 0;
  }
}

/**
 * Bucket-wide sweep for temporary upload chunks older than `maxAgeMs`
 * (24 hours by default), across all users. Only keys under
 * user-uploads/<userId>/_tmp/ are deleted; final uploaded books are never
 * touched. Run daily by the cron route so abandoned chunks are removed even
 * when the user never starts another upload.
 */
export async function cleanupAllStaleUploadChunks(
  maxAgeMs: number = UPLOAD_TMP_MAX_AGE_MS,
): Promise<{ deleted: number; scanned: number }> {
  const cutoff = Date.now() - maxAgeMs;
  const staleKeys: string[] = [];
  let scanned = 0;
  let continuationToken: string | undefined;

  try {
    for (let page = 0; page < MAX_SWEEP_PAGES; page += 1) {
      const listed = await s3.send(
        new ListObjectsV2Command({
          Bucket: BUCKET,
          Prefix: USER_UPLOADS_PREFIX,
          ContinuationToken: continuationToken,
          MaxKeys: 1000,
        }),
      );
      const items = listed.Contents ?? [];
      scanned += items.length;
      for (const item of items) {
        if (
          item.Key &&
          item.Key.includes(TMP_MARKER) &&
          item.LastModified &&
          item.LastModified.getTime() < cutoff
        ) {
          staleKeys.push(item.Key);
        }
      }
      if (!listed.IsTruncated) break;
      continuationToken = listed.NextContinuationToken;
      if (!continuationToken) break;
    }
    const deleted = await deleteKeys(staleKeys);
    return { deleted, scanned };
  } catch (error) {
    console.error(
      "[upload] stale chunk sweep failed:",
      error instanceof Error ? error.message : error,
    );
    return { deleted: 0, scanned };
  }
}
