import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { dbSelectOne, dbUpdate } from "@/lib/db";

export const runtime = "nodejs";

interface ProfileBody {
  user_id?: string;
  target_language?: string;
  cefr_level?: string;
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("user_id");
  if (!userId) return apiError(400, "missing_user_id", "Provide a user_id.");
  const row = await dbSelectOne("users", "target_language, cefr_level", "id", userId);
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
  const existing = await dbSelectOne("users", "id", "id", userId);
  if (!existing) return apiError(404, "user_not_found", "User not found.");
  await dbUpdate(
    "users",
    {
      target_language: targetLanguage ?? null,
      cefr_level: cefrLevel ?? null,
      updated_at: new Date().toISOString(),
    },
    "id",
    userId,
  );
  return NextResponse.json({ ok: true });
}
