"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, Mic, Play, RotateCcw, Send, Square, Volume2, X } from "lucide-react";
import { CorrectionCard } from "@/components/CorrectionCard";
import { resolveLanguage, TEASE_LABELS, languageRefFromCode } from "@/lib/languages";
import { useLanguageContext } from "@/lib/language-context";
import { addCards, gradeCard, nextIntervalDays } from "@/lib/review";
import {
  createRecognizer,
  isRecognitionSupported,
  playWav,
  readAudioDataUrl,
  speakInBrowser,
  stopPlayback,
  unlockAudio,
  type Recognizer,
} from "@/lib/speech-client";
import {
  clearBrief,
  loadBrief,
  loadCards,
  loadReviewQueueIds,
  loadSettings,
  saveCards,
  sessionChatKey,
  sessionStore,
  storageAvailable,
} from "@/lib/storage";
import type { VoiceGender } from "@/lib/voices";
import type {
  Correction,
  HistoryItem,
  LanguageRef,
  MaterialBrief,
  NewCardInput,
  ReviewCard,
  SessionMode,
  TurnContext,
  TurnResponse,
} from "@/lib/types";

type Phase = "idle" | "requesting" | "listening" | "transcribing" | "thinking" | "opening" | "speaking" | "error";
type VoiceMode = "checking" | "browser" | "none";
type InputKind = "spoken" | "typed";
type VoiceTag = "native" | "unavailable" | null;

/** Strip Unicode emojis so TTS never reads "waving hand" or "smiling face" aloud. */
function stripEmojis(text: string): string {
  return text.replace(/\p{Extended_Pictographic}/gu, " ").replace(/\s+/g, " ").trim();
}

/** Map emoji / punctuation mood to Edge TTS prosody so the voice sounds expressive. */
function detectEmotion(text: string): { pitch: string; rate: string } {
  if (/[😊😄😃😁🎉👋🙌✨🔥💯🥳]/u.test(text) || /!{2,}/.test(text)) {
    return { pitch: "+6Hz", rate: "+6%" };
  }
  if (/[😌😊🙂]/u.test(text)) return { pitch: "+2Hz", rate: "+2%" };
  if (text.includes("?") || /[🤔🤷‍♂️🤷‍♀️😕]/u.test(text)) return { pitch: "+3Hz", rate: "+3%" };
  if (/[😐😑😔😞]/u.test(text)) return { pitch: "-2Hz", rate: "-3%" };
  return { pitch: "+0Hz", rate: "+0%" };
}

/** Clean text for speech: strip emojis and quotes so the voice never reads them aloud. */
function speakableText(text: string): string {
  return stripEmojis(text).replace(/["'’]/g, " ").replace(/\s+/g, " ").trim();
}

/** null means the request was replaced or the text had nothing to say. */
type SpeechOutcome = "server" | "browser" | "none" | null;

const NO_VOICE_NOTICE = "No voice is available on this device for this language. The text is still here.";

/**
 * Speak one tutor reply through /api/tts, validate the audio, play it with
 * playWav, and fall back to the device voice when the server fails or the
 * browser blocks playback. Shared by speakTutor and replayMessage.
 */
export async function playTutorSpeech(options: {
  text: string;
  language: LanguageRef;
  gender: VoiceGender | null | undefined;
  audioUrl?: string | null;
  onAudioUrl?: (dataUrl: string) => void;
  onEnd: () => void;
  isCancelled: () => boolean;
  signal?: AbortSignal;
}): Promise<SpeechOutcome> {
  const { text, language, gender, audioUrl, onAudioUrl, onEnd, isCancelled, signal } = options;
  const speakable = speakableText(text);
  let ended = false;
  let endWatchdog: ReturnType<typeof setTimeout> | null = null;
  const finish = () => {
    if (ended) return;
    ended = true;
    if (endWatchdog) {
      clearTimeout(endWatchdog);
      endWatchdog = null;
    }
    onEnd();
  };
  const armEndWatchdog = () => {
    if (ended) return;
    // Server audio that never fires ended/error must not leave the phase speaking.
    const fallbackMs = Math.max(15_000, Math.ceil(speakable.length / 6) * 1_000 + 10_000);
    endWatchdog = setTimeout(finish, fallbackMs);
    (endWatchdog as unknown as { unref?: () => void }).unref?.();
  };
  if (!speakable) {
    finish();
    return null;
  }
  if (isCancelled()) return null;

  const cachedAudio = audioUrl?.startsWith("data:audio/") ? audioUrl : null;

  if (cachedAudio) {
    // Replay the audio kept on the message; no /api/tts request is needed.
    const started = await playWav(cachedAudio, { rate: 1, onEnd: finish });
    if (isCancelled()) return null;
    if (started) {
      armEndWatchdog();
      return "server";
    }
  } else {
    // Detect emotion from emojis/punctuation in the original (pre-strip) text.
    const prosody = detectEmotion(text);
    const speed = prosody.rate === "+0%" ? 1.0 : 1.1;

    const requestSignal = signal
      ? AbortSignal.any([signal, AbortSignal.timeout(40_000)])
      : AbortSignal.timeout(40_000);
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: speakable.slice(0, 2000),
          language,
          gender,
          pitch: prosody.pitch,
          speed,
        }),
        signal: requestSignal,
      });
      if (isCancelled() || signal?.aborted) return null;
      const dataUrl = await readAudioDataUrl(response);
      if (isCancelled() || signal?.aborted) return null;
      if (dataUrl) {
        onAudioUrl?.(dataUrl);
        const started = await playWav(dataUrl, { rate: 1, onEnd: finish });
        if (isCancelled()) return null;
        if (started) {
          armEndWatchdog();
          return "server";
        }
      }
    } catch {
      // Server voice failed — fall back to browser voice below.
    }
    // A replaced or stopped playback must not fall back to the device voice.
    if (signal?.aborted) return null;
  }

  if (isCancelled()) return null;
  const outcome = await speakInBrowser(speakable, language.locale, { rate: 1, onEnd: finish, gender: gender ?? null });
  if (isCancelled()) return null;
  if (outcome !== "started") finish();
  return outcome === "started" ? "browser" : "none";
}

interface LearnerMessage {
  id: string;
  role: "user";
  text: string;
  inputKind: InputKind;
  pending?: boolean;
  failed?: boolean;
  errorText?: string;
}

interface TutorMessage {
  id: string;
  role: "assistant";
  text: string;
  english: string;
  corrections: Correction[];
  audioUrl: string | null;
  tts: TurnResponse["tts"];
  ttsFallback: TurnResponse["ttsFallback"];
  voiceTag: VoiceTag;
  showEnglish: boolean;
}

type Msg = LearnerMessage | TutorMessage;

type Boot =
  | {
      kind: "ready";
      mode: SessionMode;
      language: LanguageRef;
      level: TurnContext["level"];
      tease: TurnContext["tease"];
      brief: MaterialBrief | null;
      queue: ReviewCard[];
    }
  | { kind: "materials-empty" }
  | { kind: "review-empty" };

interface GradeOutcome {
  correct: boolean;
  intervalDays: number | null;
}

function languageRefForCard(card: ReviewCard): LanguageRef {
  return { code: card.languageCode ?? "other", name: card.languageName, locale: card.locale };
}

function nextId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `m-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function nowMs(): number {
  return Date.now();
}

/** Append before the request so pending, failed, and successful turns keep the learner's text. */
export function appendLearnerMessage(messages: Msg[], message: LearnerMessage): Msg[] {
  return [...messages, message];
}

export function LearnerMessageBubble({ message, busy, onRetry }: { message: LearnerMessage; busy: boolean; onRetry: () => void }) {
  return <div className="self-end max-w-[80%] rounded-xl border-2 border-white/10 bg-black/70 p-3 sm:p-4 text-white shadow-sm" aria-label="Your message">
    <p className="mini-label mb-1">You · {message.inputKind}</p>
    <p className="whitespace-pre-wrap text-white">{message.text}</p>
    {message.pending ? <p className="mt-1 text-xs text-white/60" role="status">Sending…</p> : null}
    {message.failed ? <div className="mt-2"><p className="text-sm text-white" role="alert">{message.errorText || "This message was not sent. Try again."}</p><button type="button" className="btn btn-secondary btn-sm mt-2" disabled={busy} onClick={onRetry}>Retry message</button></div> : null}
  </div>;
}

const SESSION_CHAT_LIMIT = 40;

function parseStoredMessages(raw: string | null): Msg[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    const source = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { messages?: unknown }).messages)
        ? (parsed as { messages: unknown[] }).messages
        : [];
    const restored: Msg[] = [];
    for (const item of source) {
      if (!item || typeof item !== "object") continue;
      const data = item as Record<string, unknown>;
      if (typeof data.id !== "string" || !data.id || typeof data.text !== "string") continue;
      if (data.role === "user") {
        const inputKind: InputKind = data.inputKind === "spoken" ? "spoken" : "typed";
        const message: LearnerMessage = { id: data.id, role: "user", text: data.text, inputKind };
        if (typeof data.errorText === "string") message.errorText = data.errorText;
        restored.push(message);
      } else if (data.role === "assistant") {
        const corrections: Correction[] = Array.isArray(data.corrections)
          ? data.corrections
              .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object")
              .map((entry) => ({
                said: typeof entry.said === "string" ? entry.said : "",
                fix: typeof entry.fix === "string" ? entry.fix : "",
                why: typeof entry.why === "string" ? entry.why : "",
              }))
              .filter((entry) => entry.said && entry.fix && entry.why)
          : [];
        const audioUrl = typeof data.audioUrl === "string" && data.audioUrl.startsWith("data:audio/") ? data.audioUrl : null;
        const voiceTag: VoiceTag = data.voiceTag === "native" || data.voiceTag === "unavailable" ? data.voiceTag : null;
        restored.push({
          id: data.id,
          role: "assistant",
          text: data.text,
          english: typeof data.english === "string" ? data.english : "",
          corrections,
          audioUrl,
          tts: data.tts === "magpie" || data.tts === "browser" ? data.tts : "none",
          ttsFallback: data.ttsFallback === "magpie_unavailable" ? "magpie_unavailable" : null,
          voiceTag,
          showEnglish: false,
        });
      }
    }
    return restored.slice(-SESSION_CHAT_LIMIT);
  } catch {
    return [];
  }
}

function loadSessionChat(key: string): Msg[] {
  const store = sessionStore();
  if (!store) return [];
  try {
    return parseStoredMessages(store.getItem(key));
  } catch {
    return [];
  }
}

function saveSessionChat(key: string, messages: Msg[]): void {
  const store = sessionStore();
  if (!store) return;
  const completed = messages.filter((item) => !(item.role === "user" && (item.pending || item.failed))).slice(-SESSION_CHAT_LIMIT);
  if (completed.length === 0) {
    try {
      store.removeItem(key);
    } catch {
      // ignore
    }
    return;
  }
  const write = (list: Msg[]) => store.setItem(key, JSON.stringify({ version: 1, messages: list }));
  try {
    write(completed);
  } catch {
    // If storage is tight, keep audio only for the newest replies.
    let audioBudget = 6;
    const slim = [...completed]
      .reverse()
      .map((item) => {
        if (item.role !== "assistant" || !item.audioUrl) return item;
        if (audioBudget > 0) {
          audioBudget -= 1;
          return item;
        }
        return { ...item, audioUrl: null };
      })
      .reverse();
    try {
      write(slim);
    } catch {
      try {
        write(completed.map((item) => (item.role === "assistant" && item.audioUrl ? { ...item, audioUrl: null } : item)));
      } catch {
        // Storage is full or blocked; keep the chat working without persistence.
      }
    }
  }
}

const TAP_MAX_MS = 350;

function quickPromptsFor(languageName: string): { label: string; text: string }[] {
  return [
    { label: "Quiz me", text: "Quiz me with one question at a time at my level." },
    { label: "Role-play", text: "Let's role-play. Pick a situation that fits my level and start." },
    { label: "Explain", text: "Explain one grammar point from my last message in simple English." },
    { label: "Translate", text: `Translate this into ${languageName}: ` },
    { label: "Check writing", text: `Check my ${languageName} writing and fix the mistakes: ` },
  ];
}

function isTurnResponse(value: unknown): value is TurnResponse {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  if (typeof data.reply !== "string" || !data.reply.trim()) return false;
  if (typeof data.replyEnglish !== "string") return false;
  if (!Array.isArray(data.corrections)) return false;
  for (const item of data.corrections) {
    if (!item || typeof item !== "object") return false;
    const correction = item as Record<string, unknown>;
    if (typeof correction.said !== "string" || typeof correction.fix !== "string" || typeof correction.why !== "string") {
      return false;
    }
  }
  if (!(data.retryTarget === null || typeof data.retryTarget === "string")) return false;
  if (!(data.tts === "magpie" || data.tts === "browser" || data.tts === "none")) return false;
  if (!(data.audio === null || typeof data.audio === "string")) return false;
  if (!(data.ttsFallback === null || data.ttsFallback === "magpie_unavailable")) return false;
  return true;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "The tutor is busy or did not answer properly.";
}

function buildBoot(initialMode: SessionMode): Boot {
  const settings = loadSettings();
  if (initialMode === "materials") {
    const brief = loadBrief();
    if (!brief) return { kind: "materials-empty" };
    return {
      kind: "ready",
      mode: "materials",
      language: resolveLanguage(settings),
      level: settings.level,
      tease: settings.tease,
      brief,
      queue: [],
    };
  }
  if (initialMode === "review") {
    const ids = loadReviewQueueIds();
    const all = loadCards();
    const byId = new Map(all.map((card) => [card.id, card]));
    const queue = ids
      .map((id) => byId.get(id))
      .filter((card): card is ReviewCard => Boolean(card))
      .slice(0, 8);
    if (queue.length === 0) return { kind: "review-empty" };
    return {
      kind: "ready",
      mode: "review",
      language: languageRefForCard(queue[0]),
      level: settings.level,
      tease: settings.tease,
      brief: null,
      queue,
    };
  }
  return {
    kind: "ready",
    mode: "free",
    language: resolveLanguage(settings),
    level: settings.level,
    tease: settings.tease,
    brief: null,
    queue: [],
  };
}

function SimpleTop() {
  return (
    <header className="border-b-2 border-white/10 bg-white/5 backdrop-blur-lg text-[var(--text-primary)]">
      <div className="mx-auto flex min-h-[4.25rem] max-w-4xl items-center px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 rounded-sm">
          <span className="logo-mark" aria-hidden="true">S</span>
          <span className="font-display text-lg uppercase tracking-tight text-[var(--text-primary)]">Say It Again</span>
        </Link>
      </div>
      <div className="h-1 bg-[var(--brand-primary)]" aria-hidden="true" />
    </header>
  );
}

export function SessionClient({ initialMode, initialPrompt }: { initialMode: SessionMode; initialPrompt?: string }) {
  const { languageCode } = useLanguageContext();
  // Remount the room when the language or mode target changes, so all state starts fresh.
  return <SessionRoom key={`${languageCode}:${initialMode}`} initialMode={initialMode} initialPrompt={initialPrompt} />;
}

function SessionRoom({ initialMode, initialPrompt }: { initialMode: SessionMode; initialPrompt?: string }) {
  const { voiceGender, languageCode } = useLanguageContext();
  const isArabic = languageCode === "ar";
  const chatStorageKey = sessionChatKey(languageCode, initialMode);
  const [boot, setBoot] = useState<Boot | null>(null);
  const [sessionMode, setSessionMode] = useState<SessionMode>(initialMode);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [interim, setInterim] = useState("");
  const [tapListening, setTapListening] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [retryHint, setRetryHint] = useState<string | null>(null);
  const [openingError, setOpeningError] = useState<string | null>(null);
  const [storageOff, setStorageOff] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>("checking");
  const [playingReplyId, setPlayingReplyId] = useState<string | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  const supportsVoice = voiceMode === "browser";
  const [cueCard, setCueCard] = useState<ReviewCard | null>(null);
  const [reviewIndex, setReviewIndex] = useState(1);
  const [reviewTotal, setReviewTotal] = useState(0);
  const [cueGraded, setCueGraded] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [gradeOutcome, setGradeOutcome] = useState<GradeOutcome | null>(null);
  const [reviewComplete, setReviewComplete] = useState(false);
  const [ended, setEnded] = useState(false);
  const [turnsCount, setTurnsCount] = useState(0);
  const [fixesCount, setFixesCount] = useState(0);
  const [cardsSavedCount, setCardsSavedCount] = useState(0);

  const bootBuiltRef = useRef(false);
  const openingStartedRef = useRef(false);
  const unmountedRef = useRef(false);
  const busyRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  const endedRef = useRef(false);
  const modeRef = useRef<SessionMode>(initialMode);
  const historyRef = useRef<HistoryItem[]>([]);
  const retryTargetRef = useRef<string | null>(null);
  const recognizerRef = useRef<Recognizer | null>(null);
  const playbackTokenRef = useRef(0);
  const ttsControllersRef = useRef<Map<number, AbortController>>(new Map());
  const queueRef = useRef<ReviewCard[]>([]);

  const currentIndexRef = useRef(0);
  const activeCardRef = useRef<ReviewCard | null>(null);
  const gradedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastPointerTypeRef = useRef<string | null>(null);
  const holdStartedRef = useRef(false);
  const pressStartedAtRef = useRef(0);
  const pressActiveRef = useRef(false);
  const micStartTokenRef = useRef(0);

  function updatePhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  function abortPendingTts() {
    const pending = ttsControllersRef.current;
    if (pending.size === 0) return;
    ttsControllersRef.current = new Map();
    for (const controller of pending.values()) controller.abort();
  }

  /** Replace the active playback token and cancel any in-flight /api/tts request. */
  function advancePlaybackToken(): number {
    abortPendingTts();
    playbackTokenRef.current += 1;
    return playbackTokenRef.current;
  }

  function ttsSignalFor(token: number): AbortSignal {
    const controller = new AbortController();
    ttsControllersRef.current.set(token, controller);
    return controller.signal;
  }

  function releaseTtsSignal(token: number) {
    ttsControllersRef.current.delete(token);
  }

  function appendHistory(item: HistoryItem) {
    historyRef.current = [...historyRef.current, item].slice(-12);
  }

  function changeMode(next: SessionMode) {
    modeRef.current = next;
    setSessionMode(next);
  }

  /* Cleanup only: stop microphone capture and audio when leaving the room. */
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      micStartTokenRef.current += 1;
      const recognizer = recognizerRef.current;
      recognizerRef.current = null;
      try {
        recognizer?.abort();
      } catch {
        // ignore
      }
      advancePlaybackToken();
      stopPlayback();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Detect whether browser speech recognition is available. */
  useEffect(() => {
    queueMicrotask(() => {
      setVoiceMode(isRecognitionSupported() ? "browser" : "none");
    });
  }, []);

  /* Boot: read settings, brief, and review queue once, after hydration. */
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || bootBuiltRef.current) return;
      bootBuiltRef.current = true;
      unmountedRef.current = false;
      const next = buildBoot(initialMode);
      setBoot(next);
      try {
        setIsTouch(window.matchMedia("(pointer: coarse)").matches);
      } catch {
        setIsTouch(false);
      }
      setStorageOff(!storageAvailable());
      if (next.kind === "ready") {
        modeRef.current = next.mode;
        setSessionMode(next.mode);
        queueRef.current = next.queue;
        currentIndexRef.current = 0;
        activeCardRef.current = next.queue[0] ?? null;
        setCueCard(next.queue[0] ?? null);
        setReviewTotal(next.queue.length);
        setReviewIndex(1);
        gradedRef.current = false;
        if (next.mode === "materials") clearBrief();
        const restored = loadSessionChat(chatStorageKey);
        if (restored.length > 0) {
          setMessages(restored);
          historyRef.current = restored
            .filter((item) => !(item.role === "user" && (item.pending || item.failed)))
            .slice(-12)
            .map((item) => ({ role: item.role === "assistant" ? "assistant" : "user", text: item.text }));
          openingStartedRef.current = true;
          updatePhase("idle");
        }
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode, chatStorageKey]);

  useEffect(() => {
    if (!boot || boot.kind !== "ready") return;
    saveSessionChat(chatStorageKey, messages);
  }, [boot, chatStorageKey, messages]);

  function abortListening() {
    micStartTokenRef.current += 1;
    setTapListening(false);
    const recognizer = recognizerRef.current;
    recognizerRef.current = null;
    try {
      recognizer?.abort();
    } catch {
      // ignore
    }
    setInterim("");
    const current = phaseRef.current;
    if (current === "requesting" || current === "listening" || current === "transcribing") updatePhase("idle");
  }

  function stopListening() {
    const recognizer = recognizerRef.current;
    try {
      recognizer?.stop();
    } catch {
      // ignore
    }
  }

  function stopAudioOnly() {
    advancePlaybackToken();
    stopPlayback();
    setPlayingReplyId(null);
  }

  function stopSpeaking() {
    advancePlaybackToken();
    stopPlayback();
    setPlayingReplyId(null);
    updatePhase("idle");
  }

  async function requestTurn(context: TurnContext, text?: string): Promise<TurnResponse> {
    let response: Response;
    try {
      response = await fetch("/api/tutor/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(text !== undefined ? { context, text, gender: voiceGender } : { context, gender: voiceGender }),
      });
    } catch (error) {
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        throw new Error("The tutor took too long to answer.");
      }
      throw new Error("Could not reach the tutor. Check your connection.");
    }

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      const apiError = (data as { error?: { message?: string } } | null)?.error;
      const message = typeof apiError?.message === "string" ? apiError.message.trim() : "";
      if (message) throw new Error(message);
      throw new Error("The tutor is busy or did not answer properly.");
    }
    if (!isTurnResponse(data)) {
      throw new Error("The tutor sent an answer that could not be read. Press Retry.");
    }
    return data;
  }

  function makeTutorMessage(result: TurnResponse, corrections: Correction[]): TutorMessage {
    return {
      id: nextId(),
      role: "assistant",
      text: result.reply.trim(),
      english: result.replyEnglish.trim(),
      corrections,
      audioUrl: null,
      tts: result.tts,
      ttsFallback: result.ttsFallback ?? null,
      voiceTag: "native",
      showEnglish: false,
    };
  }

  function cacheMessageAudio(messageId: string, dataUrl: string) {
    setMessages((previous) =>
      previous.map((item) =>
        item.role === "assistant" && item.id === messageId && item.audioUrl !== dataUrl
          ? { ...item, audioUrl: dataUrl }
          : item,
      ),
    );
  }

  function applySpeechOutcome(messageId: string, outcome: "server" | "browser" | "none", finish: () => void) {
    if (outcome === "none") {
      setMessages((previous) =>
        previous.map((item) => (item.id === messageId ? { ...item, voiceTag: "unavailable" } : item)),
      );
      setNotice(NO_VOICE_NOTICE);
      finish();
      return;
    }
    setMessages((previous) =>
      previous.map((item) => (item.id === messageId ? { ...item, voiceTag: "native" } : item)),
    );
  }

  function speakTutor(message: TutorMessage, language: LanguageRef) {
    const token = advancePlaybackToken();
    const signal = ttsSignalFor(token);
    setPlayingReplyId(null);
    updatePhase("speaking");

    const finish = () => {
      if (playbackTokenRef.current !== token) return;
      updatePhase("idle");
    };

    void (async () => {
      try {
        const outcome = await playTutorSpeech({
          text: message.text,
          language,
          gender: voiceGender,
          onAudioUrl: (dataUrl) => cacheMessageAudio(message.id, dataUrl),
          onEnd: finish,
          isCancelled: () => playbackTokenRef.current !== token,
          signal,
        });
        if (outcome === null || playbackTokenRef.current !== token) return;
        applySpeechOutcome(message.id, outcome, finish);
      } finally {
        releaseTtsSignal(token);
      }
    })();
  }

  async function startCue(autoSpeak = true) {
    const currentBoot = boot;
    if (!currentBoot || currentBoot.kind !== "ready") return;
    if (busyRef.current || endedRef.current) return;

    abortListening();
    stopAudioOnly();
    busyRef.current = true;
    setOpeningError(null);
    setNotice(null);
    updatePhase("opening");

    const isReviewCue = modeRef.current === "review" && activeCardRef.current !== null;
    const context: TurnContext = {
      language: currentBoot.language,
      level: currentBoot.level,
      tease: currentBoot.tease,
      mode: modeRef.current,
      history: historyRef.current.slice(-12),
      opening: true,
      ...(currentBoot.brief ? { brief: currentBoot.brief } : {}),
      ...(isReviewCue && activeCardRef.current ? { reviewTarget: activeCardRef.current.fix } : {}),
    };

    try {
      const result = await requestTurn(context);
      if (unmountedRef.current || endedRef.current) {
        busyRef.current = false;
        return;
      }
      busyRef.current = false;
      const tutorMessage = makeTutorMessage(result, []);
      setMessages((previous) => [...previous, tutorMessage]);
      appendHistory({ role: "assistant", text: tutorMessage.text });
      if (autoSpeak) speakTutor(tutorMessage, currentBoot.language);
      else updatePhase("idle");
    } catch (error) {
      busyRef.current = false;
      if (unmountedRef.current || endedRef.current) return;
      updatePhase("error");
      setOpeningError(errorMessage(error));
    }
  }

  function submitLearner(rawText: string, inputKind: InputKind, autoSpeak = true) {
    const text = rawText.trim();
    if (!text) {
      setNotice("I did not hear words. Try again, or type instead.");
      return;
    }
    if (busyRef.current || phaseRef.current === "opening" || phaseRef.current === "thinking") return;
    if (endedRef.current || reviewComplete) return;

    abortListening();
    stopAudioOnly();
    setNotice(null);
    setRetryHint(null);
    const id = nextId();
    setMessages((previous) => appendLearnerMessage(previous, { id, role: "user", text, inputKind, pending: true }));
    // eslint-disable-next-line react-hooks/immutability
    void attemptLearner(id, text, inputKind, autoSpeak);
  }

  /* Start the first opening when the room is ready. Guard stops StrictMode doubles. */
  useEffect(() => {
    if (!boot || boot.kind !== "ready") return;
    if (openingStartedRef.current) return;
    openingStartedRef.current = true;
    if (initialPrompt && modeRef.current === "free") {
      // Opening from the home page must not auto-play audio; wait for a click.
      void submitLearner(initialPrompt, "typed", false);
    } else {
      // Opening must not auto-play audio inside useEffect; wait for PLAY REPLY.
      void startCue(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot]);

  async function attemptLearner(messageId: string, text: string, inputKind: InputKind, autoSpeak = true) {
    const currentBoot = boot;
    if (!currentBoot || currentBoot.kind !== "ready") return;
    if (busyRef.current || endedRef.current) return;

    busyRef.current = true;
    setNotice(null);
    updatePhase("thinking");
    setMessages((previous) =>
      previous.map((item) =>
        item.id === messageId && item.role === "user"
          ? { ...item, pending: true, failed: false, errorText: undefined }
          : item,
      ),
    );

    const mode = modeRef.current;
    const card = activeCardRef.current;
    const gradeThisTurn = mode === "review" && card !== null && !gradedRef.current;
    const context: TurnContext = {
      language: currentBoot.language,
      level: currentBoot.level,
      tease: currentBoot.tease,
      mode,
      history: historyRef.current.slice(-12),
      ...(currentBoot.brief ? { brief: currentBoot.brief } : {}),
      ...(retryTargetRef.current ? { retryTarget: retryTargetRef.current } : {}),
      ...(gradeThisTurn && card ? { reviewTarget: card.fix } : {}),
    };

    try {
      const result = await requestTurn(context, text);
      if (unmountedRef.current || endedRef.current) {
        busyRef.current = false;
        return;
      }
      busyRef.current = false;

      const transcriptSource =
        typeof result.transcript === "string" && result.transcript.trim() ? result.transcript.trim() : text;
      const transcript = transcriptSource.slice(0, 1000);
      const corrections: Correction[] = result.corrections
        .slice(0, 3)
        .map((item) => ({ said: item.said.trim(), fix: item.fix.trim(), why: item.why.trim() }))
        .filter((item) => item.said && item.fix && item.why);

      const tutorMessage = makeTutorMessage(result, corrections);
      setMessages((previous) => {
        const updated = previous.map((item) =>
          item.id === messageId && item.role === "user"
            ? { ...item, text: transcript, inputKind, pending: false, failed: false, errorText: undefined }
            : item,
        );
        return [...updated, tutorMessage];
      });
      appendHistory({ role: "user", text: transcript });
      appendHistory({ role: "assistant", text: tutorMessage.text });
      retryTargetRef.current = null;
      setRetryHint(null);
      setTurnsCount((value) => value + 1);
      setFixesCount((value) => value + corrections.length);

      if (corrections.length > 0) {
        const inputs: NewCardInput[] = corrections.map((item) => ({
          languageCode: currentBoot.language.code === "other" ? null : currentBoot.language.code,
          languageName: currentBoot.language.name,
          locale: currentBoot.language.locale,
          said: item.said,
          fix: item.fix,
          why: item.why,
          source: mode === "materials" ? "materials" : "free",
          ...(mode === "materials" && currentBoot.brief ? { materialTitle: currentBoot.brief.topicTitle } : {}),
        }));
        const { cards: nextCards } = addCards(loadCards(), inputs, nowMs());
        if (saveCards(nextCards)) {
          setCardsSavedCount((value) => value + corrections.length);
        } else {
          setStorageOff(true);
        }
      }

      if (gradeThisTurn && card) {
        gradedRef.current = true;
        const correct = result.reviewCorrect === true;
        const graded = gradeCard(loadCards(), card.id, correct, nowMs());
        const gradedCard = graded.find((item) => item.id === card.id) ?? null;
        if (!saveCards(graded)) setStorageOff(true);
        setCueGraded(true);
        setShowAnswer(false);
        setGradeOutcome({
          correct,
          intervalDays: gradedCard?.intervalDays ?? (correct ? nextIntervalDays(card.intervalDays) : 1),
        });
        if (currentIndexRef.current >= queueRef.current.length - 1) {
          setReviewComplete(true);
        }
        // Record today's review activity so the streak calendar shows it.
        void fetch("/api/activity", { method: "POST" });
      }

      if (autoSpeak) speakTutor(tutorMessage, currentBoot.language);
    } catch (error) {
      busyRef.current = false;
      if (unmountedRef.current || endedRef.current) return;
      updatePhase("idle");
      const message = errorMessage(error);
      setMessages((previous) =>
        previous.map((item) =>
          item.id === messageId && item.role === "user"
            ? { ...item, pending: false, failed: true, errorText: message }
            : item,
        ),
      );
    }
  }

  function retryLearner(message: LearnerMessage) {
    if (busyRef.current || endedRef.current) return;
    if (phaseRef.current === "opening" || phaseRef.current === "thinking") return;
    abortListening();
    stopAudioOnly();
    setNotice(null);
    void attemptLearner(message.id, message.text, message.inputKind);
  }

  async function startListening(handsfree = false) {
    if (voiceMode === "none") {
      setNotice("Voice input is not available in this browser. Type instead.");
      return;
    }

    if (!supportsVoice || endedRef.current || reviewComplete) return;
    if (busyRef.current || phaseRef.current === "opening" || phaseRef.current === "thinking") return;
    if (
      phaseRef.current === "requesting" ||
      phaseRef.current === "listening" ||
      phaseRef.current === "transcribing"
    ) {
      return;
    }
    if (phaseRef.current === "speaking") {
      stopAudioOnly();
    }

    const currentBoot = boot;
    if (!currentBoot || currentBoot.kind !== "ready") return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setNotice("Voice input is not available in this browser. Type instead.");
      return;
    }

    setOpeningError(null);
    setNotice(null);
    setInterim("");
    unlockAudio();

    const token = ++micStartTokenRef.current;
    updatePhase("requesting");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (unmountedRef.current || token !== micStartTokenRef.current) return;
      updatePhase("idle");
      setTapListening(false);
      setNotice("Microphone permission was denied. Click the lock/media icon to allow access or type below.");
      return;
    }

    if (
      unmountedRef.current ||
      token !== micStartTokenRef.current ||
      endedRef.current ||
      (phaseRef.current as Phase) !== "requesting"
    ) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    stream.getTracks().forEach((track) => track.stop());
    const locale =
      currentBoot.language.locale ??
      (typeof navigator !== "undefined" && navigator.language ? navigator.language : "en-US");
    const recognizer = createRecognizer(locale, {
      onInterim: (text) => {
        if (unmountedRef.current) return;
        setInterim(text);
      },
      onFinal: (text) => {
        if (unmountedRef.current) return;
        setInterim("");
        recognizerRef.current = null;
        submitLearner(text, "spoken");
      },
      onNotice: (message) => {
        if (unmountedRef.current) return;
        setNotice(message);
      },
      onEnd: () => {
        if (recognizerRef.current === recognizer) recognizerRef.current = null;
        if (unmountedRef.current) return;
        setInterim("");
        setTapListening(false);
        if (phaseRef.current === "listening") updatePhase("idle");
      },
    });
    if (!recognizer) {
      updatePhase("idle");
      setNotice("Voice input needs Chrome, Edge or Safari. Type instead.");
      return;
    }
    recognizerRef.current = recognizer;
    updatePhase("listening");
    const releasedWhileWaiting = !handsfree && !pressActiveRef.current;
    setTapListening(handsfree || releasedWhileWaiting);
    recognizer.start();
  }

  function handleTalkPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    const kind = event.pointerType || "mouse";
    lastPointerTypeRef.current = kind;
    if (kind !== "mouse") return;
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is optional.
    }
    pressActiveRef.current = true;
    if (
      phaseRef.current !== "listening" &&
      phaseRef.current !== "requesting" &&
      phaseRef.current !== "transcribing"
    ) {
      pressStartedAtRef.current = nowMs();
      holdStartedRef.current = true;
      void startListening(false);
    } else {
      holdStartedRef.current = false;
    }
  }

  function handleTalkPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const kind = event.pointerType || "mouse";
    if (kind !== "mouse") return;
    pressActiveRef.current = false;
    if (phaseRef.current === "requesting") {
      holdStartedRef.current = false;
      return;
    }
    if (holdStartedRef.current) {
      holdStartedRef.current = false;
      if (nowMs() - pressStartedAtRef.current >= TAP_MAX_MS) {
        stopListening();
      } else {
        // A short tap keeps listening until the next tap.
        setTapListening(true);
      }
    } else {
      stopListening();
    }
  }

  function handleTalkPointerCancel(event: ReactPointerEvent<HTMLButtonElement>) {
    const kind = event.pointerType || "mouse";
    if (kind !== "mouse") return;
    pressActiveRef.current = false;
    if (phaseRef.current === "requesting") {
      holdStartedRef.current = false;
      return;
    }
    if (holdStartedRef.current) {
      holdStartedRef.current = false;
      stopListening();
    }
  }

  function handleTalkClick(event: ReactMouseEvent<HTMLButtonElement>) {
    const fromMouseHold = lastPointerTypeRef.current === "mouse" && event.detail > 0;
    lastPointerTypeRef.current = null;
    if (fromMouseHold) return;
    if (phaseRef.current === "requesting" || phaseRef.current === "transcribing") return;
    if (phaseRef.current === "listening") stopListening();
    else void startListening(true);
  }

  function handleSayAgain(fix: string) {
    if (busyRef.current || endedRef.current || reviewComplete) return;
    if (phaseRef.current === "opening" || phaseRef.current === "thinking") return;
    if (
      phaseRef.current === "listening" ||
      phaseRef.current === "requesting" ||
      phaseRef.current === "transcribing"
    ) {
      abortListening();
    } else if (phaseRef.current === "speaking") {
      stopAudioOnly();
      updatePhase("idle");
    }
    retryTargetRef.current = fix;
    setRetryHint(fix);
    setNotice(null);
    if (isTouch) {
      startListening(true);
    } else {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  function toggleEnglish(id: string) {
    setMessages((previous) =>
      previous.map((item) => (item.id === id && item.role === "assistant" ? { ...item, showEnglish: !item.showEnglish } : item)),
    );
  }

  async function replayMessage(message: TutorMessage) {
    if (busyRef.current || phaseRef.current === "opening" || phaseRef.current === "thinking" || endedRef.current) return;
    const currentBoot = boot;
    if (!currentBoot || currentBoot.kind !== "ready") return;

    if (
      phaseRef.current === "listening" ||
      phaseRef.current === "requesting" ||
      phaseRef.current === "transcribing"
    ) {
      abortListening();
    }

    unlockAudio();
    const token = advancePlaybackToken();
    const signal = ttsSignalFor(token);
    stopPlayback();
    updatePhase("speaking");
    setPlayingReplyId(message.id);
    const finish = () => {
      if (playbackTokenRef.current !== token) return;
      setPlayingReplyId(null);
      updatePhase("idle");
    };

    try {
      const outcome = await playTutorSpeech({
        text: message.text,
        language: currentBoot.language,
        gender: voiceGender,
        audioUrl: message.audioUrl,
        onAudioUrl: (dataUrl) => cacheMessageAudio(message.id, dataUrl),
        onEnd: finish,
        isCancelled: () => playbackTokenRef.current !== token,
        signal,
      });
      if (outcome === null || token !== playbackTokenRef.current) return;
      applySpeechOutcome(message.id, outcome, finish);
    } finally {
      releaseTtsSignal(token);
    }
  }

  function nextFix() {
    if (busyRef.current || endedRef.current) return;
    const nextIndex = currentIndexRef.current + 1;
    if (nextIndex >= queueRef.current.length) return;
    const nextCard = queueRef.current[nextIndex];
    currentIndexRef.current = nextIndex;
    activeCardRef.current = nextCard;
    setCueCard(nextCard);
    setReviewIndex(nextIndex + 1);
    gradedRef.current = false;
    setCueGraded(false);
    setShowAnswer(false);
    setGradeOutcome(null);
    setReviewComplete(false);
    setRetryHint(null);
    setNotice(null);
    void startCue();
  }

  function keepTalking() {
    changeMode("free");
    setReviewComplete(false);
    activeCardRef.current = null;
    setCueCard(null);
    gradedRef.current = true;
    retryTargetRef.current = null;
    setRetryHint(null);
    setNotice(null);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  function endSession() {
    if (endedRef.current) return;
    endedRef.current = true;
    busyRef.current = false;
    abortListening();
    advancePlaybackToken();
    stopPlayback();
    setPlayingReplyId(null);
    setEnded(true);
  }

  function applyQuickPrompt(text: string) {
    if (busyRef.current || endedRef.current || reviewComplete) return;
    if (phaseRef.current === "opening" || phaseRef.current === "thinking") return;
    if (
      phaseRef.current === "listening" ||
      phaseRef.current === "requesting" ||
      phaseRef.current === "transcribing"
    ) {
      abortListening();
    } else if (phaseRef.current === "speaking") stopSpeaking();
    setInput(text);
    window.setTimeout(() => {
      const field = inputRef.current;
      if (!field) return;
      field.focus();
      const end = text.length;
      try {
        field.setSelectionRange(end, end);
      } catch {
        // ignore
      }
    }, 0);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    unlockAudio();
    const text = input.trim();
    if (!text) return;
    if (busyRef.current || phaseRef.current === "opening" || phaseRef.current === "thinking") return;
    if (endedRef.current || reviewComplete) return;
    setInput("");
    submitLearner(text, "typed");
    inputRef.current?.focus();
  }

  /* ---------------- Render ---------------- */

  if (!boot) {
    return (
      <div className="grid min-h-dvh place-items-center px-4">
        <p className="flex items-center gap-2 text-sm font-medium text-white/60" role="status">
          <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
          Opening the tutor room…
        </p>
      </div>
    );
  }

  if (boot.kind === "materials-empty") {
    return (
      <>
        <SimpleTop />
        <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
          <div className="card p-6 sm:p-8">
            <p className="eyebrow">From my materials</p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight">No study topic is ready.</h1>
            <p className="mt-3 text-sm leading-relaxed text-white/60 sm:text-base">
              Pick a topic in the Library and choose <span className="font-semibold text-white">Practice this</span>. The topic
              is kept for one session only, so open a fresh one.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/library" className="btn btn-primary">Open Library</Link>
              <Link href="/" className="btn btn-secondary">Home</Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  if (boot.kind === "review-empty") {
    return (
      <>
        <SimpleTop />
        <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
          <div className="card p-6 sm:p-8">
            <p className="eyebrow">Review</p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight">No fixes in this review queue.</h1>
            <p className="mt-3 text-sm leading-relaxed text-white/60 sm:text-base">
              Open Review and choose <span className="font-semibold text-white">Practice due</span> or{" "}
              <span className="font-semibold text-white">Practice now</span> to start a review session.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/review" className="btn btn-primary">Open Review</Link>
              <Link href="/" className="btn btn-secondary">Home</Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  const language = boot.language;
  const isBusy = phase === "opening" || phase === "thinking";
  const showThinking = phase === "opening" || phase === "thinking";
  const modeLabel = sessionMode === "free" ? "Free talk" : sessionMode === "materials" ? "From my materials" : "Review";
  const statusText =
    phase === "opening"
      ? "Connecting…"
      : phase === "requesting"
        ? "Waiting for microphone permission…"
        : phase === "listening"
          ? "Listening…"
          : phase === "transcribing"
            ? "Transcribing..."
            : phase === "thinking"
              ? "Thinking…"
              : phase === "speaking"
                ? "Speaking…"
                : "";
  const talkDisabled =
    !supportsVoice || isBusy || phase === "speaking" || phase === "requesting" || phase === "transcribing";
  const sendDisabled = isBusy || input.trim().length === 0;
  const handsfree = isTouch || tapListening;
  const talkLabel =
    phase === "requesting"
      ? "Allow mic…"
      : phase === "transcribing"
        ? "Transcribing..."
        : phase === "listening"
          ? handsfree
            ? "Tap to stop"
            : "Release to send"
          : isTouch
            ? "Tap to talk"
            : "Hold or tap";
  const talkAriaLabel =
    phase === "requesting"
      ? "Waiting for microphone permission"
      : phase === "transcribing"
        ? "Transcribing your voice"
        : phase === "listening"
          ? handsfree
            ? "Listening. Tap to stop"
            : "Listening. Release to send"
          : isTouch
            ? "Tap to talk"
            : "Hold to talk, or tap once to talk hands-free";

  return (
    <div className="flex min-h-dvh flex-col" dir={isArabic ? "rtl" : undefined}>
      <header className="sticky top-0 z-30 border-b-2 border-white/10 bg-white/5 backdrop-blur-lg text-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link href="/" className="rounded-sm font-display text-lg uppercase tracking-tight text-white">
                Say It Again
              </Link>
              <span className="tag bg-[var(--brand-primary)] text-[var(--brand-primary-text)]">{modeLabel}</span>
              <span className="tag">
                {language.name} · {boot.level} · {TEASE_LABELS[boot.tease].name}
              </span>
            </div>
            {boot.mode === "materials" && boot.brief ? (
              <p className="mt-1 truncate text-xs text-white/70" title={boot.brief.topicTitle}>
                Topic: {boot.brief.topicTitle}
              </p>
            ) : null}
            {sessionMode === "review" && !reviewComplete && !ended ? (
              <p className="mt-1 text-xs text-white/70">
                Fix {reviewIndex} of {reviewTotal}
              </p>
            ) : null}
          </div>
          {!ended ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={endSession}>
              End session
            </button>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-8 pt-6 sm:px-6">
        {storageOff ? (
          <p
            className="mb-5 rounded-xl border-[1.5px] border-[#DC2626]/60 bg-[#DC2626]/10 px-3.5 py-2.5 text-xs font-medium text-white"
            role="status"
          >
            Saving is off in this browser. Fixes will not be kept after you close this tab.
          </p>
        ) : null}

        {ended ? (
          <div className="card mx-auto max-w-xl p-6 text-center sm:p-8">
            <p className="eyebrow">Session ended</p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">
              Good work — you said it again.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-white/60 sm:text-base">
              Every fix from this chat is saved for review. Come back tomorrow and try them again.
            </p>
            <dl className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-xl border-[1.5px] border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-3">
                <dt className="text-xs font-semibold text-white/60">Turns</dt>
                <dd className="mt-1 font-display text-3xl font-bold">{turnsCount}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-3">
                <dt className="text-xs font-semibold text-white/60">Fixes</dt>
                <dd className="mt-1 font-display text-3xl font-bold">{fixesCount}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-3">
                <dt className="text-xs font-semibold text-white/60">Cards saved</dt>
                <dd className="mt-1 font-display text-3xl font-bold">{cardsSavedCount}</dd>
              </div>
            </dl>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Link href="/" className="btn btn-primary">Home</Link>
              <Link href="/library" className="btn btn-secondary">Library</Link>
              <Link href="/review" className="btn btn-mint">Review</Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {sessionMode === "review" && cueCard ? (
              <section className="card p-4 sm:p-5" aria-label="Review card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="eyebrow">
                    Review fix {reviewIndex} of {reviewTotal}
                  </p>
                  <p className="text-xs font-medium text-white/60">
                    {cueGraded
                      ? gradeOutcome?.correct
                        ? "Marked correct"
                        : "Not quite"
                      : "Target hidden until you try"}
                  </p>
                </div>
                <div className="mt-2">
                  {!cueGraded ? (
                    <p className="text-sm leading-relaxed text-white/60">
                      Listen to the cue, then answer in {language.name}. The fix stays hidden until you have tried.
                    </p>
                  ) : showAnswer ? (
                    <div>
                      <p className="mini-label">Your fix</p>
                      <p className="mt-1 break-words font-display text-lg font-semibold leading-snug">
                        <span className="mark">{cueCard.fix}</span>
                      </p>
                      <p className="said mt-1 break-words text-sm">You said: {cueCard.said}</p>
                      {gradeOutcome ? (
                        <p className="mt-2 text-xs text-white/60">
                          {gradeOutcome.correct
                            ? `Correct. This fix comes back in ${gradeOutcome.intervalDays ?? 1} day${(gradeOutcome.intervalDays ?? 1) === 1 ? "" : "s"}`
                            : "Not quite. This fix comes back tomorrow."}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}
            {sessionMode === "materials" && boot.brief ? (
              <p className="mt-1 text-sm text-white/70">
                {boot.brief.topicTitle}
              </p>
            ) : null}
            {sessionMode === "free" ? (
              <p className="mt-1 text-sm text-white/70">
                {boot.tease}
              </p>
            ) : null}

            {/* Tutor area */}
            {sessionMode !== "review" || (sessionMode === "review" && !cueGraded) ? (
              <div className="border-t border-white/10 bg-[var(--bg-panel)] py-4">
                <div className="flex flex-col gap-4">
                  {/* Messages */}
                  <div className="flex-1 flex flex-col gap-2 overflow-y-auto" aria-live="polite" aria-label="Chat messages">
                    {messages.map((msg) => {
                      if (msg.role === "user") {
                        return <LearnerMessageBubble key={msg.id} message={msg} busy={isBusy} onRetry={() => retryLearner(msg)} />;
                      }
                      return (
                        <div
                          key={msg.id}
                          className="self-start max-w-[80%] rounded-xl border-b-2 border-white/10 bg-white/5 backdrop-blur-lg p-3 sm:p-4 text-white shadow-sm"
                        >
                          <p className="text-white">{msg.text}</p>
                          {msg.voiceTag && (
                            <p className="text-xs text-white/60 mt-1">
                              {msg.voiceTag === "native" ? "Voice native" : msg.voiceTag === "unavailable" ? "Voice unavailable" : ""}
                            </p>
                          )}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm mt-2"
                            onClick={() => void replayMessage(msg)}
                            disabled={isBusy || phase === "listening" || playingReplyId === msg.id}
                            aria-label={playingReplyId === msg.id ? "Playing this reply" : "Play this reply"}
                            aria-pressed={playingReplyId === msg.id}
                          >
                            {playingReplyId === msg.id ? "▷ PLAYING…" : "▷ PLAY REPLY"}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {phase === "speaking" ? (
                    <div className="flex items-center justify-between gap-2 px-3">
                      <span className="text-xs font-semibold text-white/60" role="status">
                        Speaking…
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={stopSpeaking}
                        aria-label="Stop audio"
                      >
                        <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        Stop audio
                      </button>
                    </div>
                  ) : null}

                  {/* Input area */}
                  <form
                    onSubmit={handleSubmit}
                    className="flex gap-2 p-3 bg-white/5 rounded-b-xl"
                    aria-label="Message input"
                  >
                    {supportsVoice ? (
                      <div className="flex shrink-0 flex-col items-center gap-1">
                        <button
                          type="button"
                          className={`grid h-12 w-12 place-items-center rounded-full border-2 border-white/10 disabled:opacity-50 ${
                            phase === "listening"
                              ? "bg-[#DC2626] text-white"
                              : "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                          }`}
                          aria-label={talkAriaLabel}
                          aria-pressed={phase === "listening"}
                          disabled={talkDisabled}
                          onPointerDown={handleTalkPointerDown}
                          onPointerUp={handleTalkPointerUp}
                          onPointerCancel={handleTalkPointerCancel}
                          onClick={handleTalkClick}
                        >
                          {isBusy || phase === "requesting" || phase === "transcribing" ? (
                            <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Mic className="h-5 w-5" aria-hidden="true" />
                          )}
                        </button>
                        <span className="text-[0.65rem] font-semibold text-white/60" aria-hidden="true">
                          {talkLabel}
                        </span>
                      </div>
                    ) : null}
                    <input
                      ref={inputRef}
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      disabled={isBusy}
                      placeholder="Type your answer…"
                      className="flex-1 rounded border surface-text p-2 focus-outline"
                      aria-label="Type your answer"
                    />
                    <button
                      type="submit"
                      disabled={sendDisabled}
                      className="btn btn-primary"
                      aria-label="Send message"
                    >
                      Send
                    </button>
                  </form>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}