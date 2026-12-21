import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb, dbInsert } from "@/lib/db";
import { nvidiaJsonCompletion } from "@/lib/nvidia";

export const runtime = "nodejs";

interface ReplyBody {
  message: string;
  targetLanguage: string;
  cefrLevel: string;
  guestName?: string;
  room?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }

  const body = await readJson(request);
  if (!body.ok) {
    return apiError(400, "invalid_json", "The request was not valid JSON.");
  }
  const data = body.data as ReplyBody;
  const message = typeof data.message === "string" ? data.message : "";
  const targetLanguage = typeof data.targetLanguage === "string" ? data.targetLanguage : "de";
  const cefrLevel = typeof data.cefrLevel === "string" ? data.cefrLevel : "B1";
  const guestName = typeof data.guestName === "string" ? data.guestName : undefined;
  const room = typeof data.room === "string" ? data.room.slice(0, 64) : "general";

  if (!message.trim()) {
    return apiError(400, "empty_message", "Write a message first.");
  }

  // Build system prompt for the Nemotron tutor in the active target language
  const profile: { target_language: string; native_language: string; cefr_level: string; humor_level: string } = {
    target_language: targetLanguage,
    native_language: data.guestName ? "English" : "German", // simplified: use user's native from profile if available
    cefr_level: cefrLevel,
    humor_level: "playful",
  };

  const systemPrompt = `You are a friendly language study partner for ${targetLanguage} level ${cefrLevel}. Reply naturally to the user's message about their day or learning. Keep it short (1-2 sentences). Respond in ${targetLanguage}. Be encouraging.`;

  try {
    const raw = await nvidiaJsonCompletion(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: message },
      ],
      500,
    );

    // Parse the JSON response from the tutor
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // If not JSON, use raw text
      parsed = { reply: raw };
    }

    // Save the user message to community posts
    const user = await getCurrentUser();
    const userId = user?.id ?? `guest_${Date.now()}`;
    const now = new Date().toISOString();

    await dbInsert("community_posts", {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      room_id: room,
      user_id: userId,
      target_language: targetLanguage,
      cefr_level: cefrLevel,
      body: message,
      created_at: now,
    });

    // Save the AI reply
    const replyText = parsed.reply || parsed.spoken_reply || raw;
    if (replyText && replyText.trim()) {
      await dbInsert("community_posts", {
        id: `msg_ai_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        room_id: room,
        user_id: "ai_tutor",
        target_language: targetLanguage,
        cefr_level: cefrLevel,
        body: replyText,
        created_at: now,
      });
    }

    return NextResponse.json({
      ok: true,
      reply: replyText || "",
    });
  } catch (error) {
    console.error("[community/reply] failed:", error);
    return apiError(502, "reply_failed", "The AI tutor could not reply. Try again.", true);
  }
}