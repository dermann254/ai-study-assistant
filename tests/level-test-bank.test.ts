import { describe, expect, it } from "vitest";
import {
  getLevelTestQuestions,
  shuffleQuestions,
  levelFromScore,
  levelLabel,
} from "@/lib/level-test-bank";

const SUPPORTED_LANGUAGES = ["de", "fr", "es", "ja", "ar", "it", "pt"];

describe("getLevelTestQuestions", () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    it(`returns a non-empty array for ${lang}`, () => {
      const questions = getLevelTestQuestions(lang);
      expect(Array.isArray(questions)).toBe(true);
      expect(questions.length).toBeGreaterThan(0);
    });
  }

  it("returns generic English bank for unknown language", () => {
    const questions = getLevelTestQuestions("xx");
    expect(Array.isArray(questions)).toBe(true);
    expect(questions.length).toBeGreaterThan(0);
    expect(questions[0].question).toContain("student");
  });

  it("each question has required fields", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const questions = getLevelTestQuestions(lang);
      for (const q of questions) {
        expect(typeof q.id).toBe("number");
        expect(["A1", "A2", "B1", "B2"]).toContain(q.level);
        expect(typeof q.topic).toBe("string");
        expect(typeof q.question).toBe("string");
        expect(Array.isArray(q.options)).toBe(true);
        expect(q.options.length).toBe(4);
        expect(typeof q.answerIndex).toBe("number");
        expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        expect(q.answerIndex).toBeLessThan(4);
      }
    }
  });

  it("covers multiple CEFR levels", () => {
    for (const lang of ["de", "fr", "es"]) {
      const questions = getLevelTestQuestions(lang);
      const levels = new Set(questions.map((q) => q.level));
      expect(levels.size).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("shuffleQuestions", () => {
  it("returns same length", () => {
    const questions = getLevelTestQuestions("de");
    const shuffled = shuffleQuestions(questions);
    expect(shuffled.length).toBe(questions.length);
  });

  it("preserves question content", () => {
    const questions = getLevelTestQuestions("de");
    const shuffled = shuffleQuestions(questions);
    const originalIds = questions.map((q) => q.id).sort();
    const shuffledIds = shuffled.map((q) => q.id).sort();
    expect(shuffledIds).toEqual(originalIds);
  });

  it("does not mutate original array", () => {
    const questions = getLevelTestQuestions("de");
    const original = [...questions];
    shuffleQuestions(questions);
    expect(questions).toEqual(original);
  });

  it("keeps answerIndex valid per question", () => {
    const questions = getLevelTestQuestions("de");
    const shuffled = shuffleQuestions(questions);
    for (const q of shuffled) {
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);
    }
  });

  it("works for all supported languages", () => {
    for (const lang of SUPPORTED_LANGUAGES) {
      const questions = getLevelTestQuestions(lang);
      const shuffled = shuffleQuestions(questions);
      expect(shuffled.length).toBe(questions.length);
    }
  });
});

describe("levelFromScore", () => {
  it("returns A1 for score <= 3", () => {
    expect(levelFromScore(0)).toBe("A1");
    expect(levelFromScore(3)).toBe("A1");
  });

  it("returns A2 for score 4-6", () => {
    expect(levelFromScore(4)).toBe("A2");
    expect(levelFromScore(6)).toBe("A2");
  });

  it("returns B1 for score 7-8", () => {
    expect(levelFromScore(7)).toBe("B1");
    expect(levelFromScore(8)).toBe("B1");
  });

  it("returns B2 for score >= 9", () => {
    expect(levelFromScore(9)).toBe("B2");
    expect(levelFromScore(10)).toBe("B2");
  });
});

describe("levelLabel", () => {
  it("returns correct labels", () => {
    expect(levelLabel("A1")).toBe("Beginner");
    expect(levelLabel("A2")).toBe("Elementary");
    expect(levelLabel("B1")).toBe("Intermediate");
    expect(levelLabel("B2")).toBe("Upper intermediate");
  });

  it("returns the level itself for unknown", () => {
    expect(levelLabel("C1")).toBe("C1");
  });
});