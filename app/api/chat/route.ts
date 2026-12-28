import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { dbSelectOne } from "@/lib/db";
import { buildChatSystemPrompt, type TutorProfile } from "@/lib/prompt";
import { nvidiaJsonCompletion } from "@/lib/nvidia";
import { hasGermanLeak } from "@/lib/german-leak-guard";

export const runtime = "nodejs";
export const maxDuration = 60;

interface ChatRequest {
  message?: string;
  user_id?: string;
  profile?: Partial<TutorProfile>;
  scenarioContext?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }

  const body = await readJson(request);
  if (!body.ok) {
    return apiError(400, "invalid_json", "The request was not valid JSON.");
  }

  const data = body.data as ChatRequest;
  const message = typeof data.message === "string" ? data.message : "";
  const userId = typeof data.user_id === "string" ? data.user_id : undefined;
  const scenarioContext = typeof data.scenarioContext === "string" ? data.scenarioContext : "";

  if (!message.trim()) {
    return apiError(400, "missing_message", "Provide a message.");
  }

  // Build profile: start with defaults, overlay DB row if user_id given, then body profile
  const profile: TutorProfile = {
    target_language: data.profile?.target_language ?? "",
    native_language: data.profile?.native_language ?? "",
    cefr_level: data.profile?.cefr_level ?? "B1",
    humor_level: data.profile?.humor_level ?? "playful",
    exam_mode: Boolean(data.profile?.exam_mode),
  };

  if (!profile.target_language || !profile.native_language) {
    return apiError(400, "missing_language", "profile.target_language and profile.native_language are required.");
  }

  if (userId) {
    try {
      const row = await dbSelectOne(
        "profiles",
        "target_language, cefr_level, native_language, humor_level, exam_mode",
        "user_id",
        userId,
      );
      if (row) {
        profile.target_language = String(row.target_language ?? (profile.target_language || ""));
        profile.native_language = String(row.native_language ?? (profile.native_language || ""));
        profile.cefr_level = String(row.cefr_level ?? profile.cefr_level);
        profile.humor_level = (row.humor_level ?? profile.humor_level) as TutorProfile["humor_level"];
        profile.exam_mode = Boolean(row.exam_mode ?? profile.exam_mode);
      }
    } catch {
      // DB unavailable; fall back to body profile / defaults
    }
  }

  // Body profile overrides DB row
  if (typeof data.profile?.target_language === "string") profile.target_language = data.profile.target_language;
  if (typeof data.profile?.native_language === "string") profile.native_language = data.profile.native_language;
  if (typeof data.profile?.cefr_level === "string") profile.cefr_level = data.profile.cefr_level;
  if (typeof data.profile?.humor_level === "string") profile.humor_level = data.profile.humor_level;
  if (typeof data.profile?.exam_mode === "boolean") profile.exam_mode = data.profile.exam_mode;
  if (typeof data.profile?.jaVoiceStyle === "string") profile.jaVoiceStyle = data.profile.jaVoiceStyle;

  const systemPrompt = buildChatSystemPrompt(profile);

  try {
    const raw = await nvidiaJsonCompletion(
      [
        { role: "system", content: systemPrompt },
        ...(scenarioContext ? [{ role: "system", content: `Current Textbook Scenario: ${scenarioContext}` }] : []),
        { role: "user", content: message },
      ],
      1800,
    );

    const parsed = JSON.parse(raw) as {
      spoken_reply?: string;
      corrections?: Array<{
        grammar_topic?: string;
        user_said?: string;
        natural_version?: string;
        explanation?: string;
      }>;
      exam_score?: {
        task_completion?: number;
        grammar?: number;
        vocabulary?: number;
        coherence?: number;
        upgraded_rewrite?: string;
      } | null;
    };

    // Anti-leak guard: non-German responses must not contain German words
    const targetLanguage = profile.target_language.trim().toLowerCase().replace(/_/g, "-");
    const isGerman = targetLanguage === "german" || targetLanguage === "deutsch" || /^de(?:-[a-z0-9]+)*$/.test(targetLanguage);
    if (!isGerman) {
      const leakCheck: Record<string, unknown> = { spoken_reply: parsed.spoken_reply, corrections: parsed.corrections };
      if (hasGermanLeak(leakCheck)) {
        const raw2 = await nvidiaJsonCompletion(
          [
            { role: "system", content: systemPrompt },
            { role: "system", content: "CRITICAL: Reply only in the target language. Do NOT use any German words, German names, or German cultural references." },
            ...(scenarioContext ? [{ role: "system", content: `Current Textbook Scenario: ${scenarioContext}` }] : []),
            { role: "user", content: message },
          ],
          1800,
        );
        const parsed2 = JSON.parse(raw2) as {
          spoken_reply?: string;
          corrections?: Array<{ grammar_topic?: string; user_said?: string; natural_version?: string; explanation?: string }>;
          exam_score?: { task_completion?: number; grammar?: number; vocabulary?: number; coherence?: number; upgraded_rewrite?: string } | null;
        };
        parsed.spoken_reply = parsed2.spoken_reply ?? parsed.spoken_reply;
        parsed.corrections = parsed2.corrections ?? parsed.corrections;
      }
    }

    return NextResponse.json({
      spoken_reply: parsed.spoken_reply ?? "",
      corrections: parsed.corrections ?? [],
      exam_score: parsed.exam_score ?? null,
    });
  } catch (error) {
    console.error("[chat] failed:", error);
    return apiError(502, "chat_failed", "The AI tutor could not reply. Try again.", true);
  }
}
