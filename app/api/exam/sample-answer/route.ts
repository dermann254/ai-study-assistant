import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { normalizeMockLevel } from "@/lib/mock-exam-fallback";
import { buildSpeakingModelAnswer } from "@/lib/speaking-model-answer";
import type { MockExamPaper } from "@/types/mock-exam";

export const runtime = "nodejs";
export const maxDuration = 45;

interface SampleAnswerRequest {
  part?: number;
  speaking?: MockExamPaper["sections"]["speaking"];
  languageName?: string;
  languageCode?: string;
  level?: string;
}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
  const data = body.data as SampleAnswerRequest;
    const speaking = data.speaking;
    if (!speaking || !speaking.part1 || !speaking.part2) {
      return apiError(400, "invalid_request", "The speaking task data is missing.");
    }
    const part: 1 | 2 = data.part === 2 ? 2 : 1;
    const level = normalizeMockLevel(data.level);
    const languageCode = (data.languageCode ?? "").toString().toLowerCase();
    const languageName = (data.languageName ?? "").toString();
    if (!languageCode || !languageName) return apiError(400, "missing_language", "languageCode and languageName are required.");

    const fallback = buildSpeakingModelAnswer({ part, speaking, languageCode, level });

    if (isAiConfigured()) {
      try {
        const title = part === 1 ? speaking.part1.title : speaking.part2.title;
        const scenario = part === 1 ? speaking.part1.scenario : speaking.part2.topic;
        const points = part === 1 ? speaking.part1.discussionPoints : speaking.part2.slidesOrPrompts;
        const system = `You are an official CEFR ${level} ${languageName} speaking examiner. Write one strong model answer for the ${part === 1 ? "Part 1 joint planning task" : "Part 2 topic presentation"}. Write 55-110 words entirely in ${languageName} at CEFR ${level}. ${part === 1 ? "Write what the candidate says in 3-4 natural turns: make suggestions, react, and ask questions. Cover most discussion points." : "Present the topic in order through all prompts, with clear connectors and a short conclusion."} Use the level-appropriate vocabulary and useful phrases. Never use placeholder text, labels, or English. Return ONLY JSON: {"modelAnswer": string}`;
        const user = `LANGUAGE: ${languageName} (${languageCode})\nLEVEL: ${level}\nTASK: ${title}\nSCENARIO/TOPIC: ${scenario}\nPOINTS: ${Array.isArray(points) ? points.join(" | ") : ""}\nUSEFUL PHRASES: ${Array.isArray(speaking.usefulPhrases) ? speaking.usefulPhrases.join(" | ") : ""}`;
        const raw = await chatCompletion(
          [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          500,
          { timeoutMs: 22_000 },
        );
        const parsed = JSON.parse(extractJsonFromReply(raw)) as Record<string, unknown>;
        const answer = typeof parsed.modelAnswer === "string" ? parsed.modelAnswer.trim() : "";
        if (answer.length >= 20 && answer.length <= 1500) {
          return NextResponse.json({ modelAnswer: answer });
        }
        console.warn("[exam/sample-answer] AI answer was too short or invalid, using local sample");
      } catch (error) {
        console.warn("[exam/sample-answer] AI sample answer failed, using local sample:", error instanceof Error ? error.message : error);
      }
    }

    return NextResponse.json({ modelAnswer: fallback });
  } catch (error) {
    console.error("[exam/sample-answer] failed:", error);
    return apiError(500, "sample_answer_failed", "Could not load the speaking model answer.", true);
  }
}
