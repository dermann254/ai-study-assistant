import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb, dbInsert } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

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

  const sb = getDb();
  let qb = sb.from("shared_decks").select("*").eq("is_public", 1);
  if (language) qb = qb.eq("target_language", language);
  if (level) qb = qb.eq("cefr_level", level);
  qb = qb.order("created_at", { ascending: false }).limit(50);
  const { data: rows, error } = await qb;
  if (error) throw error;
  const decks = (rows ?? []).map((row: any) => ({
    id: String(row.id),
    title: String(row.title),
    ownerId: String(row.owner_user_id),
    ownerName: String(row.owner_user_id),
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
  const now = new Date().toISOString();
  const id = `deck_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await dbInsert("shared_decks", {
    id,
    owner_user_id: user.id,
    target_language: String(data?.language ?? user.targetLanguage ?? "de"),
    cefr_level: String(data?.level ?? user.cefrLevel ?? ""),
    title,
    cards: JSON.stringify(cards),
    is_public: data?.isPublic === false ? 0 : 1,
    created_at: now,
  });
  return NextResponse.json({ ok: true, id });
}
