import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion } from "@/lib/nvidia";

export const runtime = "nodejs";

interface TranslateBody {
  text?: string;
  targetLanguage?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  if (!isAiConfigured()) return apiError(503, "ai_not_configured", "AI is not configured.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "Invalid JSON.");
  const data = body.data as TranslateBody;
  const text = String(data?.text ?? "").trim().slice(0, 1000);
  const targetLanguage = String(data?.targetLanguage ?? "English");
  if (!text) return apiError(400, "empty", "Nothing to translate.");
  try {
    const reply = await chatCompletion([
      { role: "system", content: `Translate the following text into ${targetLanguage}. Return only the translation.` },
      { role: "user", content: text },
    ], 300);
    return NextResponse.json({ translation: reply.trim() });
  } catch {
    return apiError(500, "translate_failed", "Could not translate.");
  }
}
