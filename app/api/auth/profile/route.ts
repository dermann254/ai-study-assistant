import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface ProfileBody {
  displayName?: string;
  targetLanguage?: string;
  cefrLevel?: string;
  bio?: string;
  isPublicProfile?: boolean;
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

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as ProfileBody;
  const db = getDb();
  const now = new Date().toISOString();

  const displayName = typeof data?.displayName === "string" ? data.displayName.trim() : undefined;
  const targetLanguage = typeof data?.targetLanguage === "string" ? data.targetLanguage : undefined;
  const cefrLevel = typeof data?.cefrLevel === "string" ? data.cefrLevel : undefined;
  const bio = typeof data?.bio === "string" ? data.bio : undefined;
  const isPublicProfile = typeof data?.isPublicProfile === "boolean" ? (data.isPublicProfile ? 1 : 0) : undefined;

  db.prepare(
    `UPDATE users SET
      display_name = COALESCE(?, display_name),
      target_language = COALESCE(?, target_language),
      cefr_level = COALESCE(?, cefr_level),
      bio = COALESCE(?, bio),
      is_public_profile = COALESCE(?, is_public_profile),
      updated_at = ?
     WHERE id = ?`,
  ).run(displayName ?? null, targetLanguage ?? null, cefrLevel ?? null, bio ?? null, isPublicProfile ?? null, now, user.id);

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as unknown as UserRow;
  const nextUser = {
    id: String(updated.id),
    email: updated.email ? String(updated.email) : null,
    displayName: String(updated.display_name),
    targetLanguage: String(updated.target_language),
    cefrLevel: String(updated.cefr_level),
    bio: updated.bio ? String(updated.bio) : null,
    isPublicProfile: Boolean(updated.is_public_profile),
    isGuest: Boolean(updated.is_guest),
  };
  if (targetLanguage || cefrLevel) {
    touchProgress(nextUser.id, nextUser.targetLanguage, nextUser.cefrLevel);
  }
  return NextResponse.json({ user: nextUser });
}
