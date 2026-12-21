export type CheatTier = "beginner" | "intermediate" | "all";

export interface CheatExample {
  target: string;
  translation: string;
  /** Kana reading (for Japanese) or optional reading aid. */
  reading?: string;
  /** Latin transliteration (for Japanese). */
  romaji?: string;
}

export interface CheatSection {
  title: string;
  headers?: string[];
  rows?: string[][];
  bullets?: string[];
}

export interface CheatSheet {
  id: string;
  title: string;
  kicker: string;
  blurb: string;
  tier: CheatTier;
  intro: string;
  sections: CheatSection[];
  examples: CheatExample[];
  tip: string;
  custom?: boolean;
}
