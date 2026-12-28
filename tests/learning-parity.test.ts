import { describe, it, expect, vi } from "vitest";
import { normalizeLesson } from "@/lib/lesson";
vi.mock("@/lib/ai", () => ({ isAiConfigured: () => false, getNvidiaConfig: () => ({}) }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => ({ id: "audit-test" }) }));
vi.mock("@/lib/db", () => ({ dbDelete: vi.fn(), dbInsert: vi.fn(), dbSelect: vi.fn(async () => []) }));
import { dbDelete, dbInsert } from "@/lib/db";
const fallback = { language: "French", level: "B1" };
describe("guided lesson normalization", () => {
  it("preserves the four stages returned by production lessons", () => {
    const lesson = normalizeLesson({ title: "Voyage", stages: [
      { title: "Phrases", content: "Listen", phrases: [{ target: "Bonjour", english: "Hello" }] },
      { title: "Grammar", grammar: ["Use vous"], formal: { target: "Bonjour Madame", english: "Hello Madam" } },
      { title: "Practice", drills: [{ question: "Greet", answer: "Bonjour" }] },
      { title: "Speak", scenario: "At a hotel", expected: "Book a room" }
    ] }, fallback);
    expect(lesson.stages).toHaveLength(4);
    expect(lesson.stages[0].phrases[0].target).toBe("Bonjour");
    expect(lesson.stages[1].formal.target).toBe("Bonjour Madame");
    expect(lesson.stages[2].drills[0].sampleAnswer).toBe("Bonjour");
    expect(lesson.stages[3].scenario).toBe("At a hotel");
    expect(lesson.language).toBe("French"); expect(lesson.level).toBe("B1");
  });
  it("supports legacy flat German-keyed responses", () => {
    const lesson = normalizeLesson({ phrases: [{ german: "Hallo", english: "Hello" }], grammarPoints: "Word order", exercises: [{ prompt: "Say hi", sampleAnswer: "Hallo" }] }, fallback);
    expect(lesson.stages).toHaveLength(1); expect(lesson.stages[0].grammar).toEqual(["Word order"]);
  });
  it("ignores malformed arrays without crashing", () => {
    expect(normalizeLesson({ content: "Text", phrases: "invalid", drills: {}, grammar: [null, {}, "Rule"] }, fallback).stages[0].grammar).toEqual(["Rule"]);
  });
  it.each([null, {}, { title: "Title only" }, { stages: [null, {}] }])("rejects empty responses %j", value => {
    expect(() => normalizeLesson(value, fallback)).toThrow(/empty/);
  });
});
describe("learning API validation", () => {
  const routes = ["learn/lesson", "level-test/generate", "exam/mock", "mock-exam/generate", "exam/evaluate", "exam/sample-answer", "review/cards"];
  for (const route of routes) {
    it.each([null, [], 7, "text"])(route + " rejects non-object payload %j", async value => {
      const handler = await import("../app/api/" + route + "/route");
      const res = await handler.POST(new Request("http://localhost/api/" + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) }));
      expect(res.status).toBe(400);
    });
  }
  it("does not replace saved cards on missing or malformed cards", async () => {
    const { POST } = await import("@/app/api/review/cards/route");
    for (const body of [{}, { cards: "bad" }, { cards: [null] }, { cards: [{ id: "a", fix: "Hi", languageName: "English", createdAt: "bad-date" }] }]) {
      const res = await POST(new Request("http://localhost/api/review/cards", { method: "POST", body: JSON.stringify(body) }));
      expect(res.status).toBe(400);
    }
    expect(dbDelete).not.toHaveBeenCalled(); expect(dbInsert).not.toHaveBeenCalled();
  });
  it.each([42, {}, "de-invalid", "zz"])("level test rejects invalid language %j", async languageCode => {
    const { POST } = await import("@/app/api/level-test/generate/route");
    const res = await POST(new Request("http://localhost/api/level-test/generate", { method: "POST", body: JSON.stringify({ languageCode }) }));
    expect(res.status).toBe(400);
  });
});

import { writingTarget } from "@/lib/writing-practice";
describe("writing task targets", () => {
  it("uses the generated task target rather than a conflicting level default", () => {
    expect(writingTarget("Schreiben Sie etwa 150–200 Wörter.", { min: 80, max: 150 })).toEqual({ min: 150, max: 200 });
  });
  it.each(["Write 500-100 words", "No range here", "Write 100–9000 words"])("ignores invalid ranges %s", text => {
    expect(writingTarget(text, { min: 80, max: 150 })).toEqual({ min: 80, max: 150 });
  });
});
