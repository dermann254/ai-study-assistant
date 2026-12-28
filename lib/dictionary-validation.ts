import { z } from "zod";

export const dictionaryRequestSchema = z.object({
  query: z.string().trim().min(1).max(200),
  targetLanguage: z.string().trim().min(1).max(40),
  nativeLanguage: z.string().trim().min(1).max(80).default("English"),
});
const text = z.string().max(2000);
export const dictionaryEntrySchema = z.object({
  headword: z.string().trim().min(1).max(300),
  reading: text.optional(),
  partOfSpeech: text,
  cefrLevel: text,
  grammarBadge: text,
  definitions: z.array(text).min(1).max(10),
  collocations: z.array(text).max(10),
  examples: z.array(z.object({ target: text, translation: text })).max(10),
  confusableNote: text.optional(),
});

/** Check agreement within an AI entry; this does not prove dictionary accuracy. */
export function dictionaryGenderConsistent(language: string, entry: { partOfSpeech: string; grammarBadge: string }): boolean {
  if (!/^(de(?:[-_].*)?|german|deutsch)$/i.test(language.trim())) return true;
  if (!/noun|substantiv/i.test(entry.partOfSpeech)) return true;
  const pos = entry.partOfSpeech.toLowerCase();
  const expected = /neut(?:er|ral|\.)?\b/.test(pos) ? "das"
    : /fem(?:inine|ale|\.)?\b/.test(pos) ? "die"
    : /masc(?:uline|\.)?\b/.test(pos) ? "der" : null;
  const article = entry.grammarBadge.trim().match(/^(der|die|das)\b/i)?.[1]?.toLowerCase();
  return !expected || !article || expected === article;
}
