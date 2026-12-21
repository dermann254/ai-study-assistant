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
  fetchSpeech,
  isRecognitionSupported,
  playWav,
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
  storageAvailable,
} from "@/lib/storage";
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
type VoiceMode = "checking" | "server" | "browser" | "none";
type InputKind = "spoken" | "typed";
type VoiceTag = "device" | "unavailable" | null;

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
  audio: string | null;
  tts: TurnResponse["tts"];
  ttsFallback: TurnResponse["ttsFallback"];
  voiceTag: VoiceTag;
  audioBlocked: boolean;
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

const TAP_MAX_MS = 350;
const RECORDING_MAX_MS = 120_000;
const MIC_DENIED_MESSAGE =
  "Microphone permission was denied. Click the lock/media icon to allow access or type below.";
const RECORDER_MIME_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];

function pickRecorderMimeType(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return "";
  return RECORDER_MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function micErrorMessage(error: unknown): string {
  const name = (error as { name?: string } | null)?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
    return MIC_DENIED_MESSAGE;
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was found. Check your microphone, or type instead.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Your microphone is busy in another app. Close it and try again, or type instead.";
  }
  return "Could not start the microphone. Try again or type instead.";
}

function encodeMonoWav(samples: Float32Array, sampleRate: number): Blob {
  const targetRate = 16_000;
  const outLength = Math.max(1, Math.round((samples.length * targetRate) / sampleRate));
  const pcm = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(pcm);
  const writeString = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + outLength * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, outLength * 2, true);
  for (let index = 0; index < outLength; index += 1) {
    const position = (index * sampleRate) / targetRate;
    const low = Math.min(samples.length - 1, Math.floor(position));
    const high = Math.min(samples.length - 1, low + 1);
    const fraction = position - low;
    const sample = (samples[low] ?? 0) * (1 - fraction) + (samples[high] ?? 0) * fraction;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + index * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return new Blob([pcm], { type: "audio/wav" });
}

async function recordingToWav(blob: Blob): Promise<Blob> {
  if (blob.type.includes("wav")) return blob;
  const scope = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtor = scope.AudioContext ?? scope.webkitAudioContext;
  if (!AudioCtor) throw new Error("Audio conversion is not supported in this browser.");
  const context = new AudioCtor();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const mono = new Float32Array(decoded.length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
      const data = decoded.getChannelData(channel);
      for (let index = 0; index < mono.length; index += 1) {
        mono[index] = (mono[index] ?? 0) + (data[index] ?? 0) / decoded.numberOfChannels;
      }
    }
    return encodeMonoWav(mono, decoded.sampleRate);
  } finally {
    try {
      await context.close();
    } catch {
      // ignore
    }
  }
}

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
      language: languageRefFromCode(brief.languageCode ?? "de"),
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
    <header className="border-b-2 border-ink bg-ink text-surface">
      <div className="mx-auto flex min-h-[4.25rem] max-w-4xl items-center px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 rounded-sm">
          <span className="logo-mark" aria-hidden="true">
            S
          </span>
          <span className="font-display text-lg uppercase tracking-tight text-surface">Say It Again</span>
        </Link>
      </div>
      <div className="h-1 bg-[var(--brand-primary)]" aria-hidden="true" />
    </header>
  );
}

export function SessionClient({ initialMode }: { initialMode: SessionMode }) {
  const { voiceGender } = useLanguageContext();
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
  const [isTouch, setIsTouch] = useState(false);
  const supportsVoice = voiceMode === "server" || voiceMode === "browser";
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
  const streamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingAbortedRef = useRef(false);
  const recordingStopRequestedRef = useRef(false);
  const recordingMaxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sttAbortRef = useRef<AbortController | null>(null);

  function stopMicStream() {
    if (recordingMaxTimerRef.current) {
      clearTimeout(recordingMaxTimerRef.current);
      recordingMaxTimerRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    stream?.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore
      }
    });
  }

  function updatePhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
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
      sttAbortRef.current?.abort();
      sttAbortRef.current = null;
      recordingAbortedRef.current = true;
      const recorder = mediaRecorderRef.current;
      mediaRecorderRef.current = null;
      if (recorder && recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      stopMicStream();
      playbackTokenRef.current += 1;
      stopPlayback();
    };
  }, []);

  /* Detect whether server transcription is available before choosing the mic path. */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let configured = false;
      try {
        const response = await fetch("/api/stt", { method: "GET", cache: "no-store" });
        if (response.ok) {
          const data = (await response.json()) as { configured?: unknown };
          configured = data.configured === true;
        }
      } catch {
        // Fall through to the browser recognizer if it exists.
      }
      if (cancelled) return;
      if (configured) setVoiceMode("server");
      else if (isRecognitionSupported()) setVoiceMode("browser");
      else setVoiceMode("none");
    })();
    return () => {
      cancelled = true;
    };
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
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialMode]);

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
    if (sttAbortRef.current) {
      try {
        sttAbortRef.current.abort();
      } catch {
        // ignore
      }
      sttAbortRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recordingAbortedRef.current = true;
      mediaRecorderRef.current = null;
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    stopMicStream();
    setInterim("");
    const current = phaseRef.current;
    if (current === "requesting" || current === "listening" || current === "transcribing") updatePhase("idle");
  }

  function stopListening() {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      if (phaseRef.current === "requesting") return;
      recordingStopRequestedRef.current = true;
      setInterim("");
      updatePhase("transcribing");
      try {
        recorder.stop();
      } catch {
        stopMicStream();
        mediaRecorderRef.current = null;
        recordingStopRequestedRef.current = false;
        updatePhase("idle");
        setNotice("Could not stop the recording. Try again or type.");
      }
      return;
    }
    const recognizer = recognizerRef.current;
    try {
      recognizer?.stop();
    } catch {
      // ignore
    }
  }

  function stopAudioOnly() {
    playbackTokenRef.current += 1;
    stopPlayback();
  }

  function stopSpeaking() {
    playbackTokenRef.current += 1;
    stopPlayback();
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
      audio: result.audio ?? null,
      tts: result.tts,
      ttsFallback: result.ttsFallback ?? null,
      voiceTag: null,
      audioBlocked: false,
      showEnglish: false,
    };
  }

  function speakTutor(message: TutorMessage, result: TurnResponse, language: LanguageRef) {
    const token = ++playbackTokenRef.current;
    updatePhase("speaking");

    const finish = () => {
      if (playbackTokenRef.current !== token) return;
      updatePhase("idle");
    };

    if (result.audio) {
      void playWav(result.audio, { rate: 1, onEnd: finish }).then((started) => {
        if (playbackTokenRef.current !== token) return;
        if (!started) {
          setMessages((previous) =>
            previous.map((item) => (item.id === message.id ? { ...item, audioBlocked: true } : item)),
          );
          finish();
        }
      });
      return;
    }

    void speakInBrowser(result.reply, language.locale, { rate: 1, onEnd: finish, gender: voiceGender }).then((outcome) => {
      if (playbackTokenRef.current !== token) return;
      if (outcome === "started") {
        setMessages((previous) =>
          previous.map((item) =>
            item.id === message.id ? { ...item, voiceTag: "device", ttsFallback: result.ttsFallback ?? null } : item,
          ),
        );
      } else {
        setMessages((previous) =>
          previous.map((item) => (item.id === message.id ? { ...item, voiceTag: "unavailable" } : item)),
        );
        setNotice("No voice is available on this device for this language. The text is still here.");
        finish();
      }
    });
  }

  async function startCue() {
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
      speakTutor(tutorMessage, result, currentBoot.language);
    } catch (error) {
      busyRef.current = false;
      if (unmountedRef.current || endedRef.current) return;
      updatePhase("error");
      setOpeningError(errorMessage(error));
    }
  }

  /* Start the first opening when the room is ready. Guard stops StrictMode doubles. */
  useEffect(() => {
    if (!boot || boot.kind !== "ready") return;
    if (openingStartedRef.current) return;
    openingStartedRef.current = true;
    void startCue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot]);

  async function attemptLearner(messageId: string, text: string, inputKind: InputKind) {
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

      speakTutor(tutorMessage, result, currentBoot.language);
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

  function submitLearner(rawText: string, inputKind: InputKind) {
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
    setMessages((previous) => [
      ...previous,
      { id, role: "user", text, inputKind, pending: true },
    ]);
    void attemptLearner(id, text, inputKind);
  }

  function retryLearner(message: LearnerMessage) {
    if (busyRef.current || endedRef.current) return;
    if (phaseRef.current === "opening" || phaseRef.current === "thinking") return;
    abortListening();
    stopAudioOnly();
    setNotice(null);
    void attemptLearner(message.id, message.text, message.inputKind);
  }

  async function transcribeRecording(blob: Blob, language: LanguageRef) {
    if (unmountedRef.current || endedRef.current) return;
    try {
      let upload = blob;
      try {
        upload = await recordingToWav(blob);
      } catch (error) {
        console.warn("[stt] Could not convert recording to WAV:", error);
        if (!blob.type.includes("wav")) {
          throw new Error("Could not prepare the recording. Try again or type.");
        }
      }
      if (unmountedRef.current || endedRef.current) return;

      const controller = new AbortController();
      sttAbortRef.current = controller;
      const form = new FormData();
      const isWav = upload.type.includes("wav");
      form.append("audio", upload, isWav ? "recording.wav" : "recording.webm");
      const languageCode = /^[a-z]{2,3}$/i.test(language.code)
        ? language.code
        : language.locale || "en";
      form.append("language", languageCode);

      let response: Response;
      try {
        response = await fetch("/api/stt", { method: "POST", body: form, signal: controller.signal });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        throw new Error("Could not reach transcription. Check your connection and try again, or type.");
      } finally {
        if (sttAbortRef.current === controller) sttAbortRef.current = null;
      }
      if (unmountedRef.current || endedRef.current) return;

      if (!response.ok) {
        let detail = "";
        try {
          const data = (await response.json()) as { error?: unknown };
          if (typeof data.error === "string") detail = data.error;
        } catch {
          // Use the default message below.
        }
        throw new Error(detail || "Could not transcribe your voice. Try again or type.");
      }

      const data = (await response.json()) as { text?: unknown };
      const text = typeof data.text === "string" ? data.text.trim() : "";
      if (unmountedRef.current || endedRef.current) return;
      if (!text) {
        updatePhase("idle");
        setTapListening(false);
        setNotice("I did not hear words. Try again, or type instead.");
        return;
      }

      setInterim("");
      setTapListening(false);
      if (phaseRef.current === "transcribing") updatePhase("idle");
      submitLearner(text, "spoken");
    } catch (error) {
      if (unmountedRef.current || endedRef.current) return;
      if (phaseRef.current === "transcribing" || phaseRef.current === "requesting") updatePhase("idle");
      setTapListening(false);
      setInterim("");
      setNotice(error instanceof Error ? error.message : "Could not transcribe your voice. Try again or type.");
    }
  }

  async function startListening(handsfree = false) {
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
      setNotice(micErrorMessage(error));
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

    if (voiceMode === "browser") {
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
      return;
    }

    if (typeof MediaRecorder === "undefined") {
      stream.getTracks().forEach((track) => track.stop());
      updatePhase("idle");
      setNotice("Voice recording is not available in this browser. Type instead.");
      return;
    }

    const mimeType = pickRecorderMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      updatePhase("idle");
      setNotice("Could not start the microphone. Try again or type instead.");
      return;
    }

    recordingChunksRef.current = [];
    recordingAbortedRef.current = false;
    recordingStopRequestedRef.current = false;
    streamRef.current = stream;
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) recordingChunksRef.current.push(event.data);
    };
    recorder.onerror = () => {
      if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
      stopMicStream();
      recordingChunksRef.current = [];
      if (unmountedRef.current) return;
      setTapListening(false);
      setInterim("");
      if (phaseRef.current === "listening" || phaseRef.current === "transcribing") updatePhase("idle");
      setNotice("The microphone stopped unexpectedly. Try again or type.");
    };
    recorder.onstop = () => {
      if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
      stopMicStream();
      const chunks = recordingChunksRef.current;
      recordingChunksRef.current = [];
      const wasAborted = recordingAbortedRef.current;
      const wasStopRequested = recordingStopRequestedRef.current;
      recordingStopRequestedRef.current = false;
      if (unmountedRef.current) return;
      setTapListening(false);
      setInterim("");
      if (wasAborted || !wasStopRequested) {
        if (phaseRef.current === "listening" || phaseRef.current === "transcribing") updatePhase("idle");
        return;
      }
      const type = recorder.mimeType || mimeType || "audio/webm";
      const blob = new Blob(chunks, { type });
      if (!blob.size) {
        updatePhase("idle");
        setNotice("I did not hear words. Try again, or type instead.");
        return;
      }
      void transcribeRecording(blob, currentBoot.language);
    };

    updatePhase("listening");
    const releasedWhileWaiting = !handsfree && !pressActiveRef.current;
    setTapListening(handsfree || releasedWhileWaiting);
    try {
      recorder.start(250);
    } catch {
      mediaRecorderRef.current = null;
      stopMicStream();
      updatePhase("idle");
      setTapListening(false);
      setNotice("Could not start the microphone. Try again or type instead.");
      return;
    }
    recordingMaxTimerRef.current = setTimeout(() => {
      if (mediaRecorderRef.current === recorder && phaseRef.current === "listening") stopListening();
    }, RECORDING_MAX_MS);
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
    const token = ++playbackTokenRef.current;
    stopPlayback();
    updatePhase("speaking");
    const finish = () => {
      if (playbackTokenRef.current !== token) return;
      updatePhase("idle");
    };

    let audio = message.audio;
    if (!audio) {
      try {
        const speech = await fetchSpeech(message.text.slice(0, 600), currentBoot.language, voiceGender);
        if (token !== playbackTokenRef.current) return;
        if (speech.tts === "magpie" && speech.audio) {
          audio = speech.audio;
          setMessages((previous) =>
            previous.map((item) =>
              item.id === message.id ? { ...item, audio, tts: "magpie", audioBlocked: false } : item,
            ),
          );
        }
      } catch {
        // Fall through to the device voice below.
      }
    }
    if (token !== playbackTokenRef.current) return;

    if (audio) {
      const started = await playWav(audio, { rate: 1, onEnd: finish });
      if (token !== playbackTokenRef.current) return;
      if (!started) {
        setMessages((previous) =>
          previous.map((item) => (item.id === message.id ? { ...item, audioBlocked: true } : item)),
        );
        finish();
      } else {
        setMessages((previous) =>
          previous.map((item) => (item.id === message.id ? { ...item, audioBlocked: false } : item)),
        );
      }
      return;
    }

    const outcome = await speakInBrowser(message.text, currentBoot.language.locale, { rate: 1, onEnd: finish, gender: voiceGender });
    if (token !== playbackTokenRef.current) return;
    if (outcome === "started") {
      setMessages((previous) =>
        previous.map((item) => (item.id === message.id ? { ...item, voiceTag: "device" } : item)),
      );
    } else {
      setMessages((previous) =>
        previous.map((item) => (item.id === message.id ? { ...item, voiceTag: "unavailable" } : item)),
      );
      setNotice("No voice is available on this device for this language. The text is still here.");
      finish();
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
    retryTargetRef.current = null;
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
    playbackTokenRef.current += 1;
    stopPlayback();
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
        <p className="flex items-center gap-2 text-sm font-medium text-ink-soft" role="status">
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
            <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-base">
              Pick a topic in the Library and choose <span className="font-semibold text-ink">Practice this</span>. The topic
              is kept for one session only, so open a fresh one.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/library" className="btn btn-primary">
                Open Library
              </Link>
              <Link href="/" className="btn btn-secondary">
                Home
              </Link>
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
            <p className="mt-3 text-sm leading-relaxed text-ink-soft sm:text-base">
              Open Review and choose <span className="font-semibold text-ink">Practice due</span> or{" "}
              <span className="font-semibold text-ink">Practice now</span> to start a review session.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/review" className="btn btn-primary">
                Open Review
              </Link>
              <Link href="/" className="btn btn-secondary">
                Home
              </Link>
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
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b-2 border-ink bg-ink text-surface">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link href="/" className="rounded-sm font-display text-lg uppercase tracking-tight text-surface">
                Say It Again
              </Link>
              <span className="tag bg-[var(--brand-primary)] text-[var(--brand-primary-text)]">{modeLabel}</span>
              <span className="tag">
                {language.name} · {boot.level} · {TEASE_LABELS[boot.tease].name}
              </span>
            </div>
            {boot.mode === "materials" && boot.brief ? (
              <p className="mt-1 truncate text-xs text-surface/70" title={boot.brief.topicTitle}>
                Topic: {boot.brief.topicTitle}
              </p>
            ) : null}
            {sessionMode === "review" && !reviewComplete && !ended ? (
              <p className="mt-1 text-xs text-surface/70">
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
            className="mb-5 rounded-xl border-[1.5px] border-coral/60 bg-coral/10 px-3.5 py-2.5 text-xs font-medium text-coral-deep"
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
            <p className="mt-2.5 text-sm leading-relaxed text-ink-soft sm:text-base">
              Every fix from this chat is saved for review. Come back tomorrow and try them again.
            </p>
            <dl className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-xl border-[1.5px] border-ink bg-canvas p-3">
                <dt className="text-xs font-semibold text-ink-soft">Turns</dt>
                <dd className="mt-1 font-display text-3xl font-bold">{turnsCount}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-ink bg-canvas p-3">
                <dt className="text-xs font-semibold text-ink-soft">Fixes</dt>
                <dd className="mt-1 font-display text-3xl font-bold">{fixesCount}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-ink bg-canvas p-3">
                <dt className="text-xs font-semibold text-ink-soft">Cards saved</dt>
                <dd className="mt-1 font-display text-3xl font-bold">{cardsSavedCount}</dd>
              </div>
            </dl>
            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <Link href="/" className="btn btn-primary">
                Home
              </Link>
              <Link href="/library" className="btn btn-secondary">
                Library
              </Link>
              <Link href="/review" className="btn btn-mint">
                Review
              </Link>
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
                  <p className="text-xs font-medium text-ink-soft">
                    {cueGraded
                      ? gradeOutcome?.correct
                        ? "Marked correct"
                        : "Not quite"
                      : "Target hidden until you try"}
                  </p>
                </div>
                <div className="mt-2">
                  {!cueGraded ? (
                    <p className="text-sm leading-relaxed text-ink-soft">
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
                        <p className="mt-2 text-xs text-ink-soft">
                          {gradeOutcome.correct
                            ? `Correct. This fix comes back in ${gradeOutcome.intervalDays ?? 1} day${(gradeOutcome.intervalDays ?? 1) === 1 ? "" : "s"}.`
                            : "Not quite. This fix comes back tomorrow."}
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAnswer(true)}>
                        Show answer
                      </button>
                      <p className="text-xs text-ink-soft">See the sentence you were aiming for.</p>
                    </div>
                  )}
                </div>
                {cueGraded && reviewIndex < reviewTotal ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-ink/20 pt-3">
                    <button type="button" className="btn btn-primary btn-sm" onClick={nextFix} disabled={isBusy}>
                      Next fix
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="text-xs text-ink-soft">Hear the next cue when you are ready.</span>
                  </div>
                ) : null}
              </section>
            ) : null}

            {openingError ? (
              <div className="card p-5 sm:p-6" role="alert">
                <p className="eyebrow">Could not start</p>
                <h2 className="mt-2 font-display text-2xl font-semibold">The tutor did not answer.</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{openingError}</p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void startCue()}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Retry
                  </button>
                  <Link href="/" className="btn btn-secondary btn-sm">
                    Home
                  </Link>
                </div>
              </div>
            ) : null}

            {messages.length === 0 && !openingError ? (
              <div className="rounded-2xl border-[1.5px] border-dashed border-ink/30 bg-surface/50 p-5 text-sm leading-relaxed text-ink-soft">
                {boot.brief ? (
                  <>
                    The tutor will open with a question about{" "}
                    <span className="font-semibold text-ink">{boot.brief.topicTitle}</span>.
                  </>
                ) : sessionMode === "review" ? (
                  "The tutor will give you a cue. Answer in your own words; the fix stays hidden until you try."
                ) : (
                  "The tutor will say hello in a moment. Then speak or type your answer."
                )}
              </div>
            ) : null}

            {messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className={`flex flex-col items-end rise-in ${message.pending ? "opacity-80" : ""}`}>
                  <p className="mb-1.5 text-xs font-semibold text-ink-soft">You · {message.inputKind}</p>
                  <div className="max-w-[88%] rounded-2xl rounded-br-md border-[1.5px] border-ink bg-ink px-4 py-3 text-surface">
                    <p className="whitespace-pre-wrap break-words text-[1.02rem] leading-relaxed">{message.text}</p>
                    {message.pending ? <p className="mt-1.5 text-xs text-surface/70">Sending…</p> : null}
                  </div>
                  {message.failed ? (
                    <div className="mt-2 max-w-[88%] rounded-xl border-[1.5px] border-coral bg-surface p-3 text-sm shadow-hard-sm" role="alert">
                      <p className="font-medium text-coral-deep">
                        {message.errorText ?? "The tutor did not answer. Press Retry."}
                      </p>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm mt-2"
                        onClick={() => retryLearner(message)}
                        disabled={isBusy}
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Retry
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div key={message.id} className="rise-in">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="mini-label">Tutor</p>
                    {message.voiceTag === "device" ? <span className="tag bg-surface">Device voice</span> : null}
                    {message.voiceTag === "unavailable" ? (
                      <span className="tag border-coral text-coral-deep">Voice unavailable</span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap break-words font-display text-[1.2rem] font-medium leading-relaxed sm:text-[1.3rem]">
                    {message.text}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm !px-2.5"
                      onClick={() => void replayMessage(message)}
                      disabled={isBusy || phase === "listening"}
                      aria-label="Play this reply"
                    >
                      {message.audioBlocked ? (
                        <Play className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      {message.audioBlocked ? "Play reply" : "Replay"}
                    </button>
                    {message.english ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm !px-2.5"
                        onClick={() => toggleEnglish(message.id)}
                        aria-expanded={message.showEnglish}
                      >
                        <span className="link-underline">{message.showEnglish ? "Hide English" : "Show English"}</span>
                      </button>
                    ) : null}
                  </div>
                  {message.showEnglish && message.english ? (
                    <p className="mt-1 max-w-2xl border-l-2 border-ink/30 pl-3 text-sm leading-relaxed text-ink-soft">
                      {message.english}
                    </p>
                  ) : null}
                  {message.audioBlocked ? (
                    <p className="mt-1.5 text-xs font-medium text-ink-soft">
                      Your browser blocked autoplay. Press “Play reply” to hear it.
                    </p>
                  ) : null}
                  {message.voiceTag === "device" && message.ttsFallback === "magpie_unavailable" ? (
                    <p className="mt-1.5 text-xs text-ink-soft">
                      NVIDIA voice was unavailable, so this reply used your device voice.
                    </p>
                  ) : null}
                  {message.voiceTag === "unavailable" && message.ttsFallback === "magpie_unavailable" ? (
                    <p className="mt-1.5 text-xs text-ink-soft">
                      NVIDIA voice was unavailable and this device has no voice for this language. The text is still here.
                    </p>
                  ) : null}
                  {message.corrections.length > 0 ? (
                    <div className="mt-4 space-y-3">
                      {message.corrections.map((correction, index) => (
                        <CorrectionCard
                          key={`${message.id}-${index}`}
                          said={correction.said}
                          fix={correction.fix}
                          why={correction.why}
                          language={language}
                          saved={!storageOff}
                          disabled={isBusy || phase === "listening"}
                          onSayAgain={
                            reviewComplete ? undefined : () => handleSayAgain(correction.fix)
                          }
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              ),
            )}

            {phase === "listening" ? (
              <div className="flex flex-col items-end rise-in">
                <p className="mb-1.5 text-xs font-semibold text-ink-soft">You · spoken</p>
                <p className="max-w-[88%] rounded-2xl rounded-br-md border-2 border-dashed border-ink/50 bg-ink/85 px-4 py-3 text-surface">
                  {interim || "Listening…"}
                </p>
              </div>
            ) : null}

            {showThinking ? (
              <div className="flex items-center gap-2 text-sm font-medium text-ink-soft" aria-hidden="true">
                <span className="flex items-center gap-1">
                  <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-ink" />
                  <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-ink" />
                  <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-ink" />
                </span>
                {phase === "opening" ? "Connecting…" : "Thinking…"}
              </div>
            ) : null}

            {reviewComplete ? (
              <section className="card p-5 sm:p-6" role="status" aria-live="polite">
                <p className="eyebrow">Review complete</p>
                <h2 className="mt-1 font-display text-2xl font-semibold">
                  You finished this set of {reviewTotal} fix{reviewTotal === 1 ? "" : "es"}.
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                  Correct retries wait longer. Misses come back tomorrow. You can keep talking if you like — the tutor will stop
                  grading now.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <Link href="/" className="btn btn-secondary btn-sm">
                    Home
                  </Link>
                  <Link href="/review" className="btn btn-secondary btn-sm">
                    Review
                  </Link>
                  <button type="button" className="btn btn-primary btn-sm" onClick={keepTalking}>
                    Keep talking
                  </button>
                </div>
              </section>
            ) : null}
          </div>
        )}
      </main>

      {!ended && !openingError && !reviewComplete ? (
        <div className="sticky bottom-0 z-20 border-t-[1.5px] border-ink bg-canvas/95 backdrop-blur-sm">
          <div className="mx-auto w-full max-w-4xl px-4 pb-4 pt-3 sm:px-6">
            {sessionMode !== "review" && !reviewComplete && !openingError ? (
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="mr-0.5 text-xs font-semibold text-ink-soft">Ask for anything:</span>
                {quickPromptsFor(language.name).map((prompt) => (
                  <button
                    key={prompt.label}
                    type="button"
                    className="chip !px-3 !py-1.5 !text-xs"
                    onClick={() => applyQuickPrompt(prompt.text)}
                    disabled={
                      isBusy || phase === "listening" || phase === "requesting" || phase === "transcribing"
                    }
                  >
                    {prompt.label}
                  </button>
                ))}
              </div>
            ) : null}

            {notice ? (
              <div
                className="mb-2 flex items-start justify-between gap-2 rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2 text-sm font-medium shadow-hard-sm"
                role="status"
                aria-live="polite"
              >
                <span>{notice}</span>
                <button
                  type="button"
                  className="rounded p-0.5 hover:bg-ink/10"
                  onClick={() => setNotice(null)}
                  aria-label="Dismiss message"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            {retryHint && (phase === "idle" || phase === "listening") ? (
              <div className="mb-2 flex items-start justify-between gap-2 rounded-xl border-[1.5px] border-ink bg-[var(--brand-primary)] px-3 py-2 text-xs sm:text-sm text-[var(--brand-primary-text)]">
                <span className="min-w-0">
                  <span className="font-bold">Say it again:</span> <span className="break-words font-medium">{retryHint}</span>
                </span>
                <button
                  type="button"
                  className="rounded p-0.5 hover:bg-ink/10"
                  onClick={() => setRetryHint(null)}
                  aria-label="Dismiss retry hint"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            <div className="mb-2 flex min-h-6 flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink-soft" role="status" aria-live="polite" aria-atomic="true">
                {statusText}
              </p>
              {phase === "speaking" ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={stopSpeaking}>
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  Stop audio
                </button>
              ) : null}
            </div>

            <div className="flex items-end gap-2.5 sm:gap-3">
              {supportsVoice ? (
                <div className="flex shrink-0 flex-col items-center gap-1.5">
                  <button
                    type="button"
                    className={`relative grid h-16 w-16 place-items-center rounded-full border-2 border-ink transition-all sm:h-20 sm:w-20 ${
                      phase === "listening"
                        ? "scale-105 bg-coral text-ink shadow-none"
                        : "bg-[var(--brand-primary)] text-[var(--brand-primary-text)] shadow-hard hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
                    } disabled:cursor-not-allowed`}
                    aria-label={talkAriaLabel}
                    aria-pressed={phase === "listening"}
                    disabled={talkDisabled}
                    onPointerDown={handleTalkPointerDown}
                    onPointerUp={handleTalkPointerUp}
                    onPointerCancel={handleTalkPointerCancel}
                    onClick={handleTalkClick}
                  >
                    {phase === "listening" ? (
                      <span className="pulse-ring pointer-events-none absolute inset-0 rounded-full border-2 border-coral" aria-hidden="true" />
                    ) : null}
                    {isBusy || phase === "requesting" || phase === "transcribing" ? (
                      <LoaderCircle className="h-7 w-7 animate-spin" aria-hidden="true" />
                    ) : (
                      <Mic className="h-7 w-7" aria-hidden="true" />
                    )}
                  </button>
                  <span className="text-[0.68rem] font-semibold text-ink-soft" aria-hidden="true">
                    {talkLabel}
                  </span>
                </div>
              ) : null}

              <form
                className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border-[1.5px] border-ink bg-surface p-2 shadow-hard-sm"
                onSubmit={handleSubmit}
              >
                <label htmlFor="session-input" className="sr-only">
                  Type your message
                </label>
                <input
                  id="session-input"
                  ref={inputRef}
                  type="text"
                  className="min-w-0 flex-1 border-0 bg-transparent px-2 py-1.5 text-base text-ink outline-none placeholder:text-ink-faint focus-visible:outline-none"
                  placeholder="Type a message…"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  maxLength={1000}
                  autoComplete="off"
                  disabled={isBusy}
                />
                <button type="submit" className="btn btn-primary btn-sm shrink-0 !px-3 sm:!px-4" disabled={sendDisabled}>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Send</span>
                  <span className="sr-only sm:hidden">Send</span>
                </button>
              </form>
            </div>

            {supportsVoice && phase === "requesting" ? (
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                Allow microphone access in the browser prompt to start talking.
              </p>
            ) : null}
            {supportsVoice && phase === "listening" ? (
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                Take your time. Pauses are fine.{" "}
                {handsfree ? "Tap the mic when you are done." : "Release the mic when you are done."}
              </p>
            ) : null}
            {supportsVoice && phase === "transcribing" ? (
              <p className="mt-2 text-xs leading-relaxed text-ink-soft" role="status">
                Transcribing...
              </p>
            ) : null}
            {voiceMode === "none" ? (
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                Voice input is not available in this browser. Type instead.
              </p>
            ) : null}
            {supportsVoice && isBusy ? (
              <p className="mt-2 text-xs text-ink-soft">The mic is paused while the tutor works.</p>
            ) : null}
            {supportsVoice && phase === "speaking" ? (
              <p className="mt-2 text-xs text-ink-soft">The mic is paused while the tutor speaks.</p>
            ) : null}
            {supportsVoice && phase === "idle" ? (
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                Hold the mic to talk, or tap it once for hands-free. Voice input waits through your pauses.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
