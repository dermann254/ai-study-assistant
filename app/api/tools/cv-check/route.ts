import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
      return apiError(400, "invalid_request", "Expected a JSON object.");
    }
    const data = body.data as {
      cvText?: string;
      standard?: string;
      style?: string;
      rules?: string[];
      targetLanguage?: string;
    };
    const cvText = typeof data.cvText === "string" ? data.cvText.trim().slice(0, 6000) : "";
    if (!cvText) return apiError(400, "empty_cv", "Fill in the CV form before running the check.");
    if (!isAiConfigured()) return apiError(503, "ai_unavailable", "The AI service is not configured right now.");

    const standard = typeof data.standard === "string" ? data.standard.slice(0, 80) : "Regional CV";
    const style = data.style === "japanese" ? "japanese" : data.style === "gulf" ? "gulf" : "european";
    const rules = Array.isArray(data.rules) ? data.rules.filter((rule): rule is string => typeof rule === "string").slice(0, 8) : [];
    const targetLanguage = typeof data.targetLanguage === "string" ? data.targetLanguage.slice(0, 40) : "the local market";

    const styleInstruction =
      style === "japanese"
        ? "Use Japanese Rirekisho (履歴書) and Shokumu-keirekisho (職務経歴書) conventions: JIS-style sections, furigana reading of the name, visa status, commuting field and self-PR (自己PR)."
        : style === "gulf"
          ? "Use UAE / Gulf ATS conventions: clean single-column ATS layout, visa status and notice period near the top, English or bilingual, no graphics or tables."
          : "Use European CV conventions: chronological format, optional photo, CEFR language levels, clear dates, gap explanations and a city/date footer.";

    const system = `You are a CV advisor for ${targetLanguage} job applications. Review the CV below for the ${standard} standard. ${styleInstruction} Region rules: ${rules.join("; ") || "follow local CV conventions"}. Return ONLY valid JSON: {"feedback": string}. Write 3 to 5 short, practical improvement tips in plain English, each on its own line starting with "- ". Mention missing fields or conventions you notice. Never invent experience. Keep the whole answer under 120 words.`;
    const user = `CV TARGET FORMAT: ${standard}\nCV TEXT:\n${cvText}`;

    const raw = await chatCompletion(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      450,
      { timeoutMs: 30_000 },
    );

    let feedback = "";
    try {
      const parsed = JSON.parse(extractJsonFromReply(raw)) as Record<string, unknown>;
      if (typeof parsed.feedback === "string") feedback = parsed.feedback.trim();
    } catch {
      feedback = raw.trim();
    }
    if (!feedback) return apiError(502, "invalid_check", "The AI check returned no tips. Try again.");
    return NextResponse.json({ feedback: feedback.slice(0, 2000), source: "ai" });
  } catch (error) {
    console.error("[tools/cv-check] failed:", error);
    return apiError(502, "cv_check_failed", "The AI check failed. Try again.", true);
  }
}
