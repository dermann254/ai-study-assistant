import type { CheatSheet } from "@/lib/cheat-sheets/types";
import { DE_SHEETS } from "@/lib/cheat-sheets/de";
import { FR_SHEETS } from "@/lib/cheat-sheets/fr";
import { ES_SHEETS } from "@/lib/cheat-sheets/es";
import { IT_SHEETS } from "@/lib/cheat-sheets/it";
import { PT_SHEETS } from "@/lib/cheat-sheets/pt";
import { JA_SHEETS } from "@/lib/cheat-sheets/ja";
import { AR_SHEETS } from "@/lib/cheat-sheets/ar";

export type { CheatSheet, CheatSection, CheatExample, CheatTier } from "@/lib/cheat-sheets/types";

export const CHEAT_SHEETS_BY_LANGUAGE: Record<string, CheatSheet[]> = {
  de: DE_SHEETS,
  fr: FR_SHEETS,
  es: ES_SHEETS,
  it: IT_SHEETS,
  pt: PT_SHEETS,
  ja: JA_SHEETS,
  ar: AR_SHEETS,
};

export const CHEAT_SHEET_TOPICS = [
  { id: "noun-gender", label: "Noun Gender" },
  { id: "cases", label: "Cases & Articles" },
  { id: "prepositions", label: "Prepositions" },
  { id: "connectors", label: "Connectors" },
  { id: "speaking-email", label: "Speaking & Email" },
];

export function getCheatSheets(languageCode: string): CheatSheet[] {
  return CHEAT_SHEETS_BY_LANGUAGE[languageCode] ?? [];
}

export function getCheatSheet(languageCode: string, id: string): CheatSheet | undefined {
  return getCheatSheets(languageCode).find((sheet) => sheet.id === id);
}

export function buildSheetQuiz(sheet: CheatSheet): Array<{ prompt: string; options: string[]; answer: string }> {
  const allTranslations = sheet.examples.map((example) => example.translation);
  const seed = sheet.id.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return sheet.examples.slice(0, 5).map((example, index) => {
    const wrongPool = allTranslations.filter((item) => item !== example.translation);
    const start = wrongPool.length > 0 ? (seed + index * 2) % wrongPool.length : 0;
    const wrongs: string[] = [];
    for (let i = 0; i < wrongPool.length && wrongs.length < 3; i += 1) {
      const candidate = wrongPool[(start + i) % wrongPool.length];
      if (!wrongs.includes(candidate)) wrongs.push(candidate);
    }
    const options = [example.translation, ...wrongs].slice(0, 4);
    const order = (seed + index) % options.length;
    const rotated = [...options.slice(order), ...options.slice(0, order)];
    return { prompt: example.target, options: rotated, answer: example.translation };
  });
}
