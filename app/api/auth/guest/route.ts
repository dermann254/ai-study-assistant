import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { createId, createSession, getCurrentUser, setSessionCookieInStore } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ingestGuestData, touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface GuestBody {
  targetLanguage?: string;
  cefrLevel?: string;
  displayName?: string;
  guestData?: unknown;
}

interface UserRow {
  id: string;
  email: string | null;
  display_name: string;
  target_language: string;
  cefr_level: string;
  bio: string | null;
  is_public_profile: number;
  is_guest: number;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const existing = await getCurrentUser();
  if (existing) {
    touchProgress(existing.id, existing.targetLanguage, existing.cefrLevel);
    return NextResponse.json({ user: existing });
  }

  const body = await readJson(request);
  const data = body.ok ? (body.data as GuestBody) : {};
  const targetLanguage = typeof data?.targetLanguage === "string" ? data.targetLanguage : "de";
  const cefrLevel = typeof data?.cefrLevel === "string" ? data.cefrLevel : "A2";
  const displayName = typeof data?.displayName === "string" ? data.displayName : "Guest";

  // Rate limit: 10 guest sessions per hour
  const rl = checkRateLimit("guest-session", 10, 60 * 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many guest sessions. Try again later.", true);
  }

  const db = getDb();
  const now = new Date().toISOString();
  const id = createId("g");
  db.prepare(
    "INSERT INTO users (id, email, password_hash, password_salt, display_name, target_language, cefr_level, is_guest, created_at, updated_at) VALUES (?, NULL, NULL, NULL, ?, ?, ?, 1, ?, ?)",
  ).run(id, displayName, targetLanguage, cefrLevel, now, now);

  ingestGuestData(id, data?.guestData);
  const user: UserRow = {
    id,
    email: null,
    display_name: displayName,
    target_language: targetLanguage,
    cefr_level: cefrLevel,
    bio: null,
    is_public_profile: 0,
    is_guest: 1,
  } as UserRow;

  touchProgress(user.id, user.target_language, user.cefr_level);
  const token = createSession(user.id);
  const cookieStore = await cookies();
  setSessionCookieInStore(cookieStore, token);
  return NextResponse.json({ user });
}
