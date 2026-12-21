import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion } from "@/lib/nvidia";

export const runtime = "nodejs";

interface CheckSentenceBody {
  sentence?: string;
  language?: string;
  nativeLanguage?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  if (!isAiConfigured()) return apiError(503, "ai_not_configured", "AI is not configured.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "Invalid JSON.");
  const data = body.data as CheckSentenceBody;
  const sentence = String(data?.sentence ?? "").trim().slice(0, 500);
  const language = String(data?.language ?? "German");
  const nativeLanguage = String(data?.nativeLanguage ?? "English");
  if (!sentence) return apiError(400, "empty", "Write a sentence first.");
  try {
    const reply = await chatCompletion([
      { role: "system", content: `You are a ${language} tutor. Check the learner's sentence. Return JSON with keys: correct (boolean), nativeFix (the corrected natural version in ${language}), reason (short ${nativeLanguage} explanation under 40 words). If the sentence is already correct, nativeFix should equal the original.` },
      { role: "user", content: sentence },
    ], 200);
    let parsed: any = {};
    try { parsed = JSON.parse(reply); } catch { parsed = { correct: false, nativeFix: sentence, reason: reply }; }
    return NextResponse.json({ result: parsed.reason ?? reply, correct: parsed.correct ?? false, nativeFix: parsed.nativeFix ?? sentence });
  } catch {
    return apiError(500, "check_failed", "Could not check the sentence.");
  }
}