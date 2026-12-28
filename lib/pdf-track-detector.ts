// Guard against content written in the wrong script for the target language.
// For Arabic content, reject Latin or Cyrillic letters.
// For Japanese content, reject Latin letters outside of proper nouns.

const LATIN_RE = /[A-Za-z]/;
const CYRILLIC_RE = /[\\u0400-\\u04FF]/;

export function hasWrongScriptArabic(text: string): boolean {
  // Arabic content should not contain significant Latin or Cyrillic letters.
  // Allow a few Latin letters (e.g. proper nouns, numbers) but reject
  // passages that are mostly in the wrong script.
  const latinCount = (text.match(LATIN_RE) || []).length;
  const cyrillicCount = (text.match(CYRILLIC_RE) || []).length;
  return cyrillicCount > 0 || latinCount > 8;
}

export function hasWrongScriptJapanese(text: string): boolean {
  // Japanese content should not contain Cyrillic letters.
  // Latin is allowed for loanwords (katakana often uses Latin).
  return CYRILLIC_RE.test(text);
}

export function hasWrongScript(text: string, languageCode: string): boolean {
  if (languageCode === "ar") {
    return hasWrongScriptArabic(text);
  }
  if (languageCode === "ja") {
    return hasWrongScriptJapanese(text);
  }
  // For Latin-script languages, reject Cyrillic.
  return CYRILLIC_RE.test(text);
}

// Detect audio track numbers from a PDF page text and exercise prompts.
// Returns array of { track: string, prompt: string, languageCode } matches.
export function detectTracksOnPage(
  pageText: string,
  languageCode: string
): { track: string; prompt: string }[] {
  const results: { track: string; prompt: string }[] = [];

  // Match patterns like: 2.02, 2-02, 02, Track 05, CD 2 · 12, etc.
  // Also capture the exercise prompt right after each track number.
  // trackPattern is not used in the current implementation

  // Also match standalone track numbers with various delimiters
  const pattern2 = /(?:TRACK|track|CD|cd)\s*([\d\-\.]+)/gi;

  // Find all track number candidates
  const candidates: string[] = [];
  let match;

  // Pattern: 2.02, 2-02, 02, etc. (standalone)
  const standalonePattern = /(?<![A-Za-z])(\d{1,3}(?:[\.\-\s]\d{1,2}){0,2})(?![A-Za-z])/g;
  while ((match = standalonePattern.exec(pageText)) !== null) {
    candidates.push(match[1]);
  }

  // Pattern: Track 2.02, CD 2, etc.
  while ((match = pattern2.exec(pageText)) !== null) {
    candidates.push(match[1]);
  }

  // Deduplicate candidates
  const seen = new Set<string>();
  const uniqueCandidates: string[] = [];
  for (const c of candidates) {
    if (!seen.has(c)) {
      seen.add(c);
      uniqueCandidates.push(c);
    }
  }

  // For each candidate track number, find the nearby exercise prompt
  for (const trackStr of uniqueCandidates) {
    // Clean up the track number (remove extra spaces, normalize)
    const cleanTrack = trackStr.replace(/\s+/g, "").trim();

    // Find the prompt right after this track number in the text
    // Look for: "1b: ...", "1d: ...", "Question ...", "Exercise ...", etc.
    const afterPos = pageText.indexOf(cleanTrack);
    if (afterPos === -1) continue;

    // Get text after the track number (up to ~200 chars or until next major section)
    const afterText = pageText.substring(afterPos + cleanTrack.length, afterPos + cleanTrack.length + 200);

    // Try to extract exercise prompt pattern
    let prompt = "";

    // Patterns like "1b: ...", "1d: ...", "Question: ...", etc.
    const promptMatch = afterText.match(/([A-Z]\d:[^\n]{3,100}|\d+[a-z]:[^\n]{3,100}|Frage[:\s]\w+|Übung[:\s]\w+| exercice[:\s]\w+| ejercicio[:\s]\w+| ejercicio[:\s]\w+|問題[:\s].{3,50}|課題[:\s].{3,50}|تمرين[:\s].{3,50}|تمرين\s.{3,50})/i);
    if (promptMatch) {
      prompt = promptMatch[0].trim();
    } else {
      // Just take the first meaningful sentence(s) after the track number
      const sentences = afterText.match(/[A-ZÀ-ÖØ-öØ-ÿ][^.!?]{10,100}[.!?]/g);
      if (sentences && sentences.length > 0) {
        prompt = sentences.slice(0, 2).join(" ").trim();
      }
    }

    // Filter: for Arabic, check wrong script; for Japanese, check wrong script
    if (languageCode === "ar" && hasWrongScriptArabic(prompt)) continue;
    if (languageCode === "ja" && hasWrongScriptJapanese(prompt)) continue;

    // Only add if we have a reasonable prompt
    if (prompt.length >= 5) {
      results.push({ track: cleanTrack, prompt });
    }
  }

  // Sort by track number (natural sort)
  results.sort((a, b) => {
    const na = parseInt(a.track.replace(/[^\d]/g, ""), 10) || 0;
    const nb = parseInt(b.track.replace(/[^\d]/g, ""), 10) || 0;
    return na - nb;
  });

  return results;
}