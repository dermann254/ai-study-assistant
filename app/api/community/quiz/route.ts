import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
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

interface QuizSessionRow {
  id: string;
  room_id: string;
  deck_id: string;
  creator_user_id: string;
  target_language: string;
  cefr_level: string | null;
  started_at: string;
  ends_at: string;
  status: string;
}

interface SharedDeckRow {
  id: string;
  title: string;
  cards: string;
  target_language: string;
  cefr_level: string | null;
}

interface QuizAnswerRow {
  user_id: string;
  total: number | null;
  correct: number | null;
}

interface UserNameRow {
  id: string;
  display_name: string;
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
  const db = getDb();
  // Expire any sessions whose end time has passed so they never block a new quiz.
  const now = Date.now();
  const sessions = db.prepare("SELECT id, ends_at, status FROM community_quiz_sessions WHERE room_id = ? AND status = 'active'").all(room) as unknown as QuizSessionRow[];
  for (const s of sessions) {
    if (new Date(String(s.ends_at)).getTime() <= now) {
      db.prepare("UPDATE community_quiz_sessions SET status = 'ended' WHERE id = ?").run(s.id);
    }
  }
  const session = db.prepare("SELECT * FROM community_quiz_sessions WHERE room_id = ? ORDER BY started_at DESC LIMIT 1").get(room) as unknown as QuizSessionRow | undefined;
  if (!session) return NextResponse.json({ session: null });
  const ends = new Date(String(session.ends_at)).getTime();
  if (now >= ends && session.status === "active") {
    db.prepare("UPDATE community_quiz_sessions SET status = 'ended' WHERE id = ?").run(session.id);
    session.status = "ended";
  }
  const deck = db.prepare("SELECT * FROM shared_decks WHERE id = ?").get(session.deck_id) as unknown as SharedDeckRow | undefined;
  const cards = deck ? safeJson(deck.cards, []) : [];
  const answerRows = db.prepare("SELECT user_id, COUNT(*) AS total, SUM(correct) AS correct FROM community_quiz_answers WHERE session_id = ? GROUP BY user_id").all(session.id) as unknown as QuizAnswerRow[];
  const userIds = answerRows.map((r) => String(r.user_id));
  const names = new Map<string, string>();
  if (userIds.length) {
    const placeholders = userIds.map(() => "?").join(",");
    const rows = db.prepare(`SELECT id, display_name FROM users WHERE id IN (${placeholders})`).all(...userIds) as unknown as UserNameRow[];
    for (const row of rows) names.set(String(row.id), String(row.display_name));
  }
  const leaderboard = answerRows.map((r) => ({
    userId: String(r.user_id),
    displayName: names.get(String(r.user_id)) ?? String(r.user_id),
    answered: Number(r.total ?? 0),
    correct: Number(r.correct ?? 0),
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
  const db = getDb();

  if (data?.action === "start") {
    const room = String(data?.room ?? "general").slice(0, 64);
    const deckId = String(data?.deckId ?? "").trim();
    if (!deckId) return apiError(400, "missing_deck", "Choose a deck.");
    const deck = db.prepare("SELECT * FROM shared_decks WHERE id = ?").get(deckId) as SharedDeckRow | undefined;
    if (!deck) return apiError(404, "deck_not_found", "Deck not found.");
    const rl = checkRateLimit(`quiz-start:${user.id}`, 1, 5 * 60 * 1000);
    if (!rl.allowed) return apiError(429, "rate_limited", "You can start one quiz every 5 minutes.");
    // End any existing active session for this room so an old quiz never blocks a new one.
    db.prepare("UPDATE community_quiz_sessions SET status = 'ended' WHERE room_id = ? AND status = 'active'").run(room);
    const now = new Date();
    const ends = new Date(now.getTime() + 5 * 60 * 1000);
    const id = `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    db.prepare("INSERT INTO community_quiz_sessions (id, room_id, deck_id, creator_user_id, target_language, cefr_level, started_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      id,
      room,
      deckId,
      user.id,
      String(deck.target_language),
      deck.cefr_level ? String(deck.cefr_level) : null,
      now.toISOString(),
      ends.toISOString(),
      "active",
    );
    return NextResponse.json({ ok: true, sessionId: id, endsAt: ends.toISOString() });
  }

  if (data?.action === "answer") {
    const sessionId = String(data?.sessionId ?? "").trim();
    const cardIndex = Number(data?.cardIndex);
    const answer = String(data?.answer ?? "").trim().slice(0, 200);
    if (!sessionId || !Number.isInteger(cardIndex) || cardIndex < 0) return apiError(400, "invalid_answer", "Invalid answer.");
    const session = db.prepare("SELECT * FROM community_quiz_sessions WHERE id = ?").get(sessionId) as QuizSessionRow | undefined;
    if (!session) return apiError(404, "session_not_found", "Quiz not found.");
    if (new Date(String(session.ends_at)).getTime() <= Date.now()) {
      db.prepare("UPDATE community_quiz_sessions SET status = 'ended' WHERE id = ?").run(sessionId);
      return apiError(410, "quiz_ended", "The quiz has ended.");
    }
    const deck = db.prepare("SELECT * FROM shared_decks WHERE id = ?").get(session.deck_id) as unknown as SharedDeckRow | undefined;
    const cards = deck ? safeJson(deck.cards, []) : [];
    if (cardIndex >= cards.length) return apiError(400, "invalid_card", "Invalid card.");
    const correct = String(cards[cardIndex]?.back ?? "").trim().toLowerCase() === answer.toLowerCase() ? 1 : 0;
    const id = `ans_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      db.prepare("INSERT INTO community_quiz_answers (id, session_id, user_id, card_index, answer, correct, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        id,
        sessionId,
        user.id,
        cardIndex,
        answer,
        correct,
        nowIso(),
      );
    } catch {
      db.prepare("UPDATE community_quiz_answers SET answer = ?, correct = ? WHERE session_id = ? AND user_id = ? AND card_index = ?").run(answer, correct, sessionId, user.id, cardIndex);
    }
    return NextResponse.json({ ok: true, correct: Boolean(correct) });
  }

  return apiError(400, "unknown_action", "Unknown action.");
}
