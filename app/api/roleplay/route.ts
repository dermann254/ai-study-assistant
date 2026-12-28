import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { analyzeScene, roleplayTurn } from "@/lib/nvidia";
import { hasGermanLeak } from "@/lib/german-leak-guard";

export const runtime = "nodejs";
export const maxDuration = 60;

interface RoleplayRequest {
  level?: string;
  image?: string;
  scenario?: string;
  languageCode?: string;
  languageName?: string;
  nativeLanguage?: string;
  history?: Array<{ role: "user" | "assistant"; text: string }>;
  userText?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  if (!isAiConfigured()) {
    return apiError(503, "ai_not_configured", "Add NVIDIA_API_KEY to .env.local, then restart the app.");
  }

  const body = await readJson(request);
  if (!body.ok) {
    return apiError(400, "invalid_json", "The request was not valid JSON.");
  }
  const data = body.data as RoleplayRequest;
  const languageCode = (data.languageCode ?? "").toString().toLowerCase();
  const languageName = (data.languageName ?? "").toString();
  if (!languageCode || !languageName) {
    return apiError(400, "missing_language", "languageCode and languageName are required.");
  }
  const level = (data.level ?? "B1").toString();
  const nativeLanguage = typeof data.nativeLanguage === "string" ? data.nativeLanguage : "English";
  const history = Array.isArray(data.history) ? data.history : [];
  const userText = typeof data.userText === "string" ? data.userText : "";

  let scenario = typeof data.scenario === "string" ? data.scenario : "";
  let scene = "";
  let characters: string[] = [];
  let vocabulary: string[] = [];

  if (data.image && !scenario) {
    try {
      const analysis = await analyzeScene(data.image, level);
      scene = analysis.scene;
      characters = analysis.characters;
      vocabulary = analysis.vocabulary;
      scenario = analysis.scenario;
    } catch (error) {
      console.error("[roleplay] scene analysis failed:", error);
      return apiError(502, "scene_failed", error instanceof Error ? error.message : "Scene analysis failed.", true);
    }
  }

  if (!userText.trim() && history.length === 0) {
    return NextResponse.json({
      scene,
      characters,
      vocabulary,
      scenario,
      reply: "",
      replyEnglish: "",
      corrections: [],
    });
  }

  let turn;
  try {
    turn = await roleplayTurn({ level, scenario, languageName, nativeLanguage, history, userText });
    // Anti-leak guard: non-German responses must not contain German words
    if (languageCode !== "de" && hasGermanLeak(turn as unknown as Record<string, unknown>)) {
      turn = await roleplayTurn({ level, scenario, languageName, nativeLanguage, history, userText: userText + "\n\nCRITICAL: Reply only in the target language. No German words." });
    }
  } catch (error) {
    console.error("[roleplay] roleplay turn failed:", error);
    return apiError(502, "roleplay_failed", error instanceof Error ? error.message : "Roleplay failed.", true);
  }

  return NextResponse.json({
    scene,
    characters,
    vocabulary,
    scenario,
    reply: turn.reply,
    replyEnglish: turn.replyEnglish,
    corrections: turn.corrections,
  });
}
