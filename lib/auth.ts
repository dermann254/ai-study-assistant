import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, dbInsert, dbSelectOne, dbDelete } from "@/lib/db";

export const SESSION_COOKIE = "sia_session";
const SESSION_DAYS = 30;

export interface AuthUser {
  id: string;
  email: string | null;
  displayName: string;
  targetLanguage: string;
  nativeLanguage: string;
  cefrLevel: string;
  bio: string | null;
  isPublicProfile: boolean;
  isGuest: boolean;
}

function rowToUser(row: any): AuthUser {
  return {
    id: String(row.id),
    email: row.email ? String(row.email) : null,
    displayName: String(row.display_name ?? ""),
    targetLanguage: String(row.target_language ?? "de"),
    nativeLanguage: String(row.native_language ?? "en"),
    cefrLevel: String(row.cefr_level ?? "A2"),
    bio: row.bio ? String(row.bio) : null,
    isPublicProfile: Boolean(row.is_public_profile),
    isGuest: Boolean(row.is_guest),
  };
}

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  try {
    const candidate = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(hash, "hex");
    if (candidate.length !== stored.length) return false;
    return crypto.timingSafeEqual(candidate, stored);
  } catch {
    return false;
  }
}

export function createId(prefix = "u"): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await dbInsert("sessions", {
    token,
    user_id: userId,
    expires_at: expires.toISOString(),
    created_at: now.toISOString(),
  });
  return token;
}

export function deleteSession(token: string): void {
  void dbDelete("sessions", "token", token);
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const session = await dbSelectOne("sessions", "*", "token", token);
    if (!session) return null;
    if (new Date(session.expires_at) <= new Date()) {
      void deleteSession(token);
      return null;
    }
    const user = await dbSelectOne("users", "*", "id", session.user_id);
    if (!user) return null;
    return rowToUser(user);
  } catch {
    return null;
  }
}

export function getUserById(userId: string): AuthUser | null {
  // Synchronous wrapper not possible with Supabase; return null for sync callers.
  // Callers should use getCurrentUser (async) instead.
  return null;
}

export function toPublicUser(user: AuthUser) {
  return user;
}

export function setSessionCookieInStore(cookieStore: any, token: string): void {
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function clearSessionCookieInStore(cookieStore: any): void {
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
