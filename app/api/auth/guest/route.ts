import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { createId, createSession, getCurrentUser, setSessionCookieInStore } from "@/lib/auth";
import { dbInsert } from "@/lib/db";
import { ingestGuestData, touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface GuestBody {
  targetLanguage?: string;
  cefrLevel?: string;
  displayName?: string;
  guestData?: unknown;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const existing = await getCurrentUser();
  if (existing) {
    await touchProgress(existing.id, existing.targetLanguage, existing.cefrLevel);
    return NextResponse.json({ user: existing });
  }

  const body = await readJson(request);
  const data = body.ok ? (body.data as GuestBody) : {};
  const targetLanguage = typeof data?.targetLanguage === "string" ? data.targetLanguage : "en";
  const cefrLevel = typeof data?.cefrLevel === "string" ? data.cefrLevel : "A2";
  const displayName = typeof data?.displayName === "string" ? data.displayName : "Guest";

  // Rate limit: 10 guest sessions per hour
  const rl = await checkRateLimit("guest-session", 10, 60 * 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many guest sessions. Try again later.", true);
  }

  const now = new Date().toISOString();
  const id = createId("g");
  await dbInsert("users", {
    id,
    email: null,
    password_hash: null,
    password_salt: null,
    display_name: displayName,
    target_language: targetLanguage,
    cefr_level: cefrLevel,
    is_guest: 1,
    created_at: now,
    updated_at: now,
  });

  await ingestGuestData(id, data?.guestData);
  await touchProgress(id, targetLanguage, cefrLevel);
  const token = await createSession(id);
  const cookieStore = await cookies();
  setSessionCookieInStore(cookieStore, token);
  return NextResponse.json({
    user: {
      id,
      email: null,
      displayName,
      targetLanguage,
      cefrLevel,
      bio: null,
      isPublicProfile: false,
      isGuest: true,
    },
  });
}
