import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { BUCKET, s3 } from "@/lib/s3";
import { UPLOAD_TMP_MAX_AGE_MS, uploadTmpPrefix } from "@/lib/upload-chunks";
import { dbSelect } from "@/lib/db";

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

/** Delete a batch of keys in groups of DELETE_BATCH. */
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

/** Delete temporary upload chunks of one user that are older than `maxAgeMs`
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

/** Load registered file names from user_materials for all users.
 * Returns a map: user_id -> Set of file_names.
 */
async function getDbUsersWithMaterials(): Promise<Map<string, Set<string>> | null> {
  const result = new Map<string, Set<string>>();
  try {
    const rows = await dbSelect("user_materials", "user_id, key, file_name");
    for (const row of rows) {
      const uid = String(row.user_id);
      if (!result.has(uid)) result.set(uid, new Set());
      result.get(uid)!.add(String(row.key || row.file_name));
    }
  } catch (e) {
    console.error("[upload] failed to read user_materials:", e instanceof Error ? e.message : e);
    return null;
  }
  return result;
}

/** Check whether an R2 key under user-uploads/ is registered in user_materials.
 * Matches by user_id and file_name (the key's last segment).
 */
function isFinalKeyRegistered(userId: string, key: string, registered: Map<string, Set<string>>): boolean {
  const fileName = key.split("/").pop();
  const userFiles = registered.get(userId);
  if (!fileName || !userFiles) return false;
  return userFiles.has(key) || userFiles.has(fileName);
}

/** Delete orphaned final upload files (those that exist in R2 but have no
 * matching row in user_materials) older than maxAgeMs.
 * Only keys under user-uploads/<userId>/ that are NOT under _tmp/ are considered.
 * Registered books are never touched.
 *
 * Best effort: errors are logged and the count of deleted files is returned.
 */
export async function cleanupOrphanedFinalUploads(
  userId: string,
  maxAgeMs: number = UPLOAD_TMP_MAX_AGE_MS,
): Promise<number> {
  const cutoff = Date.now() - maxAgeMs;
  const staleKeys: string[] = [];

  try {
    // Load registered file names for this user from the database.
    const registered = new Set();
    try {
      const rows = await dbSelect("user_materials", "key, file_name", "user_id", userId);
      for (const row of rows) {
        registered.add(String(row.key || row.file_name));
      }
    } catch (e) {
      console.error(
        "[upload] failed to read user_materials for",
        userId,
        e instanceof Error ? e.message : e,
      );
      // A failed registry read is not evidence that every upload is orphaned.
      return 0;
    }

    const prefix = `${USER_UPLOADS_PREFIX}${userId}/`;
    let continuationToken: string | undefined;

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
        if (!item.Key) continue;
        // Only consider final objects, not temporary chunks.
        if (item.Key.includes("/_tmp/")) continue;
        // Only consider objects under user-uploads/<userId>/.
        if (!item.Key.startsWith(prefix)) continue;
        // Skip if newer than cutoff.
        if (!item.LastModified || item.LastModified.getTime() >= cutoff) continue;
        // If the file_name is not registered, it is orphaned.
        const fileName = item.Key.split("/").pop();
        if (!registered.has(item.Key) && !registered.has(fileName)) {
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
      "[upload] orphaned final cleanup failed for",
      userId,
      error instanceof Error ? error.message : error,
    );
    return 0;
  }
}

/** Bucket-wide sweep for temporary upload chunks older than `maxAgeMs`
 * (24 hours by default), across all users. Only keys under
 * user-uploads/<userId>/_tmp/ are deleted; final uploaded books are never
 * touched. Run daily by the cron route so abandoned chunks are removed even
 * when the user never starts another upload.
 *
 * Additionally, orphaned final files (those in R2 but with no matching
 * user_materials row) are also deleted in this sweep.
 */
export async function cleanupAllStaleUploadChunks(
  maxAgeMs: number = UPLOAD_TMP_MAX_AGE_MS,
): Promise<{ deleted: number; scanned: number }> {
  const cutoff = Date.now() - maxAgeMs;
  const staleKeys: string[] = [];
  let scanned = 0;
  let continuationToken: string | undefined;

  try {
    // Load registered final-file names from the database once per sweep.
    const registered = await getDbUsersWithMaterials();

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
        if (!item.Key || !item.Key.startsWith(USER_UPLOADS_PREFIX)) continue;
        // Skip if the object is newer than the cutoff.
        if (!item.LastModified || item.LastModified.getTime() >= cutoff) continue;
        // Check if this final object is registered in user_materials.
        const segments = item.Key.split("/");
        const userId = segments[1];
        if (!userId) continue;
        const isTemporary = segments[2] === "_tmp";
        // Fail closed for final books when the database is unavailable.
        if (isTemporary || (registered !== null && !isFinalKeyRegistered(userId, item.Key, registered))) {
          // Orphaned final file – mark for deletion.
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
