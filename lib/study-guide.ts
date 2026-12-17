import { extractJsonFromReply, nvidiaJsonCompletion } from "@/lib/nvidia";
import type {
  LibrarySource,
  StudyGuideContent,
  StudyGuideDialogueLine,
  StudyGuidePhrase,
  StudyGuideQuizQuestion,
  StudyGuideResponse,
  StudyGuideVocabulary,
} from "@/lib/types";

function text(value: unknown, limit = 1200): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function stringList(value: unknown, limit = 8): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => text(item, 400))
    .filter(Boolean)
    .slice(0, limit);
}

function vocabularyList(value: unknown): StudyGuideVocabulary[] {
  if (!Array.isArray(value)) return [];
  const result: StudyGuideVocabulary[] = [];
  for (const item of value.slice(0, 10)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const german = text(record.german ?? record.word ?? record.de, 120);
    const english = text(record.english ?? record.meaning ?? record.en, 160);
    if (german && english) result.push({ german, english });
  }
  return result;
}

function phraseList(value: unknown): StudyGuidePhrase[] {
  if (!Array.isArray(value)) return [];
  const result: StudyGuidePhrase[] = [];
  for (const item of value.slice(0, 8)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const german = text(record.german ?? record.phrase ?? record.de, 220);
    const english = text(record.english ?? record.translation ?? record.en, 220);
    if (german && english) result.push({ german, english });
  }
  return result;
}

function dialogueList(value: unknown): StudyGuideDialogueLine[] {
  if (!Array.isArray(value)) return [];
  const result: StudyGuideDialogueLine[] = [];
  for (const item of value.slice(0, 10)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const line = text(record.line ?? record.german ?? record.text, 320);
    const speaker = text(record.speaker ?? record.role, 60) || "Partner";
    const translation = text(record.translation ?? record.english, 320);
    if (line) result.push({ speaker, line, ...(translation ? { translation } : {}) });
  }
  return result;
}

function quizList(value: unknown): StudyGuideQuizQuestion[] {
  if (!Array.isArray(value)) return [];
  const result: StudyGuideQuizQuestion[] = [];
  for (const item of value.slice(0, 5)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const question = text(record.question, 300);
    const options = Array.isArray(record.options)
      ? record.options.map((option) => text(option, 180)).filter(Boolean).slice(0, 5)
      : [];
    if (!question || options.length < 2) continue;
    const rawIndex = Number(record.answerIndex ?? record.answer ?? 0);
    const answerIndex = Number.isFinite(rawIndex)
      ? Math.min(Math.max(0, Math.trunc(rawIndex)), options.length - 1)
      : 0;
    const explanation = text(record.explanation, 400);
    result.push({ question, options, answerIndex, explanation });
  }
  return result;
}

export function fallbackGuide(
  source: Pick<LibrarySource, "title" | "sublevel" | "level">,
  page: number,
  pageText: string,
): StudyGuideContent {
  const clean = pageText.replace(/\s+/g, " ").trim();
  const firstSentences = clean
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => sentence.length > 25)
    .slice(0, 2)
    .join(" ");
  const lines = pageText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 3 && line.length < 140)
    .slice(0, 5);
  return {
    title: `${source.title} · Page ${page}`,
    summary: firstSentences || clean.slice(0, 280) || "The AI coach did not find readable text on this page yet.",
    keyTakeaways: lines.length > 0 ? lines : ["Read the page text on the left and look for new words and phrases."],
    vocabulary: [],
    phrases: [],
    grammarRules: [],
    grammarExplanation: "The AI grammar explanation is not available right now. Read the page text and try again.",
    examFocus: {
      memorize: ["Notice new words and useful phrases on this page."],
      skim: ["Skip page furniture, footers and repeated instructions."],
      why: "A quick page reading keeps the main language patterns in mind.",
    },
    dialogue: [],
    quiz: [],
  };
}

function sanitizeGuide(raw: unknown): StudyGuideContent | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const examRaw = record.examFocus && typeof record.examFocus === "object" ? (record.examFocus as Record<string, unknown>) : {};
  const guide: StudyGuideContent = {
    title: text(record.title, 180),
    summary: text(record.summary, 900),
    keyTakeaways: stringList(record.keyTakeaways),
    vocabulary: vocabularyList(record.vocabulary),
    phrases: phraseList(record.phrases),
    grammarRules: stringList(record.grammarRules),
    grammarExplanation: text(record.grammarExplanation ?? record.grammar, 1800),
    examFocus: {
      memorize: stringList(examRaw.memorize, 8),
      skim: stringList(examRaw.skim, 8),
      why: text(examRaw.why ?? record.examNote, 900),
    },
    dialogue: dialogueList(record.dialogue),
    quiz: quizList(record.quiz),
  };
  if (!guide.summary && !guide.keyTakeaways.length && !guide.vocabulary.length && !guide.quiz.length) return null;
  return guide;
}

const STUDY_GUIDE_PROMPT = `You are a German language study coach. Analyse only the textbook page text supplied by the user.
Write explanations in clear English, but keep German vocabulary, phrases and dialogue examples in German.
Return ONLY a valid JSON object with this exact shape:
{
  "title": "short chapter/topic title for this page",
  "summary": "2-3 sentence overview of what this page teaches",
  "keyTakeaways": ["3-5 core grammar rules, essential vocabulary or real-life phrases from this page"],
  "vocabulary": [{"german": "German word or phrase", "english": "English meaning"}],
  "phrases": [{"german": "useful sentence from the page", "english": "English meaning"}],
  "grammarRules": ["2-4 short grammar rules actually visible on this page"],
  "grammarExplanation": "clear 3-5 sentence explanation of the main grammar point on this page, with examples",
  "examFocus": {
    "memorize": ["3-5 things to memorize for an exam or real life"],
    "skim": ["2-4 things that are less important to memorize"],
    "why": "1-2 sentences explaining the exam or practical focus"
  },
  "dialogue": [{"speaker": "A", "line": "German line", "translation": "English"}],
  "quiz": [{"question": "question about this page", "options": ["option 1", "option 2", "option 3"], "answerIndex": 0, "explanation": "why this answer is right"}]
}
Rules:
- Base every field on the supplied page text. Do not invent page content.
- If the page has no dialogue, build a short practical mini-dialogue from phrases on the page.
- Always include exactly 3 quiz questions with 3 or 4 options and a 0-based answerIndex.
- Keep everything level-appropriate for the book's CEFR level.`;

export async function createStudyGuide(params: {
  source: LibrarySource;
  page: number;
  mode: "guide" | "grammar" | "quiz";
  pageText: string;
  textSource: "native" | "ocr" | "none";
  needsOcr: boolean;
  warning?: string;
  ocrUnavailable?: boolean;
  targetLanguage?: string;
  outputLanguage?: "target" | "en";
}): Promise<StudyGuideResponse> {
  const { source, page, mode, pageText, textSource, needsOcr, ocrUnavailable, targetLanguage, outputLanguage } = params;
  const teachingLanguage = outputLanguage === "en" ? "English" : (targetLanguage || source.targetLanguage || "German");
  const targetName = targetLanguage || source.targetLanguage || "German";
  const baseWarning = [params.warning, ocrUnavailable ? "OCR is not available for this scanned page." : undefined]
    .filter(Boolean)
    .join(" ");

  const excerpt = pageText.trim().slice(0, 8000);
  const fallback = fallbackGuide(source, page, excerpt);

  const responseBase = {
    ok: true,
    sourceId: source.id,
    page,
    mode,
    pageText: excerpt,
    textSource,
    needsOcr,
  } as const;

  if (!excerpt) {
    return {
      ...responseBase,
      warning: baseWarning || "This page has no readable text yet.",
      guide: fallback,
    };
  }

  const modeHint =
    mode === "grammar"
      ? "The learner pressed Explain grammar. Put extra detail in grammarRules and grammarExplanation, using examples from this page."
      : mode === "quiz"
        ? "The learner pressed Quiz me on this page. Make all 3 quiz questions especially clear and useful for this page."
        : "Create the full study guide for this page.";

  try {
    const raw = await nvidiaJsonCompletion(
      [
        { role: "system", content: STUDY_GUIDE_PROMPT.replace(/German/g, targetName).replace(/clear English/g, `clear ${teachingLanguage}`) },
        {
          role: "user",
          content: [
            `Book: ${source.title}`,
            `CEFR level: ${source.sublevel || source.level || "A1"}`,
            `Page: ${page}`,
            modeHint,
            "--- PAGE TEXT START ---",
            excerpt,
            "--- PAGE TEXT END ---",
          ].join("\n"),
        },
      ],
      1800,
    );
    const parsed = JSON.parse(extractJsonFromReply(raw)) as unknown;
    const guide = sanitizeGuide(parsed);
    if (!guide) {
      return {
        ...responseBase,
        warning: "The AI coach returned an empty guide. Showing the page text instead.",
        guide: fallback,
      };
    }
    if (!guide.title) guide.title = `${source.title} · Page ${page}`;
    if (!guide.summary) guide.summary = fallback.summary;
    if (!guide.keyTakeaways.length) guide.keyTakeaways = fallback.keyTakeaways;
    if (!guide.grammarExplanation) guide.grammarExplanation = fallback.grammarExplanation;
    return { ...responseBase, ...(baseWarning ? { warning: baseWarning } : {}), guide };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The AI study coach could not analyse this page.";
    return {
      ...responseBase,
      warning: `${baseWarning ? `${baseWarning} ` : ""}${message} Showing the extracted page text instead.`.trim(),
      guide: fallback,
    };
  }
}
