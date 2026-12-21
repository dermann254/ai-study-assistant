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
import { dbInsert, dbSelectOne, dbUpdate } from "@/lib/db";
import { ingestGuestData, touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface SignupBody {
  email?: string;
  password?: string;
  displayName?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
  cefrLevel?: string;
  guestData?: unknown;
}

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
  const nativeLanguage = typeof data?.nativeLanguage === "string" ? data.nativeLanguage : "en";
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
  const rl = await checkRateLimit(`signup:${email}`, 5, 10 * 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many signup attempts. Try again later.", true);
  }

  const existingEmail = await dbSelectOne("users", "id", "email", email);
  const current = await getCurrentUser();

  let userId: string;
  const now = new Date().toISOString();

  if (current?.isGuest) {
    if (existingEmail && existingEmail.id !== current.id) {
      return apiError(409, "email_exists", "That email is already registered. Log in to merge your guest progress.");
    }
    const { salt, hash } = hashPassword(password);
    await dbUpdate(
      "users",
      {
        email,
        password_hash: hash,
        password_salt: salt,
        display_name: displayName,
        target_language: targetLanguage,
        native_language: nativeLanguage,
        cefr_level: cefrLevel,
        is_guest: 0,
        updated_at: now,
      },
      "id",
      current.id,
    );
    userId = current.id;
  } else {
    if (existingEmail) {
      return apiError(409, "email_exists", "That email is already registered. Log in instead.");
    }
    userId = createId("u");
    const { salt, hash } = hashPassword(password);
    await dbInsert("users", {
      id: userId,
      email,
      password_hash: hash,
      password_salt: salt,
      display_name: displayName,
      target_language: targetLanguage,
      native_language: nativeLanguage,
      cefr_level: cefrLevel,
      is_guest: 0,
      created_at: now,
      updated_at: now,
    });
  }

  await ingestGuestData(userId, data?.guestData);
  await touchProgress(userId, targetLanguage, cefrLevel);

  const token = await createSession(userId);
  const cookieStore = await cookies();
  setSessionCookieInStore(cookieStore, token);

  const row = await dbSelectOne("users", "*", "id", userId);
  const user = {
    id: String(row?.id),
    email: row?.email ? String(row.email) : null,
    displayName: String(row?.display_name ?? ""),
    targetLanguage: String(row?.target_language ?? targetLanguage),
    nativeLanguage: String(row?.native_language ?? nativeLanguage),
    cefrLevel: String(row?.cefr_level ?? cefrLevel),
    bio: row?.bio ? String(row.bio) : null,
    isPublicProfile: Boolean(row?.is_public_profile),
    isGuest: Boolean(row?.is_guest),
  };
  return NextResponse.json({ user });
}
