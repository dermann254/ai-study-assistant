import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

interface ProfileBody {
  user_id?: string;
  target_language?: string;
  cefr_level?: string;
}

interface UserSettingsRow {
  target_language: string | null;
  cefr_level: string | null;
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("user_id");
  if (!userId) return apiError(400, "missing_user_id", "Provide a user_id.");
  const db = getDb();
  const row = db.prepare("SELECT target_language, cefr_level FROM users WHERE id = ?").get(userId) as unknown as UserSettingsRow | undefined;
  if (!row) return apiError(404, "user_not_found", "User not found.");
  return NextResponse.json({
    targetLanguage: String(row.target_language ?? "de"),
    level: String(row.cefr_level ?? "A2"),
  });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as ProfileBody;
  const userId = typeof data?.user_id === "string" ? data.user_id : undefined;
  const targetLanguage = typeof data?.target_language === "string" ? data.target_language : undefined;
  const cefrLevel = typeof data?.cefr_level === "string" ? data.cefr_level : undefined;
  if (!userId) return apiError(400, "missing_user_id", "Provide a user_id.");
  const db = getDb();
  const row = db.prepare("SELECT id FROM users WHERE id = ?").get(userId) as unknown as { id: string } | undefined;
  if (!row) return apiError(404, "user_not_found", "User not found.");
  db.prepare(
    `UPDATE users SET
      target_language = COALESCE(?, target_language),
      cefr_level = COALESCE(?, cefr_level),
      updated_at = ?
     WHERE id = ?`,
  ).run(targetLanguage ?? null, cefrLevel ?? null, new Date().toISOString(), userId);
  return NextResponse.json({ ok: true });
}
