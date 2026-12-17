import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion } from "@/lib/nvidia";

export const runtime = "nodejs";

interface CheckSentenceBody {
  sentence?: string;
  language?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  if (!isAiConfigured()) return apiError(503, "ai_not_configured", "AI is not configured.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "Invalid JSON.");
  const data = body.data as CheckSentenceBody;
  const sentence = String(data?.sentence ?? "").trim().slice(0, 500);
  const language = String(data?.language ?? "German");
  if (!sentence) return apiError(400, "empty", "Write a sentence first.");
  try {
    const reply = await chatCompletion([
      { role: "system", content: `You are a helpful ${language} tutor. Check the learner's sentence. Reply in English with: 1) whether it is correct, 2) a natural version if needed, 3) a short reason. Keep it under 80 words.` },
      { role: "user", content: sentence },
    ], 200);
    return NextResponse.json({ result: reply });
  } catch {
    return apiError(500, "check_failed", "Could not check the sentence.");
  }
}
