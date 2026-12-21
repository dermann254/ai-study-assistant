import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { dbUpdate, dbSelectOne } from "@/lib/db";
import { touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface ProfileBody {
  displayName?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
  cefrLevel?: string;
  bio?: string;
  isPublicProfile?: boolean;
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
  const now = new Date().toISOString();

  const displayName = typeof data?.displayName === "string" ? data.displayName.trim() : undefined;
  const targetLanguage = typeof data?.targetLanguage === "string" ? data.targetLanguage : undefined;
  const nativeLanguage = typeof data?.nativeLanguage === "string" ? data.nativeLanguage : undefined;
  const cefrLevel = typeof data?.cefrLevel === "string" ? data.cefrLevel : undefined;
  const bio = typeof data?.bio === "string" ? data.bio : undefined;
  const isPublicProfile = typeof data?.isPublicProfile === "boolean" ? (data.isPublicProfile ? 1 : 0) : undefined;

  const updateData: Record<string, any> = { updated_at: now };
  if (displayName !== undefined) updateData.display_name = displayName;
  if (targetLanguage !== undefined) updateData.target_language = targetLanguage;
  if (nativeLanguage !== undefined) updateData.native_language = nativeLanguage;
  if (cefrLevel !== undefined) updateData.cefr_level = cefrLevel;
  if (bio !== undefined) updateData.bio = bio;
  if (isPublicProfile !== undefined) updateData.is_public_profile = isPublicProfile;

  await dbUpdate("users", updateData, "id", user.id);

  const updated = await dbSelectOne("users", "*", "id", user.id);
  const nextUser = {
    id: String(updated?.id ?? user.id),
    email: updated?.email ? String(updated.email) : null,
    displayName: String(updated?.display_name ?? ""),
    targetLanguage: String(updated?.target_language ?? ""),
    nativeLanguage: String(updated?.native_language ?? "en"),
    cefrLevel: String(updated?.cefr_level ?? ""),
    bio: updated?.bio ? String(updated.bio) : null,
    isPublicProfile: Boolean(updated?.is_public_profile),
    isGuest: Boolean(updated?.is_guest),
  };
  if (targetLanguage || cefrLevel) {
    await touchProgress(nextUser.id, nextUser.targetLanguage, nextUser.cefrLevel);
  }
  return NextResponse.json({ user: nextUser });
}
