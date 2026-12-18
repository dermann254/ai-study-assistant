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

/** Queue a coursebook download and return immediately. The actual work runs in the background. */
export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  if (IS_SERVERLESS) {
    return apiError(503, "not_available", "Download & Classify is not available on this deployment. Run the app locally (npm run dev) to download coursebooks.");
  }
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "Invalid JSON.");
  const data = body.data as DownloadOerBody;
  const id = String(data?.id ?? "").trim();
  const includeAudio = Boolean(data?.includeAudio);
  const book = OPEN_COURSEBOOKS.find((item) => item.id === id);
  if (!book) return apiError(404, "book_not_found", "Unknown coursebook.");
  const user = await getCurrentUser();
  const job = createDownloadJob({ bookId: id, bookTitle: book.title, includeAudio, userId: user?.id ?? null });
  void runDownloadJob(job);
  return NextResponse.json({ ok: true, jobId: job.jobId, status: job.status, progress: job.progress });
}

/** Poll the progress/status of an in-flight download job. */
export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  if (IS_SERVERLESS) {
    return apiError(503, "not_available", "Download & Classify is not available on this deployment. Run the app locally (npm run dev) to download coursebooks.");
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
      audioTrackCount: job.audioTrackCount,
      error: job.error,
      includeAudio: job.includeAudio,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    },
  });
}