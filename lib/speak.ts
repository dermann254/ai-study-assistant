// Unified TTS helper used across all pages:
// - Calls POST /api/tts with languageCode + voiceGender
// - Plays the returned MP3 via data:audio/mp3 URL
// - Falls back to window.speechSynthesis when offline or on failure
// - Caches audio by "${languageCode}:${voiceGender}:${text}" key

"use client";

import { getBrowserLocale } from "@/src/config/voices";
import { registerAudioOwner, stopOtherAudio } from "@/lib/audio-bus";


const AUDIO_CACHE = new Map<string, Blob>();
const CACHE_KEY_MAX = 50;

// Singleton dedupe/teardown state for single-stream audio
let lastTriggerKey = "";
let lastTriggerTime = 0;
let latestToken = 0;
let activeAudio: HTMLAudioElement | null = null;

/** Create a cache key from language, gender, and text */
function makeCacheKey(languageCode: string, voiceGender: string, text: string): string {
  return `${languageCode}:${voiceGender}:${text}`;
}

/** Play audio from a URL, resolving when playback ends */
function playAudioFromUrl(url: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    let resolved = false;
    let timeout: ReturnType<typeof setTimeout>;
    const cleanup = () => {
      if (url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
      // Remove this audio from active tracking
      if (activeAudio === audio) {
        activeAudio = null;
        // Re-register so other owners can play
        registerAudioOwner("native", () => {
          activeAudio?.pause();
          activeAudio = null;
        });
      }
    };
    const done = () => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timeout);
      cleanup();
      resolve();
    };
    // Safety timeout: 30 seconds
    timeout = setTimeout(done, 30_000);
    audio.oncanplaythrough = () => {
      const playPromise = audio.play();
      if (playPromise && playPromise.catch) {
        playPromise.catch(() => {
          done();
        });
      }
    };
    audio.onended = done;
    audio.onerror = done;
    // Register as the active audio owner
    activeAudio = audio;
  });
}

/**
 * Estimate speaking duration (seconds) from text length and rate.
 * Average speaking rate ~ 4.5 chars/sec at rate 1.0.
 */
function estimateDuration(text: string, rate: number): number {
  const charsPerSec = 4.5 * rate;
  return Math.max(1, Math.ceil(text.length / charsPerSec));
}

/**
 * Play native speech with the selected language and voice gender.
 * 1. Calls /api/tts first for natural Neural MP3 audio.
 * 2. Falls back to browser speechSynthesis if offline or on failure
 *    (including when the server returns { useBrowserFallback: true }).
 * 3. Caches results so repeated clicks are instant.
 */
export async function playNativeSpeech({
  text,
  languageCode,
  voiceGender,
  jaVoiceStyle = "standard",
  speed = 1.0,
}: {
  text: string;
  languageCode: string;
  voiceGender: "male" | "female";
  jaVoiceStyle?: string;
  speed?: number;
}): Promise<void> {
  if (!text || !text.trim()) return;

  const cacheKey = makeCacheKey(languageCode, voiceGender, text);
  // Check in-memory cache first
  if (AUDIO_CACHE.has(cacheKey)) {
    const url = URL.createObjectURL(AUDIO_CACHE.get(cacheKey)!);
    return playAudioFromUrl(url);
  }
  // 300ms dedupe: block duplicate triggers for the same language, voice, and text
  const triggerKey = `${languageCode}:${voiceGender}:${text}`;
  const now = Date.now();
  if (triggerKey === lastTriggerKey && now - lastTriggerTime < 300) {
    return;
  }
  lastTriggerKey = triggerKey;
  lastTriggerTime = now;

  // Increment token to identify this as the latest play request
  latestToken++;

  // Pause currently active audio before replacing the native owner handler
  const currentAudio = activeAudio;
  currentAudio?.removeAttribute?.("src");
  currentAudio?.pause?.();

  // Teardown any previously active audio via the audio-bus (stops other owners only)
  stopOtherAudio("native");
  registerAudioOwner("native", () => {
    activeAudio?.pause();
    activeAudio = null;
  });

  // Capture the token for this request to detect stale fetches
  const myToken = latestToken;

  // Step 1: Try /api/tts for Neural MP3 audio
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: text.trim().slice(0, 600),
        language: languageCode,
        gender: voiceGender,
        ...(jaVoiceStyle ? { jaVoiceStyle } : {}),
        speed,
      }),
      // Do not let a slow speech service block the UI
      signal: AbortSignal.timeout(20_000),
    });

    // If a newer play request started while we were fetching, discard this one
    if (myToken !== latestToken) return;

    if (response.ok) {
      const contentType =
        typeof response.headers?.get === "function"
          ? (response.headers.get("content-type") ?? "")
          : "";
      if (contentType.includes("audio/")) {
        // Server returned real audio/mpeg bytes
        const blob = await response.blob();
        if (myToken !== latestToken) return;
        const url = URL.createObjectURL(blob);
        AUDIO_CACHE.set(cacheKey, blob);
        if (AUDIO_CACHE.size > CACHE_KEY_MAX) {
          const oldest = AUDIO_CACHE.keys().next().value;
          if (oldest) AUDIO_CACHE.delete(oldest);
        }
        return playAudioFromUrl(url);
      }
      // JSON response: check for browser-fallback signal
      const data = (await response.json()) as {
        useBrowserFallback?: boolean;
        fallback?: boolean;
        audio?: string; // base64 MP3
        locale?: string;
        tts?: string;
      } | null;

      if (data && data.useBrowserFallback) {
        // Server told us to use browser speechSynthesis - fall through below
      } else if (data && !data.fallback && typeof data.audio === "string" && data.audio) {
        // Backward-compat JSON audio path kept structurally. /api/tts now
        // always returns binary MP3 audio, so this branch is not reached in
        // practice; the content-type check above handles real audio.
      }
    }
  } catch (err) {
    console.error("[tts] /api/tts request failed:", err);
  }

  // Step 2: Fall back to browser speechSynthesis
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

  // Use the registry's BCP-47 browser locale for this language
  const locale = getBrowserLocale(languageCode) || "en-US";

  const synth = window.speechSynthesis;
  if (!synth) return;

  // Cancel any ongoing synthesis
  synth.cancel();

  // Find a voice for this language
  const availableVoices = synth.getVoices();
  const matchingVoices = availableVoices.filter(
    (voice) => voice.lang && voice.lang.startsWith(languageCode)
  );

  if (matchingVoices.length > 0) {
    // Prefer natural/neural/online/google voices, then match gender keywords
    const genderKeywords = voiceGender === "female"
      ? ["female", "woman", "girl", "zira", "hazel", "susan", "katja", "denise", "elvira", "elsa", "francisca", "nanami", "zariyah"]
      : ["male", "man", "boy", "david", "mark", "george", "conrad", "henri", "alvaro", "diego", "antonio", "keita", "hamed"];
    const sorted = [...matchingVoices].sort((a, b) => {
      const aName = (a.name || "").toLowerCase();
      const bName = (b.name || "").toLowerCase();
      const aScore =
        (/(natural|neural|online|google)/i.test(aName) ? 2 : 0) +
        (genderKeywords.some((k) => aName.includes(k)) ? 1 : 0);
      const bScore =
        (/(natural|neural|online|google)/i.test(bName) ? 2 : 0) +
        (genderKeywords.some((k) => bName.includes(k)) ? 1 : 0);
      return bScore - aScore || aName.localeCompare(bName);
    });
    const voice = sorted[0];

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = locale;
    utterance.rate = speed;
    utterance.pitch = 1;

    const durationSec = estimateDuration(text, speed);
    let elapsed = 0;
    let timer: ReturnType<typeof setInterval> | null = null;

    return new Promise<void>((resolve) => {
      const finish = () => {
        if (timer) clearInterval(timer);
        synth.cancel();
        resolve();
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      synth.speak(utterance);

      // Simulated progress timer so the scrubber moves like an MP3 track
      timer = setInterval(() => {
        elapsed += 0.1;
        if (elapsed >= durationSec) {
          clearInterval(timer!);
          timer = null;
        }
      }, 100);
    });
  }
}
