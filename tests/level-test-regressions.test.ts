import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { getLevelTestQuestions } from "@/lib/level-test-bank";
import { hasInvalidGermanDuAnswer } from "@/lib/level-test-validation";

describe("German placement answer agreement", () => {
  const question = "Du ___ heute nicht zur Arbeit kommen, du bist krank.";
  it.each([0, 1, 2, 3])("rejects the audited malformed option at index %i", answerIndex => {
    expect(hasInvalidGermanDuAnswer({ question, options: ["muss", "kann", "darf", "soll"], answerIndex })).toBe(true);
  });
  it("allows a correct du answer and incorrect distractors", () => {
    expect(hasInvalidGermanDuAnswer({ question, options: ["musst", "muss", "müssen", "müsst"], answerIndex: 0 })).toBe(false);
  });
  it("does not reject a first-person modal question", () => {
    expect(hasInvalidGermanDuAnswer({ question: "Ich ___ schlafen.", options: ["muss", "musst", "müssen", "müsst"], answerIndex: 0 })).toBe(false);
  });
});

describe("placement presentation order", () => {
  it("numbers test and review by display position while retaining IDs for answers", () => {
    const source = readFileSync("app/level-test/start/page.tsx", "utf8");
    expect(source.match(/questions.map\(\(q, index\)/g)).toHaveLength(2);
    expect(source).toContain("{index + 1} of {questions.length}");
    expect(source).toContain("{index + 1}. {q.question}");
    expect(source).not.toContain("{q.id} of");
    expect(source).toContain("Answered {Object.keys(answers).length} of {questions.length}");
    expect(source).toContain("handleAnswer(q.id, i)");
    expect(source).toContain("answers[q.id] === q.answerIndex");
  });
});

describe("German fallback grammar", () => {
  it("uses a complete, correctly keyed subjunctive advice sentence", () => {
    const q = getLevelTestQuestions("de").find(q => q.id === 8)!;
    expect(q.question.replace("____", q.options[q.answerIndex])).toBe("An deiner Stelle würde ich mir mehr Zeit nehmen.");
  });
  it("uses present tense for an explicitly ongoing seit action", () => {
    const q = getLevelTestQuestions("de").find(q => q.id === 10)!;
    expect(q.options[q.answerIndex]).toBe("warte");
    expect(q.question).toContain("immer noch hier");
  });
});
