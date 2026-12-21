import {
  CEFR_CRITERIA,
  type CefrCriterion,
  type CefrEvaluation,
  type InlineCorrection,
  type MockExamLevel,
  type MockExamPaper,
} from "@/types/mock-exam";

export interface ObjectiveItemReview {
  id: string;
  section: "reading" | "listening";
  kind: "multiple_choice" | "gap_fill";
  prompt: string;
  options: string[];
  correctIndex: number;
  selectedIndex: number | null;
  correct: boolean;
  explanation: string;
}

export interface ObjectiveScore {
  correct: number;
  total: number;
  percent: number;
  items: ObjectiveItemReview[];
}

export interface MockExamAnswers {
  readingMc: Record<string, number>;
  gapAnswers: Record<number, number>;
  listening: Record<string, number>;
  writingText: string;
  speakingTranscript: string;
}

export function readingKey(questionId: string): string {
  return `r:${questionId}`;
}

export function listeningKey(questionId: string): string {
  return `l:${questionId}`;
}

export function gapKey(blankNumber: number): string {
  return `g:${blankNumber}`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

export function scoreReading(paper: MockExamPaper, answers: MockExamAnswers): ObjectiveScore {
  const items: ObjectiveItemReview[] = [];
  for (const question of paper.sections.reading.questions) {
    const selected = answers.readingMc[question.id];
    const selectedIndex = typeof selected === "number" ? selected : null;
    items.push({
      id: readingKey(question.id),
      section: "reading",
      kind: "multiple_choice",
      prompt: question.question,
      options: question.options,
      correctIndex: question.correctIndex,
      selectedIndex,
      correct: selectedIndex === question.correctIndex,
      explanation: question.explanation,
    });
  }
  for (const blank of paper.sections.reading.gapFill.blanks) {
    const selected = answers.gapAnswers[blank.blankNumber];
    const selectedIndex = typeof selected === "number" ? selected : null;
    items.push({
      id: gapKey(blank.blankNumber),
      section: "reading",
      kind: "gap_fill",
      prompt: `${paper.sections.reading.gapFill.title} · Blank [${blank.blankNumber}]`,
      options: blank.options,
      correctIndex: blank.correctIndex,
      selectedIndex,
      correct: selectedIndex === blank.correctIndex,
      explanation: blank.explanation,
    });
  }
  const correct = items.filter((item) => item.correct).length;
  const total = items.length;
  return { correct, total, percent: total > 0 ? Math.round((correct / total) * 100) : 0, items };
}

export function scoreListening(paper: MockExamPaper, answers: MockExamAnswers): ObjectiveScore {
  const items: ObjectiveItemReview[] = paper.sections.listening.questions.map((question) => {
    const selected = answers.listening[question.id];
    const selectedIndex = typeof selected === "number" ? selected : null;
    return {
      id: listeningKey(question.id),
      section: "listening",
      kind: "multiple_choice",
      prompt: question.question,
      options: question.options,
      correctIndex: question.correctIndex,
      selectedIndex,
      correct: selectedIndex === question.correctIndex,
      explanation: question.explanation,
    };
  });
  const correct = items.filter((item) => item.correct).length;
  const total = items.length;
  return { correct, total, percent: total > 0 ? Math.round((correct / total) * 100) : 0, items };
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "your", "you", "are", "not", "but", "have", "from", "about", "into",
  "der", "die", "das", "und", "oder", "aber", "mit", "für", "auf", "ein", "eine", "einen", "einem", "einer", "nicht", "dass", "ich", "du", "sie", "wir", "ist", "sind", "wie", "was", "wer", "den", "dem", "des",
  "le", "la", "les", "un", "une", "des", "et", "ou", "mais", "avec", "pour", "dans", "que", "qui", "pas", "vous", "nous", "ils", "elles", "est", "sont", "sur", "par",
  "el", "la", "los", "las", "un", "una", "unos", "unas", "y", "o", "pero", "con", "para", "por", "que", "como", "no", "es", "son", "en", "del", "al", "se", "su", "sus",
]);

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function significantWords(value: string): string[] {
  return normalizeText(value)
    .split(/[^a-z0-9äöüß]+/i)
    .map((word) => word.trim())
    .filter((word) => word.length >= 4 && !STOP_WORDS.has(word));
}

const CONNECTORS: Record<string, string[]> = {
  de: ["weil", "obwohl", "deshalb", "außerdem", "jedoch", "trotzdem", "zunächst", "allerdings", "daher", "meiner meinung nach", "zusammenfassend", "einerseits", "andererseits", "denn"],
  fr: ["parce que", "cependant", "toutefois", "de plus", "donc", "en revanche", "d'abord", "ensuite", "enfin", "à mon avis", "personnellement", "en conclusion", "d'une part", "d'autre part"],
  es: ["porque", "sin embargo", "además", "por eso", "por un lado", "por otro lado", "en mi opinión", "personalmente", "en resumen", "en conclusión", "aunque", "también"],
};

function clampScore(value: number): number {
  return Math.round(Math.max(0, Math.min(5, value)) * 2) / 2;
}

export interface HeuristicInput {
  section: "writing" | "speaking";
  languageCode: string;
  level: MockExamLevel;
  minWords: number;
  maxWords: number;
  bulletPoints?: string[];
  modelAnswer: string;
}

/** Offline CEFR estimate used when the AI examiner is not configured or its reply is invalid. */
export function heuristicEvaluation(text: string, input: HeuristicInput): CefrEvaluation {
  const trimmed = text.trim();
  const words = countWords(trimmed);
  const normalized = normalizeText(trimmed);
  const sentences = trimmed.split(/[.!?…]+/).map((part) => part.trim()).filter(Boolean);
  const sentenceCount = Math.max(1, sentences.length);
  const averageSentenceLength = words / sentenceCount;

  let coverage = 0;
  let bulletTotal = 0;
  if (input.bulletPoints && input.bulletPoints.length > 0 && trimmed) {
    bulletTotal = input.bulletPoints.length;
    for (const point of input.bulletPoints) {
      const tokens = significantWords(point);
      if (tokens.length === 0) continue;
      const hits = tokens.filter((token) => normalized.includes(token.slice(0, Math.max(4, Math.min(6, token.length)))));
      if (hits.length >= Math.min(2, tokens.length)) coverage += 1;
    }
  }

  let taskCompletion = 0;
  if (words > 0) {
    if (input.section === "writing" && bulletTotal > 0) {
      const coverageRatio = coverage / bulletTotal;
      const inRange = words >= input.minWords && words <= input.maxWords;
      const nearRange = words >= input.minWords * 0.7;
      taskCompletion = coverageRatio * 3.5 + (inRange ? 1.5 : nearRange ? 0.75 : 0);
    } else {
      const filled = Math.min(1, words / Math.max(1, input.minWords));
      const lengthFit = words > input.maxWords ? 0.5 : 1;
      taskCompletion = filled * 4 + (filled >= 0.8 ? lengthFit : 0);
    }
  }

  let grammar = 0;
  let vocabulary = 0;
  let coherence = 0;
  if (words > 0) {
    const sentencesWithCapital = sentences.filter((sentence) => /^[A-ZÀ-Ý¿¡"«]/.test(sentence)).length;
    const lengthQuality = averageSentenceLength >= 6 && averageSentenceLength <= 24 ? 3 : averageSentenceLength >= 4 ? 2 : 1.5;
    const punctuationQuality = sentenceCount >= 2 ? 1.5 : 0.75;
    const capitalQuality = sentences.length > 0 ? (sentencesWithCapital / sentences.length) * 1 : 0;
    grammar = lengthQuality + punctuationQuality * 0.6 + capitalQuality;

    const uniqueWords = new Set(normalizeText(trimmed).split(/\s+/).filter(Boolean)).size;
    const variety = words > 0 ? uniqueWords / words : 0;
    vocabulary = (variety >= 0.55 ? 3.2 : variety >= 0.45 ? 2.6 : variety >= 0.35 ? 2 : 1.4) + (words >= input.minWords * 0.8 ? 1 : 0.5);

    const connectors = CONNECTORS[input.languageCode] ?? CONNECTORS.de;
    const connectorHits = connectors.filter((connector) => normalized.includes(connector)).length;
    const paragraphs = trimmed.split(/\n\s*\n/).filter(Boolean).length;
    coherence = 1 + Math.min(2.5, connectorHits * 1.1) + (paragraphs > 1 ? 0.5 : 0) + (sentenceCount >= 4 ? 0.5 : 0);
  }

  const criteria: CefrCriterion[] = [
    {
      name: "Task Completion",
      score: clampScore(taskCompletion),
      comment:
        input.section === "writing" && bulletTotal > 0
          ? words === 0
            ? "No answer was written."
            : `You covered about ${coverage} of ${bulletTotal} bullet points and wrote ${words} words (target ${input.minWords}–${input.maxWords}).`
          : words === 0
            ? "No spoken response was recorded."
            : `Your transcript contains ${words} words. A fuller answer needs more detail and examples.`,
    },
    {
      name: "Grammar Accuracy",
      score: clampScore(grammar),
      comment: words === 0 ? "There is no text to check." : `About ${sentences.length} sentence(s), average ${averageSentenceLength.toFixed(1)} words per sentence.`,
    },
    {
      name: "Vocabulary Range",
      score: clampScore(vocabulary),
      comment: words === 0 ? "There is no vocabulary to check." : `${words} words with varied everyday vocabulary.`,
    },
    {
      name: "Coherence",
      score: clampScore(coherence),
      comment: words === 0 ? "There is no structure to check." : "Look for linking words and clear paragraphs to raise this score.",
    },
  ];

  const corrections: InlineCorrection[] = [];
  if (trimmed) {
    const doubleSpace = trimmed.match(/^(\S.*?)\s{2,}/);
    if (doubleSpace) {
      corrections.push({
        original: doubleSpace[0].slice(0, 40),
        corrected: doubleSpace[0].replace(/\s{2,}/g, " ").slice(0, 40),
        explanation: "Use one space between words.",
      });
    }
    if (/^[a-zà-ÿ]/.test(trimmed)) {
      corrections.push({
        original: trimmed.slice(0, 40),
        corrected: trimmed.charAt(0).toUpperCase() + trimmed.slice(1, 40),
        explanation: "Start the first sentence with a capital letter.",
      });
    }
    if (/\s+[,.!?;:]/.test(trimmed)) {
      corrections.push({
        original: "word ,",
        corrected: "word,",
        explanation: "Do not put a space before a punctuation mark.",
      });
    }
  }

  const summary =
    words === 0
      ? "No answer was submitted. Use the model answer to see what a strong response looks like."
      : `Offline estimate only. AI examiner feedback is not available right now. You wrote ${words} words${
          bulletTotal > 0 ? ` and covered ${coverage} of ${bulletTotal} bullet points` : ""
        }. Compare your text with the model answer below.`;

  return { criteria, corrections: corrections.slice(0, 4), modelAnswer: input.modelAnswer, summary };
}

export function evaluationPercent(evaluation: CefrEvaluation): number {
  const total = evaluation.criteria.reduce((sum, criterion) => sum + criterion.score, 0);
  const max = CEFR_CRITERIA.length * 5;
  return max > 0 ? Math.round((total / max) * 100) : 0;
}

export interface FinalScores {
  reading: number;
  listening: number;
  writing: number;
  speaking: number;
  total: number;
  passed: boolean;
}

/** Each of the four sections is worth 25 points. Pass mark is 60 / 100. */
export function computeFinalScores(
  readingPercent: number,
  listeningPercent: number,
  writingEvaluation: CefrEvaluation,
  speakingEvaluation: CefrEvaluation,
): FinalScores {
  const reading = Math.round(readingPercent * 0.25);
  const listening = Math.round(listeningPercent * 0.25);
  const writing = Math.round(evaluationPercent(writingEvaluation) * 0.25);
  const speaking = Math.round(evaluationPercent(speakingEvaluation) * 0.25);
  const total = reading + listening + writing + speaking;
  return { reading, listening, writing, speaking, total, passed: total >= 60 };
}
