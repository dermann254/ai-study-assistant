import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { dbDelete, dbInsert, dbSelect } from "@/lib/db";

export const runtime = "nodejs";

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

  try {
    const rows = await dbSelect("review_cards", "*", "user_id", user.id, undefined, undefined, { column: "created_at", ascending: false });
    const cards = rows.map((row: any) => ({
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
  } catch (error) {
    console.error("review_cards GET error:", error);
    return apiError(500, "db_error", String(error));
  }
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in first.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
  const data = body.data as ReviewCardBody;
  if (!Array.isArray(data.cards) || data.cards.length > 5000) return apiError(400, "invalid_cards", "cards must be an array of at most 5000 valid review cards.");
  const cards = data.cards;
  const ids = new Set<string>();
  for (const card of cards) {
    if (!card || typeof card !== "object" || Array.isArray(card)) return apiError(400, "invalid_cards", "Each review card must be an object.");
    const c = card as CardInput;
    if (typeof c.id !== "string" || !c.id.trim() || ids.has(c.id) || typeof c.fix !== "string" || !c.fix.trim() || typeof c.languageName !== "string" || !c.languageName.trim()) return apiError(400, "invalid_cards", "Each review card needs a unique id, languageName and fix.");
    ids.add(c.id);
    for (const value of [c.createdAt, c.dueAt]) {
      if (value != null && !Number.isFinite(new Date(value).getTime())) return apiError(400, "invalid_cards", "Review card dates must be valid timestamps.");
    }
    for (const value of [c.intervalDays, c.successes]) {
      if (value != null && (typeof value !== "number" || !Number.isFinite(value) || value < 0)) return apiError(400, "invalid_cards", "Review scheduling values must be non-negative numbers.");
    }
  }
  const now = new Date().toISOString();

  // Delete existing cards for this user.
  await dbDelete("review_cards", "user_id", user.id);

  // Insert new cards.
  for (const card of cards) {
    if (!card || typeof card !== "object") continue;
    const c = card as CardInput;
    await dbInsert("review_cards", {
      id: String(c.id ?? `rc_${Math.random().toString(36).slice(2)}`),
      user_id: user.id,
      language_code: c.languageCode ?? null,
      language_name: String(c.languageName ?? "German"),
      locale: c.locale ?? null,
      said: String(c.said ?? ""),
      fix: String(c.fix ?? ""),
      why: String(c.why ?? ""),
      source: c.source ?? null,
      material_title: c.materialTitle ?? null,
      created_at: c.createdAt
        ? (typeof c.createdAt === "number" ? new Date(c.createdAt).toISOString() : String(c.createdAt))
        : now,
      due_at: c.dueAt
        ? (typeof c.dueAt === "number" ? new Date(c.dueAt).toISOString() : String(c.dueAt))
        : null,
      interval_days: Number(c.intervalDays ?? 1),
      successes: Number(c.successes ?? 0),
    });
  }
  return NextResponse.json({ ok: true });
}