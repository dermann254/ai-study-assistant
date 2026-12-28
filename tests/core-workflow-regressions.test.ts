import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";
import { normalizeLesson } from "@/lib/lesson";
import { examDeadline, examSecondsRemaining } from "@/lib/exam-timer";
import { appendLearnerMessage, LearnerMessageBubble } from "@/components/SessionClient";
import productionLesson from "./fixtures/guided-lesson-production.json";
vi.stubGlobal("React", React);
afterAll(() => vi.unstubAllGlobals());

describe("actual production lesson compatibility", () => {
  it("keeps all stages, string phrases/drills and the legacy misspelled grammar field", () => {
    const lesson = normalizeLesson(productionLesson, { language: "German", level: "A1" });
    expect(lesson.stages).toHaveLength(4);
    lesson.stages.forEach((stage, i) => {
      expect(stage.title).toBe(productionLesson.stages[i].title);
      expect(stage.content).toBe(productionLesson.stages[i].content);
      expect(stage.phrases).toHaveLength(12);
      expect(stage.drills).toHaveLength(2);
      expect(stage.drills[0].prompt).toBe(productionLesson.stages[i].drills[0]);
      expect(stage.grammar).toHaveLength(1);
      expect(stage.scenario).toBeTruthy();
    });
    expect(lesson.stages[0].phrases[0].target).toBe("Hallo!");
    expect(lesson.stages[3].grammar[0]).toContain("Separable verbs");
  });
});

describe("visible learner turns", () => {
  const message = { id: "turn-1", role: "user" as const, text: "Ich lerne Deutsch.", inputKind: "typed" as const, pending: true };
  it("appends the first pending learner turn instead of mapping an absent id", () => {
    const before: Parameters<typeof appendLearnerMessage>[0] = [];
    const after = appendLearnerMessage(before, message);
    expect(before).toEqual([]);
    expect(after).toEqual([message]);
    const html = renderToStaticMarkup(createElement(LearnerMessageBubble, { message: after[0] as typeof message, busy: true, onRetry: vi.fn() }));
    expect(html).toContain("Ich lerne Deutsch.");
    expect(html).toContain("Sending…");
    expect(html).toContain("text-white");
  });
  it("keeps earlier messages when the next learner turn is appended", () => {
    expect(appendLearnerMessage([message], { ...message, id: "turn-2", text: "Noch einmal." })).toHaveLength(2);
  });
  it("renders a failed message and its retry control, without hiding its text", () => {
    const html = renderToStaticMarkup(createElement(LearnerMessageBubble, { message: { ...message, pending: false, failed: true, errorText: "Network unavailable" }, busy: false, onRetry: vi.fn() }));
    expect(html).toContain("Ich lerne Deutsch.");
    expect(html).toContain("Network unavailable");
    expect(html).toContain("Retry message");
    expect(html).not.toContain("Sending…");
  });
});

describe("exam-wide clock", () => {
  it("allocates the advertised full paper duration, not a quarter", () => {
    expect(examSecondsRemaining(examDeadline(90, 1000), 1000)).toBe(5400);
  });
  it("does not recover elapsed time across sections or throttled/background ticks", () => {
    const deadline = examDeadline(90, 1000);
    expect(examSecondsRemaining(deadline, 11000)).toBe(5390);
    expect(examSecondsRemaining(deadline, 81000)).toBe(5320);
    expect(examSecondsRemaining(deadline, 161000)).toBe(5240);
  });
  it("clamps expired time to zero", () => {
    expect(examSecondsRemaining(examDeadline(1, 0), 60000)).toBe(0);
    expect(examSecondsRemaining(examDeadline(1, 0), 80000)).toBe(0);
  });
});
