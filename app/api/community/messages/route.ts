import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb, dbInsert } from "@/lib/db";

function safeDisplayName(row: any, fallback: string): string {
  // Map ai_tutor user_id to friendly display name
  if (fallback === "ai_tutor") fallback = "AI Study Partner";
  return String(row.users_display_name ?? row.display_name ?? fallback);
}

export const runtime = "nodejs";

interface MessageBody {
  room?: string;
  body?: string;
  targetLanguage?: string;
  cefrLevel?: string;
  guestName?: string;
  id?: string;
}

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const url = new URL(request.url);
  const room = url.searchParams.get("room") || "general";

  const sql = getDb();
  const result = await sql`
    SELECT community_posts.*, users.display_name AS users_display_name
    FROM community_posts
    LEFT JOIN users ON community_posts.user_id = users.id
    WHERE community_posts.room_id = ${room}
    ORDER BY community_posts.created_at DESC
    LIMIT 50
  `;
  const rows = result as any[];
  const messages = rows.reverse().map((row: any) => ({
    id: String(row.id),
    roomId: String(row.room_id ?? room),
    userId: String(row.user_id),
    displayName: safeDisplayName(row, row.user_id),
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

  // Use deterministic ID if provided (e.g., seed-${channel}-1), else generate random
  const id = typeof data?.id === "string" && data.id.trim() ? data.id.trim().slice(0, 64) : `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Check if message with this ID already exists — prevents duplicates on remount
  const sql = getDb();
  const existing = (await sql`SELECT id FROM community_posts WHERE id = ${id} LIMIT 1`) as any[];
  if (existing.length > 0) {
    return NextResponse.json({ ok: true, id, duplicate: true });
  }

  const now = new Date().toISOString();
  const userId = user?.id ?? String(data?.guestName ?? "guest").slice(0, 40);
  await dbInsert("community_posts", {
    id,
    room_id: room,
    user_id: userId,
    target_language: user?.targetLanguage ?? data?.targetLanguage ?? null,
    cefr_level: user?.cefrLevel ?? data?.cefrLevel ?? null,
    body: text,
    created_at: now,
  });
  return NextResponse.json({ ok: true, id });
}
