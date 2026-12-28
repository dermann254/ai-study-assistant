import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getLanguage, getTargetLanguageConfig } from "@/lib/languages";
import type { CheatExample, CheatSection, CheatSheet, CheatTier } from "@/lib/cheat-sheets/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function text(value: unknown, max = 400): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeTier(value: unknown): CheatTier {
  return value === "beginner" || value === "intermediate" ? value : "all";
}

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    const data = body.data as { languageCode?: string; topic?: string; level?: string; nativeLanguage?: string };
    const languageCode = (data.languageCode ?? "").toString().toLowerCase();
    const nativeLanguageCode = (data.nativeLanguage ?? "en").toString().toLowerCase();
    const nativeLanguage = getLanguage(nativeLanguageCode)?.name ?? nativeLanguageCode;
    if (!languageCode) return apiError(400, "missing_language", "languageCode is required.");
    const config = getTargetLanguageConfig(languageCode);
    const topic = text(data.topic, 120);
    if (topic.length < 2) return apiError(400, "missing_topic", "Type a grammar topic first.");
    if (!isAiConfigured()) return apiError(503, "ai_unavailable", "The AI service is not configured right now.");

    const isJapanese = languageCode === "ja";
    const isArabic = languageCode === "ar";
    const level = text(data.level, 10) || "A1–B2";

    const system = `You are a ${config.name} teacher. Create one structured cheat sheet for the topic the learner gives, written for learners whose native language is ${nativeLanguage} at level ${level}.
Return ONLY valid JSON with this exact shape:
{
  "title": string,
  "kicker": string (short ${config.name} label),
  "blurb": string (max 12 words),
  "tier": "beginner" | "intermediate" | "all",
  "intro": string (1-2 simple sentences),
  "sections": [ { "title": string, "headers": string[], "rows": string[][] } | { "title": string, "bullets": string[] } ] (2 or 3 sections, 4-8 rows or 3-5 bullets each),
  "examples": [ { "target": string, "translation": string${isJapanese ? ', "reading": string (kana), "romaji": string' : ""} } ] (EXACTLY 6 examples),
  "tip": string (one short study tip)
}
Rules:
- All "target" text and example sentences must be in natural ${config.name}${isArabic ? " with correct right-to-left Arabic script" : ""}.
- Each example must have a different target sentence and a clear ${nativeLanguage} translation.
- Write the intro, section titles, bullets, and tip in ${nativeLanguage}.
- Section tables must be plain text cells. Keep rows short so they fit a table.
- Do not use markdown, comments or placeholder text.`;

    const user = `LANGUAGE: ${config.name} (${config.name} / ${languageCode})\nTOPIC: ${topic}\nLEVEL: ${level}`;

    const raw = await chatCompletion(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      2600,
      { timeoutMs: 45_000 },
    );

    const parsed = JSON.parse(extractJsonFromReply(raw)) as Record<string, unknown>;
    const rawSections = Array.isArray(parsed.sections) ? (parsed.sections as unknown[]) : [];
    const sections: CheatSection[] = rawSections
      .map((entry): CheatSection | null => {
        const item = (entry ?? {}) as Record<string, unknown>;
        const title = text(item.title, 120);
        const headers = Array.isArray(item.headers) ? item.headers.map((cell) => text(cell, 80)).filter(Boolean) : [];
        const rows = Array.isArray(item.rows)
          ? item.rows
              .filter((row): row is unknown[] => Array.isArray(row))
              .map((row) => row.map((cell) => text(cell, 200)))
              .filter((row) => row.some(Boolean))
              .slice(0, 10)
          : [];
        const bullets = Array.isArray(item.bullets) ? item.bullets.map((bullet) => text(bullet, 240)).filter(Boolean) : [];
        if (!title) return null;
        if (headers.length > 0 && rows.length > 0) return { title, headers, rows };
        if (bullets.length > 0) return { title, bullets };
        return null;
      })
      .filter((section): section is CheatSection => section !== null)
      .slice(0, 4);

    const rawExamples = Array.isArray(parsed.examples) ? (parsed.examples as unknown[]) : [];
    const examples: CheatExample[] = rawExamples
      .map((entry) => {
        const item = (entry ?? {}) as Record<string, unknown>;
        const target = text(item.target, 300);
        const translation = text(item.translation, 300);
        if (!target || !translation) return null;
        const example: CheatExample = { target, translation };
        if (isJapanese) {
          const reading = text(item.reading, 300);
          const romaji = text(item.romaji, 300);
          if (reading) example.reading = reading;
          if (romaji) example.romaji = romaji;
        }
        return example;
      })
      .filter((example): example is CheatExample => example !== null)
      .slice(0, 6);

    if (sections.length === 0 || examples.length < 5) {
      return apiError(502, "invalid_sheet", "The AI reply was incomplete. Try again.");
    }

    const sheet: CheatSheet = {
      id: `custom-${Date.now().toString(36)}`,
      title: text(parsed.title, 120) || topic,
      kicker: text(parsed.kicker, 60) || "Custom sheet",
      blurb: text(parsed.blurb, 140) || `A custom sheet about ${topic}.`,
      tier: normalizeTier(parsed.tier),
      intro: text(parsed.intro, 500) || `A quick reference for ${topic}.`,
      sections,
      examples,
      tip: text(parsed.tip, 300) || "Review this sheet, then try the quick quiz.",
      custom: true,
    };

    return NextResponse.json({ sheet, source: "ai" });
  } catch (error) {
    console.error("[cheat-sheets/custom] failed:", error);
    return apiError(502, "custom_sheet_failed", "Could not generate the cheat sheet. Try again.", true);
  }
}
