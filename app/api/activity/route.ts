import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  await touchProgress(user.id, user.targetLanguage, user.cefrLevel);
  return NextResponse.json({ ok: true });
}
