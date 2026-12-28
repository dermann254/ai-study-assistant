import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const sessionUser = await getCurrentUser();
  if (sessionUser) return NextResponse.json({ user: sessionUser });

  return NextResponse.json({ user: null });
}
