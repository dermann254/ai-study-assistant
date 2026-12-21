import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { getVoiceEntryOrOther, supportsEdgeTTS } from "@/src/config/voices";

export const runtime = "nodejs";
export const maxDuration = 45;

// Get client IP from headers for rate limiting
function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded !== "") {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp !== "") {
    return realIp;
  }
  // Fallback: Next.js request IP may be available in some setups
  return "unknown";
}

const EDGE_VOICE_MAP: Record<string, { female: string; male: string }> = {
  "de-DE": { female: "de-DE-KatjaNeural", male: "de-DE-ConradNeural" },
  "fr-FR": { female: "fr-FR-DeniseNeural", male: "fr-FR-HenriNeural" },
  "es-ES": { female: "es-ES-ElviraNeural", male: "es-ES-AlvaroNeural" },
  "it-IT": { female: "it-IT-ElsaNeural", male: "it-IT-DiegoNeural" },
  "pt-BR": { female: "pt-BR-FranciscaNeural", male: "pt-BR-AntonioNeural" },
  "ja-JP": { female: "ja-JP-NanamiNeural", male: "ja-JP-KeitaNeural" },
  "ar-XA": { female: "ar-SA-ZariyahNeural", male: "ar-SA-HamedNeural" },
};

interface TtsSuccessResponse {
  fallback: false;
  audio: string; // base64-encoded MP3
  tts: "edge";
  voiceGender: "male" | "female";
  locale: string;
  text: string;
}

/** Synthesize a single text chunk with Edge TTS and return base64 MP3. */
async function synthesizeEdgeMp3(
  text: string,
  locale: string,
  voiceGender: "male" | "female"
): Promise<string | null> {
  const voiceInfo = EDGE_VOICE_MAP[locale];
  if (!voiceInfo) return null;

  const voiceName = voiceGender === "female" ? voiceInfo.female : voiceInfo.male;

  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate: ttsRate });

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    return buf.toString("base64");
  } catch (err) {
    console.error("[tts] Edge TTS failed:", err);
    return null;
  }
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  // Rate limit: 30 TTS requests per minute per IP
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`tts:${ip}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many requests. Try again later.", true);
  }
  const body = await readJson(request);
  if (!body.ok) {
    return apiError(400, "invalid_json", "The request was not valid JSON.");
  }

  const { z } = await import("zod");
  const TtsSchema = z.object({
    text: z.string().trim().min(1).max(2000).optional(),
    language: z.union([z.string().trim().min(1).max(20), z.object({ code: z.string().trim().min(1).max(20), name: z.string().optional(), locale: z.string().optional() })]),
    gender: z.enum(["male", "female"]).optional(),
    speed: z.number().optional(),
    dialogue: z.array(z.object({
      speaker: z.string(),
      role: z.enum(["host", "guest"]),
      text: z.string().trim().min(1),
      locale: z.string().optional(),
    })).optional(),
  });

  const parsed = TtsSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError(400, "invalid_request", parsed.error.issues[0]?.message ?? "Invalid request");
  }

  const text = parsed.data.text?.trim() || "";
  const gender: "male" | "female" = parsed.data.gender ?? "female";
  const speed = parsed.data.speed ?? 1.0;
  // Natural human prosody: slower rate for slow mode
  const ttsRate = speed <= 0.8 ? "-22%" : "-4%";
  const language = parsed.data.language;
  const langRef = typeof language === "string"
    ? { code: language.toLowerCase(), name: getVoiceEntryOrOther(language).name, locale: getVoiceEntryOrOther(language).locale || null }
    : language;

  const locale = langRef.code === "de" ? "de-DE" 
    : langRef.code === "fr" ? "fr-FR"
    : langRef.code === "es" ? "es-ES"
    : langRef.code === "it" ? "it-IT"
    : langRef.code === "pt" ? "pt-BR"
    : langRef.code === "ja" ? "ja-JP"
    : langRef.code === "ar" ? "ar-XA"
    : langRef.code;

  // If the user passed dialogue turns (array), synthesize each turn with host/guest voices
  if (Array.isArray(parsed.data.dialogue) && parsed.data.dialogue.length > 0) {
    try {
      const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
      const tts = new MsEdgeTTS();
      const chunks: Buffer[] = [];

      // 400ms silence gap between speakers (MP3 frames at 24kHz, 48kbps, mono)
      // Each frame = 1152 samples = 48ms at 24kHz. 9 frames ≈ 432ms ≈ 400ms.
      const silenceFrame = Buffer.from([0xff, 0xf2, 0x54, 0xc0, ...new Array(284).fill(0)]);
      const silenceGap = Buffer.concat(Array(9).fill(silenceFrame));

      let first = true;
      for (const turn of parsed.data.dialogue) {
        const turnGender = turn.role === "host" ? "female" : "male";
        const turnLocale = turn.locale === "de" ? "de-DE"
          : turn.locale === "fr" ? "fr-FR"
          : turn.locale === "es" ? "es-ES"
          : turn.locale === "it" ? "it-IT"
          : turn.locale === "pt" ? "pt-BR"
          : turn.locale === "ja" ? "ja-JP"
          : turn.locale === "ar" ? "ar-XA"
          : (turn.locale || locale);
        const voiceInfo = EDGE_VOICE_MAP[turnLocale];
        if (!voiceInfo) continue;

        const voiceName = turnGender === "female" ? voiceInfo.female : voiceInfo.male;

        // Insert 400ms silence gap between speakers
        if (!first) {
          chunks.push(silenceGap);
        }
        first = false;

        await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(turn.text, { rate: ttsRate });

        for await (const chunk of audioStream) {
          chunks.push(Buffer.from(chunk));
        }
      }

      const buf = Buffer.concat(chunks);
      const audioB64 = buf.toString("base64");

      const response: TtsSuccessResponse = {
        fallback: false,
        audio: audioB64,
        tts: "edge",
        voiceGender: gender,
        locale,
        text,
      };
      return NextResponse.json(response);
    } catch (err) {
      console.error("[tts] Dialogue synthesis error:", err);
    }
  }

  // Single-text: use Edge TTS if supported
  if (supportsEdgeTTS(locale)) {
    const audioB64 = await synthesizeEdgeMp3(text, locale, gender);
    if (audioB64) {
      const response: TtsSuccessResponse = {
        fallback: false,
        audio: audioB64,
        tts: "edge",
        voiceGender: gender,
        locale,
        text,
      };
      return NextResponse.json(response);
    }
  }

  // Fall back to browser speechSynthesis
  return NextResponse.json({
    fallback: true,
    locale,
    text,
    gender,
  });
}
