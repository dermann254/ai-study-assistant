import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { dbSelectOne, dbUpdate } from "@/lib/db";

export const runtime = "nodejs";

interface ProfileBody {
  user_id?: string;
  target_language?: string;
  cefr_level?: string;
  native_language?: string;
  humor_level?: "polite" | "playful" | "savage_friend";
  exam_mode?: boolean;
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("user_id");
  if (!userId) return apiError(400, "missing_user_id", "Provide a user_id.");
  const row = await dbSelectOne("profiles", "target_language, cefr_level, native_language, humor_level, exam_mode", "user_id", userId);
  if (!row) return apiError(404, "user_not_found", "User not found.");
  return NextResponse.json({
    targetLanguage: String(row.target_language ?? "de"),
    level: String(row.cefr_level ?? "B1"),
    nativeLanguage: String(row.native_language ?? "en"),
    humorLevel: String(row.humor_level ?? "playful"),
    examMode: Boolean(row.exam_mode),
  });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as ProfileBody;
  const userId = typeof data?.user_id === "string" ? data.user_id : undefined;
  if (!userId) return apiError(400, "missing_user_id", "Provide a user_id.");
  const existing = await dbSelectOne("profiles", "user_id", "user_id", userId);
  if (!existing) return apiError(404, "user_not_found", "User not found.");

  const update: any = { updated_at: new Date().toISOString() };
  if (typeof data.target_language === "string") update.target_language = data.target_language;
  if (typeof data.cefr_level === "string") update.cefr_level = data.cefr_level;
  if (typeof data.native_language === "string") update.native_language = data.native_language;
  if (typeof data.humor_level === "string") update.humor_level = data.humor_level;
  if (typeof data.exam_mode === "boolean") update.exam_mode = data.exam_mode;

  await dbUpdate("profiles", update, "user_id", userId);
  return NextResponse.json({ ok: true });
}
