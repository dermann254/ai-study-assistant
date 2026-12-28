import type { TurnContext } from "@/lib/types";

/** Only accept real YouTube URLs or an exact video ID, never arbitrary hosts. */
export function parseYouTubeVideoId(input: string): string | null {
  const value = input.trim();
  if (/^[\w-]{11}$/.test(value)) return value;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.split("/")[1];
    if (["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)) {
      id = url.searchParams.get("v");
      if (!id && /^\/(embed|shorts|live|v)\//.test(url.pathname)) id = url.pathname.split("/")[2];
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function videoApiMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const error = (data as { error?: unknown }).error;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return fallback;
}

export function makeVideoTutorContext(language: TurnContext["language"], level: TurnContext["level"], nativeLanguage = "en"): TurnContext {
  return { language, level, nativeLanguage, tease: "soft", mode: "free", history: [] };
}

/** Normalize provider true/false forms without treating the string 'false' as true. */
export function correctVideoAnswer(question: { type: string; correct: number | boolean | string }): number | boolean | null {
  if (question.type === "true-false") {
    if (typeof question.correct === "boolean") return question.correct;
    if (question.correct === "true") return true;
    if (question.correct === "false") return false;
    // The API contract uses booleans for true-false questions; tolerate 0=True, 1=False option indexes.
    if (question.correct === 0) return true;
    if (question.correct === 1) return false;
    return null;
  }
  const index = typeof question.correct === "number" ? question.correct : Number(question.correct);
  return Number.isInteger(index) && index >= 0 ? index : null;
}
