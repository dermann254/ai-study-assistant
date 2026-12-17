import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { touchProgress } from "@/lib/user-data";

export const runtime = "nodejs";

interface ProgressRow {
  user_id: string;
  target_language: string;
  cefr_level: string;
  streak_days: number;
  last_active_date: string | null;
  completed_chapters: string;
  skill_mastery: string;
  updated_at: string;
}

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
  const db = getDb();
  const row = db.prepare("SELECT * FROM user_progress WHERE user_id = ? AND target_language = ?").get(user.id, language) as unknown as ProgressRow | undefined;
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
  const db = getDb();
  const now = new Date().toISOString();
  touchProgress(user.id, targetLanguage, cefrLevel);

  if (typeof data?.completedChapter === "string" && data.completedChapter) {
    const row = db.prepare("SELECT completed_chapters FROM user_progress WHERE user_id = ? AND target_language = ?").get(user.id, targetLanguage) as unknown as { completed_chapters: string | null } | undefined;
    const current = safeJson(row?.completed_chapters, []);
    if (!current.includes(data.completedChapter)) {
      current.push(data.completedChapter);
      db.prepare("UPDATE user_progress SET completed_chapters = ?, updated_at = ? WHERE user_id = ? AND target_language = ?").run(
        JSON.stringify(current),
        now,
        user.id,
        targetLanguage,
      );
    }
  }

  if (data?.skillMastery && typeof data.skillMastery === "object") {
    const row = db.prepare("SELECT skill_mastery FROM user_progress WHERE user_id = ? AND target_language = ?").get(user.id, targetLanguage) as unknown as { skill_mastery: string | null } | undefined;
    const current = safeJson(row?.skill_mastery, {});
    const merged = { ...current, ...data.skillMastery };
    db.prepare("UPDATE user_progress SET skill_mastery = ?, updated_at = ? WHERE user_id = ? AND target_language = ?").run(
      JSON.stringify(merged),
      now,
      user.id,
      targetLanguage,
    );
  }

  return NextResponse.json({ ok: true });
}
