import { z } from "zod";

export type MockExamLevel = "A1" | "A2" | "B1" | "B2";

export interface MockExamQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MockExamBlank {
  blankNumber: number;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface MockExamPaper {
  id: string;
  languageCode: string;
  examBoard: string;
  level: MockExamLevel;
  title: string;
  durationMinutes: number;
  sections: {
    reading: {
      passageTitle: string;
      passageText: string;
      questions: MockExamQuestion[];
      gapFill: {
        title: string;
        textWithBlanks: string;
        blanks: MockExamBlank[];
      };
    };
    listening: {
      audioTitle: string;
      transcript: string;
      maxPlays: number;
      questions: MockExamQuestion[];
      dialogue?: Array<{
        speaker: string;
        role: "host" | "guest";
        text: string;
      }>;
    };
    writing: {
      taskTitle: string;
      scenario: string;
      bulletPoints: string[];
      minWords: number;
      maxWords: number;
      sampleModelAnswer: string;
    };
    speaking: {
      part1: {
        title: string;
        scenario: string;
        discussionPoints: string[];
        prepSeconds: number;
        speakSeconds: number;
      };
      part2: {
        title: string;
        topic: string;
        slidesOrPrompts: string[];
        prepSeconds: number;
        speakSeconds: number;
      };
      usefulPhrases: string[];
    };
  };
}

/* ------------------------------------------------------------------ */
/* Zod schemas: reject empty fields, placeholder text and bad indices  */
/* ------------------------------------------------------------------ */

const CJK_PATTERN = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g;

/** Count words for spaced languages and characters for CJK text such as Japanese. */
export function countTextUnits(text: string): number {
  const cjkCount = text.match(CJK_PATTERN)?.length ?? 0;
  const rest = text.replace(CJK_PATTERN, " ").trim();
  const wordCount = rest ? rest.split(/\s+/).filter(Boolean).length : 0;
  return cjkCount + wordCount;
}

export const PLACEHOLDER_PATTERNS = [
  /^\s*(?:todo|tbd|n\/a|placeholder|lorem ipsum|type your .* answer|see key|see below|sample text)\s*[.!]?\s*$/i,
  /^\s*(?:\.{3,}|\[.*?\]|<.*?>|_{3,})\s*$/,
];

function nonEmptyText(label: string) {
  return z
    .string()
    .trim()
    .min(1, `${label} is empty`)
    .refine((value) => !PLACEHOLDER_PATTERNS.some((pattern) => pattern.test(value)), {
      message: `${label} contains placeholder text`,
    });
}

const mockExamQuestionSchema = z
  .object({
    id: nonEmptyText("Question id"),
    question: nonEmptyText("Question"),
    options: z.array(nonEmptyText("Option")).min(3, "A question needs 3 options").max(4, "A question can have at most 4 options"),
    correctIndex: z.number().int().min(0),
    explanation: nonEmptyText("Explanation"),
  })
  .superRefine((question, ctx) => {
    if (question.correctIndex >= question.options.length) {
      ctx.addIssue({ code: "custom", path: ["correctIndex"], message: "correctIndex must point to one of the options" });
    }
    if (new Set(question.options.map((option) => option.toLowerCase())).size !== question.options.length) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Options must be different" });
    }
  });

const mockExamBlankSchema = z
  .object({
    blankNumber: z.number().int().min(1).max(5),
    options: z.array(nonEmptyText("Blank option")).min(3, "A blank needs 3 options").max(4, "A blank can have at most 4 options"),
    correctIndex: z.number().int().min(0),
    explanation: nonEmptyText("Blank explanation"),
  })
  .superRefine((blank, ctx) => {
    if (blank.correctIndex >= blank.options.length) {
      ctx.addIssue({ code: "custom", path: ["correctIndex"], message: "correctIndex must point to one of the options" });
    }
  });

export const mockExamPaperSchema = z
  .object({
    id: nonEmptyText("Paper id"),
    languageCode: nonEmptyText("Language code"),
    examBoard: nonEmptyText("Exam board"),
    level: z.enum(["A1", "A2", "B1", "B2"]),
    title: nonEmptyText("Title"),
    durationMinutes: z.number().int().min(20).max(300),
    sections: z.object({
      reading: z
        .object({
          passageTitle: nonEmptyText("Passage title"),
          passageText: nonEmptyText("Passage text").refine((text) => countTextUnits(text) >= 45, {
            message: "Passage text is too short to be a real exam text",
          }),
          questions: z.array(mockExamQuestionSchema).min(3).max(6),
          gapFill: z
            .object({
              title: nonEmptyText("Gap-fill title"),
              textWithBlanks: nonEmptyText("Gap-fill text"),
              blanks: z.array(mockExamBlankSchema).min(4).max(5),
            })
            .superRefine((gapFill, ctx) => {
              const seen = new Set<number>();
              for (const blank of gapFill.blanks) {
                if (seen.has(blank.blankNumber)) {
                  ctx.addIssue({ code: "custom", path: ["blanks"], message: `Duplicate blank number ${blank.blankNumber}` });
                }
                seen.add(blank.blankNumber);
                if (!gapFill.textWithBlanks.includes(`[${blank.blankNumber}]`)) {
                  ctx.addIssue({
                    code: "custom",
                    path: ["textWithBlanks"],
                    message: `Gap-fill text is missing the marker [${blank.blankNumber}]`,
                  });
                }
              }
            }),
        }),
      listening: z
        .object({
          audioTitle: nonEmptyText("Audio title"),
          transcript: nonEmptyText("Listening transcript").refine((text) => countTextUnits(text) >= 25, {
            message: "Listening transcript is too short to be a real exam dialogue",
          }),
          maxPlays: z.number().int().min(1).max(4),
          questions: z.array(mockExamQuestionSchema).min(3).max(6),
          dialogue: z.array(z.object({
            speaker: nonEmptyText("Speaker name"),
            role: z.enum(["host", "guest"]),
            text: nonEmptyText("Dialogue text"),
          })).optional(),
        }),
      writing: z
        .object({
          taskTitle: nonEmptyText("Writing task title"),
          scenario: nonEmptyText("Writing scenario"),
          bulletPoints: z.array(nonEmptyText("Bullet point")).min(3).max(5),
          minWords: z.number().int().min(20).max(400),
          maxWords: z.number().int().min(30).max(600),
          sampleModelAnswer: nonEmptyText("Sample model answer"),
        })
        .superRefine((writing, ctx) => {
          if (writing.maxWords <= writing.minWords) {
            ctx.addIssue({ code: "custom", path: ["maxWords"], message: "maxWords must be greater than minWords" });
          }
          if (countTextUnits(writing.sampleModelAnswer) < Math.floor(writing.minWords * 0.6)) {
            ctx.addIssue({ code: "custom", path: ["sampleModelAnswer"], message: "Sample answer is too short for the task" });
          }
        }),
      speaking: z.object({
        part1: z.object({
          title: nonEmptyText("Speaking part 1 title"),
          scenario: nonEmptyText("Speaking part 1 scenario"),
          discussionPoints: z.array(nonEmptyText("Discussion point")).min(3).max(6),
          prepSeconds: z.number().int().min(10).max(120),
          speakSeconds: z.number().int().min(20).max(300),
        }),
        part2: z.object({
          title: nonEmptyText("Speaking part 2 title"),
          topic: nonEmptyText("Speaking topic"),
          slidesOrPrompts: z.array(nonEmptyText("Prompt")).min(3).max(6),
          prepSeconds: z.number().int().min(10).max(120),
          speakSeconds: z.number().int().min(20).max(300),
        }),
        usefulPhrases: z.array(nonEmptyText("Useful phrase")).min(3).max(12),
      }),
    }),
  })
  .superRefine((paper, ctx) => {
    const section = paper.sections;
    const readIds = section.reading.questions.map((question) => question.id);
    const listenIds = section.listening.questions.map((question) => question.id);
    if (new Set(readIds).size !== readIds.length) {
      ctx.addIssue({ code: "custom", path: ["sections", "reading", "questions"], message: "Reading question ids must be unique" });
    }
    if (new Set(listenIds).size !== listenIds.length) {
      ctx.addIssue({ code: "custom", path: ["sections", "listening", "questions"], message: "Listening question ids must be unique" });
    }
  });

export type MockExamPaperInput = z.input<typeof mockExamPaperSchema>;
export type MockExamPaperParsed = z.infer<typeof mockExamPaperSchema>;

export function parseMockExamPaper(value: unknown): { ok: true; paper: MockExamPaper } | { ok: false; errors: string[] } {
  const result = mockExamPaperSchema.safeParse(value);
  if (result.success) return { ok: true, paper: result.data as MockExamPaper };
  return {
    ok: false,
    errors: result.error.issues.slice(0, 12).map((issue) => `${issue.path.join(".") || "paper"}: ${issue.message}`),
  };
}

/* ------------------------------------------------------------------ */
/* Examiner evaluation schema                                          */
/* ------------------------------------------------------------------ */

export const CEFR_CRITERIA = ["Task Completion", "Grammar Accuracy", "Vocabulary Range", "Coherence"] as const;
export type CefrCriterionName = (typeof CEFR_CRITERIA)[number];

export interface CefrCriterion {
  name: CefrCriterionName;
  score: number;
  comment: string;
}

export interface InlineCorrection {
  original: string;
  corrected: string;
  explanation: string;
}

export interface CefrEvaluation {
  criteria: CefrCriterion[];
  corrections: InlineCorrection[];
  modelAnswer: string;
  summary: string;
}

export const cefrEvaluationSchema = z.object({
  criteria: z
    .array(
      z.object({
        name: nonEmptyText("Criterion name"),
        score: z.number().min(0).max(5),
        comment: nonEmptyText("Criterion comment"),
      }),
    )
    .min(4)
    .max(4),
  corrections: z
    .array(
      z.object({
        original: nonEmptyText("Correction original"),
        corrected: nonEmptyText("Correction fixed text"),
        explanation: nonEmptyText("Correction explanation"),
      }),
    )
    .max(8),
  modelAnswer: nonEmptyText("Model answer"),
  summary: nonEmptyText("Evaluation summary"),
});

function canonicalCriterionName(value: string): CefrCriterionName | null {
  const key = value.toLowerCase();
  if (key.includes("task") || key.includes("completion") || key.includes("bullet")) return "Task Completion";
  if (key.includes("grammar") || key.includes("accuracy") || key.includes("structure")) return "Grammar Accuracy";
  if (key.includes("vocab") || key.includes("lexis") || key.includes("range")) return "Vocabulary Range";
  if (key.includes("coher") || key.includes("cohes") || key.includes("flow")) return "Coherence";
  return null;
}

/** Normalise varied AI labels, clamp scores, and enforce the four CEFR criteria. */
export function normalizeCefrEvaluation(raw: unknown, fallback: CefrEvaluation): CefrEvaluation | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const criteriaRaw = Array.isArray(data.criteria) ? data.criteria : [];
  const byName = new Map<CefrCriterionName, CefrCriterion>();
  for (const item of criteriaRaw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const name = canonicalCriterionName(String(record.name ?? ""));
    if (!name || byName.has(name)) continue;
    const score = Number(record.score);
    const comment = typeof record.comment === "string" ? record.comment.trim() : "";
    if (!Number.isFinite(score) || !comment) continue;
    byName.set(name, { name, score: Math.max(0, Math.min(5, score)), comment });
  }
  if (byName.size < 4) return null;
  const criteria = CEFR_CRITERIA.map((name) => byName.get(name) as CefrCriterion);
  const corrections = (Array.isArray(data.corrections) ? data.corrections : [])
    .map((item) => {
      const record = (item ?? {}) as Record<string, unknown>;
      return {
        original: typeof record.original === "string" ? record.original.trim() : "",
        corrected: typeof record.corrected === "string" ? record.corrected.trim() : "",
        explanation: typeof record.explanation === "string" ? record.explanation.trim() : "",
      };
    })
    .filter((item) => item.original && item.corrected && item.explanation)
    .slice(0, 6);
  const parsed = cefrEvaluationSchema.safeParse({
    criteria,
    corrections,
    modelAnswer: typeof data.modelAnswer === "string" && data.modelAnswer.trim() ? data.modelAnswer.trim() : fallback.modelAnswer,
    summary: typeof data.summary === "string" && data.summary.trim() ? data.summary.trim() : fallback.summary,
  });
  return parsed.success ? (parsed.data as CefrEvaluation) : null;
}
