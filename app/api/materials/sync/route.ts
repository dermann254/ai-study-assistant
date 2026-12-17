import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getSyncStatus, startSyncInBackground } from "@/lib/materials-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  const status = getSyncStatus(user?.id ?? null);
  return NextResponse.json({ ...status });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  startSyncInBackground(user?.id ?? null);
  const status = getSyncStatus(user?.id ?? null);
  return NextResponse.json({ ...status });
}
