import { z } from "zod";
import { LEVELS, TEASE_LEVELS } from "@/lib/types";
import type { TutorTurn } from "@/lib/types";

export const MAX_HISTORY = 12;
export const MAX_TEXT = 1000;
export const MAX_BRIEF = 6000;
export const MAX_REVIEW_TARGET = 500;
export const MAX_CORRECTIONS = 3;
export const MAX_SPEAK_TEXT = 600;

const LOCALE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

export const LevelSchema = z.enum(LEVELS);
export const TeaseSchema = z.enum(TEASE_LEVELS);
export const ModeSchema = z.enum(["free", "materials", "review"]);

export const LanguageRefSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[a-z]{2,3}$|^other$/, "Unknown language code"),
  name: z.string().trim().min(1).max(60),
  locale: z
    .string()
    .trim()
    .max(20)
    .regex(LOCALE_PATTERN, "Invalid locale")
    .nullable()
    .optional(),
});

export const MaterialBriefSchema = z.object({
  sourceTitle: z.string().trim().min(1).max(300),
  topicTitle: z.string().trim().min(1).max(300),
  text: z.string().trim().min(1).max(MAX_BRIEF),
  languageCode: z.string().trim().min(1).max(20).optional(),
});

export const HistoryItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(1500),
});

export const TurnContextSchema = z.object({
  language: LanguageRefSchema,
  level: LevelSchema,
  tease: TeaseSchema,
  mode: ModeSchema,
  brief: MaterialBriefSchema.optional(),
  history: z.array(HistoryItemSchema).max(MAX_HISTORY).default([]),
  retryTarget: z.string().trim().max(MAX_REVIEW_TARGET).nullable().optional(),
  reviewTarget: z.string().trim().max(MAX_REVIEW_TARGET).nullable().optional(),
  opening: z.boolean().optional(),
});

export const GenderSchema = z.enum(["female", "male"]);

export const TurnRequestSchema = z.object({
  context: TurnContextSchema,
  text: z.string().max(MAX_TEXT).optional(),
  gender: GenderSchema.optional(),
});

export const SpeakRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_SPEAK_TEXT),
  language: LanguageRefSchema,
  gender: GenderSchema.optional(),
});

const TtsLanguageInputSchema = z.union([z.string().trim().min(1).max(20), LanguageRefSchema]);

export const TtsRequestSchema = z.object({
  text: z.string().trim().min(1).max(MAX_SPEAK_TEXT),
  language: TtsLanguageInputSchema,
  gender: GenderSchema.optional(),
});

const ModelCorrectionSchema = z.object({
  said: z.string().trim().min(1).max(400),
  fix: z.string().trim().min(1).max(400),
  why: z.string().trim().min(1).max(400),
});

export const TutorOutputSchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  replyEnglish: z.string().trim().max(2000).optional().default(""),
  corrections: z.array(ModelCorrectionSchema).max(12).optional().default([]),
  retryTarget: z.string().trim().max(500).nullable().optional().default(null),
  reviewCorrect: z.boolean().optional(),
});

export class TutorOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TutorOutputError";
  }
}

/** Strip a code fence and any prose around the JSON object the model returned. */
export function extractJsonObject(raw: string): string {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) {
    throw new TutorOutputError("The tutor reply was not JSON.");
  }
  return text.slice(first, last + 1);
}

/** Parse, validate and bound the tutor's JSON. At most three corrections survive. */
export function parseTutorOutput(raw: string): TutorTurn {
  let data: unknown;
  try {
    data = JSON.parse(extractJsonObject(raw));
  } catch (error) {
    if (error instanceof TutorOutputError) throw error;
    throw new TutorOutputError("The tutor reply was not valid JSON.");
  }
  const parsed = TutorOutputSchema.safeParse(data);
  if (!parsed.success) {
    throw new TutorOutputError("The tutor reply did not match the expected shape.");
  }
  const output = parsed.data;
  const corrections = output.corrections
    .map((item) => ({ said: item.said.trim(), fix: item.fix.trim(), why: item.why.trim() }))
    .filter((item) => item.said && item.fix && item.why)
    .slice(0, MAX_CORRECTIONS);
  const retry = output.retryTarget?.trim();
  const turn: TutorTurn = {
    reply: output.reply.trim(),
    replyEnglish: output.replyEnglish.trim(),
    corrections,
    retryTarget: retry ? retry : null,
  };
  if (typeof output.reviewCorrect === "boolean") turn.reviewCorrect = output.reviewCorrect;
  return turn;
}

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid request.";
  const path = issue.path.length ? `${issue.path.join(".")}: ` : "";
  return `${path}${issue.message}`;
}
