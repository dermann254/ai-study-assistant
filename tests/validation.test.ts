import { describe, expect, it } from "vitest";
import {
  MAX_BRIEF,
  MAX_HISTORY,
  SpeakRequestSchema,
  TurnContextSchema,
  TutorOutputError,
  parseTutorOutput,
} from "@/lib/validation";
import { buildTutorJsonSchema } from "@/lib/prompt";

const validOutput = {
  reply: "Haha, fast richtig! Sag: Ich gehe ins Kino.",
  replyEnglish: "Haha, almost right! Say: I am going to the cinema.",
  corrections: [{ said: "Ich gehen", fix: "Ich gehe", why: "Use the ich form: gehe." }],
  retryTarget: "Ich gehe ins Kino.",
};

const baseContext = {
  language: { code: "de", name: "German", locale: "de-DE" },
  level: "A2",
  tease: "playful",
  mode: "free",
  history: [],
};

describe("parseTutorOutput", () => {
  it("parses a plain JSON reply", () => {
    const turn = parseTutorOutput(JSON.stringify(validOutput));
    expect(turn.reply).toBe(validOutput.reply);
    expect(turn.corrections).toHaveLength(1);
    expect(turn.retryTarget).toBe("Ich gehe ins Kino.");
    expect(turn.reviewCorrect).toBeUndefined();
  });

  it("parses fenced JSON and prose around the object", () => {
    const fenced = "Here you go:\n```json\n" + JSON.stringify(validOutput) + "\n```\nDone.";
    expect(parseTutorOutput(fenced).replyEnglish).toBe(validOutput.replyEnglish);
  });

  it("keeps at most three corrections", () => {
    const corrections = Array.from({ length: 5 }, (_, index) => ({
      said: `wrong ${index}`,
      fix: `right ${index}`,
      why: "reason",
    }));
    const turn = parseTutorOutput(JSON.stringify({ ...validOutput, corrections }));
    expect(turn.corrections).toHaveLength(3);
    expect(turn.corrections[2].fix).toBe("right 2");
  });

  it("normalises empty retry targets, missing translations and whitespace", () => {
    const turn = parseTutorOutput(
      JSON.stringify({ reply: "  Super!  ", corrections: [], retryTarget: "   " }),
    );
    expect(turn.reply).toBe("Super!");
    expect(turn.replyEnglish).toBe("");
    expect(turn.retryTarget).toBeNull();
    expect(turn.corrections).toEqual([]);
  });

  it("keeps reviewCorrect only when the model returned a boolean", () => {
    const turn = parseTutorOutput(JSON.stringify({ ...validOutput, reviewCorrect: false }));
    expect(turn.reviewCorrect).toBe(false);
    expect(parseTutorOutput(JSON.stringify(validOutput))).not.toHaveProperty("reviewCorrect");
  });

  it("rejects text that is not JSON or misses the reply", () => {
    expect(() => parseTutorOutput("Sorry, I cannot do that.")).toThrow(TutorOutputError);
    expect(() => parseTutorOutput(JSON.stringify({ reply: "   ", corrections: [] }))).toThrow(TutorOutputError);
    expect(() => parseTutorOutput(JSON.stringify({ ...validOutput, corrections: [{ said: "", fix: "x", why: "y" }] }))).toThrow(
      TutorOutputError,
    );
  });
});

describe("buildTutorJsonSchema", () => {
  it("requires every field and closes the object for non-review turns", () => {
    const schema = buildTutorJsonSchema(false);
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(["reply", "replyEnglish", "corrections", "retryTarget"]);
    expect(schema.properties).not.toHaveProperty("reviewCorrect");
    expect(schema.properties.retryTarget).toMatchObject({ type: ["string", "null"] });
  });

  it("adds reviewCorrect for review turns", () => {
    const schema = buildTutorJsonSchema(true);
    expect(schema.required).toContain("reviewCorrect");
    expect(schema.properties.reviewCorrect).toMatchObject({ type: "boolean" });
  });
});

describe("TurnContextSchema", () => {
  it("accepts a minimal valid context", () => {
    expect(TurnContextSchema.safeParse(baseContext).success).toBe(true);
  });

  it("rejects bad levels, empty language names and too much history", () => {
    expect(TurnContextSchema.safeParse({ ...baseContext, level: "D9" }).success).toBe(false);
    expect(TurnContextSchema.safeParse({ ...baseContext, language: { ...baseContext.language, name: "  " } }).success).toBe(false);
    const history = Array.from({ length: MAX_HISTORY + 1 }, () => ({ role: "user", text: "Hallo" }));
    expect(TurnContextSchema.safeParse({ ...baseContext, history }).success).toBe(false);
  });

  it("rejects an oversized brief and a bad locale", () => {
    const brief = { sourceTitle: "Book", topicTitle: "Topic", text: "x".repeat(MAX_BRIEF + 1) };
    expect(TurnContextSchema.safeParse({ ...baseContext, brief }).success).toBe(false);
    expect(
      TurnContextSchema.safeParse({ ...baseContext, language: { code: "other", name: "Klingon", locale: "not a locale!" } })
        .success,
    ).toBe(false);
  });
});

describe("SpeakRequestSchema", () => {
  it("requires non-empty text within the limit", () => {
    expect(SpeakRequestSchema.safeParse({ text: "Hallo", language: { code: "de", name: "German", locale: "de-DE" } }).success).toBe(true);
    expect(SpeakRequestSchema.safeParse({ text: "   ", language: { code: "de", name: "German", locale: "de-DE" } }).success).toBe(false);
    expect(
      SpeakRequestSchema.safeParse({ text: "x".repeat(601), language: { code: "de", name: "German", locale: "de-DE" } }).success,
    ).toBe(false);
  });
});
