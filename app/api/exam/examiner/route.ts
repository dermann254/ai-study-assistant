import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

interface ExaminerRequest {
  scenario?: string;
  partTitle?: string;
  topic?: string;
  history?: Array<{ role: "user" | "assistant"; text: string }>;
  userText?: string;
  languageName?: string;
  languageCode?: string;
  level?: string;
}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    if (!isAiConfigured()) {
      return apiError(503, "ai_not_configured", "The AI examiner is offline. Add NVIDIA_API_KEY to enable live examiner replies.");
    }
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
  const data = body.data as ExaminerRequest;
    const scenario = (data.scenario ?? "A speaking exam task").toString();
    const partTitle = (data.partTitle ?? "Speaking exam").toString();
    const topic = (data.topic ?? "").toString();
    const languageName = (data.languageName ?? "German").toString();
    const level = (data.level ?? "B1").toString();
    const history = Array.isArray(data.history) ? data.history.slice(-8) : [];
    const userText = typeof data.userText === "string" ? data.userText.trim() : "";
    const opening = history.length === 0 && !userText;

    const system = `You are a real ${languageName} CEFR ${level} speaking examiner. You run "${partTitle}".
Task scenario: ${scenario}${topic ? `\nPresentation topic: ${topic}` : ""}
Speak only in ${languageName} at CEFR ${level}. Keep each reply short (1-3 sentences), natural and in role. ${opening ? "The candidate has just sat down. Greet them briefly and start the task with one clear question." : "Respond directly to what the candidate just said, react naturally, and ask one follow-up question to keep the interaction going. Correct errors only by using the natural form in your reply; do not lecture."}
Return ONLY JSON: {"reply": string in ${languageName}, "replyEnglish": string in English}`;

    const messages: Array<{ role: string; content: unknown }> = [{ role: "system", content: system }];
    for (const turn of history) {
      messages.push({ role: turn.role === "assistant" ? "assistant" : "user", content: turn.text });
    }
    if (userText) messages.push({ role: "user", content: userText });
    else if (opening) messages.push({ role: "user", content: "Start the speaking exam now." });

    const raw = await chatCompletion(messages, 500);
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(extractJsonFromReply(raw)) as Record<string, unknown>;
    } catch {
      return apiError(502, "examiner_failed", "The AI examiner reply was not readable.", true);
    }
    const reply = typeof parsed.reply === "string" ? parsed.reply.trim() : "";
    if (!reply) return apiError(502, "examiner_failed", "The AI examiner did not reply.", true);
    const replyEnglish = typeof parsed.replyEnglish === "string" ? parsed.replyEnglish.trim() : "";
    return NextResponse.json({ reply, replyEnglish });
  } catch (error) {
    console.error("[exam/examiner] failed:", error);
    return apiError(502, "examiner_failed", error instanceof Error ? error.message : "The AI examiner could not reply.", true);
  }
}
