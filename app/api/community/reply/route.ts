import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getDb, dbInsert } from "@/lib/db";
import { nvidiaJsonCompletion } from "@/lib/nvidia";
import { getJaPersona } from "@/lib/native-personas";

export const runtime = "nodejs";

function sanitizeReplyText(text: string): string {
  let cleaned = text.trim();
  // If it looks like a JSON object, try to extract the first string value
  if (cleaned.startsWith("{") && cleaned.endsWith("}")) {
    try {
      const obj = JSON.parse(cleaned);
      const values = Object.values(obj);
      const firstStr = values.find((v) => typeof v === "string");
      if (firstStr) {
        cleaned = firstStr as string;
      } else {
        // Strip braces and quotes manually
        cleaned = cleaned.replace(/^\{/, "").replace(/\}$/, "").replace(/^"|"$/g, "").trim();
      }
    } catch {
      // Not valid JSON — strip braces and quotes manually
      cleaned = cleaned.replace(/^\{/, "").replace(/\}$/, "").replace(/^"|"$/g, "").trim();
    }
  }
  // Strip surrounding quotes
  cleaned = cleaned.replace(/^"|"$/g, "").trim();
  return cleaned;
}

interface ReplyBody {
  message: string;
  targetLanguage: string;
  cefrLevel: string;
  jaVoiceStyle?: string;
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
  const jaVoiceStyle = typeof data.jaVoiceStyle === "string" ? data.jaVoiceStyle : undefined;
  const guestName = typeof data.guestName === "string" ? data.guestName : undefined;
  const room = typeof data.room === "string" ? data.room.slice(0, 64) : "general";

  if (!message.trim()) {
    return apiError(400, "empty_message", "Write a message first.");
  }

  // Build system prompt for the Nemotron tutor in the active target language
  const isJapanese = targetLanguage.toLowerCase() === "ja" || targetLanguage.toLowerCase() === "japanese";
  const jaAnime = isJapanese && jaVoiceStyle === "anime" ? getJaPersona("anime") : "";
  const jaBlock = jaAnime ? `\r\n## ANIME / EXPRESSIVE STYLE\r\n${jaAnime}\r\n\r\n` : ``;

  const systemPrompt = `You are a friendly language study partner for ${targetLanguage} level ${cefrLevel}. Reply naturally to the user's message about their day or learning. Keep it short (1-2 sentences). Respond in ${targetLanguage}. Be encouraging.${jaBlock}`;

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

    // Extract reply text cleanly — handle empty-key JSON objects like {"": "..."}
    let replyText = "";
    if (parsed && typeof parsed === "object") {
      replyText =
        parsed.reply ||
        parsed.spoken_reply ||
        parsed.spokenReply ||
        parsed.message ||
        parsed.text ||
        "";
      // If none of the known keys exist, take the first string value
      if (!replyText) {
        const values = Object.values(parsed);
        const firstStr = values.find((v) => typeof v === "string");
        if (firstStr) replyText = firstStr as string;
      }
    }
    if (!replyText || typeof replyText !== "string") {
      replyText = raw;
    }

    // Strip surrounding JSON braces/quotes if Nemotron returned a raw JSON object
    replyText = sanitizeReplyText(replyText);

    // Ensure sender name is always populated
    const senderName = `AI Study Partner`;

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
      senderName,
    });
  } catch (error) {
    console.error("[community/reply] failed:", error);
    return apiError(502, "reply_failed", "The AI tutor could not reply. Try again.", true);
  }
}