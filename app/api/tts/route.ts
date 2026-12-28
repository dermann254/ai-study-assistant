import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { getVoiceEntryOrOther, supportsEdgeTTS } from "@/src/config/voices";
import { getJaVoicePreset } from "@/lib/tts-voices";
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

/** Edge TTS voice mapping: locale -> { female voice ID, male voice ID } */
import { EDGE_VOICE_MAP } from "@/lib/tts-voices";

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

/** Strip markdown, emojis, control characters and normalize whitespace. */
function sanitizeText(text: string): string {
  const t = text
    // Remove markdown emphasis and headings
    .replace(/[*_`#~>\-]+/g, " ")
    // Remove emojis / symbols (non-BMP and pictographs)
    .replace(
      /[\u{1F300}-\u{1F9FF}\u{2600}-\u{27BF}\u{FE0F}]/gu,
      " "
    )
    // Remove control characters
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    // Collapse whitespace
    .replace(/\s+/g, " ")
    .trim();
  return t;
}

/** Synthesize a single text chunk with Edge TTS and return Buffer. */
async function synthesizeEdgeMp3(
  text: string,
  locale: string,
  voiceGender: "male" | "female",
  rate: string,
  pitch?: string,
  jaVoiceStyle?: string,
): Promise<Buffer | null> {
  // Japanese anime style uses expressive NATIVE_VOICES prosody + voices.
  // If the anime voice is unavailable, retry with the preset fallback voice.
  if (locale === "ja-JP" && jaVoiceStyle === "anime") {
    const preset = getJaVoicePreset("anime", voiceGender);
    const attempts = [
      { voice: preset.voice, rate: preset.rate, pitch: preset.pitch },
      { voice: preset.fallbackVoice, rate: preset.fallbackRate, pitch: preset.fallbackPitch },
    ];
    for (const attempt of attempts) {
      if (!attempt.voice) continue;
      try {
        const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
        const tts = new MsEdgeTTS();
        await tts.setMetadata(attempt.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(text, { rate: attempt.rate, pitch: attempt.pitch });
        const chunks: Buffer[] = [];
        for await (const chunk of audioStream) {
          chunks.push(Buffer.from(chunk));
        }
        const buf = Buffer.concat(chunks);
        if (buf.length > 0) return buf;
      } catch (err) {
        console.error(`[TTS Error]: Edge TTS (anime ja, ${attempt.voice}) failed:`, err);
      }
    }
    return null;
  }

  const voiceInfo = EDGE_VOICE_MAP[locale];
  if (!voiceInfo) return null;

  const voiceName = voiceGender === "female" ? voiceInfo.female : voiceInfo.male;

  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = await import("msedge-tts");
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate, pitch });

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.from(chunk));
    }
    const buf = Buffer.concat(chunks);
    if (buf.length === 0) return null;
    return buf;
  } catch (err) {
    console.error("[TTS Error]: Edge TTS failed:", err);
    return null;
  }
}

/** Split text into sentence chunks <= maxChars for safe URL encoding. */
function chunkText(text: string, maxChars: number): string[] {
  const sentences = text.split(/(?<=[。！？.!?،،؟])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (current.length + s.length > maxChars && current.length > 0) {
      chunks.push(current);
      current = s;
    } else {
      current = current ? current + " " + s : s;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  if (chunks.length === 0) chunks.push(text.slice(0, maxChars));
  return chunks;
}

/** Tier 2: Fetch MP3 from Google Translate TTS (client=tw-ob). */
async function fetchGoogleTts(text: string, langCode: string): Promise<Buffer | null> {
  const chunks = chunkText(text, 120);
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
      if (res.ok && res.headers.get("content-type")?.includes("audio")) {
        const ab = await res.arrayBuffer();
        const buf = Buffer.from(ab);
        if (buf.length > 500) buffers.push(buf);
      }
    } catch (err) {
      console.error("[TTS Error]: Google TTS chunk failed:", err);
    }
  }
  if (buffers.length === 0) return null;
  return Buffer.concat(buffers);
}

function audioResponse(buf: Buffer): Response {
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

function browserFallbackResponse(): NextResponse {
  return NextResponse.json({ useBrowserFallback: true }, { status: 200 });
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
    text: z.string().trim().max(2000).optional(),
    language: z.union([z.string().trim().min(1).max(20), z.object({ code: z.string().trim().min(1).max(20), name: z.string().optional(), locale: z.string().optional() })]),
    gender: z.enum(["male", "female"]).optional(),
    speed: z.number().optional(),
    pitch: z.string().optional(),
    jaVoiceStyle: z.enum(["standard", "anime"]).optional(),
    dialogue: z.array(z.object({
      speaker: z.string(),
      role: z.enum(["host", "guest"]).optional(),
      gender: z.enum(["male", "female"]).optional(),
      emotion: z.enum(["neutral", "happy", "urgent"]).optional(),
      text: z.string().trim().min(1),
      locale: z.string().optional(),
    })).optional(),
  });

  const parsed = TtsSchema.safeParse(body.data);
  if (!parsed.success) {
    return apiError(400, "invalid_request", parsed.error.issues[0]?.message ?? "Invalid request");
  }

  const text = sanitizeText(parsed.data.text?.trim() || "");
  if (!text && !parsed.data.dialogue?.length) {
    return browserFallbackResponse();
  }
  const gender: "male" | "female" = parsed.data.gender ?? "female";
  const speed = parsed.data.speed ?? 1.0;
  const rate = getRate(speed);
  const pitch = parsed.data.pitch ?? "+0Hz";
  const jaVoiceStyle = parsed.data.jaVoiceStyle;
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

  // Helper: try Edge TTS then Google TTS for a single text chunk
  async function synthSingle(txt: string, loc: string, gen: "male" | "female", turnRate?: string, turnPitch?: string, jaStyle?: string): Promise<Buffer | null> {
    if (supportsEdgeTTS(loc)) {
      let buf: Buffer | null = null;
      try {
        buf = await Promise.race([
          synthesizeEdgeMp3(txt, loc, gen, turnRate ?? rate, turnPitch ?? pitch, jaStyle ?? jaVoiceStyle),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000)),
        ]);
      } catch (err) {
        console.error("[TTS Error]: Edge TTS race failed:", err);
        buf = null;
      }
      if (buf) return buf;
      return fetchGoogleTts(txt, getGoogleLang(loc));
    }
    return fetchGoogleTts(txt, googleLang);
  }

  // Handle dialogue (multi-speaker)
  if (Array.isArray(parsed.data.dialogue) && parsed.data.dialogue.length > 0) {
    const chunks: Buffer[] = [];
    const silenceFrame = Buffer.from([0xff, 0xf2, 0x54, 0xc0, ...new Array(284).fill(0)]);
    const silenceGap = Buffer.concat(Array(9).fill(silenceFrame));

    let first = true;
    let synthesizedTurns = 0;
    for (const turn of parsed.data.dialogue) {
      // Explicit gender wins; fall back to role-based inference.
      const turnGender = turn.gender ?? (turn.role === "host" ? "female" : "male");
      const turnLocale = turn.locale === "de" ? "de-DE"
        : turn.locale === "fr" ? "fr-FR"
        : turn.locale === "es" ? "es-ES"
        : turn.locale === "it" ? "it-IT"
        : turn.locale === "pt" ? "pt-BR"
        : turn.locale === "ja" ? "ja-JP"
        : turn.locale === "ar" ? "ar-XA"
        : (turn.locale || locale);

      // Emotion prosody per turn: happy/urgent/neutral.
      let turnRate = rate;
      let turnPitch = pitch;
      if (turn.emotion === "happy") {
        turnRate = "+6%";
        turnPitch = "+6Hz";
      } else if (turn.emotion === "urgent") {
        turnRate = "+10%";
        turnPitch = "+8Hz";
      } else if (turn.emotion === "neutral") {
        turnRate = rate;
        turnPitch = pitch;
      }

      const buf = await synthSingle(sanitizeText(turn.text), turnLocale, turnGender, turnRate, turnPitch, jaVoiceStyle);
      if (buf) {
        if (!first) chunks.push(silenceGap);
        first = false;
        synthesizedTurns += 1;
        chunks.push(buf);
      }
    }

    if (synthesizedTurns > 0) {
      return audioResponse(Buffer.concat(chunks));
    }
    return browserFallbackResponse();
  }

  // Single text
  const buf = await synthSingle(text, locale, gender);
  if (buf) {
    return audioResponse(buf);
  }

  // Last resort: try Google TTS for any language
  const fallbackBuf = await fetchGoogleTts(text, googleLang);
  if (fallbackBuf) {
    return audioResponse(fallbackBuf);
  }

  // Tier 3: Graceful JSON fallback signal (never break the client)
  return browserFallbackResponse();
}
