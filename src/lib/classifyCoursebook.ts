import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PDFParse } from "pdf-parse";
import { LANGUAGES } from "@/lib/languages";

export interface ClassifiedChapter {
  title: string;
  pageStart?: number;
  pageEnd?: number;
  topics?: string[];
}

export interface CoursebookClassification {
  language: string;
  languageCode: string;
  title: string;
  seriesName: string;
  cefrLevel: string;
  sequenceOrder: number;
  category: string;
  chapters: ClassifiedChapter[];
  summary: string;
  pageCount: number;
  openingText: string;
}

const VALID_CEFR_LEVELS = new Set(["A1", "A2", "B1", "B2", "C1", "C2", "ALL"]);
const VALID_JLPT_LEVELS = new Set(["N5", "N4", "N3", "N2", "N1"]);
const VALID_HSK_LEVELS = new Set(["1", "2", "3", "4", "5", "6"]);
const VALID_TOPIK_LEVELS = new Set(["1", "2", "3"]);
const VALID_LEVELS = new Set([...VALID_CEFR_LEVELS, ...VALID_JLPT_LEVELS, ...VALID_HSK_LEVELS, ...VALID_TOPIK_LEVELS]);

function normalizeLevel(value: unknown, system: "CEFR" | "JLPT" | "HSK" | "TOPIK" = "CEFR"): string {
  let levels: Set<string>;
  switch (system) {
    case "JLPT": levels = VALID_JLPT_LEVELS;
    case "HSK": levels = VALID_HSK_LEVELS;
    case "TOPIK": levels = VALID_TOPIK_LEVELS;
    default: levels = VALID_CEFR_LEVELS;
  }
  const raw = String(value ?? "").toUpperCase().trim();
  if (levels.has(raw)) return raw;
  return "ALL";
}

function languageCodeFromName(name: string): string {
  const found = LANGUAGES.find((language) => language.name.toLowerCase() === name.trim().toLowerCase());
  return found ? found.code : name.trim().toLowerCase().slice(0, 2) || "en";
}

function heuristicClassification(fileName: string, openingText: string): CoursebookClassification {
  const lower = (fileName + " " + openingText).toLowerCase();
  let languageName = "German";
  for (const language of LANGUAGES) {
    if (lower.includes(language.name.toLowerCase()) || lower.includes(language.nativeName.toLowerCase())) {
      languageName = language.name;
      break;
    }
  }
  const levelMatch = (fileName + " " + openingText).match(/A1|A2|B1|B2|C1|C2/);
  const cefrLevel = levelMatch ? levelMatch[0] : "ALL";
  const title = fileName.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").trim();
  return {
    language: languageName,
    languageCode: languageCodeFromName(languageName),
    title,
    seriesName: title.split(" ")[0] || title,
    cefrLevel,
    sequenceOrder: 1,
    category: "Coursebook",
    chapters: [],
    summary: "Imported coursebook. Open the reader to explore its pages.",
    pageCount: 0,
    openingText,
  };
}

export async function extractOpeningText(filePath: string): Promise<{ text: string; pageCount: number; needsOcr: boolean }> {
  let parser: any = null;
  try {
    try {
      const url = pathToFileURL(filePath).href;
      parser = new PDFParse({ url, disableAutoFetch: true, disableStream: true, disableRange: true });
    } catch {
      const data = await fsp.readFile(filePath);
      parser = new PDFParse({ data });
    }
    const info = await parser.getInfo().catch(() => null);
    const pageCount = Number(info?.total ?? 0) || 0;
    const textResult = await parser.getText({ first: 1, last: 8 }).catch(() => null);
    let text = String(textResult?.text ?? "").trim();
    let needsOcr = text.length < 300;

    if (needsOcr) {
      try {
        const screenshots = await parser.getScreenshot({ first: 1, last: 5, scale: 1.5, imageDataUrl: true });
        const pages = Array.isArray(screenshots?.pages) ? screenshots.pages : [];
        const ocrParts: string[] = [];
        for (const page of pages) {
          if (!page?.dataUrl) continue;
          try {
            const ocr = await import("@/lib/nvidia");
            const ocrResult = await (ocr.visionOcrPage || (() => Promise.resolve({ text: "" })))(page.dataUrl, "A1");
            if (ocrResult?.text) ocrParts.push(ocrResult.text);
          } catch {
            // ignore page errors
          }
        }
        const ocrText = ocrParts.join("\n\n").trim();
        if (ocrText.length > text.length) {
          text = ocrText;
          needsOcr = false;
        }
      } catch {
        // ignore
      }
    }

    await parser.destroy().catch(() => undefined);
    return { text: text.slice(0, 12000), pageCount, needsOcr: text.length < 300 };
  } catch (error) {
    try {
      await parser?.destroy?.();
    } catch {
      // ignore
    }
    return { text: "", pageCount: 0, needsOcr: true };
  }
}

export async function classifyCoursebook(input: {
  filePath: string;
  fileName: string;
  fallbackLanguageCode?: string;
}): Promise<CoursebookClassification> {
  const { text, pageCount } = await extractOpeningText(input.filePath);
  const fallback = heuristicClassification(input.fileName, text);
  return { ...fallback, pageCount: pageCount || fallback.pageCount, openingText: text };
}