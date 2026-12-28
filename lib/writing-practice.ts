export interface WordTarget { min: number; max: number }

const WORD_TARGETS: Record<string, WordTarget> = {
  A1: { min: 30, max: 50 },
  A2: { min: 30, max: 50 },
  B1: { min: 80, max: 150 },
  B2: { min: 180, max: 250 },
  C1: { min: 180, max: 250 },
  C2: { min: 200, max: 300 },
};

export function defaultWritingTarget(level: string): WordTarget {
  return { ...(WORD_TARGETS[level] ?? WORD_TARGETS.B1) };
}

export function writingTarget(text: string, fallback: { min: number; max: number }) {
  const match = text.match(/(\d{2,4})\s*[-–—]\s*(\d{2,4})\s*(?:words|Wörter|mots|palabras|parole|palavras|كلمة|字)/i);
  if (!match) return fallback;
  const min = Number(match[1]), max = Number(match[2]);
  return min > 0 && max >= min && max <= 5000 ? { min, max } : fallback;
}

export function writingLengthFeedback(target: WordTarget, wordCount: number): string {
  const status = wordCount < target.min ? "below" : wordCount > target.max ? "above" : "within";
  return `Word-count criterion: ${target.min}–${target.max} words (inclusive). The learner wrote ${wordCount} words, ${status} the target range. Use this task-specific range, not a generic CEFR default, when assessing length.`;
}

/** Align explicit word ranges without changing unrelated numeric task details. */
export function alignWritingRange(text: string, target: WordTarget): string {
  return text.replace(/\d{2,4}\s*[-–—]\s*\d{2,4}(\s*(?:words|Wörter|mots|palabras|parole|palavras|كلمة|字))/gi,
    (_match, unit: string) => "" + target.min + "–" + target.max + unit);
}
