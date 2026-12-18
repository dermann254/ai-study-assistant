import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb, dbSelectOne, dbInsert, dbUpdate } from "@/lib/db";
import { touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface ProgressBody {
  targetLanguage?: string;
  cefrLevel?: string;
  completedChapter?: string;
  skillMastery?: Record<string, unknown>;
}

function safeJson(value: string | null | undefined, fallback: unknown) {
  try {
    return value ? JSON.parse(String(value)) : fallback;
  } catch {
    return fallback;
  }
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const url = new URL(request.url);
  const language = url.searchParams.get("language") || user.targetLanguage;
  const sb = getDb();
  const { data: rows } = await sb
    .from("user_progress")
    .select("*")
    .eq("user_id", user.id)
    .eq("target_language", language);
  const row = (rows ?? [])[0];
  return NextResponse.json({
    progress: row
      ? {
          userId: user.id,
          targetLanguage: String(row.target_language),
          cefrLevel: String(row.cefr_level),
          streakDays: Number(row.streak_days ?? 0),
          lastActiveDate: row.last_active_date ? String(row.last_active_date) : null,
          completedChapters: safeJson(row.completed_chapters, []),
          skillMastery: safeJson(row.skill_mastery, {}),
        }
      : null,
  });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as ProgressBody;
  const targetLanguage = typeof data?.targetLanguage === "string" ? data.targetLanguage : user.targetLanguage;
  const cefrLevel = typeof data?.cefrLevel === "string" ? data.cefrLevel : user.cefrLevel;
  const now = new Date().toISOString();
  await touchProgress(user.id, targetLanguage, cefrLevel);

  if (typeof data?.completedChapter === "string" && data.completedChapter) {
    const { data: rows } = await getDb()
      .from("user_progress")
      .select("completed_chapters")
      .eq("user_id", user.id)
      .eq("target_language", targetLanguage);
    const current = safeJson((rows ?? [])[0]?.completed_chapters, []);
    if (!current.includes(data.completedChapter)) {
      current.push(data.completedChapter);
      await dbUpdate(
        "user_progress",
        { completed_chapters: JSON.stringify(current), updated_at: now },
        "user_id",
        user.id,
        "target_language",
        targetLanguage,
      );
    }
  }

  if (data?.skillMastery && typeof data.skillMastery === "object") {
    const { data: rows } = await getDb()
      .from("user_progress")
      .select("skill_mastery")
      .eq("user_id", user.id)
      .eq("target_language", targetLanguage);
    const current = safeJson((rows ?? [])[0]?.skill_mastery, {});
    const merged = { ...current, ...data.skillMastery };
    await dbUpdate(
      "user_progress",
      { skill_mastery: JSON.stringify(merged), updated_at: now },
      "user_id",
      user.id,
      "target_language",
      targetLanguage,
    );
  }

  return NextResponse.json({ ok: true });
}
