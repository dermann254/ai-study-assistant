import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

interface ReviewCardRow {
  id: string;
  user_id: string;
  language_code: string | null;
  language_name: string;
  locale: string | null;
  said: string;
  fix: string;
  why: string;
  source: string | null;
  material_title: string | null;
  created_at: string;
  due_at: string | null;
  interval_days: number;
  successes: number;
}

interface ReviewCardBody {
  cards?: unknown[];
}

interface CardInput {
  id?: string;
  languageCode?: string;
  languageName?: string;
  locale?: string;
  said?: string;
  fix?: string;
  why?: string;
  source?: string;
  materialTitle?: string;
  createdAt?: number;
  dueAt?: number;
  intervalDays?: number;
  successes?: number;
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const db = getDb();
  const rows = db.prepare("SELECT * FROM review_cards WHERE user_id = ? ORDER BY created_at DESC").all(user.id) as unknown as ReviewCardRow[];
  const cards = rows.map((row) => ({
    id: String(row.id),
    languageCode: row.language_code ? String(row.language_code) : null,
    languageName: String(row.language_name),
    locale: row.locale ? String(row.locale) : null,
    said: String(row.said),
    fix: String(row.fix),
    why: String(row.why),
    source: row.source ? String(row.source) : null,
    materialTitle: row.material_title ? String(row.material_title) : null,
    createdAt: String(row.created_at),
    dueAt: row.due_at ? String(row.due_at) : null,
    intervalDays: Number(row.interval_days ?? 1),
    successes: Number(row.successes ?? 0),
  }));
  return NextResponse.json({ cards });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as ReviewCardBody;
  const cards = Array.isArray(data?.cards) ? data.cards : [];
  const db = getDb();
  const now = new Date().toISOString();
  const deleteStmt = db.prepare("DELETE FROM review_cards WHERE user_id = ?");
  const insertStmt = db.prepare(
    "INSERT OR REPLACE INTO review_cards (id, user_id, language_code, language_name, locale, said, fix, why, source, material_title, created_at, due_at, interval_days, successes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  db.exec("BEGIN");
  try {
    deleteStmt.run(user.id);
    for (const card of cards) {
      if (!card || typeof card !== "object") continue;
      const c = card as CardInput;
      insertStmt.run(
        String(c.id ?? `rc_${Math.random().toString(36).slice(2)}`),
        user.id,
        c.languageCode ?? null,
        String(c.languageName ?? "German"),
        c.locale ?? null,
        String(c.said ?? ""),
        String(c.fix ?? ""),
        String(c.why ?? ""),
        c.source ?? null,
        c.materialTitle ?? null,
        String(c.createdAt ?? now),
        c.dueAt ?? null,
        Number(c.intervalDays ?? 1),
        Number(c.successes ?? 0),
      );
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return NextResponse.json({ ok: true });
}
