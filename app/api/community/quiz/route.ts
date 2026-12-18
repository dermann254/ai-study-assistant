import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb, dbInsert, dbSelectOne, dbSelect, dbUpdate, dbDelete } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

interface QuizBody {
  action?: string;
  room?: string;
  deckId?: string;
  sessionId?: string;
  cardIndex?: unknown;
  answer?: string;
}

function nowIso() { return new Date().toISOString(); }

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
  const room = url.searchParams.get("room") || "general";
  const sb = getDb();
  const now = Date.now();

  // Expire any sessions whose end time has passed.
  const { data: sessions, error: sessError } = await sb
    .from("community_quiz_sessions")
    .select("id, ends_at, status")
    .eq("room_id", room)
    .eq("status", "active");
  if (sessError) throw sessError;
  for (const s of (sessions ?? [])) {
    if (new Date(String(s.ends_at)).getTime() <= now) {
      await dbUpdate("community_quiz_sessions", { status: "ended" }, "id", s.id);
    }
  }

  const { data: sessionList } = await sb
    .from("community_quiz_sessions")
    .select("*")
    .eq("room_id", room)
    .order("started_at", { ascending: false })
    .limit(1);
  const session = (sessionList ?? [])[0];
  if (!session) return NextResponse.json({ session: null });

  const ends = new Date(String(session.ends_at)).getTime();
  if (now >= ends && session.status === "active") {
    await dbUpdate("community_quiz_sessions", { status: "ended" }, "id", session.id);
    session.status = "ended";
  }

  const { data: deckList } = await sb.from("shared_decks").select("*").eq("id", session.deck_id).limit(1);
  const deck = (deckList ?? [])[0];
  const cards = deck ? safeJson(deck.cards, []) : [];

  const { data: answerRows } = await sb
    .from("community_quiz_answers")
    .select("user_id, correct")
    .eq("session_id", session.id);
  const rows = (answerRows ?? []) as any[];
  // Aggregate per user
  const userMap = new Map<string, { total: number; correct: number }>();
  for (const r of rows) {
    const uid = String(r.user_id);
    const cur = userMap.get(uid) ?? { total: 0, correct: 0 };
    cur.total += 1;
    cur.correct += Number(r.correct ?? 0);
    userMap.set(uid, cur);
  }
  const userIds = Array.from(userMap.keys());
  const names = new Map<string, string>();
  if (userIds.length) {
    const { data: userRows } = await sb.from("users").select("id, display_name").in("id", userIds);
    for (const row of (userRows ?? [])) names.set(String(row.id), String(row.display_name));
  }
  const leaderboard = Array.from(userMap.entries()).map(([userId, stats]) => ({
    userId,
    displayName: names.get(userId) ?? userId,
    answered: stats.total,
    correct: stats.correct,
  })).sort((a, b) => b.correct - a.correct || b.answered - a.answered);

  return NextResponse.json({
    session: {
      id: String(session.id),
      roomId: String(session.room_id),
      deckId: String(session.deck_id),
      deckTitle: deck ? String(deck.title) : "",
      creatorId: String(session.creator_user_id),
      targetLanguage: String(session.target_language),
      cefrLevel: session.cefr_level ? String(session.cefr_level) : null,
      startedAt: String(session.started_at),
      endsAt: String(session.ends_at),
      status: String(session.status),
    },
    cards,
    leaderboard,
  });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "auth_required", "Sign in to use the quiz.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "Invalid JSON.");
  const data = body.data as QuizBody;
  const sb = getDb();

  if (data?.action === "start") {
    const room = String(data?.room ?? "general").slice(0, 64);
    const deckId = String(data?.deckId ?? "").trim();
    if (!deckId) return apiError(400, "missing_deck", "Choose a deck.");
    const { data: deckList } = await sb.from("shared_decks").select("*").eq("id", deckId).limit(1);
    const deck = (deckList ?? [])[0];
    if (!deck) return apiError(404, "deck_not_found", "Deck not found.");
    const rl = checkRateLimit(`quiz-start:${user.id}`, 1, 5 * 60 * 1000);
    if (!rl.allowed) return apiError(429, "rate_limited", "You can start one quiz every 5 minutes.");
    // End any existing active session for this room.
    await sb.from("community_quiz_sessions").update({ status: "ended" }).eq("room_id", room).eq("status", "active");
    const now = new Date();
    const ends = new Date(now.getTime() + 5 * 60 * 1000);
    const id = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await dbInsert("community_quiz_sessions", {
      id,
      room_id: room,
      deck_id: deckId,
      creator_user_id: user.id,
      target_language: String(deck.target_language),
      cefr_level: deck.cefr_level ? String(deck.cefr_level) : null,
      started_at: now.toISOString(),
      ends_at: ends.toISOString(),
      status: "active",
    });
    return NextResponse.json({ ok: true, sessionId: id, endsAt: ends.toISOString() });
  }

  if (data?.action === "answer") {
    const sessionId = String(data?.sessionId ?? "").trim();
    const cardIndex = Number(data?.cardIndex);
    const answer = String(data?.answer ?? "").trim().slice(0, 200);
    if (!sessionId || !Number.isInteger(cardIndex) || cardIndex < 0) return apiError(400, "invalid_answer", "Invalid answer.");
    const session = await dbSelectOne("community_quiz_sessions", "*", "id", sessionId);
    if (!session) return apiError(404, "session_not_found", "Quiz not found.");
    if (new Date(String(session.ends_at)).getTime() <= Date.now()) {
      await dbUpdate("community_quiz_sessions", { status: "ended" }, "id", sessionId);
      return apiError(410, "quiz_ended", "The quiz has ended.");
    }
    const { data: deckList2 } = await sb.from("shared_decks").select("*").eq("id", session.deck_id).limit(1);
    const deck = (deckList2 ?? [])[0];
    const cards = deck ? safeJson(deck.cards, []) : [];
    if (cardIndex >= cards.length) return apiError(400, "invalid_card", "Invalid card.");
    const correct = String(cards[cardIndex]?.back ?? "").trim().toLowerCase() === answer.toLowerCase() ? 1 : 0;
    const id = `ans_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      await dbInsert("community_quiz_answers", {
        id,
        session_id: sessionId,
        user_id: user.id,
        card_index: cardIndex,
        answer,
        correct,
        created_at: nowIso(),
      });
    } catch {
      await sb
        .from("community_quiz_answers")
        .update({ answer, correct })
        .eq("session_id", sessionId)
        .eq("user_id", user.id)
        .eq("card_index", cardIndex);
    }
    return NextResponse.json({ ok: true, correct: Boolean(correct) });
  }

  return apiError(400, "unknown_action", "Unknown action.");
}
