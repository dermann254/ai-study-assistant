import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

interface MessageRow {
  id: string;
  room_id: string;
  user_id: string;
  target_language: string | null;
  cefr_level: string | null;
  body: string;
  created_at: string;
  display_name: string | null;
}

interface MessageBody {
  room?: string;
  body?: string;
  targetLanguage?: string;
  cefrLevel?: string;
  guestName?: string;
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const url = new URL(request.url);
  const room = url.searchParams.get("room") || "general";
  const db = getDb();
  const rows = db.prepare("SELECT p.*, u.display_name AS display_name FROM community_posts p LEFT JOIN users u ON u.id = p.user_id WHERE p.room_id = ? ORDER BY p.created_at DESC LIMIT 50").all(room) as unknown as MessageRow[];
  const messages = rows.reverse().map((row) => ({
    id: String(row.id),
    roomId: String(row.room_id ?? room),
    userId: String(row.user_id),
    displayName: String(row.display_name ?? row.user_id),
    targetLanguage: row.target_language ? String(row.target_language) : null,
    cefrLevel: row.cefr_level ? String(row.cefr_level) : null,
    body: String(row.body),
    createdAt: String(row.created_at),
  }));
  return NextResponse.json({ messages });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as MessageBody;
  const room = String(data?.room ?? "general").slice(0, 64);
  const text = String(data?.body ?? "").trim().slice(0, 1000);
  if (!text) return apiError(400, "empty_message", "Write a message first.");
  const db = getDb();
  const now = new Date().toISOString();
  const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const userId = user?.id ?? String(data?.guestName ?? "guest").slice(0, 40);
  db.prepare("INSERT INTO community_posts (id, room_id, user_id, target_language, cefr_level, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    id,
    room,
    userId,
    user?.targetLanguage ?? data?.targetLanguage ?? null,
    user?.cefrLevel ?? data?.cefrLevel ?? null,
    text,
    now,
  );
  return NextResponse.json({ ok: true, id });
}
