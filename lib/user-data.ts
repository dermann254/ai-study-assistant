import fs from "node:fs";
import path from "node:path";
import {
  getDb,
  dbInsert,
  dbSelectOne,
  dbSelect,
  dbUpdate,
  dbDelete,
  ensureUserMaterialsDir,
  userMaterialsDir,
} from "@/lib/db";

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function yesterdayIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function touchProgress(userId: string, targetLanguage: string, cefrLevel: string): Promise<void> {
  const sb = getDb();
  const today = todayIsoDate();
  // Note: user_progress has composite key (user_id, target_language); Supabase eq only filters one column.
  // We fetch all for this user and filter in JS.
  const allRows = await dbSelect("user_progress", "*", "user_id", userId);
  const row = allRows.find((r: any) => r.target_language === targetLanguage);
  let streak = 1;
  if (row) {
    if (row.last_active_date === today) {
      streak = Number(row.streak_days ?? 0) || 1;
    } else if (row.last_active_date === yesterdayIsoDate()) {
      streak = (Number(row.streak_days ?? 0) || 0) + 1;
    } else {
      streak = 1;
    }
    await dbUpdate(
      "user_progress",
      { cefr_level: cefrLevel, streak_days: streak, last_active_date: today, updated_at: new Date().toISOString() },
      "user_id",
      userId,
      "target_language",
      targetLanguage,
    );
    // Supabase dbUpdate with eq on non-unique column updates all matches; that's OK here.
  } else {
    await dbInsert("user_progress", {
      user_id: userId,
      target_language: targetLanguage,
      cefr_level: cefrLevel,
      streak_days: streak,
      last_active_date: today,
      completed_chapters: "[]",
      skill_mastery: "{}",
      updated_at: new Date().toISOString(),
    });
  }
}

export function moveDirSync(src: string, dst: string): void {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (!fs.existsSync(dst)) {
    try {
      fs.renameSync(src, dst);
    } catch {
      // read-only fs; ignore
    }
    return;
  }
  try {
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
      const from = path.join(src, entry.name);
      const to = path.join(dst, entry.name);
      if (entry.isDirectory()) {
        moveDirSync(from, to);
      } else if (!fs.existsSync(to)) {
        try {
          fs.renameSync(from, to);
        } catch {
          // ignore
        }
      }
    }
    try {
      fs.rmdirSync(src);
    } catch {
      // ignore
    }
  } catch {
    // ignore
  }
}

export async function migrateGuestUser(guestId: string, targetId: string): Promise<void> {
  if (guestId === targetId) return;
  const sb = getDb();
  const now = new Date().toISOString();

  // Materials
  await sb.from("materials").update({ owner_user_id: targetId, updated_at: now }).eq("owner_user_id", guestId);

  // Review cards: insert missing.
  const guestCards = await dbSelect("review_cards", "*", "user_id", guestId);
  for (const card of guestCards) {
    await dbInsert("review_cards", {
      id: card.id,
      user_id: targetId,
      language_code: card.language_code,
      language_name: card.language_name,
      locale: card.locale,
      said: card.said,
      fix: card.fix,
      why: card.why,
      source: card.source,
      material_title: card.material_title,
      created_at: card.created_at,
      due_at: card.due_at,
      interval_days: card.interval_days,
      successes: card.successes,
    });
  }
  await dbDelete("review_cards", "user_id", guestId);

  // Progress: merge.
  const guestProgress = await dbSelect("user_progress", "*", "user_id", guestId);
  for (const progress of guestProgress) {
    const allTargetProgress = await dbSelect("user_progress", "*", "user_id", targetId);
    const existing = allTargetProgress.find((p: any) => p.target_language === progress.target_language);
    if (!existing) {
      await dbInsert("user_progress", {
        user_id: targetId,
        target_language: progress.target_language,
        cefr_level: progress.cefr_level,
        streak_days: progress.streak_days,
        last_active_date: progress.last_active_date,
        completed_chapters: progress.completed_chapters,
        skill_mastery: progress.skill_mastery,
        updated_at: now,
      });
    } else {
      let merged: string[] = [];
      try {
        merged = Array.from(
          new Set([
            ...JSON.parse(existing.completed_chapters || "[]"),
            ...JSON.parse(progress.completed_chapters || "[]"),
          ]),
        );
      } catch {
        merged = [];
      }
      const streak = Math.max(Number(existing.streak_days ?? 0), Number(progress.streak_days ?? 0));
      await dbUpdate(
        "user_progress",
        { completed_chapters: JSON.stringify(merged), streak_days: streak, updated_at: now },
        "user_id",
        targetId,
        "target_language",
        progress.target_language,
      );
    }
  }
  await dbDelete("user_progress", "user_id", guestId);

  // Exam attempts
  const guestExams = await dbSelect("exam_attempts", "*", "user_id", guestId);
  for (const exam of guestExams) {
    await dbInsert("exam_attempts", {
      id: exam.id,
      user_id: targetId,
      target_language: exam.target_language,
      cefr_level: exam.cefr_level,
      board: exam.board,
      title: exam.title,
      module_scores: exam.module_scores,
      total_score: exam.total_score,
      passed: exam.passed,
      report: exam.report,
      created_at: exam.created_at,
    });
  }
  await dbDelete("exam_attempts", "user_id", guestId);

  // Files
  moveDirSync(userMaterialsDir(guestId), userMaterialsDir(targetId));

  // Delete guest user
  await dbDelete("sessions", "user_id", guestId);
  await dbDelete("users", "id", guestId);
}

export async function ingestGuestData(userId: string, guestData: any): Promise<void> {
  if (!guestData || typeof guestData !== "object") return;
  const sb = getDb();
  const now = new Date().toISOString();

  if (guestData.settings && typeof guestData.settings === "object") {
    const targetLanguage = typeof guestData.settings.targetLanguage === "string" ? guestData.settings.targetLanguage : null;
    const cefrLevel = typeof guestData.settings.cefrLevel === "string" ? guestData.settings.cefrLevel : null;
    if (targetLanguage || cefrLevel) {
      const updateData: any = { updated_at: now };
      if (targetLanguage) updateData.target_language = targetLanguage;
      if (cefrLevel) updateData.cefr_level = cefrLevel;
      await dbUpdate("users", updateData, "id", userId);
    }
  }

  if (Array.isArray(guestData.cards)) {
    for (const card of guestData.cards) {
      if (!card || typeof card !== "object") continue;
      await dbInsert("review_cards", {
        id: String(card.id ?? `rc_${Math.random().toString(36).slice(2)}`),
        user_id: userId,
        language_code: card.languageCode ?? null,
        language_name: String(card.languageName ?? "German"),
        locale: card.locale ?? null,
        said: String(card.said ?? ""),
        fix: String(card.fix ?? ""),
        why: String(card.why ?? ""),
        source: card.source ?? null,
        material_title: card.materialTitle ?? null,
        created_at: String(card.createdAt ?? now),
        due_at: card.dueAt ?? null,
        interval_days: Number(card.intervalDays ?? 1),
        successes: Number(card.successes ?? 0),
      });
    }
  }
}
