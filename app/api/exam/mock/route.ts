import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { extractJsonFromReply, nvidiaJsonCompletion } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getLanguage, getTargetLanguageConfig } from "@/lib/languages";
import { getFallbackMockExam, normalizeMockLevel, resolveExamBoard, DURATION } from "@/lib/mock-exam-fallback";
import { parseMockExamPaper, type MockExamPaper } from "@/types/mock-exam";

export const runtime = "nodejs";
export const maxDuration = 180;

const SCHEMA_SPEC = `Return ONLY valid JSON with exactly this shape (all strings must be real exam content in the target language, never placeholders, never empty):
{
  "id": string,
  "languageCode": string,
  "examBoard": string,
  "level": "A1" | "A2" | "B1" | "B2",
  "title": string,
  "durationMinutes": number,
  "sections": {
    "reading": {
      "passageTitle": string,
      "passageText": string (180-300 words for B1/B2, 100-160 for A2, 60-100 for A1; realistic article or email),
      "questions": [ { "id": string, "question": string, "options": [string, string, string, string], "correctIndex": number (0-3), "explanation": string in the native language } ] (4 questions),
      "gapFill": {
        "title": string,
        "textWithBlanks": string (a realistic text containing the markers [1], [2], [3], [4], [5] in order),
        "blanks": [ { "blankNumber": 1-5, "options": [string, string, string], "correctIndex": number (0-2), "explanation": string in the native language } ] (5 blanks, one per marker)
      }
    },
    "listening": {
      "audioTitle": string,
      "transcript": string (realistic dialogue or announcement read aloud by TTS, 90-170 words),
      "dialogue": Array<{
        "speaker": string;       // e.g. "Moderator", "Frau Berger"
        "role": "host" | "guest";
        "text": string;          // Natural spoken target-language line
      }>;
      "maxPlays": 2,
      "questions": [ { "id": string, "question": string, "options": [string, string, string, string], "correctIndex": number (0-3), "explanation": string in English } ] (4 questions)
    },
    "writing": {
      "taskTitle": string,
      "scenario": string (full realistic context),
      "bulletPoints": [string, string, string, string] (mandatory points to cover),
      "minWords": number,
      "maxWords": number,
      "sampleModelAnswer": string (a full strong answer in the target language that covers every bullet point and fits the word range)
    },
    "speaking": {
      "part1": { "title": string, "scenario": string, "discussionPoints": [string, string, string, string], "prepSeconds": number, "speakSeconds": number },
      "part2": { "title": string, "topic": string, "slidesOrPrompts": [string, string, string, string], "prepSeconds": number, "speakSeconds": number },
      "usefulPhrases": [string, string, string, string, string, string] (Redemittel / connectors in the target language)
    }
  }
}`;

function makePrompt(languageName: string, languageCode: string, boardLabel: string, level: string, durationMinutes: number, nativeLanguage: string): string {
  return `Create one complete, authentic CEFR ${level} ${languageName} mock exam for the ${boardLabel} exam board.
- Target language: ${languageName} (${languageCode}). All exam content (passage, gap-fill text, transcript, questions, options, writing task, speaking prompts, useful phrases, model answer) must be in ${languageName}.
- Explanations in the reading/listening questions and blanks must be in ${nativeLanguage}.
- Reading passage: a full realistic article or email (180-300 words for B1/B2). Never write generic instructions such as "Read the text and answer the questions".
- Gap-fill text must contain the exact markers [1] to [5] and five matching blanks.
- Listening dialogue: a realistic conversation between two speakers (host/interviewer + guest/interviewee) in the target language, 90-170 words total.
- The dialogue must contain exactly the markers [HOST] and [GUEST] to indicate speaker turns.
- Each speaker's lines should use Modalpartikeln & contractions for natural conversational pacing.
- The transcript field should be a concatenation of both speakers' lines (for backward compatibility).
- The dialogue array will be used by /api/tts to synthesize multi-speaker audio with distinct voices.
- Return the dialogue as a JSON array with speaker, role, and text fields.
- Writing task and speaking tasks must match the ${boardLabel} ${level} exam format with concrete scenarios and bullet points.
- Do not use placeholder text such as "Sample answer", "TODO", "See key" or "Type your answer".
- durationMinutes: ${durationMinutes}.
- Use unique question ids ("r1", "r2", ... for reading and "l1", "l2", ... for listening).
${SCHEMA_SPEC}`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim())).filter(Boolean) : [];
}

function normalizeAiQuestions(value: unknown, prefix: string): unknown[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: unknown[] = [];
  value.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const q = item as Record<string, unknown>;
    let id = typeof q.id === "string" && q.id.trim() ? q.id.trim() : `${prefix}${index + 1}`;
    if (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);
    result.push({
      id,
      question: typeof q.question === "string" ? q.question : "",
      options: asStringArray(q.options),
      correctIndex: Number.isFinite(Number(q.correctIndex)) ? Number(q.correctIndex) : -1,
      explanation: typeof q.explanation === "string" ? q.explanation : "",
    });
  });
  return result;
}

/**
 * Models sometimes flatten listening/writing/speaking into sections.reading or
 * the top level, omit optional timing values, or add stray non-question items.
 * This repair step only changes shape and safe defaults; all real content still
 * has to pass the strict Zod schema afterwards.
 */
function withOverrides(raw: unknown, fields: { id: string; languageCode: string; examBoard: string; level: string; title: string; durationMinutes: number }): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const obj = raw as Record<string, unknown>;
  const sectionsRaw = asRecord(obj.sections);
  const readingRaw = asRecord(sectionsRaw.reading);
  const pick = (name: string) => asRecord(sectionsRaw[name] ?? readingRaw[name] ?? obj[name]);

  const gapRaw = asRecord(readingRaw.gapFill);
  const gapBlanks = Array.isArray(gapRaw.blanks)
    ? gapRaw.blanks
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item))
        .map((blank, index) => ({
          blankNumber: Number.isFinite(Number(blank.blankNumber)) && Number(blank.blankNumber) > 0 ? Number(blank.blankNumber) : index + 1,
          options: asStringArray(blank.options),
          correctIndex: Number.isFinite(Number(blank.correctIndex)) ? Number(blank.correctIndex) : -1,
          explanation: typeof blank.explanation === "string" ? blank.explanation : "",
        }))
    : [];

  const listeningRaw = pick("listening");
  const writingRaw = pick("writing");
  const speakingRaw = pick("speaking");
  const part1Raw = asRecord(speakingRaw.part1);
  const part2Raw = asRecord(speakingRaw.part2);

  const prepDefault = fields.level === "A1" ? 45 : fields.level === "B2" ? 90 : 60;
  const speakDefault = fields.level === "A1" ? 90 : fields.level === "A2" ? 120 : fields.level === "B2" ? 240 : 180;
  const safeSeconds = (value: unknown, min: number, fallback: number, max: number) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < min) return fallback;
    return Math.min(max, Math.round(n));
  };
  const part2Topic = typeof part2Raw.topic === "string" && part2Raw.topic.trim() ? part2Raw.topic.trim() : typeof part2Raw.title === "string" && part2Raw.title.trim() ? part2Raw.title.trim() : "Speaking topic";
  const part2Prompts = asStringArray(part2Raw.slidesOrPrompts);

  return {
    id: fields.id,
    languageCode: fields.languageCode,
    examBoard: fields.examBoard,
    level: fields.level,
    title: typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : fields.title,
    durationMinutes: Number.isFinite(Number(obj.durationMinutes)) && Number(obj.durationMinutes) >= 20 ? Number(obj.durationMinutes) : fields.durationMinutes,
    sections: {
      reading: {
        passageTitle: typeof readingRaw.passageTitle === "string" ? readingRaw.passageTitle : "",
        passageText: typeof readingRaw.passageText === "string" ? readingRaw.passageText : "",
        questions: normalizeAiQuestions(readingRaw.questions, "r"),
        gapFill: {
          title: typeof gapRaw.title === "string" ? gapRaw.title : "",
          textWithBlanks: typeof gapRaw.textWithBlanks === "string" ? gapRaw.textWithBlanks : "",
          blanks: gapBlanks,
        },
      },
      listening: {
        audioTitle: typeof listeningRaw.audioTitle === "string" ? listeningRaw.audioTitle : "",
        transcript: typeof listeningRaw.transcript === "string" ? listeningRaw.transcript : "",
        maxPlays: Number.isFinite(Number(listeningRaw.maxPlays)) && Number(listeningRaw.maxPlays) >= 1 && Number(listeningRaw.maxPlays) <= 4 ? Math.round(Number(listeningRaw.maxPlays)) : 2,
        questions: normalizeAiQuestions(listeningRaw.questions, "l"),
        dialogue: Array.isArray(listeningRaw.dialogue)
          ? listeningRaw.dialogue.map((d: unknown) => {
              const turn = d as Record<string, unknown>;
              return {
                speaker: typeof turn.speaker === "string" ? turn.speaker : "Speaker",
                role: turn.role === "host" || turn.role === "guest" ? turn.role : "guest",
                text: typeof turn.text === "string" ? turn.text : "",
              };
            }).filter((t: { text: string }) => t.text.trim().length > 0)
          : undefined,
      },
      writing: {
        taskTitle: typeof writingRaw.taskTitle === "string" ? writingRaw.taskTitle : "",
        scenario: typeof writingRaw.scenario === "string" ? writingRaw.scenario : "",
        bulletPoints: asStringArray(writingRaw.bulletPoints),
        minWords: Number.isFinite(Number(writingRaw.minWords)) ? Number(writingRaw.minWords) : 80,
        maxWords: Number.isFinite(Number(writingRaw.maxWords)) ? Number(writingRaw.maxWords) : 100,
        sampleModelAnswer: typeof writingRaw.sampleModelAnswer === "string" ? writingRaw.sampleModelAnswer : "",
      },
      speaking: {
        part1: {
          title: typeof part1Raw.title === "string" ? part1Raw.title : "",
          scenario: typeof part1Raw.scenario === "string" ? part1Raw.scenario : "",
          discussionPoints: asStringArray(part1Raw.discussionPoints),
          prepSeconds: safeSeconds(part1Raw.prepSeconds, 10, prepDefault, 120),
          speakSeconds: safeSeconds(part1Raw.speakSeconds, 20, speakDefault, 300),
        },
        part2: {
          title: typeof part2Raw.title === "string" ? part2Raw.title.trim() : "",
          topic: part2Topic,
          slidesOrPrompts: part2Prompts,
          prepSeconds: safeSeconds(part2Raw.prepSeconds, 10, prepDefault, 120),
          speakSeconds: safeSeconds(part2Raw.speakSeconds, 20, speakDefault, 300),
        },
        usefulPhrases: asStringArray(speakingRaw.usefulPhrases),
      },
    },
  };
}

async function generateWithAi(
  languageName: string,
  languageCode: string,
  boardLabel: string,
  level: string,
  nativeLanguage: string,
  fields: { id: string; languageCode: string; examBoard: string; level: string; title: string; durationMinutes: number },
): Promise<{ paper: MockExamPaper | null; errors: string[] }> {
  const prompt = makePrompt(languageName, languageCode, boardLabel, level, fields.durationMinutes, nativeLanguage);
  const errors: string[] = [];
  const raw = await nvidiaJsonCompletion(
    [
      { role: "system", content: "You are an official CEFR language exam writer. You write complete, realistic exam papers and return only JSON." },
      { role: "user", content: prompt },
    ],
    4500,
    { timeoutMs: 48_000 },
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonFromReply(raw));
  } catch {
    errors.push("The reply was not valid JSON.");
    return { paper: null, errors };
  }
  const check = parseMockExamPaper(withOverrides(parsed, fields));
  if (check.ok) return { paper: check.paper, errors: [] };
  errors.push(...check.errors);
  return { paper: null, errors };

}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) {
      return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    }
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
  const data = body.data as {
      board?: string;
      level?: string;
      language?: { code?: string; name?: string; locale?: string | null } | string;
      nativeLanguage?: string;
    };
    const languageInput = typeof data.language === "string" ? { code: data.language } : data.language ?? {};
    const requestedCode = (languageInput.code ?? "").toString().toLowerCase();
    if (!requestedCode) return apiError(400, "missing_language", "language.code is required.");
    const config = getTargetLanguageConfig(requestedCode);
    const languageCode = config.code;
    const languageName = languageInput.name || config.name;
    const nativeLanguageCode = (data.nativeLanguage ?? "en").toString().toLowerCase();
    const nativeLanguage = getLanguage(nativeLanguageCode)?.name ?? nativeLanguageCode;
    const level = normalizeMockLevel(data.level);
    const board = resolveExamBoard(languageCode, data.board);
    const id = `mock-${languageCode}-${board.value}-${level}`;
    const title = `${board.label} ${level} Mock Exam`;
    const durationMinutes = getFallbackMockExam(languageCode, board.value, level)?.durationMinutes ?? DURATION[level];

    const fallback = getFallbackMockExam(languageCode, board.value, level);

    if (isAiConfigured()) {
      try {
        const { paper, errors } = await generateWithAi(languageName, languageCode, board.label, level, nativeLanguage, {
          id,
          languageCode,
          examBoard: board.label,
          level,
          title,
          durationMinutes,
        });
        if (paper) {
          return NextResponse.json(paper, { headers: { "X-Mock-Exam-Source": "ai" } });
        }
        console.warn("[exam/mock] AI output failed validation, using local exam paper:", errors.slice(0, 5).join(" | "));
      } catch (error) {
        console.warn("[exam/mock] AI generation failed, using local exam paper:", error instanceof Error ? error.message : error);
      }
    }

    if (!fallback) {
      return apiError(400, "unsupported_language", `No local exam content available for ${languageCode} at level ${level}. Use AI generation instead.`);
    }
    const check = parseMockExamPaper(fallback);
    if (!check.ok) {
      console.error("[exam/mock] fallback exam failed validation:", check.errors);
      return apiError(500, "exam_failed", "Could not build a valid mock exam.", true);
    }
    return NextResponse.json(check.paper, { headers: { "X-Mock-Exam-Source": "local" } });
  } catch (error) {
    console.error("[exam/mock] failed:", error);
    return apiError(500, "exam_failed", "Could not load the mock exam.", true);
  }
}
