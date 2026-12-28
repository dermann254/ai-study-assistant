import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { heuristicEvaluation } from "@/lib/mock-exam-scoring";
import { getLanguage } from "@/lib/languages";
import { normalizeMockLevel } from "@/lib/mock-exam-fallback";
import { normalizeCefrEvaluation, type CefrEvaluation, type MockExamLevel } from "@/types/mock-exam";

export const runtime = "nodejs";
export const maxDuration = 90;

interface WritingInput {
  scenario?: string;
  bulletPoints?: string[];
  text?: string;
  minWords?: number;
  maxWords?: number;
  modelAnswer?: string;
}

interface SpeakingInput {
  part1?: { title?: string; scenario?: string; discussionPoints?: string[] };
  part2?: { title?: string; topic?: string; slidesOrPrompts?: string[] };
  transcript?: string;
  topic?: string;
}

interface EvaluateRequest {
  writing?: WritingInput;
  speaking?: SpeakingInput;
  level?: string;
  languageName?: string;
  languageCode?: string;
  nativeLanguage?: string;
}

function offlineSpeakingModel(languageCode: string, topic: string): string {
  if (languageCode === "fr") {
    return `Je vais vous parler du thème « ${topic} ». Tout d'abord, je voudrais partager mon expérience personnelle. Ensuite, je présenterai les avantages, par exemple le temps gagné et les nouvelles possibilités. En revanche, il ne faut pas oublier certains risques. Pour conclure, je dirais que ce sujet va continuer à évoluer, et j'aimerais connaître votre avis.`;
  }
  if (languageCode === "es") {
    return `Me gustaría hablar sobre el tema «${topic}». En primer lugar, quiero contar mi experiencia personal. Después, presentaré las ventajas, como el tiempo que se ahorra y las nuevas posibilidades. Sin embargo, no debemos olvidar algunos riesgos. Para terminar, diría que este tema seguirá cambiando y me gustaría conocer su opinión.`;
  }
  return `Ich möchte über das Thema „${topic}“ sprechen. Zuerst berichte ich von meinen eigenen Erfahrungen. Danach nenne ich die Vorteile, zum Beispiel die Zeitersparnis und die neuen Möglichkeiten. Allerdings darf man auch die Risiken nicht vergessen. Abschließend würde ich sagen, dass sich dieses Thema weiter verändern wird, und ich bin gespannt auf Ihre Meinung.`;
}

async function evaluateWithAi(params: {
  writing: { scenario: string; bulletPoints: string[]; text: string; minWords: number; maxWords: number; modelAnswer: string };
  speaking: { part1: string; part2: string; transcript: string; topic: string };
  level: MockExamLevel;
  languageName: string;
  languageCode: string;
  nativeLanguage: string;
  fallbackWriting: CefrEvaluation;
  fallbackSpeaking: CefrEvaluation;
}): Promise<{ writing: CefrEvaluation; speaking: CefrEvaluation; source: "ai" | "mixed" | "heuristic" }> {
  const system = `You are an official CEFR ${params.level} ${params.languageName} oral and written examiner. Evaluate the candidate against the official criteria. Return ONLY JSON with this shape:
{
  "writing": {
    "criteria": [
      { "name": "Task Completion", "score": 0-5, "comment": string in ${params.nativeLanguage} },
      { "name": "Grammar Accuracy", "score": 0-5, "comment": string in ${params.nativeLanguage} },
      { "name": "Vocabulary Range", "score": 0-5, "comment": string in ${params.nativeLanguage} },
      { "name": "Coherence", "score": 0-5, "comment": string in ${params.nativeLanguage} }
    ],
    "corrections": [ { "original": string (exact phrase from candidate), "corrected": string (natural ${params.languageName} fix), "explanation": string in ${params.nativeLanguage} } ],
    "modelAnswer": string (a strong model answer in ${params.languageName} for the writing task),
    "summary": string in ${params.nativeLanguage}
  },
  "speaking": {
    "criteria": [ same 4 criteria ],
    "corrections": [ same correction shape from the candidate's transcript ],
    "modelAnswer": string (a strong model answer in ${params.languageName} for the speaking task),
    "summary": string in ${params.nativeLanguage}
  }
}
Rules: give 2-5 corrections per skill when errors exist. Scores use 0-5 (5 = excellent ${params.level}). Be fair and concrete. Never use placeholder text. If the candidate gave no answer, score 0-1 and say so.`;

  const user = `LANGUAGE: ${params.languageName} (${params.languageCode})
LEVEL: ${params.level}

WRITING TASK
Scenario: ${params.writing.scenario}
Bullet points: ${params.writing.bulletPoints.join(" | ")}
Target length: ${params.writing.minWords}-${params.writing.maxWords} words
Candidate writing (${params.writing.text.trim() ? params.writing.text : "(empty)"}):
${params.writing.text || "(no answer)"}

SPEAKING TASK
Part 1: ${params.speaking.part1}
Part 2: ${params.speaking.part2}
Topic: ${params.speaking.topic}
Candidate speaking transcript (${params.speaking.transcript.trim() ? params.speaking.transcript : "(empty)"}):
${params.speaking.transcript || "(no answer)"}`;

  const raw = await chatCompletion(
    [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    3800,
  );
  const parsed = JSON.parse(extractJsonFromReply(raw)) as Record<string, unknown>;
  const container = (parsed.evaluation ?? parsed.evaluations ?? parsed) as Record<string, unknown>;
  const find = (pattern: RegExp) => {
    const key = Object.keys(container).find((name) => pattern.test(name));
    return key ? container[key] : undefined;
  };
  const writingRaw = parsed.writing ?? find(/writ|schreib|écrit|escrit/i);
  const speakingRaw = parsed.speaking ?? find(/speak|oral|sprech|münd|parl|habl/i);
  const writingNorm = normalizeCefrEvaluation(writingRaw, params.fallbackWriting);
  const speakingNorm = normalizeCefrEvaluation(speakingRaw, params.fallbackSpeaking);
  if (writingNorm && speakingNorm) return { writing: writingNorm, speaking: speakingNorm, source: "ai" };
  if (writingNorm || speakingNorm) {
    return {
      writing: writingNorm ?? params.fallbackWriting,
      speaking: speakingNorm ?? params.fallbackSpeaking,
      source: "mixed",
    };
  }
  return { writing: params.fallbackWriting, speaking: params.fallbackSpeaking, source: "heuristic" };
}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
  const data = body.data as EvaluateRequest;
    const level = normalizeMockLevel(data.level);
    const languageCode = (data.languageCode ?? "").toString().toLowerCase();
    const languageName = (data.languageName ?? "").toString();
    if (!languageCode || !languageName) return apiError(400, "missing_language", "languageCode and languageName are required.");
    const nativeLanguageCode = (data.nativeLanguage ?? "en").toString().toLowerCase();
    const nativeLanguage = getLanguage(nativeLanguageCode)?.name ?? nativeLanguageCode;

    const writing = data.writing ?? {};
    const speaking = data.speaking ?? {};
    const writingText = typeof writing.text === "string" ? writing.text : "";
    const speakingText = typeof speaking.transcript === "string" ? speaking.transcript : "";
    const bulletPoints = Array.isArray(writing.bulletPoints) ? writing.bulletPoints.map(String) : [];
    const minWords = Number.isFinite(Number(writing.minWords)) ? Number(writing.minWords) : 80;
    const maxWords = Number.isFinite(Number(writing.maxWords)) ? Number(writing.maxWords) : 100;
    const topic = speaking.topic || speaking.part2?.topic || "the topic";

    const fallbackWriting = heuristicEvaluation(writingText, {
      section: "writing",
      languageCode,
      level,
      minWords,
      maxWords,
      bulletPoints,
      modelAnswer: writing.modelAnswer || "Use the bullet points and the target word range to write a full answer.",
    });
    const fallbackSpeaking = heuristicEvaluation(speakingText, {
      section: "speaking",
      languageCode,
      level,
      minWords: 60,
      maxWords: 220,
      modelAnswer: offlineSpeakingModel(languageCode, topic),
    });

    if (isAiConfigured()) {
      let best: { writing: CefrEvaluation; speaking: CefrEvaluation; source: "ai" | "mixed" | "heuristic" } | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const result = await evaluateWithAi({
            writing: {
              scenario: writing.scenario || "Writing task",
              bulletPoints,
              text: writingText,
              minWords,
              maxWords,
              modelAnswer: fallbackWriting.modelAnswer,
            },
            speaking: {
              part1: [speaking.part1?.title, speaking.part1?.scenario].filter(Boolean).join(" — ") || "Joint planning task",
              part2: [speaking.part2?.title, speaking.part2?.topic].filter(Boolean).join(" — ") || "Topic presentation",
              transcript: speakingText,
              topic,
            },
            level,
            languageName,
            languageCode,
            nativeLanguage,
            fallbackWriting,
            fallbackSpeaking,
          });
          if (result.source === "ai" || (result.source === "mixed" && !best)) best = result;
          if (result.source === "ai") return NextResponse.json(result);
        } catch (error) {
          console.warn("[exam/evaluate] AI evaluation attempt failed:", error instanceof Error ? error.message : error);
        }
      }
      if (best) return NextResponse.json(best);
      console.warn("[exam/evaluate] AI returned no usable evaluation, using offline estimate");
    }

    return NextResponse.json({
      writing: fallbackWriting,
      speaking: fallbackSpeaking,
      source: "heuristic",
    });
  } catch (error) {
    console.error("[exam/evaluate] failed:", error);
    return apiError(500, "evaluation_failed", "Could not evaluate the exam answers.", true);
  }
}
