import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { cleanupAllStaleUploadChunks } from "@/lib/upload-cleanup";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Daily cron sweep (see vercel.json): delete temporary upload chunks older than
 * 24 hours across all users, so abandoned chunked uploads do not stay in
 * user-uploads/<userId>/_tmp/ forever. Final uploaded books are never touched.
 */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    return request.headers.get("authorization") === `Bearer ${secret}`;
  }
  // No CRON_SECRET configured: accept only Vercel cron invocations.
  return request.headers.get("x-vercel-cron") !== null;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return apiError(401, "unauthorized", "This endpoint is only for scheduled cleanup.");
  }
  const result = await cleanupAllStaleUploadChunks();
  return NextResponse.json({ ok: true, ...result });
}
