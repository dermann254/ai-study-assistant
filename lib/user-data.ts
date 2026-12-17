import fs from "node:fs";
import path from "node:path";
import { getDb, ensureUserMaterialsDir, userMaterialsDir } from "@/lib/db";

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function yesterdayIsoDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function touchProgress(userId: string, targetLanguage: string, cefrLevel: string): void {
  const db = getDb();
  const today = todayIsoDate();
  const row = db
    .prepare("SELECT streak_days, last_active_date FROM user_progress WHERE user_id = ? AND target_language = ?")
    .get(userId, targetLanguage) as any;
  let streak = 1;
  if (row) {
    if (row.last_active_date === today) {
      streak = Number(row.streak_days ?? 0) || 1;
    } else if (row.last_active_date === yesterdayIsoDate()) {
      streak = (Number(row.streak_days ?? 0) || 0) + 1;
    } else {
      streak = 1;
    }
    db.prepare(
      "UPDATE user_progress SET cefr_level = ?, streak_days = ?, last_active_date = ?, updated_at = ? WHERE user_id = ? AND target_language = ?",
    ).run(cefrLevel, streak, today, new Date().toISOString(), userId, targetLanguage);
  } else {
    db.prepare(
      "INSERT INTO user_progress (user_id, target_language, cefr_level, streak_days, last_active_date, completed_chapters, skill_mastery, updated_at) VALUES (?, ?, ?, ?, ?, '[]', '{}', ?)",
    ).run(userId, targetLanguage, cefrLevel, streak, today, new Date().toISOString());
  }
}

export function moveDirSync(src: string, dst: string): void {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (!fs.existsSync(dst)) {
    fs.renameSync(src, dst);
    return;
  }
  // Merge contents.
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      moveDirSync(from, to);
    } else if (!fs.existsSync(to)) {
      fs.renameSync(from, to);
    }
  }
  try {
    fs.rmdirSync(src);
  } catch {
    // ignore
  }
}

export function migrateGuestUser(guestId: string, targetId: string): void {
  if (guestId === targetId) return;
  const db = getDb();
  const now = new Date().toISOString();

  // Materials
  db.prepare("UPDATE materials SET owner_user_id = ?, updated_at = ? WHERE owner_user_id = ?").run(targetId, now, guestId);

  // Review cards: insert missing.
  const guestCards = db.prepare("SELECT * FROM review_cards WHERE user_id = ?").all(guestId) as any[];
  const insertCard = db.prepare(
    "INSERT OR IGNORE INTO review_cards (id, user_id, language_code, language_name, locale, said, fix, why, source, material_title, created_at, due_at, interval_days, successes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  for (const card of guestCards) {
    insertCard.run(
      card.id,
      targetId,
      card.language_code,
      card.language_name,
      card.locale,
      card.said,
      card.fix,
      card.why,
      card.source,
      card.material_title,
      card.created_at,
      card.due_at,
      card.interval_days,
      card.successes,
    );
  }
  db.prepare("DELETE FROM review_cards WHERE user_id = ?").run(guestId);

  // Progress: merge.
  const guestProgress = db.prepare("SELECT * FROM user_progress WHERE user_id = ?").all(guestId) as any[];
  for (const progress of guestProgress) {
    const existing = db
      .prepare("SELECT completed_chapters, streak_days, last_active_date FROM user_progress WHERE user_id = ? AND target_language = ?")
      .get(targetId, progress.target_language) as any;
    if (!existing) {
      db.prepare(
        "INSERT INTO user_progress (user_id, target_language, cefr_level, streak_days, last_active_date, completed_chapters, skill_mastery, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ).run(
        targetId,
        progress.target_language,
        progress.cefr_level,
        progress.streak_days,
        progress.last_active_date,
        progress.completed_chapters,
        progress.skill_mastery,
        now,
      );
    } else {
      let merged: string[] = [];
      try {
        merged = Array.from(new Set([...JSON.parse(existing.completed_chapters || "[]"), ...JSON.parse(progress.completed_chapters || "[]")]));
      } catch {
        merged = [];
      }
      const streak = Math.max(Number(existing.streak_days ?? 0), Number(progress.streak_days ?? 0));
      db.prepare(
        "UPDATE user_progress SET completed_chapters = ?, streak_days = ?, updated_at = ? WHERE user_id = ? AND target_language = ?",
      ).run(JSON.stringify(merged), streak, now, targetId, progress.target_language);
    }
  }
  db.prepare("DELETE FROM user_progress WHERE user_id = ?").run(guestId);

  // Exam attempts: insert with new id if needed.
  const guestExams = db.prepare("SELECT * FROM exam_attempts WHERE user_id = ?").all(guestId) as any[];
  const insertExam = db.prepare(
    "INSERT OR IGNORE INTO exam_attempts (id, user_id, target_language, cefr_level, board, title, module_scores, total_score, passed, report, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  for (const exam of guestExams) {
    insertExam.run(
      exam.id,
      targetId,
      exam.target_language,
      exam.cefr_level,
      exam.board,
      exam.title,
      exam.module_scores,
      exam.total_score,
      exam.passed,
      exam.report,
      exam.created_at,
    );
  }
  db.prepare("DELETE FROM exam_attempts WHERE user_id = ?").run(guestId);

  // Files
  moveDirSync(userMaterialsDir(guestId), userMaterialsDir(targetId));

  // Delete guest user
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(guestId);
  db.prepare("DELETE FROM users WHERE id = ?").run(guestId);
}

export function ingestGuestData(userId: string, guestData: any): void {
  if (!guestData || typeof guestData !== "object") return;
  const db = getDb();
  const now = new Date().toISOString();

  if (guestData.settings && typeof guestData.settings === "object") {
    const targetLanguage = typeof guestData.settings.targetLanguage === "string" ? guestData.settings.targetLanguage : null;
    const cefrLevel = typeof guestData.settings.cefrLevel === "string" ? guestData.settings.cefrLevel : null;
    if (targetLanguage || cefrLevel) {
      db.prepare(
        "UPDATE users SET target_language = COALESCE(?, target_language), cefr_level = COALESCE(?, cefr_level), updated_at = ? WHERE id = ?",
      ).run(targetLanguage, cefrLevel, now, userId);
    }
  }

  if (Array.isArray(guestData.cards)) {
    const insertCard = db.prepare(
      "INSERT OR IGNORE INTO review_cards (id, user_id, language_code, language_name, locale, said, fix, why, source, material_title, created_at, due_at, interval_days, successes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    );
    for (const card of guestData.cards) {
      if (!card || typeof card !== "object") continue;
      insertCard.run(
        String(card.id ?? `rc_${cryptoRandom()}`),
        userId,
        card.languageCode ?? null,
        String(card.languageName ?? "German"),
        card.locale ?? null,
        String(card.said ?? ""),
        String(card.fix ?? ""),
        String(card.why ?? ""),
        card.source ?? null,
        card.materialTitle ?? null,
        String(card.createdAt ?? now),
        card.dueAt ?? null,
        Number(card.intervalDays ?? 1),
        Number(card.successes ?? 0),
      );
    }
  }
}

function cryptoRandom(): string {
  return Math.random().toString(36).slice(2);
}
