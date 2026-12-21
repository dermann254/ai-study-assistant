import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { getVoiceEntryOrOther, supportsEdgeTTS } from "@/src/config/voices";
import { z } from "zod";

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

// Google TTS language code mapping
const GOOGLE_LANG_MAP: Record<string, string> = {
  "de-DE": "de", "fr-FR": "fr", "es-ES": "es", "it-IT": "it",
  "pt-BR": "pt", "ja-JP": "ja", "ar-XA": "ar",
};

function getGoogleLang(locale: string): string {
  return GOOGLE_LANG_MAP[locale] ?? locale.split("-")[0].toLowerCase();
}

function getRate(speed: number): string {
  return speed <= 0.8 ? "-22%" : "-4%";
}

/** Synthesize a single text chunk with Edge TTS and return Buffer. */
async function synthesizeEdgeMp3(
  text: string,
  locale: string,
  voiceGender: "male" | "female",
  rate: string,
): Promise<Buffer | null> {
  const voiceInfo = EDGE_VOICE_MAP[locale];
  if (!voiceInfo) return null;

  const voiceName = voiceGender === "female" ? voiceInfo.female : voiceInfo.male;

  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate });

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    if (buf.length === 0) return null;
    return buf;
  } catch (err) {
    console.error("[tts] Edge TTS failed:", err);
    return null;
  }
}

/** Tier 2: Fetch MP3 from Google Translate TTS. */
async function fetchGoogleTts(text: string, langCode: string): Promise<Buffer | null> {
  // Split text into chunks <= 180 chars on sentence boundaries
  const chunks: string[] = [];
  let current = "";
  const sentences = text.split(/(?<=[.!?。！？])\s+/);
  for (const sentence of sentences) {
    if (current.length + sentence.length > 180 && current.length > 0) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = current ? current + " " + sentence : sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  // If no sentence boundaries, split by words
  if (chunks.length === 0) {
    const words = text.split(/\s+/);
    let buf = "";
    for (const w of words) {
      if (buf.length + w.length > 180 && buf.length > 0) {
        chunks.push(buf.trim());
        buf = w;
      } else {
        buf = buf ? buf + " " + w : w;
      }
    }
    if (buf.trim()) chunks.push(buf.trim());
  }

  if (chunks.length === 0) chunks.push(text.slice(0, 180));

  const buffers: Buffer[] = [];
  for (const chunk of chunks) {
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${langCode}&client=tw-ob&q=${encodeURIComponent(chunk)}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const ab = await res.arrayBuffer();
        buffers.push(Buffer.from(ab));
      }
    } catch (err) {
      console.error("[tts] Google TTS chunk failed:", err);
    }
  }

  if (buffers.length === 0) return null;
  return Buffer.concat(buffers);
}

function audioResponse(buf: Buffer): Response {
  return new Response(buf, {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimit(`tts:${ip}`, 30, 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many requests. Try again later.", true);
  }

  const body = await readJson(request);
  if (!body.ok) {
    return apiError(400, "invalid_json", "The request was not valid JSON.");
  }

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
  const rate = getRate(speed);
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

  const googleLang = getGoogleLang(locale);

  // Handle dialogue (multi-speaker)
  if (Array.isArray(parsed.data.dialogue) && parsed.data.dialogue.length > 0) {
    const chunks: Buffer[] = [];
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

      if (!first) chunks.push(silenceGap);
      first = false;

      // Tier 1: Edge TTS with 6s timeout
      let buf: Buffer | null = null;
      try {
        buf = await Promise.race([
          synthesizeEdgeMp3(turn.text, turnLocale, turnGender, rate),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
        ]);
      } catch {
        buf = null;
      }

      // Tier 2: Google TTS fallback
      if (!buf) {
        buf = await fetchGoogleTts(turn.text, getGoogleLang(turnLocale));
      }

      if (buf) chunks.push(buf);
    }

    if (chunks.length > 0) {
      return audioResponse(Buffer.concat(chunks));
    }
  }

  // Single text
  if (supportsEdgeTTS(locale)) {
    // Tier 1: Edge TTS with 6s timeout
    let buf: Buffer | null = null;
    try {
      buf = await Promise.race([
        synthesizeEdgeMp3(text, locale, gender, rate),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
      ]);
    } catch {
      buf = null;
    }

    // Tier 2: Google TTS fallback
    if (!buf) {
      buf = await fetchGoogleTts(text, googleLang);
    }

    if (buf) {
      return audioResponse(buf);
    }
  } else {
    // Non-Edge-TTS languages: use Google TTS directly
    const buf = await fetchGoogleTts(text, googleLang);
    if (buf) {
      return audioResponse(buf);
    }
  }

  // Last resort: try Google TTS for any language
  const buf = await fetchGoogleTts(text, googleLang);
  if (buf) {
    return audioResponse(buf);
  }

  return apiError(502, "tts_failed", "Could not generate audio.");
}
