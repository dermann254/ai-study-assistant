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
    const data = body.data as { achievements: string; jobTitle?: string; locale?: string };
    const achievements = typeof data.achievements === "string" ? data.achievements.trim().slice(0, 6000) : "";
    const jobTitle = typeof data.jobTitle === "string" ? data.jobTitle.trim().slice(0, 160) : "";
    const locale = typeof data.locale === "string" ? data.locale : "en";

    if (!achievements) return apiError(400, "empty_achievements", "No achievements text to polish.");

    if (!isAiConfigured()) {
      // Fallback: simple bullet formatting
      const sentences = achievements.split(/[.!?]+/).filter((s) => s.trim().length > 5);
      const bullets = sentences.map((s) => {
        const t = s.trim();
        return "- " + t.charAt(0).toUpperCase() + t.slice(1);
      });
      const result = bullets.length > 0 ? bullets.join("\n") : "- " + achievements.charAt(0).toUpperCase() + achievements.slice(1);
      return NextResponse.json({ ok: true, bullets: result, source: "polished" });
    }

    const system = `You are a CV writing assistant. Polish the following job achievements into strong, concise bullet points. Each bullet should start with a strong action verb and highlight impact, metrics, or results. Return ONLY valid JSON: {"bullets": string} where bullets is a newline-separated list of bullet points each starting with "- ". Use the same language as the input text. Keep 3-6 bullets max.`;
    const user = `Job title: ${jobTitle || "Unknown"}\nAchievements:\n${achievements}`;

    const raw = await chatCompletion(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      500,
      { timeoutMs: 30_000 },
    );

    let bullets = "";
    try {
      const parsed = JSON.parse(extractJsonFromReply(raw)) as Record<string, unknown>;
      if (typeof parsed.bullets === "string") bullets = parsed.bullets.trim();
    } catch {
      bullets = raw.trim();
    }

    if (!bullets) return apiError(502, "invalid_polish", "The AI polish returned no result. Try again.");
    return NextResponse.json({ ok: true, bullets, source: "ai" });
  } catch (error) {
    console.error("[tools/cv-polish] failed:", error);
    return apiError(502, "cv_polish_failed", "The AI polish failed. Try again.", true);
  }
}