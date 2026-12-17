import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { createSession, getCurrentUser, setSessionCookieInStore, verifyPassword } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ingestGuestData, migrateGuestUser, touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface LoginBody {
  email?: string;
  password?: string;
  guestData?: unknown;
}

interface UserRow {
  id: string;
  email: string | null;
  password_hash: string | null;
  password_salt: string | null;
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
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as LoginBody;
  const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data?.password === "string" ? data.password : "";

  if (!email || !password) {
    return apiError(400, "missing_credentials", "Enter your email and password.");
  }

  // Rate limit: 10 login attempts per minute per email
  const rl = checkRateLimit(`login:${email}`, 10, 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many login attempts. Try again later.", true);
  }

  const db = getDb();
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!row || !row.password_hash || !row.password_salt) {
    return apiError(401, "invalid_credentials", "Email or password is incorrect.");
  }
  if (!verifyPassword(password, String(row.password_salt), String(row.password_hash))) {
    return apiError(401, "invalid_credentials", "Email or password is incorrect.");
  }

  const current = await getCurrentUser();
  if (current?.isGuest && current.id !== String(row.id)) {
    migrateGuestUser(current.id, String(row.id));
  }
  ingestGuestData(String(row.id), data?.guestData);

  const userId = String(row.id);
  const token = createSession(userId);
  const cookieStore = await cookies();
  setSessionCookieInStore(cookieStore, token);

  const targetLanguage = String(row.target_language ?? "de");
  const cefrLevel = String(row.cefr_level ?? "A2");
  touchProgress(userId, targetLanguage, cefrLevel);

  const user = {
    id: userId,
    email: row.email ? String(row.email) : null,
    displayName: String(row.display_name),
    targetLanguage,
    cefrLevel,
    bio: row.bio ? String(row.bio) : null,
    isPublicProfile: Boolean(row.is_public_profile),
    isGuest: Boolean(row.is_guest),
  };
  return NextResponse.json({ user });
}
