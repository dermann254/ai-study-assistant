import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";
import { createDownloadJob, getDownloadJob, runDownloadJob } from "@/lib/download-jobs";

export const runtime = "nodejs";
export const maxDuration = 30;

const IS_SERVERLESS = typeof process.env.VERCEL !== "undefined";

interface DownloadOerBody {
  id?: string;
  includeAudio?: boolean;
}

function createJobId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `dl-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Queue a coursebook download and return immediately. The actual work runs in the background. */
export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "Invalid JSON.");
  const data = body.data as DownloadOerBody;
  const id = String(data?.id ?? "").trim();
  const includeAudio = Boolean(data?.includeAudio);
  const book = OPEN_COURSEBOOKS.find((item) => item.id === id);
  if (!book) return apiError(404, "book_not_found", "Unknown coursebook.");

  // Hosted deployments cannot write books to disk. Answer with a completed job
  // that carries a direct browser download link instead.
  if (IS_SERVERLESS) {
    const now = Date.now();
    const job = {
      jobId: createJobId(),
      bookId: book.id,
      bookTitle: book.title,
      status: "done" as const,
      progress: 100,
      totalTracks: 0,
      completedTracks: 0,
      message: "Your PDF download will start now.",
      downloadUrl: `/api/materials/file?id=${encodeURIComponent("open_" + book.id)}&download=1`,
      includeAudio,
      createdAt: now,
      updatedAt: now,
    };
    return NextResponse.json({ ok: true, jobId: job.jobId, job });
  }

  const user = await getCurrentUser();
  const job = createDownloadJob({ bookId: id, bookTitle: book.title, includeAudio, userId: user?.id ?? null });
  void runDownloadJob(job);
  return NextResponse.json({ ok: true, jobId: job.jobId, job });
}

/** Poll the progress/status of an in-flight download job. */
export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  if (IS_SERVERLESS) {
    return apiError(404, "job_not_found", "Download jobs are not stored on this deployment. Start the download again.");
  }
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get("jobId");
  if (!jobId) return apiError(400, "missing_job_id", "Provide a job id.");
  const job = getDownloadJob(jobId);
  if (!job) return apiError(404, "job_not_found", "Download job not found.");
  return NextResponse.json({
    ok: true,
    job: {
      jobId: job.jobId,
      bookId: job.bookId,
      bookTitle: job.bookTitle,
      status: job.status,
      progress: job.progress,
      totalTracks: job.totalTracks,
      completedTracks: job.completedTracks,
      currentTrack: job.currentTrack,
      message: job.message,
      filePath: job.filePath,
      downloadUrl: job.downloadUrl,
      audioTrackCount: job.audioTrackCount,
      error: job.error,
      includeAudio: job.includeAudio,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    },
  });
}
