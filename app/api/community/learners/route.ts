import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

interface UserRow {
  id: string;
  display_name: string;
  target_language: string;
  cefr_level: string;
  is_public_profile: number;
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const url = new URL(request.url);
  const language = url.searchParams.get("language");
  const level = url.searchParams.get("level");
  const db = getDb();
  let sql = "SELECT id, display_name, target_language, cefr_level, is_public_profile FROM users WHERE 1=1";
  const params: (string | number)[] = [];
  if (language) { sql += " AND target_language = ?"; params.push(language); }
  if (level) { sql += " AND cefr_level = ?"; params.push(level); }
  sql += " ORDER BY updated_at DESC LIMIT 20";
  const rows = db.prepare(sql).all(...params) as unknown as UserRow[];
  const learners = rows.map((row) => ({
    id: String(row.id),
    displayName: String(row.display_name),
    targetLanguage: String(row.target_language),
    cefrLevel: String(row.cefr_level),
    isPublic: Boolean(row.is_public_profile),
  }));
  return NextResponse.json({ learners });
}
