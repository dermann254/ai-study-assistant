import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";
import { ensureUserMaterialsDir } from "@/lib/db";
import { upsertMaterial } from "@/lib/materials-store";

const IS_SERVERLESS = typeof process.env.VERCEL !== "undefined";

export const BUILTIN_ROOT = IS_SERVERLESS ? "/tmp/study materials" : path.join(process.cwd(), "study materials");

export type DownloadJobStatus =
  | "queued"
  | "downloading_pdf"
  | "downloading_audio"
  | "done"
  | "error";

export interface DownloadJob {
  jobId: string;
  bookId: string;
  bookTitle: string;
  status: DownloadJobStatus;
  progress: number;
  totalTracks: number;
  completedTracks: number;
  currentTrack?: string;
  message: string;
  filePath?: string;
  /** Set when the hosted app can only hand back a direct browser download. */
  downloadUrl?: string;
  audioTrackCount?: number;
  error?: string;
  includeAudio: boolean;
  createdAt: number;
  updatedAt: number;
}

/* Internal fields carried on the job but not returned to the client. */
interface DownloadJobInternal extends DownloadJob {
  userId: string | null;
  scope: "user" | "builtin";
  root: string;
}

const downloadJobs = new Map<string, DownloadJobInternal>();

const DOWNLOAD_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1000;

function now(): number {
  return Date.now();
}

function createJobId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `dl-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Download one URL to a file path, retrying with exponential backoff.
 * Streams to disk instead of buffering the whole body in memory so large
 * coursebooks and audio archives do not time out or exhaust memory. */
async function downloadToFile(url: string, destPath: string): Promise<void> {
  let lastError: unknown;
  const fs = await import("node:fs");
  for (let attempt = 0; attempt < DOWNLOAD_RETRIES; attempt += 1) {
    const dest = fs.createWriteStream(destPath);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(120_000), cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = response.body;
      if (!body) throw new Error("Empty response body.");
      await new Promise<void>((resolve, reject) => {
        const reader = body.getReader();
        const pump = (): Promise<void> => {
          return reader.read().then(({ done, value }) => {
            if (done) return resolve();
            if (value) dest.write(Buffer.from(value));
            return pump();
          });
        };
        pump().then(resolve, reject);
      });
      dest.end();
      await new Promise<void>((resolve, reject) => dest.on("finish", resolve).on("error", reject));
      return;
    } catch (error) {
      dest.destroy();
      try {
        fs.rmSync(destPath, { force: true });
      } catch {
        // ignore
      }
      lastError = error;
      if (attempt < DOWNLOAD_RETRIES - 1) {
        await sleep(RETRY_BASE_DELAY_MS * 2 ** attempt);
      }
    }
  }
  throw lastError;
}

/** Public: read a job's public-facing progress. */
export function getDownloadJob(jobId: string): DownloadJob | undefined {
  return downloadJobs.get(jobId);
}

/** Create and register a download job. Returns the internal job (with user/scope/root). */
export function createDownloadJob(input: {
  bookId: string;
  bookTitle: string;
  includeAudio: boolean;
  userId: string | null;
}): DownloadJobInternal {
  const userId = input.userId;
  const scope = userId ? "user" : "builtin";
  const root = scope === "user" ? ensureUserMaterialsDir(userId!) : BUILTIN_ROOT;
  const job: DownloadJobInternal = {
    jobId: createJobId(),
    bookId: input.bookId,
    bookTitle: input.bookTitle,
    status: "queued",
    progress: 0,
    totalTracks: 0,
    completedTracks: 0,
    message: "Queued…",
    includeAudio: input.includeAudio,
    createdAt: now(),
    updatedAt: now(),
    userId,
    scope,
    root,
  };
  downloadJobs.set(job.jobId, job);
  return job;
}

/** Background work: download the PDF, classify it, then download MP3 tracks with retries. */
export async function runDownloadJob(job: DownloadJobInternal): Promise<void> {
  const set = (status: DownloadJobStatus, progress: number, message: string) => {
    job.status = status;
    job.progress = progress;
    job.message = message;
    job.updatedAt = now();
  };

  try {
    const book = OPEN_COURSEBOOKS.find((item) => item.id === job.bookId);
    if (!book) {
      set("error", 0, "Unknown coursebook.");
      job.error = "Unknown coursebook.";
      return;
    }

    set("downloading_pdf", 20, "Downloading coursebook PDF…");

    const targetPath = path.join(job.root, book.fileName);
    await downloadToFile(book.pdfUrl, targetPath);
    // Validate the first bytes are a PDF header.
    const header = await fsp.readFile(targetPath).then((buf) => buf.subarray(0, 5).toString("ascii"));
    if (header.length < 5 || !header.startsWith("%PDF-")) {
      set("error", 0, "The downloaded file is not a valid PDF.");
      job.error = "Invalid PDF.";
      return;
    }

    set("downloading_audio", 35, "PDF saved. Classifying…");
    await upsertMaterial(targetPath, job.scope, job.userId, book.language);
    set("downloading_audio", 40, "Classified. Preparing audio…");

    let audioTrackCount = 0;
    if (job.includeAudio) {
      const audioUrls: string[] = [];
      if (Array.isArray(book.audioTracks) && book.audioTracks.length > 0) {
        audioUrls.push(...book.audioTracks);
      }
      if (Array.isArray(book.audioSourceIds) && book.audioSourceIds.length > 0) {
        for (const sourceId of book.audioSourceIds) {
          try {
            const metaRes = await fetch(`https://archive.org/metadata/${sourceId}/files`, {
              signal: AbortSignal.timeout(30_000),
              cache: "no-store",
            });
            if (!metaRes.ok) continue;
            const meta = await metaRes.json();
            for (const file of meta.result ?? []) {
              if (!/\.mp3$/i.test(String(file.name ?? ""))) continue;
              audioUrls.push(`https://archive.org/download/${sourceId}/${encodeURIComponent(String(file.name))}`);
            }
          } catch {
            // Ignore one bad audio source and continue.
          }
        }
      }

      job.totalTracks = audioUrls.length;
      job.updatedAt = now();

      if (audioUrls.length > 0) {
        const audioDir = path.join(job.root, path.basename(book.fileName, path.extname(book.fileName)));
        fs.mkdirSync(audioDir, { recursive: true });

        for (let i = 0; i < audioUrls.length; i += 1) {
          const trackUrl = audioUrls[i];
          job.currentTrack = decodeURIComponent(new URL(trackUrl).pathname.split("/").pop() || `track-${i + 1}.mp3`);
          job.completedTracks = i;
          job.progress = 40 + Math.floor((i / Math.max(1, audioUrls.length)) * 55);
          job.updatedAt = now();

          try {
            const trackPath = path.join(audioDir, job.currentTrack);
            await downloadToFile(trackUrl, trackPath);
            const stat = await fsp.stat(trackPath);
            if (stat.size === 0) continue;
            audioTrackCount += 1;
          } catch {
            // Keep the PDF download successful even if one audio track fails after retries.
          }

          job.completedTracks = i + 1;
          job.progress = 40 + Math.floor(((i + 1) / Math.max(1, audioUrls.length)) * 55);
          job.updatedAt = now();
        }
      }
    }

    job.audioTrackCount = audioTrackCount;
    job.filePath = targetPath;
    job.status = "done";
    job.progress = 100;
    job.currentTrack = undefined;
    job.message = "Ready.";
    job.updatedAt = now();
  } catch (error) {
    job.status = "error";
    job.error = error instanceof Error ? error.message : "Download failed.";
    job.message = job.error;
    job.updatedAt = now();
  }
}
