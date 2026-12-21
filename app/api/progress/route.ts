import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { dbUpdate, dbSelectWhere } from "@/lib/db";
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

  try {
    const rows = await dbSelectWhere(
      "user_progress",
      "*",
      [["user_id", user.id], ["target_language", language]],
    );
    const row = rows[0];
    return NextResponse.json({
      progress: row
        ? {
            userId: user.id,
            targetLanguage: String(row.target_language),
            cefrLevel: String(row.cefr_level),
            streakDays: Number(row.streak_days ?? 0),
            lastActiveDate: row.last_active_date ? String(row.last_active_date) : null,
            activityDates: safeJson(row.activity_dates, []),
            completedChapters: safeJson(row.completed_chapters, []),
            skillMastery: safeJson(row.skill_mastery, {}),
          }
        : null,
    });
  } catch (error) {
    console.error("progress GET error:", error);
    return apiError(500, "db_error", String(error));
  }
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
    const rows = await dbSelectWhere(
      "user_progress",
      "completed_chapters",
      [["user_id", user.id], ["target_language", targetLanguage]],
    );
    const current = safeJson(rows[0]?.completed_chapters, []);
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
    const rows = await dbSelectWhere(
      "user_progress",
      "skill_mastery",
      [["user_id", user.id], ["target_language", targetLanguage]],
    );
    const current = safeJson(rows[0]?.skill_mastery, {});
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