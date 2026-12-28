"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Clock, Lightbulb, LoaderCircle, Mic, RotateCcw, Send, Square, Volume2 } from "lucide-react";
import {
  createRecognizer,
  isRecognitionSupported,
  speakText,
  stopPlayback,
  type Recognizer,
} from "@/lib/speech-client";
import { registerAudioOwner, stopOtherAudio } from "@/lib/audio-bus";
import { useLanguageContext } from "@/lib/language-context";
import { buildSpeakingModelAnswer } from "@/lib/speaking-model-answer";
import type { MockExamPaper } from "@/types/mock-exam";

interface SpeakingExamRoomProps {
  speaking: MockExamPaper["sections"]["speaking"];
  languageCode: string;
  languageName: string;
  level: string;
  transcript: string;
  onTranscriptChange: (value: string | ((prev: string) => string)) => void;
}

interface ExaminerTurn {
  role: "user" | "assistant";
  text: string;
  english?: string;
}

function fmt(total: number): string {
  const m = Math.floor(Math.max(0, total) / 60);
  const s = Math.max(0, total) % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SpeakingExamRoom({
  speaking,
  languageCode,
  languageName,
  level,
  transcript,
  onTranscriptChange,
}: SpeakingExamRoomProps) {
  const language = useLanguageContext();
  const [part, setPart] = useState<1 | 2>(1);
  const [showPhrases, setShowPhrases] = useState(false);
  const [phase, setPhase] = useState<"idle" | "prep" | "speak">("idle");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [recording, setRecording] = useState(false);
  const [interim, setInterim] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [supportsVoice] = useState(() => isRecognitionSupported());
  const [examinerHistory, setExaminerHistory] = useState<ExaminerTurn[]>([]);
  const [examinerInput, setExaminerInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [examinerNotice, setExaminerNotice] = useState<string | null>(null);
  const [modelAnswers, setModelAnswers] = useState<Partial<Record<1 | 2, string>>>({});
  const [modelLoading, setModelLoading] = useState(false);
  const [playingModel, setPlayingModel] = useState(false);
  const [modelNotice, setModelNotice] = useState<string | null>(null);

  const unmountedRef = useRef(false);
  const modelRequestRef = useRef(0);
  const playTokenRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognizerRef = useRef<Recognizer | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Audio lock: register this component as an audio owner
  const unregisterSpeakingExam = registerAudioOwner("speaking-exam", () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
    }
  });

  const locale = useMemo(() => {
    const resolved = language.resolveLanguage();
    if (resolved.code === languageCode && resolved.locale) return resolved.locale;
    if (languageCode === "fr") return "fr-FR";
    if (languageCode === "es") return "es-ES";
    if (languageCode === "it") return "it-IT";
    if (languageCode === "pt") return "pt-BR";
    if (languageCode === "ja") return "ja-JP";
    if (languageCode === "ar") return "ar-XA";
    return resolved.locale ?? "en-US";
  }, [language, languageCode]);

  const partData = part === 1 ? speaking.part1 : speaking.part2;
  const hasUserReply = part === 1 && examinerHistory.some((turn) => turn.role === "user");
  const hasResponded = transcript.trim().length > 0 || hasUserReply;
  const modelAnswer = modelAnswers[part];
  const totalForRing = Math.max(1, totalSeconds);
  const fraction = phase === "idle" ? 1 : Math.max(0, Math.min(1, secondsLeft / totalForRing));
  const RING_R = 36;
  const RING_C = 2 * Math.PI * RING_R;

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      try {
        recognizerRef.current?.abort();
      } catch {
        // ignore
      }
      try {
        recorderRef.current?.stop();
      } catch {
        // ignore
      }
      try {
        unregisterSpeakingExam();
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      stopPlayback();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "end" });
  }, [examinerHistory.length]);

  // Reset the stage timer when the candidate switches task cards.
  useEffect(() => {
    setPhase("idle");
    setSecondsLeft(0);
    setTotalSeconds(0);
  }, [part]);

  // Once the candidate has answered, prepare one sample answer for the active part.
  useEffect(() => {
    if (!hasResponded) {
      modelRequestRef.current += 1;
      setModelLoading(false);
      return;
    }
    if (modelAnswers[part]) {
      setModelLoading(false);
      return;
    }
    const requestId = ++modelRequestRef.current;
    setModelLoading(true);
    void (async () => {
      try {
        const res = await fetch("/api/exam/sample-answer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ part, speaking, languageName, languageCode, level }),
        });
        const json = await res.json().catch(() => ({}));
        const text = typeof json?.modelAnswer === "string" ? json.modelAnswer.trim() : "";
        if (!res.ok || !text) throw new Error("Could not load the model answer.");
        if (unmountedRef.current || requestId !== modelRequestRef.current) return;
        setModelAnswers((prev) => ({ ...prev, [part]: text }));
      } catch {
        if (unmountedRef.current || requestId !== modelRequestRef.current) return;
        setModelAnswers((prev) => ({ ...prev, [part]: buildSpeakingModelAnswer({ part, speaking, languageCode, level }) }));
      } finally {
        if (!unmountedRef.current && requestId === modelRequestRef.current) setModelLoading(false);
      }
    })();
  }, [hasResponded, part, modelAnswers, speaking, languageCode, languageName, level]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // ignore
      }
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const recognizer = recognizerRef.current;
    recognizerRef.current = null;
    if (recognizer) recognizer.stop();
    setRecording(false);
    setInterim("");
  }, []);

  // Two-stage countdown: preparation moves into speaking automatically.
  useEffect(() => {
    if (phase === "idle") return;
    if (secondsLeft <= 0) {
      if (phase === "prep") {
        const speakSeconds = part === 1 ? speaking.part1.speakSeconds : speaking.part2.speakSeconds;
        setPhase("speak");
        setTotalSeconds(speakSeconds);
        setSecondsLeft(speakSeconds);
        return;
      }
      stopRecording();
      setPhase("idle");
      return;
    }
    const id = window.setInterval(() => setSecondsLeft((value) => value - 1), 1000);
    return () => window.clearInterval(id);
  }, [phase, secondsLeft, part, speaking, stopRecording]);

  function startPrep() {
    stopPlayback();
    const prep = part === 1 ? speaking.part1.prepSeconds : speaking.part2.prepSeconds;
    setPhase("prep");
    setTotalSeconds(prep);
    setSecondsLeft(prep);
  }

  function startSpeakingNow() {
    const speakSeconds = part === 1 ? speaking.part1.speakSeconds : speaking.part2.speakSeconds;
    setPhase("speak");
    setTotalSeconds(speakSeconds);
    setSecondsLeft(speakSeconds);
  }

  function resetTimer() {
    setPhase("idle");
    setSecondsLeft(0);
    setTotalSeconds(0);
  }

  function selectPart(next: 1 | 2) {
    if (next === part) return;
    playTokenRef.current += 1;
    stopPlayback();
    setPlayingModel(false);
    setModelNotice(null);
    setPart(next);
  }

  async function toggleModelAnswer() {
    if (!modelAnswer) return;
    if (playingModel) {
      playTokenRef.current += 1;
      stopPlayback();
      setPlayingModel(false);
      return;
    }
    setModelNotice(null);
    const token = ++playTokenRef.current;
    setPlayingModel(true);
    const result = await speakText({
      text: modelAnswer,
      language: language.resolveLanguage(),
      gender: language.voiceGender,
      jaVoiceStyle: language.jaVoiceStyle,
      onEnd: () => {
        if (!unmountedRef.current && playTokenRef.current === token) setPlayingModel(false);
      },
    });
    if (!unmountedRef.current && playTokenRef.current === token && result === "none") {
      setPlayingModel(false);
      setModelNotice("Audio is not available in this browser. Read the sample answer below.");
    }
  }

  function startRecording() {
    setNotice(null);
    if (recording) {
      stopRecording();
      return;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setNotice("Audio recording is not available in this browser. Use the transcript box to type your answer.");
      return;
    }
    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (unmountedRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        chunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunksRef.current.push(event.data);
        };
        recorder.onstop = () => {
          if (unmountedRef.current) return;
          const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
          if (blob.size > 0) {
            stopOtherAudio("speaking-exam");
            setAudioUrl((previous) => {
              if (previous) URL.revokeObjectURL(previous);
              return URL.createObjectURL(blob);
            });
          }
        };
        recorderRef.current = recorder;
        recorder.start();
        setRecording(true);

        if (supportsVoice) {
          const recognizer = createRecognizer(locale, {
            onInterim: (text) => {
              if (!unmountedRef.current) setInterim(text);
            },
            onFinal: (text) => {
              if (unmountedRef.current) return;
              onTranscriptChange((prev) => {
                const base = prev.trim();
                return [base, text].filter(Boolean).join(" ").trim();
              });
              setInterim("");
            },
            onNotice: (message) => {
              if (!unmountedRef.current) setNotice(message);
            },
            onEnd: () => {
              if (!unmountedRef.current) setInterim("");
            },
          });
          if (recognizer) {
            recognizerRef.current = recognizer;
            recognizer.start();
          }
        }
      } catch (error) {
        const message =
          error instanceof DOMException && (error.name === "NotAllowedError" || error.name === "SecurityError")
            ? "Microphone permission was denied. Allow the microphone or type your answer in the transcript box."
            : "No microphone was found. Check your microphone or type your answer in the transcript box.";
        setNotice(message);
        setRecording(false);
      }
    })();
  }

  async function askExaminer(textOverride?: string, kickoff = false) {
    if (asking) return;
    const text = (textOverride ?? examinerInput).trim();
    if (!kickoff && !text) return;
    setAsking(true);
    setExaminerNotice(null);
    const nextHistory = kickoff ? examinerHistory : [...examinerHistory, { role: "user" as const, text }];
    if (!kickoff) {
      setExaminerHistory(nextHistory);
      setExaminerInput("");
    }
    try {
      const res = await fetch("/api/exam/examiner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario: speaking.part1.scenario,
          partTitle: speaking.part1.title,
          history: nextHistory.slice(-8),
          userText: kickoff ? "" : text,
          languageName,
          languageCode,
          level,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message ?? "The AI examiner could not reply.");
      const reply = typeof json.reply === "string" ? json.reply : "";
      if (!reply) throw new Error("The AI examiner did not reply.");
      setExaminerHistory((prev) => [...nextHistory, { role: "assistant", text: reply, english: json.replyEnglish || undefined }]);
      void speakText({ text: reply, language: language.resolveLanguage(), gender: language.voiceGender, jaVoiceStyle: language.jaVoiceStyle });
    } catch (error) {
      setExaminerNotice(error instanceof Error ? error.message : "The AI examiner could not reply.");
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
      {/* Left: Prompt cards + useful phrases */}
      <div className="space-y-4 lg:col-span-7">
        <div className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow">Speaking exam room · {languageName} {level}</p>
            <span className="rounded-[0.2rem] border-2 border-white/10 bg-[var(--accent)] px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary-text)]">
              {part === 1 ? "Interaction" : "Presentation"}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2" role="tablist" aria-label="Speaking parts">
            <button
              type="button"
              role="tab"
              aria-selected={part === 1}
              onClick={() => selectPart(1)}
              className={`min-h-[44px] rounded-[0.25rem] border-2 px-3 py-2 text-left text-xs font-bold uppercase tracking-[0.06em] ${
                part === 1 ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]" : "border-white/50 text-white/60 hover:border-[var(--accent)]"
              }`}
            >
              Part 1 · Joint planning
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={part === 2}
              onClick={() => selectPart(2)}
              className={`min-h-[44px] rounded-[0.25rem] border-2 px-3 py-2 text-left text-xs font-bold uppercase tracking-[0.06em] ${
                part === 2 ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]" : "border-white/50 text-white/60 hover:border-[var(--accent)]"
              }`}
            >
              Part 2 · Topic presentation
            </button>
          </div>

          <article className="mt-4 rounded-[0.25rem] border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-4">
            <h3 className="font-display text-lg uppercase tracking-tight text-[var(--text-primary)]">{partData.title}</h3>
            {part === 1 ? (
              <>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-primary)]">{speaking.part1.scenario}</p>
                <p className="mt-4 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-white/60">Points to negotiate</p>
                <ul className="mt-2 space-y-1.5 text-sm text-[var(--text-primary)]">
                  {speaking.part1.discussionPoints.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 bg-[var(--accent)]" aria-hidden="true" />
                      {point}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <p className="mt-2 text-base font-bold text-[var(--text-primary)]">{speaking.part2.topic}</p>
                <p className="mt-1 text-sm leading-relaxed text-white/60">Structure your presentation with these prompts:</p>
                <ol className="mt-3 space-y-1.5 text-sm text-[var(--text-primary)]">
                  {speaking.part2.slidesOrPrompts.map((prompt, index) => (
                    <li key={prompt} className="flex items-start gap-2">
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center border border-white/10 bg-[var(--accent)] text-[0.65rem] font-bold text-[var(--brand-primary-text)]">
                        {index + 1}
                      </span>
                      {prompt}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </article>

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowPhrases((value) => !value)}
              aria-expanded={showPhrases}
              className="btn btn-secondary btn-sm min-h-[40px]"
            >
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
              {showPhrases ? "Hide useful phrases" : "Show useful phrases (connectors)"}
              <ChevronDown className={`h-4 w-4 transition-transform ${showPhrases ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            {showPhrases ? (
              <div className="mt-3 flex flex-wrap gap-2 rounded-[0.25rem] border-2 border-white/10 bg-white/5 backdrop-blur-lg p-3">
                {speaking.usefulPhrases.map((phrase) => (
                  <span key={phrase} className="rounded-[0.2rem] border border-white/10 bg-[var(--brand-accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--brand-soft-text)]">
                    {phrase}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="card p-4 sm:p-5" aria-label="Speaking model answer">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow">Model answer · Part {part}</p>
            {hasResponded ? (
              <button
                type="button"
                onClick={() => void toggleModelAnswer()}
                disabled={!modelAnswer}
                className="btn btn-secondary btn-sm min-h-[40px] disabled:opacity-50"
              >
                {playingModel ? <Square className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                {playingModel ? "Stop model answer" : "Play model answer"}
              </button>
            ) : null}
          </div>
          {!hasResponded ? (
            <p className="mt-2 text-sm leading-relaxed text-white/60">
              Record or type your answer first. Then you can hear a sample answer for this task.
            </p>
          ) : modelLoading && !modelAnswer ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-white/60" role="status">
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Preparing a sample answer…
            </p>
          ) : modelAnswer ? (
            <>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">{modelAnswer}</p>
              {modelNotice ? (
                <p className="mt-2 rounded-[0.25rem] border-2 border-[#DC2626] bg-[#DC2626]/10 px-3 py-2 text-xs font-medium text-white" role="status">
                  {modelNotice}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-white/60">Listen to the sample, then compare it with your own answer.</p>
            </>
          ) : null}
        </div>

        {part === 1 ? (
          <div className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg uppercase tracking-tight text-[var(--text-primary)]">AI Examiner · Part 1 dialogue</h3>
              <span className="text-[0.65rem] font-bold uppercase tracking-[0.1em] text-white/60">Speak or type your reply</span>
            </div>
            <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto rounded-[0.25rem] border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-3" aria-live="polite">
              {examinerHistory.length === 0 ? (
                <p className="text-sm text-white/60">
                  Start the dialogue. The AI examiner plays your partner and replies to what you say. Each reply is read aloud.
                </p>
              ) : (
                examinerHistory.map((turn, index) => (
                  <div key={index} className={`flex ${turn.role === "user" ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-[0.25rem] border-2 px-3 py-2 text-sm ${
                        turn.role === "user" ? "border-white/10 bg-white/5 backdrop-blur-lg text-white" : "border-white/10 bg-white/5 text-[var(--text-primary)]"
                      }`}
                    >
                      <p className="text-[0.6rem] font-bold uppercase tracking-[0.12em] opacity-70">
                        {turn.role === "user" ? "You" : "Examiner"}
                      </p>
                      <p className="mt-0.5 leading-relaxed">{turn.text}</p>
                      {turn.english ? <p className="mt-1 text-xs opacity-70">{turn.english}</p> : null}
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            {examinerNotice ? (
              <p className="mt-2 rounded-[0.25rem] border-2 border-[#DC2626] bg-[#DC2626]/10 px-3 py-2 text-xs font-medium text-white" role="status">
                {examinerNotice}
              </p>
            ) : null}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="examiner-reply" className="sr-only">Your reply to the examiner</label>
              <input
                id="examiner-reply"
                value={examinerInput}
                onChange={(event) => setExaminerInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void askExaminer();
                  }
                }}
                placeholder={`Write your reply in ${languageName}…`}
                className="min-h-[44px] w-full flex-1 rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm text-[var(--text-primary)]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void askExaminer()}
                  disabled={asking || !examinerInput.trim()}
                  className="btn btn-primary btn-sm min-h-[44px] disabled:opacity-50"
                >
                  {asking ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                  Send
                </button>
                {examinerHistory.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => void askExaminer(undefined, true)}
                    disabled={asking}
                    className="btn btn-secondary btn-sm min-h-[44px] disabled:opacity-50"
                  >
                    Examiner starts
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void askExaminer(transcript.trim())}
                    disabled={asking || !transcript.trim()}
                    className="btn btn-secondary btn-sm min-h-[44px] disabled:opacity-50"
                    title="Send your transcript as the next reply"
                  >
                    Send transcript
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Right: Timer, recording, transcript */}
      <div className="space-y-4 lg:col-span-5">
        <div className="card p-4 sm:p-5">
          <p className="eyebrow">Exam clock</p>
          <div className="mt-3 flex items-center gap-4">
            <div className="relative h-28 w-28 shrink-0" role="timer" aria-live="off" aria-label="Speaking stage timer">
              <svg viewBox="0 0 88 88" className="h-28 w-28 -rotate-90">
                <circle cx="44" cy="44" r={RING_R} strokeWidth="8" className="fill-none stroke-ink/15" />
                <circle
                  cx="44"
                  cy="44"
                  r={RING_R}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={RING_C}
                  strokeDashoffset={RING_C * (1 - fraction)}
                  className={`fill-none transition-[stroke-dashoffset] duration-500 ${
                    phase === "prep" ? "stroke-cobalt" : phase === "speak" ? "stroke-coral" : "stroke-ink/20"
                  }`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-xl leading-none text-[var(--text-primary)]">
                  {phase === "idle" ? "00:00" : fmt(secondsLeft)}
                </span>
                <span className="mt-1 text-[0.6rem] font-bold uppercase tracking-[0.1em] text-white/60">
                  {phase === "idle" ? "Ready" : phase === "prep" ? "Preparation" : "Speaking"}
                </span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-white/60">
                <Clock className="h-4 w-4" aria-hidden="true" />
                {part === 1
                  ? `${speaking.part1.prepSeconds}s preparation · ${speaking.part1.speakSeconds}s speaking`
                  : `${speaking.part2.prepSeconds}s preparation · ${speaking.part2.speakSeconds}s speaking`}
              </p>
              <div className="flex flex-wrap gap-2">
                {phase === "idle" ? (
                  <>
                    <button type="button" onClick={startPrep} className="btn btn-primary btn-sm min-h-[42px]">
                      Start preparation
                    </button>
                    <button type="button" onClick={startSpeakingNow} className="btn btn-secondary btn-sm min-h-[42px]">
                      Start speaking
                    </button>
                  </>
                ) : phase === "prep" ? (
                  <>
                    <button type="button" onClick={startSpeakingNow} className="btn btn-primary btn-sm min-h-[42px]">
                      Start speaking now
                    </button>
                    <button type="button" onClick={resetTimer} className="btn btn-secondary btn-sm min-h-[42px]">
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={resetTimer} className="btn btn-secondary btn-sm min-h-[42px]">
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Stop timer
                    </button>
                    <button type="button" onClick={() => startSpeakingNow()} className="btn btn-secondary btn-sm min-h-[42px]">
                      Restart speaking
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="eyebrow">Record your answer</p>
            <span className={`rounded-[0.2rem] border px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.1em] ${recording ? "border-[#DC2626] bg-[#DC2626]/10 text-white" : "border-white/10 text-white/60"}`}>
              {recording ? "Recording" : "Idle"}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startRecording}
              className={`btn min-h-[44px] ${recording ? "btn-secondary" : "btn-primary"}`}
              aria-pressed={recording}
            >
              {recording ? <Square className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
              {recording ? "Stop recording" : "Record answer"}
            </button>
            {audioUrl ? (
              <audio ref={audioRef} controls src={audioUrl} className="h-10 w-full min-w-[180px] flex-1">
                <track kind="captions" />
              </audio>
            ) : null}
          </div>
          {recording && interim ? (
            <p className="mt-2 text-xs text-white/60" role="status">Listening… {interim}</p>
          ) : null}
          {!supportsVoice ? (
            <p className="mt-2 text-xs text-white/60">Live speech-to-text is not supported in this browser. Audio recording and the transcript box still work.</p>
          ) : null}
          {notice ? (
            <p className="mt-2 rounded-[0.25rem] border-2 border-[#DC2626] bg-[#DC2626]/10 px-3 py-2 text-xs font-medium text-white" role="status">
              {notice}
            </p>
          ) : null}

          <label htmlFor="speaking-transcript" className="mt-4 block text-xs font-bold uppercase tracking-[0.08em] text-white/60">
            Transcript (edit after speaking)
          </label>
          <textarea
            id="speaking-transcript"
            value={transcript}
            onChange={(event) => onTranscriptChange(event.target.value)}
            rows={7}
            placeholder={`Speak, or type what you would say in ${languageName}.`}
            className="mt-1 w-full rounded-[0.25rem] border-2 border-white/50 bg-transparent px-3 py-2 text-sm leading-relaxed text-[var(--text-primary)]"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-white/60">
            <span>{transcript.trim() ? `${transcript.trim().split(/\s+/).length} words in transcript` : "No transcript yet"}</span>
            {transcript ? (
              <button type="button" onClick={() => onTranscriptChange("")} className="font-bold uppercase tracking-[0.06em] text-white/60 underline hover:text-[var(--text-primary)]">
                Clear transcript
              </button>
            ) : null}
          </div>
        </div>

        <div className="rounded-[0.25rem] border-2 border-white/10 bg-white/5 backdrop-blur-lg p-4 text-white">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-text)]">
            <Volume2 className="h-4 w-4" aria-hidden="true" /> Examiner tip
          </p>
          <p className="mt-2 text-sm leading-relaxed text-white/80">
            In Part 1, react to your partner and ask questions. In Part 2, follow the four prompts in order and give one example for each.
            Your transcript is used for the Speaking score in the Examiner Report.
          </p>
        </div>
      </div>
    </div>
  );
}
