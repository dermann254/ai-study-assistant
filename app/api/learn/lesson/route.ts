import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/ai";
import { nvidiaJsonCompletion } from "@/lib/nvidia";

export const runtime = "nodejs";
export const maxDuration = 120;

interface LessonBody {
  language?: { code?: string; name?: string; locale?: string | null };
  level?: string;
  topic?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as LessonBody;
  const level = String(data?.level ?? "A1");
  const languageName = String(data?.language?.name ?? "German");
  const languageCode = String(data?.language?.code ?? "de");
  const topic = String(data?.topic ?? "Everyday conversation");

  const fallback = {
    title: `${topic} — ${level}`,
    language: languageName,
    level,
    stages: [
      {
        id: "teach",
        title: "Teach & Explain",
        content: `Learn 8-12 high-frequency phrases for ${topic} in ${languageName}.`,
        phrases: [
          { target: `Hallo!`, english: "Hello!", natural: "Hi!" },
          { target: `Wie geht's?`, english: "How are you?", natural: "How's it going?" },
        ],
        grammar: "Notice word order and polite forms.",
      },
      {
        id: "register",
        title: "Register & Culture",
        content: "Compare formal and casual versions of the phrases.",
        formal: "Guten Tag.",
        casual: "Hallo.",
        note: "Use formal forms in exams and with strangers.",
      },
      {
        id: "drill",
        title: "Active Production",
        content: "Transform and complete sentences using the new grammar.",
        drills: [
          { prompt: "Say hello to a friend.", answer: "Hallo!" },
          { prompt: "Ask how someone is.", answer: "Wie geht's?" },
        ],
      },
      {
        id: "checkpoint",
        title: "Mastery Checkpoint",
        content: "Complete a short scenario using the phrases.",
        scenario: `You meet a classmate. Greet them and ask how they are in ${languageName}.`,
        expected: "Hallo! Wie geht's?",
      },
    ],
  };

  if (!isAiConfigured()) return NextResponse.json(fallback);

  try {
    const raw = await nvidiaJsonCompletion(
      [
        {
          role: "system",
          content:
            "You are a language curriculum designer. Return only JSON with keys title, language, level, stages. stages is an array of 4 objects: {id,title,content,phrases?,grammar?,formal?,casual?,note?,drills?,scenario?,expected?}. Tailor to the language and CEFR level. Include 8-12 phrases in stage 1.",
        },
        {
          role: "user",
          content: `Language: ${languageName} (${languageCode}). Level: ${level}. Topic: ${topic}. Build a 4-stage guided lesson.`,
        },
      ],
      2200,
    );
    const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    return NextResponse.json(json);
  } catch {
    return NextResponse.json(fallback);
  }
}
