import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  createId,
  createSession,
  getCurrentUser,
  hashPassword,
  setSessionCookieInStore,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ingestGuestData, touchProgress } from "@/lib/user-data";

interface SignupBody {
  email?: string;
  password?: string;
  displayName?: string;
  targetLanguage?: string;
  cefrLevel?: string;
  guestData?: unknown;
}

interface ExistingEmail {
  id: string;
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

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as SignupBody;
  const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";
  const password = typeof data?.password === "string" ? data.password : "";
  const displayName =
    typeof data?.displayName === "string" && data.displayName.trim()
      ? data.displayName.trim()
      : email.split("@")[0] || "Learner";
  const targetLanguage = typeof data?.targetLanguage === "string" ? data.targetLanguage : "de";
  const cefrLevel = typeof data?.cefrLevel === "string" ? data.cefrLevel : "A2";

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return apiError(400, "invalid_email", "Enter a valid email address.");
  }
  if (password.length < 8) {
    return apiError(400, "weak_password", "Use a password with at least 8 characters.");
  }
  if (!/[A-Z]/.test(password)) {
    return apiError(400, "weak_password", "Password must include at least one uppercase letter.");
  }
  if (!/[0-9]/.test(password)) {
    return apiError(400, "weak_password", "Password must include at least one number.");
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return apiError(400, "weak_password", "Password must include at least one special character.");
  }

  // Rate limit: 5 signups per 10 minutes per email
  const rl = checkRateLimit(`signup:${email}`, 5, 10 * 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many signup attempts. Try again later.", true);
  }

  const db = getDb();
  const existingEmail = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as ExistingEmail | undefined;
  const current = await getCurrentUser();

  let userId: string;
  const now = new Date().toISOString();

  if (current?.isGuest) {
    if (existingEmail && existingEmail.id !== current.id) {
      return apiError(409, "email_exists", "That email is already registered. Log in to merge your guest progress.");
    }
    const { salt, hash } = hashPassword(password);
    db.prepare(
      "UPDATE users SET email = ?, password_hash = ?, password_salt = ?, display_name = ?, target_language = ?, cefr_level = ?, is_guest = 0, updated_at = ? WHERE id = ?",
    ).run(email, hash, salt, displayName, targetLanguage, cefrLevel, now, current.id);
    userId = current.id;
  } else {
    if (existingEmail) {
      return apiError(409, "email_exists", "That email is already registered. Log in instead.");
    }
    userId = createId("u");
    const { salt, hash } = hashPassword(password);
    db.prepare(
      "INSERT INTO users (id, email, password_hash, password_salt, display_name, target_language, cefr_level, is_guest, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)",
    ).run(userId, email, hash, salt, displayName, targetLanguage, cefrLevel, now, now);
  }

  ingestGuestData(userId, data?.guestData);
  touchProgress(userId, targetLanguage, cefrLevel);

  const token = createSession(userId);
  const cookieStore = await cookies();
  setSessionCookieInStore(cookieStore, token);

  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as unknown as UserRow;
  const user = {
    id: String(row.id),
    email: row.email ? String(row.email) : null,
    displayName: String(row.display_name),
    targetLanguage: String(row.target_language),
    cefrLevel: String(row.cefr_level),
    bio: row.bio ? String(row.bio) : null,
    isPublicProfile: Boolean(row.is_public_profile),
    isGuest: Boolean(row.is_guest),
  };
  return NextResponse.json({ user });
}
