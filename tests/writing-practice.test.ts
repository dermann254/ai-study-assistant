import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { defaultWritingTarget, writingTarget, writingLengthFeedback } from "@/lib/writing-practice";
vi.mock("@/lib/ai", () => ({ isAiConfigured: () => true, getNvidiaConfig: () => ({ baseUrl: "https://tutor.test", apiKey: "test", model: "test" }) }));
vi.mock("@/lib/german-leak-guard", () => ({ hasGermanLeak: () => false }));
import { POST } from "@/app/api/research/route";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("writing length contract", () => {
  it("uses the audited German task range instead of the level default", () => {
    const target = writingTarget("Schreiben Sie etwa 150–200 Wörter.", defaultWritingTarget("B1"));
    expect(target).toEqual({ min: 150, max: 200 });
    expect(writingLengthFeedback(target, 150)).toContain("within the target");
    expect(writingLengthFeedback(target, 200)).toContain("within the target");
    expect(writingLengthFeedback(target, 149)).toContain("below the target");
    expect(writingLengthFeedback(target, 201)).toContain("above the target");
  });
  it.each(["Write 500-100 words", "No range", "100–9000 words"])("ignores malformed ranges: %s", text => {
    expect(writingTarget(text, defaultWritingTarget("B1"))).toEqual({ min: 80, max: 150 });
  });
  it("wires the same resolved target to the visible counter and tutor request", () => {
    const source = readFileSync("components/SchreibenClient.tsx", "utf8");
    expect(source).toContain('writingTarget(prompt?.text ?? "", defaultWritingTarget(level))');
    expect(source).toContain("writingLengthFeedback(target, wordCount)");
    expect(source).toContain("wordCount <= target.max");
    expect(source).toContain("{target.min}–{target.max} words");
  });
  it.each(["Schreiben Sie 150–200 Wörter.", "Write about your weekend."])("carries the generation target through returned grading criteria: %s", async text => {
    vi.stubEnv("TAVILY_API_KEY", "");
    let generatedPrompt = "";
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: { body: string }) => {
      generatedPrompt = JSON.parse(init.body).messages[0].content;
      return Response.json({ choices: [{ message: { content: JSON.stringify({ title: "Task", text, translation: "Write 80–150 words.", exercises: [], vocabulary: [], rubric: "Assess grammar and 80–150 words." }) } }] });
    }));
    const response = await POST(new Request("http://localhost/api/research", { method: "POST", body: JSON.stringify({ kind: "writing", level: "B1", language: { code: "de", name: "German" } }) }));
    expect(response.status).toBe(200);
    expect(generatedPrompt).toContain("Require 80–150 words (inclusive)");
    const body = await response.json();
    const target = writingTarget(body.text, defaultWritingTarget("B1"));
    expect(body.rubric).toContain("Word-count criterion: " + target.min + "–" + target.max + " words (inclusive)");
    expect(body.translation).toContain(target.min + "–" + target.max + " words");
    if (target.min === 150) expect(body.rubric).not.toContain("80–150");
  });
});
