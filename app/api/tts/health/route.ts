import { NextResponse } from "next/server";
import { EDGE_VOICE_MAP } from "@/lib/tts-voices";

// 7 supported languages with both genders
const SUPPORTED_LANGUAGES = ["ar", "ja", "de", "fr", "es", "it", "pt"];

// Map language code to locale for EDGE_VOICE_MAP lookup
const LANG_TO_LOCALE: Record<string, string> = {
  ar: "ar-XA",
  ja: "ja-JP",
  de: "de-DE",
  fr: "fr-FR",
  es: "es-ES",
  it: "it-IT",
  pt: "pt-BR",
};

export async function GET() {
  try {
    const results: Record<string, Record<string, boolean>> = {};
    let allOk = true;

    for (const lang of SUPPORTED_LANGUAGES) {
      const locale = LANG_TO_LOCALE[lang];
      const voiceInfo = locale ? EDGE_VOICE_MAP[locale] : undefined;
      const femaleOk = Boolean(voiceInfo?.female);
      const maleOk = Boolean(voiceInfo?.male);
      results[lang] = { female: femaleOk, male: maleOk };
      if (!femaleOk || !maleOk) allOk = false;
    }

    return NextResponse.json({
      ok: allOk,
      status: allOk ? "ok" : "degraded",
      testedLanguages: SUPPORTED_LANGUAGES,
      genderCoverage: "both",
      results,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[tts-health] failed:", error);
    return NextResponse.json(
      { ok: false, status: "error", error: "health check failed" },
      { status: 500 }
    );
  }
}