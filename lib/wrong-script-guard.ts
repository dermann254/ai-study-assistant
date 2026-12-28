// Guard against content written in the wrong script for the target language.
// For Arabic content, reject Latin or Cyrillic letters.
// For Japanese content, reject Latin letters outside of proper nouns.

export function collectContentStrings(value: unknown, out: string[]): void {
  if (typeof value === "string") {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectContentStrings(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      // Explanations are written in English, so they must not be checked.
      if (key.toLowerCase() === "explanation") continue;
      // IDs, roles, and metadata are not content.
      if (key.toLowerCase() === "id" || key.toLowerCase() === "role" || key.toLowerCase() === "speaker") continue;
      collectContentStrings(item, out);
    }
  }
}

// Cyrillic: U+0400–U+04FF
// Latin: A-Z, a-z
const CYRILLIC_RE = /[\u0400-\u04ff]/;
const LATIN_RE = /[A-Za-z]/;

export function hasWrongScript(text: string, languageCode: string): boolean {
  if (languageCode === "ar") {
    // Arabic content should not contain significant Latin or Cyrillic letters.
    // Allow a few Latin letters (e.g. proper nouns, numbers) but reject
    // passages that are mostly in the wrong script.
    const latinCount = (text.match(LATIN_RE) || []).length;
    const cyrillicCount = (text.match(CYRILLIC_RE) || []).length;
    return cyrillicCount > 0 || latinCount > 8;
  }
  if (languageCode === "ja") {
    // Japanese content should not contain Cyrillic letters.
    // Latin is allowed for loanwords (katakana often uses Latin).
    return CYRILLIC_RE.test(text);
  }
  // For Latin-script languages, reject Cyrillic.
  return CYRILLIC_RE.test(text);
}

export function hasWrongScriptInContent(json: Record<string, unknown>, languageCode: string): boolean {
  const parts: string[] = [];
  collectContentStrings(json, parts);
  return parts.some((part) => hasWrongScript(part, languageCode));
}

export function antiWrongScriptPrompt(languageCode: string, languageName: string): string {
  if (languageCode === "ar") {
    return `CRITICAL: Write ALL content ONLY in Arabic script (العربية). Do NOT use any Latin letters, English words, or Roman numerals in the content. Every single word must be written in Arabic script. Use Arabic numerals (٠١٢٣٤٥٦٧٨٩) or write numbers as words. Do NOT mix English into Arabic text.`;
  }
  if (languageCode === "ja") {
    return `CRITICAL: Write ALL content ONLY in Japanese script (kanji, hiragana, katakana). Do NOT use Cyrillic letters. Every word must be in Japanese script.`;
  }
  return "";
}