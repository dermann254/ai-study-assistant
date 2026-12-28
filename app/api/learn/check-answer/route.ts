import { NextResponse } from "next/server";
import { getLanguage } from "@/lib/languages";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion } from "@/lib/nvidia";

export const dynamic = "force-dynamic";

interface CheckAnswerBody {
  targetLanguage?: string;
  cefrLevel?: string;
  prompt?: string;
  userAnswer?: string;
  grammarContext?: string;
}

export async function POST(req: Request) {
  let body: CheckAnswerBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: { message: "Invalid JSON body." } }, { status: 400 });
  }

  const targetLanguage = String(body.targetLanguage ?? "").trim();
  const cefrLevel = String(body.cefrLevel ?? "A1").trim();
  const prompt = String(body.prompt ?? "").trim();
  const userAnswer = String(body.userAnswer ?? "").trim();
  const grammarContext = String(body.grammarContext ?? "").trim();

  if (!targetLanguage || !prompt || !userAnswer) {
    return NextResponse.json({ error: { message: "targetLanguage, prompt, and userAnswer are required." } }, { status: 400 });
  }

  const lang = getLanguage(targetLanguage);
  const langName = lang?.name ?? targetLanguage;

  const system = `You are a language tutor evaluating a learner's written answer in ${langName} at CEFR level ${cefrLevel}.
Evaluate strictly for grammatical accuracy, natural phrasing, and register appropriateness.
Return ONLY a JSON object with these exact keys:
- isCorrect: boolean (true if the answer is grammatically correct and natural at this level)
- score: number (0-100)
- correctedSentence: string (the corrected version if wrong, or the original if correct)
- feedback: string (brief explanation of errors or praise, 1-2 sentences)
- tip: string (one actionable tip for improvement, or empty string if perfect)
Do not include any other text.`;

  const user = `Prompt: ${prompt}
Learner's answer: ${userAnswer}
${grammarContext ? `Grammar context: ${grammarContext}` : ""}

Evaluate the learner's answer.`;

  if (!isAiConfigured()) {
    return NextResponse.json({ error: { message: "AI is not configured." } }, { status: 503 });
  }
  try {
    const reply = await chatCompletion(
      [{ role: "system", content: system }, { role: "user", content: user }],
      300,
      { timeoutMs: 30000 },
    );
    const match = reply.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("No JSON in response");
    const parsed = JSON.parse(match[0]) as {
      isCorrect?: boolean;
      score?: number;
      correctedSentence?: string;
      feedback?: string;
      tip?: string;
    };
    return NextResponse.json({
      isCorrect: Boolean(parsed.isCorrect),
      score: typeof parsed.score === "number" ? parsed.score : 0,
      correctedSentence: String(parsed.correctedSentence ?? ""),
      feedback: String(parsed.feedback ?? ""),
      tip: String(parsed.tip ?? ""),
    });
  } catch (err) {
    return NextResponse.json(
      { error: { message: err instanceof Error ? err.message : "Could not evaluate answer." } },
      { status: 500 },
    );
  }
}
