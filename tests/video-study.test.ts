import { describe, expect, it } from "vitest";
import { correctVideoAnswer, makeVideoTutorContext, parseYouTubeVideoId, videoApiMessage } from "@/lib/video-study";
import { TurnRequestSchema } from "@/lib/validation";

describe("video study helpers", () => {
  it.each([
    ["dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ?t=20", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/watch?feature=shared&v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/live/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ", null],
    ["not a YouTube URL", null],
    ["https://youtu.be/dQw4w9WgXcQextra", null],
  ])("parses %s", (value, expected) => expect(parseYouTubeVideoId(value)).toBe(expected));

  it("builds the actual tutor request schema, not a string language", () => {
    const context = makeVideoTutorContext({ code: "de", name: "German", locale: "de-DE" }, "B1", "en");
    expect(TurnRequestSchema.safeParse({ context, text: "Explain this phrase." }).success).toBe(true);
    expect(context.tease).toBe("soft");
  });

  it("surfaces structured API errors instead of false success", () => {
    expect(videoApiMessage({ error: { message: "Captions unavailable" } }, "Fallback")).toBe("Captions unavailable");
    expect(videoApiMessage({ error: "Unavailable" }, "Fallback")).toBe("Unavailable");
    expect(videoApiMessage({}, "Fallback")).toBe("Fallback");
  });

  it("grades multiple choice and true-false, including false", () => {
    expect(correctVideoAnswer({ type: "multiple-choice", correct: 2 })).toBe(2);
    expect(correctVideoAnswer({ type: "true-false", correct: false })).toBe(false);
    expect(correctVideoAnswer({ type: "true-false", correct: "false" })).toBe(false);
    expect(correctVideoAnswer({ type: "true-false", correct: 0 })).toBe(true);
    expect(correctVideoAnswer({ type: "true-false", correct: 1 })).toBe(false);
  });
});
