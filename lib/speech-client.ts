"use client";

import type { LanguageRef, SpeakResponse } from "@/lib/types";
import type { VoiceGender } from "@/lib/voices";
import { getBrowserLocale, getVoiceEntryOrOther } from "@/src/config/voices";
import { registerAudioOwner, stopOtherAudio } from "@/lib/audio-bus";

/* ------------------------------------------------------------------ */
/* Audio output                                                        */
/* ------------------------------------------------------------------ */

const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

function estimateDuration(text: string, rate: number): number {
  const charsPerSec = 4.5 * rate;
  return Math.max(1, Math.ceil(text.length / charsPerSec));
}

let audioEl: HTMLAudioElement | null = null;
let activeFinish: (() => void) | null = null;
let speechSeq = 0;

function getAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = "auto";
  }
  return audioEl;
}

function finishActive(): void {
  const finish = activeFinish;
  activeFinish = null;
  if (finish) finish();
}

/** Register speech-client as an audio owner and stop other audio. */
function initAudioOwner(): void {
  registerAudioOwner("speech-client", () => {
    stopPlayback();
  });
}

/** Stop any WAV or device-voice playback and mark callbacks as finished. */
export function stopPlayback(): void {
  if (typeof window === "undefined") return;
  speechSeq += 1;
  if (audioEl) {
    try {
      audioEl.onended = null;
      audioEl.onerror = null;
      audioEl.pause();
      audioEl.currentTime = 0;
    } catch {
      // ignore
    }
  }
  try {
    window.speechSynthesis?.cancel();
  } catch {
    // ignore
  }
  finishActive();
}

// Initialize audio owner on first import
if (typeof window !== "undefined") {
  initAudioOwner();
}

/** Call from the first user gesture so later tutor audio can play. */
export function unlockAudio(): void {
  if (typeof window === "undefined") return;
  try {
    const audio = getAudio();
    if (!audio) return;
    if (!audio.paused && audio.src && audio.src !== SILENT_WAV) return;
    audio.volume = 0;
    audio.src = SILENT_WAV;
    const promise = audio.play();
    if (promise && typeof promise.catch === "function") {
      promise.catch(() => {
        // Autoplay may still be blocked; Play buttons cover that case.
      });
    }
  } catch {
    // ignore
  }
}

/**
 * Play a WAV data URL at normal or slow speed with the pitch preserved.
 * Resolves true when playback starts, false when the browser blocks it.
 */
export function playWav(dataUrl: string, options: { rate?: number; onEnd?: () => void } = {}): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  stopOtherAudio("speech-client");
  stopPlayback();
  const audio = getAudio();
  if (!audio) {
    options.onEnd?.();
    return Promise.resolve(false);
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (activeFinish === finish) activeFinish = null;
    options.onEnd?.();
  };
  activeFinish = finish;

  try {
    audio.onended = finish;
    audio.onerror = finish;
    audio.volume = 1;
    audio.src = dataUrl;
    const pitched = audio as HTMLAudioElement & { webkitPreservesPitch?: boolean };
    audio.preservesPitch = true;
    pitched.webkitPreservesPitch = true;
    audio.playbackRate = options.rate ?? 1;
    const promise = audio.play();
    if (!promise) return Promise.resolve(true);
    return promise
      .then(() => true)
      .catch(() => {
        finish();
        return false;
      });
  } catch {
    finish();
    return Promise.resolve(false);
  }
}

/* ------------------------------------------------------------------ */
/* Device voice (window.speechSynthesis)                               */
/* ------------------------------------------------------------------ */

function synthAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
}

async function loadDeviceVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!synthAvailable()) return [];
  const synth = window.speechSynthesis;
  let voices = synth.getVoices();
  if (voices.length > 0) return voices;
  await new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try {
        synth.removeEventListener("voiceschanged", finish);
      } catch {
        // ignore
      }
      resolve();
    };
    try {
      synth.addEventListener("voiceschanged", finish);
    } catch {
      // ignore
    }
    window.setTimeout(finish, 1200);
  });
  voices = synth.getVoices();
  return voices;
}

function normalizeLang(value: string): string {
  return value.toLowerCase().replace(/_/g, "-");
}

function deviceVoiceGender(voice: SpeechSynthesisVoice): VoiceGender | null {
  const name = (voice.name || "").toLowerCase();
  if (/female|woman/.test(name)) return "female";
  if (/\bmale\b|\bman\b/.test(name)) return "male";
  return null;
}

/**
 * Rough quality score for a device voice. Online/natural/neural voices sound
 * much better than old local desktop voices, so they get a higher score.
 */
function voiceQualityScore(voice: SpeechSynthesisVoice): number {
  const name = (voice.name || "").toLowerCase();
  let score = 0;
  if (/natural|neural/.test(name)) score += 6;
  if (/enhanced|premium|studio/.test(name)) score += 4;
  if (/online|cloud/.test(name)) score += 3;
  if (/google/.test(name)) score += 3;
  if (/wavenet|journey|chirp|nova/.test(name)) score += 3;
  if (/desktop|compact/.test(name)) score -= 2;
  if (/espeak|festival|pico/.test(name)) score -= 5;
  return score;
}

/**
 * Pick the best device voice for a locale and gender. Voices for the requested
 * language come first; exact locale and gender match add score, and natural /
 * online voices beat old robotic desktop voices.
 */
export function pickDeviceVoice(
  voices: SpeechSynthesisVoice[],
  locale: string | null,
  gender?: VoiceGender | null,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const wanted = locale ? normalizeLang(locale) : null;
  const primary = wanted ? wanted.split("-")[0] : null;
  let pool = voices;
  if (primary) {
    const sameLanguage = voices.filter((voice) => normalizeLang(voice.lang || "").split("-")[0] === primary);
    if (sameLanguage.length > 0) pool = sameLanguage;
  }
  const score = (voice: SpeechSynthesisVoice): number => {
    let total = 0;
    const lang = normalizeLang(voice.lang || "");
    if (wanted && lang === wanted) total += 30;
    else if (primary && lang.split("-")[0] === primary) total += 8;
    if (gender) {
      const voiceGender = deviceVoiceGender(voice);
      if (voiceGender === gender) total += 15;
      else if (voiceGender && voiceGender !== gender) total -= 8;
    }
    if (voice.default) total += 1;
    return total + voiceQualityScore(voice);
  };
  let best = pool[0] ?? null;
  let bestScore = best ? score(best) : Number.NEGATIVE_INFINITY;
  for (const voice of pool.slice(1)) {
    const nextScore = score(voice);
    if (nextScore > bestScore) {
      best = voice;
      bestScore = nextScore;
    }
  }
  return best;
}

/**
 * Split text into short pieces for browser speech. Chrome cuts off long
 * utterances, so longer text is spoken piece by piece at sentence boundaries.
 */
export function splitForBrowserSpeech(text: string, maxChars = 170): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];
  const sentences = cleaned.match(/[^.!?…。！？]+[.!?…。！？]*/g) ?? [cleaned];
  const chunks: string[] = [];
  let current = "";
  const push = (piece: string) => {
    const trimmed = piece.trim();
    if (trimmed) chunks.push(trimmed);
  };
  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if ((current ? `${current} ${s}` : s).length <= maxChars) {
      current = current ? `${current} ${s}` : s;
      continue;
    }
    if (current) {
      push(current);
      current = "";
    }
    if (s.length <= maxChars) {
      current = s;
      continue;
    }
    let rest = s;
    while (rest.length > maxChars) {
      let cut = rest.lastIndexOf(" ", maxChars);
      if (cut < Math.floor(maxChars * 0.4)) cut = maxChars;
      push(rest.slice(0, cut));
      rest = rest.slice(cut).trim();
    }
    current = rest;
  }
  push(current);
  return chunks;
}

/**
 * Read text with the browser's built-in voice. Returns "unavailable" when the
 * browser has no speech synthesis or no voice for the language.
 */
export async function speakInBrowser(
  text: string,
  locale: string | null,
  options: { rate?: number; onEnd?: () => void; gender?: VoiceGender | null } = {},
): Promise<"started" | "unavailable"> {
  const trimmed = text?.trim();
  if (!trimmed || !synthAvailable()) {
    options.onEnd?.();
    return "unavailable";
  }

  stopOtherAudio("speech-client");
  stopPlayback();
  const seq = speechSeq;
  const voices = await loadDeviceVoices();
  if (seq !== speechSeq) {
    // A newer playback request replaced this one.
    return "unavailable";
  }
  const voice = pickDeviceVoice(voices, locale, options.gender ?? null);
  if (!voice) {
    options.onEnd?.();
    return "unavailable";
  }

  const chunks = splitForBrowserSpeech(trimmed);
  if (chunks.length === 0) {
    options.onEnd?.();
    return "unavailable";
  }

  // Verify first chunk can be created as an utterance before returning started
  let utteranceCreated = false;
  try {
    const testUtterance = new SpeechSynthesisUtterance(chunks[0]);
    utteranceCreated = true;
  } catch {
    options.onEnd?.();
    return "unavailable";
  }

  const synth = window.speechSynthesis;
  let finished = false;
  let speakFailed = false;
  let index = 0;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(watchdog);
    if (activeFinish === finish) activeFinish = null;
    options.onEnd?.();
  };
  activeFinish = finish;

  // Watchdog: if onend never fires, finish after estimated duration + 2s buffer
  const durationSec = estimateDuration(trimmed, options.rate ?? 1);
  const watchdog = setTimeout(() => {
    if (!finished) finish();
  }, (durationSec + 2) * 1000);

  const speakNext = () => {
    if (finished) return;
    if (index >= chunks.length) {
      finish();
      return;
    }
    const chunk = chunks[index];
    index += 1;
    try {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.voice = voice;
      utterance.lang = locale || voice.lang || "en-US";
      utterance.rate = options.rate ?? 1;
      utterance.pitch = 1;
      utterance.onend = () => {
        if (finished) return;
        if (index < chunks.length) speakNext();
        else finish();
      };
      utterance.onerror = finish;
      synth.speak(utterance);
    } catch {
      // utterance creation or speak failed – stop and finish cleanly
      speakFailed = true;
      finish();
    }
  };

  try {
    synth.cancel();
    speakNext();
    // If utterance creation or speak failed, return unavailable
    if (speakFailed || !utteranceCreated) {
      finish();
      return "unavailable";
    }
    return "started";
  } catch {
    finish();
    return "unavailable";
  }
}

/* ------------------------------------------------------------------ */
/* Server speech request and combined "Hear it" helper                 */
/* ------------------------------------------------------------------ */

export async function fetchSpeech(text: string, language: LanguageRef, gender?: VoiceGender | null): Promise<SpeakResponse> {
  const response = await fetch("/api/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: text.slice(0, 600), language, ...(gender ? { gender } : {}) }),
  });
  if (!response.ok) {
    let message = "Speech failed.";
    try {
      const data = (await response.json()) as { error?: { message?: string } };
      if (data?.error?.message) message = data.error.message;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  const data = (await response.json()) as SpeakResponse;
  if (!data || (data.tts !== "magpie" && data.tts !== "browser" && data.tts !== "none")) {
    throw new Error("Speech failed.");
  }
  return data;
}

export type SpokenWith = "magpie" | "browser" | "none";

interface TtsApiResponse {
  fallback?: boolean;
  useBrowserFallback?: boolean;
  audio?: string | null;
  locale?: string;
  tts?: string;
  ttsVoice?: string | null;
}

export interface SpeakTextInput {
  text: string;
  language: LanguageRef | string;
  gender?: VoiceGender | null;
  jaVoiceStyle?: string;
  rate?: number;
  onEnd?: () => void;
}

function asLanguageRef(language: LanguageRef | string): LanguageRef {
  if (typeof language !== "string") return language;
  const entry = getVoiceEntryOrOther(language);
  return { code: language, name: entry.name, locale: entry.locale };
}

/**
 * Unified TTS helper. Cancels current audio, asks /api/tts for native Magpie
 * audio, and falls back to window.speechSynthesis (matching locale + gender)
 * when /api/tts returns fallback:true or the network request fails.
 */
export async function speakText({
  text,
  language,
  gender,
  jaVoiceStyle,
  rate = 1,
  onEnd,
}: SpeakTextInput): Promise<SpokenWith> {
  const trimmed = text?.trim();
  stopOtherAudio("speech-client");
  stopPlayback();
  if (!trimmed) {
    onEnd?.();
    return "none";
  }

  const requestSeq = speechSeq;
  const langRef = asLanguageRef(language);
  const entry = getVoiceEntryOrOther(langRef.code);
  let fallbackLocale =
    langRef.code === "other" && langRef.locale ? langRef.locale : entry.browserLocale || getBrowserLocale(langRef.code);
  let audioBlocked = false;

  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: trimmed.slice(0, 600),
        language: langRef,
        ...(gender ? { gender } : {}),
        ...(jaVoiceStyle ? { jaVoiceStyle } : {}),
        speed: rate,
      }),
      // Do not let a slow speech service block the device voice.
      // Match server maxDuration (45s) with a small safety margin.
      signal: AbortSignal.timeout(40_000),
    });
    if (requestSeq !== speechSeq) return "none";
    if (response.ok) {
      const contentType = typeof response.headers?.get === "function" ? (response.headers.get("content-type") ?? "") : "";
      if (contentType.includes("audio/")) {
        // Server returned real audio/mpeg bytes
        const blob = await response.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (requestSeq !== speechSeq) return "none";
        const started = await playWav(dataUrl, { rate, onEnd });
        if (started) return "magpie";
        audioBlocked = true;
        console.warn("[tts] Browser blocked audio playback; trying speechSynthesis fallback.");
      } else {
        // Fallback: try JSON format (backward compat)
        const data = (await response.json()) as TtsApiResponse | null;
        if (requestSeq !== speechSeq) return "none";
        if (data?.locale) fallbackLocale = data.locale;
        if (!data?.fallback && typeof data?.audio === "string" && data.audio) {
          const started = await playWav(data.audio, { rate, onEnd });
          if (started) return "magpie";
          audioBlocked = true;
          console.warn("[tts] Browser blocked audio playback; trying speechSynthesis fallback.");
        }
      }
    } else {
      console.error(`[tts] /api/tts returned HTTP ${response.status}; using speechSynthesis fallback.`);
    }
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === "TimeoutError";
    if (isTimeout) {
      console.warn("[tts] Request timed out; using speechSynthesis fallback.");
    } else {
      console.error(`[tts] Request failed (${error instanceof Error ? error.name : "unknown"}); using speechSynthesis fallback.`);
    }
  }

  // Fall back on service errors as well as explicit fallback responses.
  if (requestSeq !== speechSeq && !audioBlocked) return "none";
  const outcome = await speakInBrowser(trimmed, fallbackLocale, { rate, onEnd, gender: gender ?? null });
  return outcome === "started" ? "browser" : "none";
}

/**
 * Compatibility wrapper: speak one phrase for a card button through the unified
 * /api/tts + speechSynthesis helper.
 */
export async function speakPhrase(
  text: string,
  language: LanguageRef,
  rate: number = 1,
  gender?: VoiceGender | null,
  options: { onEnd?: () => void } = {},
): Promise<SpokenWith> {
  return speakText({ text, language, gender, rate, onEnd: options.onEnd });
}

/* ------------------------------------------------------------------ */
/* Voice input (Web Speech API)                                        */
/* ------------------------------------------------------------------ */

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult {
  isFinal: boolean;
  length: number;
  0: RecognitionAlternative;
}

interface RecognitionResultEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: RecognitionResult;
  };
}

interface RecognitionErrorEvent {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export function isRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function recognitionErrorMessage(error: string): string | null {
  switch (error) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Click the lock/media icon to allow access or type below.";
    case "no-speech":
      return "I did not hear words. Try again, or type instead.";
    case "network": {
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      return offline
        ? "Voice input needs an internet connection. Try again or type."
        : "This browser's voice service is unreachable (it may be blocked by a firewall or VPN). Type instead, or try Edge or Safari.";
    }
    case "language-not-supported":
      return "Voice input for this language is not available in this browser. Type instead.";
    case "audio-capture":
      return "No microphone was found. Check your microphone, or type instead.";
    case "aborted":
      return null;
    default:
      return "Voice input stopped. Try again or type.";
  }
}

export interface RecognizerHandlers {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onNotice: (message: string) => void;
  onEnd?: () => void;
}

export interface Recognizer {
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export const LISTEN_MAX_MS = 120_000;
export const LISTEN_RESTART_DELAY_MS = 200;
const STOP_FALLBACK_MS = 2_500;

/**
 * State machine around SpeechRecognition that tolerates natural pauses.
 *
 * Chrome ends a recognition run when the speaker pauses. While the learner is
 * still holding, or in hands-free mode, a new run starts and its words join
 * the earlier ones. Only stop(), the time limit, or a fatal error finishes
 * the turn. Final text goes to onFinal; an empty turn goes to onNotice.
 */
export function createRecognizer(locale: string, handlers: RecognizerHandlers): Recognizer | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;

  let instance: SpeechRecognitionLike | null = null;
  let active = false;
  let finished = true;
  let stopping = false;
  let aborted = false;
  let fatalMessage: string | null = null;
  let committedText = "";
  let sessionFinal = "";
  let sessionInterim = "";
  let listenStartedAt = 0;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;
  let maxTimer: ReturnType<typeof setTimeout> | null = null;

  const clearTimers = () => {
    if (restartTimer) clearTimeout(restartTimer);
    if (stopTimer) clearTimeout(stopTimer);
    if (maxTimer) clearTimeout(maxTimer);
    restartTimer = null;
    stopTimer = null;
    maxTimer = null;
  };

  const currentText = () =>
    [committedText, sessionFinal, sessionInterim].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();

  const commitSession = () => {
    const piece = [sessionFinal, sessionInterim].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
    if (piece) committedText = [committedText, piece].filter(Boolean).join(" ");
    sessionFinal = "";
    sessionInterim = "";
  };

  const showProgress = () => {
    const shown = currentText();
    if (shown) handlers.onInterim(shown);
  };

  const detach = (rec: SpeechRecognitionLike) => {
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    rec.onstart = null;
  };

  const settle = () => {
    if (finished) return;
    finished = true;
    active = false;
    clearTimers();
    const rec = instance;
    instance = null;
    if (rec) detach(rec);
    if (aborted) {
      handlers.onEnd?.();
      return;
    }
    commitSession();
    const text = committedText.trim();
    if (text) {
      handlers.onFinal(text);
    } else if (!fatalMessage) {
      handlers.onNotice("I did not hear words. Try again, or type instead.");
    }
    handlers.onEnd?.();
  };

  const launch = () => {
    if (finished || !active || stopping || fatalMessage) return;
    let rec: SpeechRecognitionLike;
    try {
      rec = new Ctor();
    } catch {
      fatalMessage = "Voice input could not start. Try again or type.";
      handlers.onNotice(fatalMessage);
      settle();
      return;
    }

    instance = rec;
    sessionFinal = "";
    sessionInterim = "";
    rec.lang = locale;
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      if (instance !== rec || finished) return;
      let finals = "";
      let interim = "";
      const count = event.results?.length ?? 0;
      for (let index = 0; index < count; index += 1) {
        const result = event.results[index];
        const transcript = result?.[0]?.transcript ?? "";
        if (result?.isFinal) finals += `${transcript} `;
        else interim += `${transcript} `;
      }
      sessionFinal = finals.trim();
      sessionInterim = interim.trim();
      showProgress();
    };

    rec.onerror = (event) => {
      if (instance !== rec || finished) return;
      const code = event?.error ?? "";
      // Chrome reports a pause as no-speech or aborted; onend handles it.
      if (code === "aborted" || code === "no-speech") return;
      const message = recognitionErrorMessage(code);
      if (message) {
        fatalMessage = message;
        handlers.onNotice(message);
      }
    };

    rec.onend = () => {
      if (instance !== rec || finished) return;
      instance = null;
      detach(rec);
      if (aborted) {
        settle();
        return;
      }
      if (!stopping && !fatalMessage) {
        // The run ended on its own (pause, silence, or a browser limit).
        // Keep the words and start a fresh run until the learner stops.
        commitSession();
        showProgress();
        if (Date.now() - listenStartedAt >= LISTEN_MAX_MS) {
          stopping = true;
          settle();
          return;
        }
        scheduleRestart();
        return;
      }
      settle();
    };

    try {
      rec.start();
    } catch {
      if (instance === rec) instance = null;
      detach(rec);
      fatalMessage = "Voice input could not start. Try again or type.";
      handlers.onNotice(fatalMessage);
      settle();
    }
  };

  const scheduleRestart = () => {
    if (finished || !active || stopping || fatalMessage || restartTimer) return;
    restartTimer = setTimeout(() => {
      restartTimer = null;
      if (finished || !active || stopping || fatalMessage) return;
      launch();
    }, LISTEN_RESTART_DELAY_MS);
  };

  const start = () => {
    if (active) return;
    finished = false;
    active = true;
    stopping = false;
    aborted = false;
    fatalMessage = null;
    committedText = "";
    sessionFinal = "";
    sessionInterim = "";
    listenStartedAt = Date.now();
    launch();
    maxTimer = setTimeout(() => {
      if (active) stop();
    }, LISTEN_MAX_MS);
  };

  const stop = () => {
    if (!active || finished) return;
    stopping = true;
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    const rec = instance;
    if (!rec) {
      settle();
      return;
    }
    if (stopTimer) return;
    stopTimer = setTimeout(() => {
      if (finished) return;
      const pending = instance;
      instance = null;
      if (pending) {
        try {
          pending.abort();
        } catch {
          // ignore
        }
        detach(pending);
      }
      settle();
    }, STOP_FALLBACK_MS);
    try {
      rec.stop();
    } catch {
      if (instance === rec) instance = null;
      detach(rec);
      settle();
    }
  };

  const abort = () => {
    if (finished) return;
    aborted = true;
    stopping = true;
    clearTimers();
    const rec = instance;
    instance = null;
    if (rec) {
      try {
        rec.abort();
      } catch {
        // ignore
      }
      detach(rec);
    }
    settle();
  };

  return { start, stop, abort };
}


/** Read an audio response body as a data URL. Returns null when it has no usable audio. */

export async function readAudioDataUrl(response: Response): Promise<string | null> {
  if (!response.ok) return null;
  const contentType = response.headers?.get("content-type") ?? "";
  if (!contentType.includes("audio/")) return null;
  const blob = await response.blob();
  if (blob.size <= 500 || !blob.type.includes("audio")) return null;
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
