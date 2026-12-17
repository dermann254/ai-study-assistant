import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiError, originAllowed } from "@/lib/http";
import { SESSION_COOKIE, deleteSession } from "@/lib/auth";
import { clearSessionCookieInStore } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(token);
  clearSessionCookieInStore(cookieStore);
  return NextResponse.json({ ok: true });
}
