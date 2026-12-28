import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getLanguage } from "@/lib/languages";
import { getLevelTestQuestions, shuffleQuestions } from "@/lib/level-test-bank";
import { hasInvalidGermanDuAnswer } from "@/lib/level-test-validation";
import type { PlacementQuestion } from "@/lib/level-test-bank";

export const runtime = "nodejs";
export const maxDuration = 45;

const LANGUAGE_NAMES: Record<string, string> = {
  de: "German",
  fr: "French",
  es: "Spanish",
  it: "Italian",
  pt: "Portuguese",
  ja: "Japanese",
  ar: "Arabic",
};

const VALID_LEVELS = new Set(["A1", "A2", "B1", "B2"]);

interface AiQuestionRaw {
  level?: string;
  topic?: string;
  question?: string;
  options?: unknown;
  answerIndex?: unknown;
}

function validateAiQuestion(q: AiQuestionRaw): q is { level: "A1" | "A2" | "B1" | "B2"; topic: string; question: string; options: string[]; answerIndex: number } {
  if (!q || typeof q !== "object") return false;
  if (!VALID_LEVELS.has(q.level ?? "")) return false;
  if (typeof q.topic !== "string" || !q.topic.trim()) return false;
  if (typeof q.question !== "string" || !q.question.trim()) return false;
  if (!Array.isArray(q.options) || q.options.length !== 4) return false;
  if (!q.options.every((o) => typeof o === "string" && (o as string).trim().length > 0)) return false;
  if (typeof q.answerIndex !== "number" || !Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex > 3) return false;
  // answerIndex must point to a real, non-empty option
  if (typeof q.options[q.answerIndex] !== "string" || !(q.options[q.answerIndex] as string).trim()) return false;
  return true;
}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");

    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
    const data = body.data as { languageCode?: string; nativeLanguage?: string };
    const languageCode = typeof data.languageCode === "string" ? data.languageCode.toLowerCase() : "";
    const languageName = LANGUAGE_NAMES[languageCode] ?? "";
    if (!languageCode || !languageName) return apiError(400, "missing_language", "languageCode is required.");
    const nativeLanguageCode = typeof data.nativeLanguage === "string" ? data.nativeLanguage : "en";
    const nativeLanguage = getLanguage(nativeLanguageCode)?.name ?? nativeLanguageCode;

    let questions: PlacementQuestion[] | null = null;
    let usedAi = false;
    // Try AI generation first
    if (isAiConfigured()) {
      try {
        const system = `You are a language assessment expert. Generate 10 multiple-choice placement test questions for ${languageName} at levels A1, A2, B1, and B2 (2-3 questions per level). Each question should test grammar, vocabulary, or usage appropriate to that CEFR level.

Return ONLY valid JSON: {"questions": [{"level": "A1"|"A2"|"B1"|"B2", "topic": string, "question": string, "options": [4 strings], "answerIndex": 0-3}]}

Rules:
- Questions must be in ${languageName} (the question text and options should be in ${languageName})
- The learner's native language is ${nativeLanguage}
- Write the topic label and any grammar explanations in ${nativeLanguage}
- Each question has exactly 4 distinct options and exactly one unambiguously correct answer
- Check subject-verb agreement in the completed sentence (e.g. German du requires musst/kannst/darfst/sollst, not muss/kann/darf/soll)
- Each question has exactly 4 options
- answerIndex is the 0-based index of the correct answer
- Topics should be specific grammar/vocabulary areas
- Vary difficulty appropriately across levels
- Never repeat the same question
- Return ONLY the JSON object, no markdown`;

        const raw = await chatCompletion(
          [
            { role: "system", content: system },
            { role: "user", content: `Generate 10 ${languageName} placement test questions.` },
          ],
          2000,
          { timeoutMs: 30_000 },
        );

        const parsed = JSON.parse(extractJsonFromReply(raw)) as { questions?: AiQuestionRaw[] };
        const bankQuestions = getLevelTestQuestions(languageCode);
        const bankQuestionTexts = new Set(bankQuestions.map((q) => q.question.trim().toLowerCase()));
        if (Array.isArray(parsed.questions)) {
          const seen = new Set<string>();
          const valid = parsed.questions.filter(validateAiQuestion).filter((q) => {
            if (new Set(q.options.map((option) => option.trim().toLowerCase())).size !== 4) return false;
            if (languageCode === "de" && hasInvalidGermanDuAnswer(q)) return false;
            const key = q.question.trim().toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            // Reject questions that duplicate a bank question
            if (bankQuestionTexts.has(q.question.trim().toLowerCase())) return false;
            return true;
          });
          if (valid.length >= 10) {
            questions = valid.slice(0, 10).map((q, i) => ({
              id: i + 1,
              level: q.level,
              topic: q.topic,
              question: q.question,
              options: q.options,
              answerIndex: q.answerIndex,
            }));
            usedAi = true;
          }
        }
      } catch (aiError) {
        console.error("[level-test/generate] AI failed, using fallback bank:", aiError);
      }
    }

    // Fallback to bank - always use bank questions if AI did not produce enough valid questions
    if (!usedAi) {
      const bankQuestions = getLevelTestQuestions(languageCode);
      questions = shuffleQuestions(bankQuestions);
    } else {
      questions = shuffleQuestions(questions!);
    }
    const source = usedAi ? "ai" : "bank";

    const payload = {
      languageCode,
      total: questions.length,
      questions: questions.map((q) => ({
        id: q.id,
        level: q.level,
        topic: q.topic,
        question: q.question,
        options: q.options,
        answerIndex: q.answerIndex,
      })),
      source,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error(error);
    // Last resort fallback
    try {
      const { languageCode } = await request.json().catch(() => ({ languageCode: "" }));
      const bankQuestions = getLevelTestQuestions(languageCode);
      const shuffled = shuffleQuestions(bankQuestions);
      return NextResponse.json({
        languageCode: languageCode || "",
        total: shuffled.length,
        questions: shuffled.map((q) => ({
          id: q.id,
          level: q.level,
          topic: q.topic,
          question: q.question,
          options: q.options,
          answerIndex: q.answerIndex,
        })),
        source: "bank",
      });
    } catch {
      return NextResponse.json({ error: "Could not generate level test questions." }, { status: 500 });
    }
  }
}