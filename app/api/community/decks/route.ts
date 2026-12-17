import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

interface DeckRow {
  id: string;
  owner_user_id: string;
  target_language: string;
  cefr_level: string | null;
  title: string;
  cards: string;
  is_public: number;
  created_at: string;
  owner_name: string | null;
}

interface DeckBody {
  title?: string;
  cards?: unknown[];
  language?: string;
  level?: string;
  isPublic?: boolean;
}

interface DeckCardInput {
  front?: string;
  back?: string;
}

function safeJson(value: string | null, fallback: unknown) {
  try {
    return value ? JSON.parse(String(value)) : fallback;
  } catch {
    return fallback;
  }
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const url = new URL(request.url);
  const language = url.searchParams.get("language");
  const level = url.searchParams.get("level");
  const db = getDb();
  let sql = "SELECT d.*, u.display_name AS owner_name FROM shared_decks d JOIN users u ON u.id = d.owner_user_id WHERE d.is_public = 1";
  const params: (string | number)[] = [];
  if (language) { sql += " AND d.target_language = ?"; params.push(language); }
  if (level) { sql += " AND d.cefr_level = ?"; params.push(level); }
  sql += " ORDER BY d.created_at DESC LIMIT 50";
  const rows = db.prepare(sql).all(...params) as unknown as DeckRow[];
  const decks = rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    ownerId: String(row.owner_user_id),
    ownerName: String(row.owner_name ?? row.owner_user_id),
    targetLanguage: String(row.target_language),
    cefrLevel: row.cefr_level ? String(row.cefr_level) : null,
    cards: safeJson(row.cards, []),
    createdAt: String(row.created_at),
  }));
  return NextResponse.json({ decks });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "auth_required", "Sign in to share a deck.");
  const rl = checkRateLimit(`deck:${user.id}`, 5, 10 * 60 * 1000);
  if (!rl.allowed) return apiError(429, "rate_limited", "Too many decks. Try again later.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "Invalid JSON.");
  const data = body.data as DeckBody;
  const title = String(data?.title ?? "").trim().slice(0, 120);
  if (!title) return apiError(400, "empty_title", "Give the deck a title.");
  const rawCards = Array.isArray(data?.cards) ? data.cards : [];
  const cards = rawCards
    .map((card) => ({ front: String((card as DeckCardInput)?.front ?? "").trim().slice(0, 200), back: String((card as DeckCardInput)?.back ?? "").trim().slice(0, 200) }))
    .filter((card) => card.front && card.back)
    .slice(0, 100);
  if (cards.length === 0) return apiError(400, "empty_cards", "Add at least one card.");
  const db = getDb();
  const now = new Date().toISOString();
  const id = `deck_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  db.prepare("INSERT INTO shared_decks (id, owner_user_id, target_language, cefr_level, title, cards, is_public, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    id,
    user.id,
    String(data?.language ?? user.targetLanguage ?? "de"),
    String(data?.level ?? user.cefrLevel ?? ""),
    title,
    JSON.stringify(cards),
    data?.isPublic === false ? 0 : 1,
    now,
  );
  return NextResponse.json({ ok: true, id });
}
