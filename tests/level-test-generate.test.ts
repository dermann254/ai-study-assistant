import { describe, expect, it, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/level-test/generate/route";

vi.mock("@/lib/ai", () => ({
  isAiConfigured: vi.fn(),
}));

vi.mock("@/lib/nvidia", () => ({
  chatCompletion: vi.fn(),
  extractJsonFromReply: vi.fn(),
}));

import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";

function mockRequest(body: any = {}) {
  return new Request("http://localhost/api/level-test/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function json(res: Response) {
  return res.json();
}

describe("level-test generate route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns AI questions with source 'ai' when AI succeeds", async () => {
    vi.mocked(isAiConfigured).mockReturnValue(true);
    const aiQuestions = Array.from({ length: 10 }, (_, i) => ({
      level: i < 3 ? "A1" : i < 6 ? "A2" : i < 8 ? "B1" : "B2",
      topic: `Topic ${i}`,
      question: `Question ${i}`,
      options: ["a", "b", "c", "d"],
      answerIndex: 0,
    }));
    vi.mocked(chatCompletion).mockResolvedValue(JSON.stringify({ questions: aiQuestions }));
    vi.mocked(extractJsonFromReply).mockReturnValue(JSON.stringify({ questions: aiQuestions }));

    const res = await POST(mockRequest({ languageCode: "de", nativeLanguage: "en" }));
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.source).toBe("ai");
    expect(body.total).toBe(10);
    expect(body.questions).toHaveLength(10);
    const questionTexts = body.questions.map((q: any) => q.question).sort();
    expect(questionTexts).toEqual(Array.from({ length: 10 }, (_, i) => `Question ${i}`).sort());
  });

  it("falls back to bank with source 'bank' when AI is not configured", async () => {
    vi.mocked(isAiConfigured).mockReturnValue(false);

    const res = await POST(mockRequest({ languageCode: "de", nativeLanguage: "en" }));
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.source).toBe("bank");
    expect(body.total).toBeGreaterThan(0);
    expect(body.questions.length).toBeGreaterThan(0);
  });

  it("falls back to bank with source 'bank' when AI fails", async () => {
    vi.mocked(isAiConfigured).mockReturnValue(true);
    vi.mocked(chatCompletion).mockRejectedValue(new Error("AI service down"));

    const res = await POST(mockRequest({ languageCode: "de", nativeLanguage: "en" }));
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.source).toBe("bank");
    expect(body.total).toBeGreaterThan(0);
  });

  it("falls back to bank with source 'bank' when AI returns too few valid questions", async () => {
    vi.mocked(isAiConfigured).mockReturnValue(true);
    const fewQuestions = Array.from({ length: 3 }, (_, i) => ({
      level: "A1",
      topic: `Topic ${i}`,
      question: `Question ${i}`,
      options: ["a", "b", "c", "d"],
      answerIndex: 0,
    }));
    vi.mocked(chatCompletion).mockResolvedValue(JSON.stringify({ questions: fewQuestions }));
    vi.mocked(extractJsonFromReply).mockReturnValue(JSON.stringify({ questions: fewQuestions }));

    const res = await POST(mockRequest({ languageCode: "de", nativeLanguage: "en" }));
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.source).toBe("bank");
    expect(body.total).toBeGreaterThan(0);
  });

  it("falls back to bank with source 'bank' when AI returns invalid JSON", async () => {
    vi.mocked(isAiConfigured).mockReturnValue(true);
    vi.mocked(chatCompletion).mockResolvedValue("not valid json");
    vi.mocked(extractJsonFromReply).mockImplementation(() => {
      throw new Error("not JSON");
    });

    const res = await POST(mockRequest({ languageCode: "de", nativeLanguage: "en" }));
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.source).toBe("bank");
    expect(body.total).toBeGreaterThan(0);
  });

  it("returns 400 for invalid JSON body", async () => {
    const res = await POST(
      new Request("http://localhost/api/level-test/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "not json",
      }),
    );
    expect(res.status).toBe(400);
  });
});

// Semantic guard regression: ten structurally valid questions must not bypass fallback.
it("falls back when AI returns an unconjugated German du modal answer", async () => {
  vi.mocked(isAiConfigured).mockReturnValue(true);
  const questions = Array.from({ length: 10 }, (_, i) => ({ level: "A2", topic: "Modals", question: i === 0 ? "Du ___ heute nicht zur Arbeit kommen, du bist krank." : "Question " + i, options: i === 0 ? ["muss", "kann", "darf", "soll"] : ["a", "b", "c", "d"], answerIndex: 0 }));
  vi.mocked(chatCompletion).mockResolvedValue(JSON.stringify({ questions }));
  vi.mocked(extractJsonFromReply).mockReturnValue(JSON.stringify({ questions }));
  const res = await POST(mockRequest({ languageCode: "de" }));
  const body = await res.json();
  expect(res.status).toBe(200);
  expect(body.source).toBe("bank");
  expect(body.total).toBe(10);
  expect(body.questions.some((q: { question: string }) => q.question.includes("du bist krank"))).toBe(false);
});
