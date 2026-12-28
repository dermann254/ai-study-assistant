const GERMAN_LEAK_WORDS = [
  "der", "die", "das", "und", "ist", "ein", "eine", "nicht", "mit", "von",
  "zu", "den", "dem", "des", "auf", "für", "sich", "aber", "oder", "wenn",
  "im", "in", "am", "an", "aus", "bei", "nach", "über", "unter", "vor",
  "herr", "frau", "stadt", "arbeit", "interview", "thema", "frage", "antwort",
  "bahnhof", "durchsage", "redemittel", "geburtstag", "freiwilligenarbeit",
  "guten tag", "bitte", "danke", "ja", "nein",
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countHitsInText(text: string): number {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const w of GERMAN_LEAK_WORDS) {
    const re = new RegExp(`(^|[^\\p{L}])${escapeRegExp(w)}($|[^\\p{L}])`, "u");
    if (re.test(lower)) hits++;
  }
  return hits;
}

export function countGermanHits(json: Record<string, unknown>): number {
  return countHitsInText(JSON.stringify(json));
}

export function hasGermanLeak(json: Record<string, unknown>): boolean {
  return countGermanHits(json) >= 3;
}

function collectContentStrings(value: unknown, out: string[]): void {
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
      // Explanations are written in English, so they must not be checked for German leaks.
      if (key.toLowerCase() === "explanation") continue;
      collectContentStrings(item, out);
    }
  }
}

/** Checks only exam content, ignoring English explanation fields. */
export function hasGermanLeakInContent(json: Record<string, unknown>): boolean {
  const parts: string[] = [];
  collectContentStrings(json, parts);
  return countHitsInText(parts.join(" ")) >= 3;
}

export function antiGermanPrompt(languageCode: string, languageName: string): string {
  if (languageCode === "de") return "";
  return `CRITICAL: Write ALL content ONLY in ${languageName}. Do NOT use any German words, German names, German cities, or German cultural references. Every word must be in ${languageName}.`;
}
