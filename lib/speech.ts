import { createHash } from "node:crypto";
import { magpieLocaleFor } from "@/lib/languages";
import { VOICE_REGISTRY, getMagpieVoiceId, type VoiceGender } from "@/src/config/voices";
import type { LanguageRef, SpeakResponse } from "@/lib/types";

export const DEFAULT_TTS_BASE_URL = "https://877104f7-e885-42b9-8de8-f6e4c6303969.invocation.api.nvcf.nvidia.com";
export const TTS_TIMEOUT_MS = 5_000;
export const VOICES_TTL_MS = 60 * 60 * 1000;
/** After a network failure, skip Magpie for 5 minutes so pages fall back fast. */
export const MAGPIE_RETRY_AFTER_MS = 5 * 60 * 1000;
export const MAX_CACHE_ENTRIES = 50;
export const MAX_SPEECH_CHARS = 1900;
const MAX_VOICE_TEXT_CHARS = 2000;

export type TtsPlan = "magpie" | "browser";

export function ttsPlan(language: Pick<LanguageRef, "code" | "name" | "locale">): TtsPlan {
  return magpieLocaleFor(language) ? "magpie" : "browser";
}

export function clipForSpeech(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= MAX_SPEECH_CHARS) return cleaned;
  const cut = cleaned.slice(0, MAX_SPEECH_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 200 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * Magpie's list_voices response is keyed by a comma-separated locale string:
 * { "en-US,de-DE,…": { voices: ["Magpie-Multilingual.EN-US.Aria", …] } }.
 * Flatten it into { "EN-US": [...], "DE-DE": [...] }.
 */
export function parseVoiceList(payload: unknown): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!payload || typeof payload !== "object") return result;
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    const voices = (value as { voices?: unknown } | null)?.voices;
    if (!Array.isArray(voices)) continue;
    const names = voices.filter((voice): voice is string => typeof voice === "string" && voice.length > 0);
    for (const locale of key.split(",").map((item) => item.trim()).filter(Boolean)) {
      const upper = locale.toUpperCase();
      const forLocale = names.filter((name) => name.toUpperCase().includes(`.${upper}.`));
      result[upper] = forLocale.length > 0 ? forLocale : names;
    }
  }
  return result;
}

function shortVoiceName(voiceId: string): string {
  const parts = voiceId.split(".");
  return parts.length >= 3 ? parts[2] : voiceId;
}

const VOICE_NAME_GENDER: Record<string, VoiceGender> = {};
for (const entry of VOICE_REGISTRY) {
  if (entry.femaleVoiceId) VOICE_NAME_GENDER[shortVoiceName(entry.femaleVoiceId)] = "female";
  if (entry.maleVoiceId) VOICE_NAME_GENDER[shortVoiceName(entry.maleVoiceId)] = "male";
}

function voiceGenderOf(name: string): VoiceGender | null {
  const parts = name.split(".");
  const short = parts.length >= 3 ? parts[2] : name;
  return VOICE_NAME_GENDER[short] ?? null;
}

/**
 * Choose a voice for a locale. An explicit override wins only when it exists
 * in the list for that locale. Otherwise, when a gender is given, prefer a
 * voice with that gender; then prefer a base voice
 * ("Magpie-Multilingual.DE-DE.Leo") over an emotional style
 * ("Magpie-Multilingual.DE-DE.Leo.Neutral").
 */
export function pickVoice(
  voices: Record<string, string[]>,
  locale: string,
  override?: string | null,
  gender?: VoiceGender | null,
): string | null {
  const list = voices[locale.toUpperCase()] ?? [];
  if (list.length === 0) return null;
  const wanted = override?.trim();
  if (wanted) {
    if (list.includes(wanted)) return wanted;
    // Allow locale variants: the mapped voice ID may use ES-ES while Magpie lists ES-US.
    const wantedParts = wanted.split(".");
    const wantedPrimary = (wantedParts[1] ?? "").split("-")[0].toLowerCase();
    const sameName = list.find((name) => {
      const parts = name.split(".");
      if (parts.length !== wantedParts.length) return false;
      if (parts[2] === undefined || wantedParts[2] === undefined) return false;
      if (parts[2].toLowerCase() !== wantedParts[2].toLowerCase()) return false;
      return (parts[1] ?? "").split("-")[0].toLowerCase() === wantedPrimary;
    });
    if (sameName) return sameName;
  }
  if (gender) {
    const baseGendered = list.find((name) => name.split(".").length === 3 && voiceGenderOf(name) === gender);
    if (baseGendered) return baseGendered;
    const anyGendered = list.find((name) => voiceGenderOf(name) === gender);
    if (anyGendered) return anyGendered;
  }
  const base = list.find((name) => name.split(".").length === 3);
  return base ?? list[0];
}

export class SpeechError extends Error {
  status: number;
  retryable: boolean;

  constructor(message: string, options: { status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = "SpeechError";
    this.status = options.status ?? 502;
    this.retryable = options.retryable ?? true;
  }
}

function ttsConfig() {
  return {
    apiKey: process.env.NVIDIA_API_KEY?.trim() ?? "",
    baseUrl: (process.env.NVIDIA_TTS_BASE_URL?.trim() || DEFAULT_TTS_BASE_URL).replace(/\/+$/, ""),
    voiceOverride: process.env.NVIDIA_TTS_VOICE?.trim() || null,
  };
}

const voiceCache = new Map<string, { expiresAt: number; voices: Record<string, string[]> }>();
const speechCache = new Map<string, { wav: Buffer; voice: string | null }>();

/** When Magpie fails with a network/timeout error, remember until when to skip it. */
let magpieDownUntil = 0;

/** Test hook: clear the in-memory caches. */
export function clearSpeechCaches(): void {
  voiceCache.clear();
  speechCache.clear();
  magpieDownUntil = 0;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchVoices(baseUrl: string, apiKey: string): Promise<Record<string, string[]>> {
  const cached = voiceCache.get(baseUrl);
  if (cached && cached.expiresAt > Date.now()) return cached.voices;
  try {
    const response = await fetch(`${baseUrl}/v1/audio/list_voices`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error(`[magpie] list_voices returned HTTP ${response.status}`);
      return {};
    }
    const voices = parseVoiceList(await response.json());
    voiceCache.set(baseUrl, { expiresAt: Date.now() + VOICES_TTL_MS, voices });
    return voices;
  } catch (error) {
    console.error(`[magpie] list_voices failed (${error instanceof Error ? error.name : "unknown"})`);
    return {};
  }
}

interface SynthOptions {
  text: string;
  locale: string;
  baseUrl: string;
  apiKey: string;
  voice: string | null;
}

async function requestSynthesis(options: SynthOptions): Promise<Response> {
  const form = new FormData();
  form.set("text", options.text);
  form.set("language", options.locale);
  if (options.voice) form.set("voice", options.voice);
  form.set("encoding", "LINEAR_PCM");
  form.set("sample_rate_hz", "22050");
  return fetch(`${options.baseUrl}/v1/audio/synthesize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${options.apiKey}`, Accept: "audio/wav, audio/*" },
    body: form,
    signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
    cache: "no-store",
  });
}

/** Synthesize one WAV through NVIDIA Magpie. Cached by locale, voice and text. */
export async function synthesizeSpeech(options: {
  text: string;
  locale: string;
  apiKey?: string;
  baseUrl?: string;
  voiceOverride?: string | null;
  gender?: VoiceGender | null;
}): Promise<{ wav: Buffer; voice: string | null }> {
  const config = ttsConfig();
  const apiKey = options.apiKey ?? config.apiKey;
  const baseUrl = (options.baseUrl ?? config.baseUrl).replace(/\/+$/, "");
  const voiceOverride = options.voiceOverride ?? config.voiceOverride;
  if (!apiKey) throw new SpeechError("The speech service is not configured.", { status: 503, retryable: false });

  const text = clipForSpeech(options.text);
  if (text.length > MAX_VOICE_TEXT_CHARS) {
    throw new SpeechError("The text is too long to speak.", { status: 400, retryable: false });
  }

  const voices = await fetchVoices(baseUrl, apiKey);
  if (Object.keys(voices).length === 0) {
    // The voice list is the first call to the service. If it fails, the service
    // is unreachable; do not wait for synthesis attempts too.
    throw new SpeechError("Could not reach NVIDIA Magpie.", { status: 502, retryable: true });
  }
  const voice = pickVoice(voices, options.locale, voiceOverride, options.gender ?? null);
  const cacheKey = createHash("sha256").update(`${options.locale}\u0000${voice ?? ""}\u0000${text}`).digest("hex");
  const cached = speechCache.get(cacheKey);
  if (cached) return cached;

  let lastError: SpeechError | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await requestSynthesis({ text, locale: options.locale, baseUrl, apiKey, voice });
      if (!response.ok) {
        console.error(`[magpie] synthesize returned HTTP ${response.status}`);
        const retryable = response.status === 429 || response.status >= 500 || response.status === 408;
        lastError = new SpeechError("NVIDIA Magpie could not make the voice.", { status: response.status, retryable });
        if (retryable && attempt === 0) {
          await delay(350);
          continue;
        }
        throw lastError;
      }
      const wav = Buffer.from(await response.arrayBuffer());
      const isWav = wav.length > 44 && wav.subarray(0, 4).toString("ascii") === "RIFF";
      if (!isWav) {
        console.error("[magpie] synthesize returned a non-WAV body");
        lastError = new SpeechError("NVIDIA Magpie returned an unexpected audio body.", { status: 502, retryable: true });
        if (attempt === 0) {
          await delay(350);
          continue;
        }
        throw lastError;
      }
      const entry = { wav, voice };
      if (speechCache.size >= MAX_CACHE_ENTRIES) {
        const oldest = speechCache.keys().next().value;
        if (oldest !== undefined) speechCache.delete(oldest);
      }
      speechCache.set(cacheKey, entry);
      return entry;
    } catch (error) {
      if (error instanceof SpeechError) throw error;
      console.error(`[magpie] synthesize failed (${error instanceof Error ? error.name : "unknown"})`);
      lastError = new SpeechError("Could not reach NVIDIA Magpie.", { status: 502, retryable: true });
      if (attempt === 0) {
        await delay(350);
        continue;
      }
      throw lastError;
    }
  }
  throw lastError ?? new SpeechError("NVIDIA Magpie could not make the voice.");
}

/**
 * Build the speech part of a response. Magpie covers 12 locales; other
 * languages, missing keys, and Magpie failures fall back to the device voice.
 * A missing key returns the browser fallback here; routes check the key
 * separately and answer 503 when it is not configured.
 */
/** Quick check whether the Magpie base URL is reachable (1s timeout). */
async function isBaseUrlReachable(baseUrl: string): Promise<boolean> {
  try {
    const response = await fetch(baseUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(1000),
      cache: "no-store",
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function makeSpeechResponse(text: string, language: LanguageRef, gender?: VoiceGender | null): Promise<SpeakResponse> {
  const magpieLocale = magpieLocaleFor(language);
  if (!magpieLocale) {
    return { audio: null, tts: "browser", ttsVoice: null, ttsFallback: null };
  }
  const config = ttsConfig();
  if (!config.apiKey) {
    return { audio: null, tts: "browser", ttsVoice: null, ttsFallback: "magpie_unavailable" };
  }
  if (Date.now() < magpieDownUntil) {
    // Magpie failed recently; answer immediately so the client uses the device voice.
    return { audio: null, tts: "browser", ttsVoice: null, ttsFallback: "magpie_unavailable" };
  }
  // Quick reachability check: skip immediately if the base URL is unreachable.
  const reachable = await isBaseUrlReachable(config.baseUrl);
  if (!reachable) {
    magpieDownUntil = Date.now() + MAGPIE_RETRY_AFTER_MS;
    return { audio: null, tts: "browser", ttsVoice: null, ttsFallback: "magpie_unavailable" };
  }
  const mappedVoice = gender ? getMagpieVoiceId(language.code, gender) : null;
  const voiceOverride = config.voiceOverride ?? mappedVoice;
  try {
    const { wav, voice } = await synthesizeSpeech({
      text,
      locale: magpieLocale,
      voiceOverride,
      gender: gender ?? null,
    });
    magpieDownUntil = 0;
    return {
      audio: `data:audio/wav;base64,${wav.toString("base64")}`,
      tts: "magpie",
      ttsVoice: voice,
      ttsFallback: null,
    };
  } catch (error) {
    console.error(
      `[magpie] speech failed for ${language.code}/${gender ?? "default"} (${magpieLocale}): ${
        error instanceof Error ? error.message : "unknown error"
      }`,
    );
    const retryable = error instanceof SpeechError ? error.retryable : true;
    if (retryable) magpieDownUntil = Date.now() + MAGPIE_RETRY_AFTER_MS;
    return { audio: null, tts: "browser", ttsVoice: null, ttsFallback: "magpie_unavailable" };
  }
}
