"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { loadSettings } from "@/lib/storage";
import { useLanguageContext } from "@/lib/language-context";
import { useAuth } from "@/components/AuthProvider";
import Link from "next/link";
import { ArrowRight, Mic, Square } from "lucide-react";

import {
  createRecognizer,
  isRecognitionSupported,
  stopPlayback,
  unlockAudio,
  type Recognizer,
} from "@/lib/speech-client";

const DEFAULT_IMAGE = "/study-images/s01/s01-t01/1.jpg";
const PRESET_SCENES: PresetScene[] = [
  {
    id: "cafe",
    label: "Café",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <circle cx="15.5" cy="15.5" r="1.5" />
        <line x1="9" y1="9" x2="15" y2="9" />
        <line x1="12" y1="3" x2="12" y2="9" />
        <line x1="3" y1="12" x2="9" y2="12" />
      </svg>
    ),
  },
  {
    id: "bahnhof",
    label: "Train station",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <line x1="3" y1="9" x2="21" y2="9" />
        <line x1="9" y1="21" x2="9" y2="3" />
        <line x1="15" y1="21" x2="15" y2="3" />
      </svg>
    ),
  },
  {
    id: "arzt",
    label: "Doctor",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <line x1="16" y1="8" x2="22" y2="8" />
        <line x1="8" y1="16" x2="8" y2="22" />
      </svg>
    ),
  },
  {
    id: "büro",
    label: "Office",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <rect x="6" y="9" width="14" height="12" rx="1" />
        <line x1="6" y1="3" x2="6" y2="9" />
        <line x1="18" y1="3" x2="18" y2="9" />
        <line x1="6" y1="21" x2="18" y2="21" />
        <line x1="18" y1="15" x2="18" y2="15" />
      </svg>
    ),
  },
];

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

interface Correction {
  said: string;
  fix: string;
  why: string;
}

interface Turn {
  user: string;
  reply: string;
  replyEnglish: string;
  corrections: Correction[];
}

interface PresetScene {
  id: string;
  label: string;
  icon: ReactNode;
}

export function SprechenClient() {
  const [level, setLevel] = useState<string>("B1");
  const [image, setImage] = useState<string>(DEFAULT_IMAGE);
  const [scene, setScene] = useState<string>("");
  const [characters, setCharacters] = useState<string[]>([]);
  const [vocabulary, setVocabulary] = useState<string[]>([]);
  const [scenario, setScenario] = useState<string>("");
  const [history, setHistory] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const [showEnglish] = useState(false);
  const [supportsVoice] = useState(() => isRecognitionSupported());

  const { languageCode, resolveLanguage, skillLabels } = useLanguageContext();
  const auth = useAuth();
  const nativeLanguage = auth.user?.nativeLanguage ?? "English";
  const [languageRef, setLanguageRef] = useState(() => resolveLanguage());

  const unmountedRef = useRef(false);
  const recognizerRef = useRef<Recognizer | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    unmountedRef.current = false;
    queueMicrotask(() => setLanguageRef(resolveLanguage()));
    return () => {
      unmountedRef.current = true;
      recognizerRef.current?.abort();
      stopPlayback();
    };
  }, [resolveLanguage, languageCode]);

  useEffect(() => {
    queueMicrotask(() => setLevel(loadSettings().level));
  }, []);

  // Mapping from preset scene ID to real image path
  const sceneImageMap: Record<string, string> = {
    cafe: "/study-images/s01/s01-t01/1.jpg",
    bahnhof: "/study-images/s02/s02-t01/1.jpg",
    arzt: "/study-images/s03/s03-t01/1.jpg",
    büro: "/study-images/s04/s04-t01/1.jpg",
  };

  const handlePresetSelect = async (presetId: string) => {
    const mappedImage = sceneImageMap[presetId] ?? DEFAULT_IMAGE;
    setImage(mappedImage);
    await analyzeSceneFromImage(mappedImage);
  };

  async function analyzeSceneFromImage(imgUrl: string) {
    try {
      const response = await fetch("/api/roleplay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level,
          image: imgUrl,
          languageCode: languageRef.code,
          languageName: languageRef.name,
          nativeLanguage,
          history: [],
          userText: "",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message ?? "Scene analysis failed.");
      setScene(data.scene ?? "");
      setCharacters(Array.isArray(data.characters) ? data.characters : []);
      setVocabulary(Array.isArray(data.vocabulary) ? data.vocabulary : []);
      setScenario(data.scenario ?? "");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Scene analysis failed.");
    }
  }

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history.length]);

  const allCorrections = turns.flatMap((t) => t.corrections);

  if (ended) {
    return (
      <div className="mx-auto w-full max-w-4xl">
        <div className="card p-6 text-center sm:p-8">
          <p className="eyebrow">Session ended</p>
          <h1 className="mt-3 font-display text-3xl uppercase leading-[0.95] sm:text-4xl">Good work — you said it again.</h1>
          <p className="mt-2 text-sm text-white/60">Review the mistakes from this conversation below.</p>
          <div className="mt-6 space-y-3 text-left">
            {allCorrections.length === 0 ? (
              <p className="text-sm text-white/60">No mistakes logged. Great job!</p>
            ) : (
              allCorrections.map((c, i) => (
                <div key={i} className="rounded-xl border-[1.5px] border-white/10 bg-white/5 backdrop-blur-lg p-4">
                  <p className="text-sm"><span className="font-semibold text-white">You said:</span> {c.said}</p>
                  <p className="mt-1 text-sm"><span className="font-semibold text-emerald-400">Natural:</span> {c.fix}</p>
                  <p className="mt-1 text-xs text-white/60">{c.why}</p>
                </div>
              ))
            )}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button type="button" className="btn min-h-[44px] btn-primary" onClick={() => { setEnded(false); setTurns([]); setHistory([]); }}>
              Start again
            </button>
            <Link href="/" className="btn min-h-[44px] btn-secondary">Home</Link>
          </div>
        </div>
      </div>
    );
  }

  function stopListening() {
    recognizerRef.current?.stop();
  }

  async function sendText(text: string) {
    if (!text.trim() || thinking || ended) return;
    setThinking(true);
    setNotice(null);
    try {
      const response = await fetch("/api/roleplay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level,
          scenario,
          image,
          languageCode: languageRef.code,
          languageName: languageRef.name,
          nativeLanguage,
          history,
          userText: text,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message ?? "Roleplay failed.");
      if (data.scene) setScene(data.scene);
      if (data.characters) setCharacters(Array.isArray(data.characters) ? data.characters : []);
      if (data.vocabulary) setVocabulary(Array.isArray(data.vocabulary) ? data.vocabulary : []);
      if (data.scenario) setScenario(data.scenario);
      const turn: Turn = {
        user: text,
        reply: data.reply ?? "",
        replyEnglish: data.replyEnglish ?? "",
        corrections: data.corrections ?? [],
      };
      setTurns((prev) => [...prev, turn]);
      const newHistory = [
        ...history,
        { role: "user" as const, text },
        { role: "assistant" as const, text: turn.reply },
      ];
      setHistory(newHistory.slice(-10));
      // Record today's speaking practice as study activity so the streak calendar shows it.
      void fetch("/api/activity", { method: "POST" });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Roleplay failed.");
    } finally {
      setThinking(false);
    }
  }

  function startListening() {
    if (!supportsVoice || ended) return;
    if (thinking) return;
    setNotice(null);
    setInterim("");
    unlockAudio();
    const recognizer = createRecognizer(languageRef.locale ?? "de-DE", {
      onInterim: (text) => {
        if (unmountedRef.current) return;
        setInterim(text);
      },
      onFinal: (text) => {
        if (unmountedRef.current) return;
        setInterim("");
        recognizerRef.current = null;
        setListening(false);
        void sendText(text);
      },
      onNotice: (message) => {
        if (unmountedRef.current) return;
        setNotice(message);
      },
      onEnd: () => {
        if (recognizerRef.current === recognizer) recognizerRef.current = null;
        if (unmountedRef.current) return;
        setInterim("");
        setListening(false);
      },
    });
    if (!recognizer) {
      setNotice("Voice input needs Chrome, Edge or Safari. Type instead.");
      return;
    }
    recognizerRef.current = recognizer;
    setListening(true);
    recognizer.start();
  }

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-white/10 pb-4">
        <div>
          <p className="eyebrow">{skillLabels.speak} · Speaking</p>
          <h1 className="font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-4xl">Roleplay with a scene</h1>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-white/60">Level</label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-[0.3rem] border-2 border-white/10 bg-white/5 px-3 py-1.5 text-sm font-bold min-h-[44px]"
          >
            {LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
          <button type="button" className="btn min-h-[44px] btn-secondary btn-sm" onClick={() => setEnded(true)}>
            End & Mistakes
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 lg:items-start">
        <div className="space-y-3 lg:col-span-5">
          <div className="card p-3">
            {/* Image preview with upload + preset scenes */}
            <div className="relative">
              <img
                src={image}
                alt="Scene"
                className="w-full max-h-64 sm:max-h-80 object-contain rounded-[0.3rem] border-2 border-white/10"
                onError={(e) => {
                  const img = e.target as HTMLImageElement;
                  img.src = DEFAULT_IMAGE;
                }}
              />
              {/* Upload button */}
              <label
                className="absolute right-2 top-2 rounded-[0.3rem] border-2 border-white/10 bg-white/5 backdrop-blur-lg p-1.5 shadow-hard-sm"
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = URL.createObjectURL(file);
                      setImage(url);
                      setTimeout(() => URL.revokeObjectURL(url), 30000);
                      void analyzeSceneFromImage(url);
                    }
                  }}
                  className="hidden"
                />
                <span
                  className="flex cursor-pointer items-center gap-1.5 rounded-[0.25rem] border-2 border-white/10 bg-white/5 px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.06em] hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)]"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#0b0b0b"
                    strokeWidth="2"
                  >
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                    <path d="M17 8l4 4L9.3 17.7a2 2 0 01-2.8 0L5 10l12-4 4.7 4.7z" />
                  </svg>
                  <span>Upload Image</span>
                </span>
              </label>
              {/* Preset scenes pills */}
              <div className="absolute left-2 bottom-2 flex gap-1">
                {PRESET_SCENES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetSelect(preset.id)}
                    title={preset.label}
                    aria-label={preset.label}
                    className="flex items-center justify-center rounded-[0.25rem] border-2 border-white/10 bg-white/5 p-1.5 text-[var(--text-primary)] shadow-hard-sm transition-colors hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)] min-h-[36px] min-w-[36px]"
                  >
                    {preset.icon}
                  </button>
                ))}
              </div>
            </div>

            {scene ? (
              <div className="mt-3 rounded-[0.3rem] border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-4">
                <p className="mini-label">Scene</p>
                <p className="mt-1 text-sm">{scene}</p>
                {characters.length > 0 ? (
                  <p className="mt-2 text-xs text-white/60">Characters: {characters.join(", ")}</p>
                ) : null}
                {vocabulary.length > 0 ? (
                  <p className="mt-1 text-xs text-white/60">Vocabulary: {vocabulary.join(", ")}</p>
                ) : null}
                {scenario ? (
                  <p className="mt-2 text-sm font-medium">{scenario}</p>
                ) : null}
              </div>
            ) : null}
          </div>

          {notice ? (
            <p
              className="rounded-[0.3rem] border-2 border-[#DC2626] bg-[#DC2626]/10 px-3.5 py-2.5 text-xs font-medium text-white"
              role="status"
            >
              {notice}
            </p>
          ) : null}

          <div>
            <Link href="/" className="btn min-h-[44px] btn-ghost btn-sm">
              <ArrowRight className="h-4 w-4 rotate-180" /> Home
            </Link>
          </div>
        </div>

        <div className="card flex min-h-[30rem] flex-col overflow-hidden p-0 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b-2 border-white/10 bg-white/5 backdrop-blur-lg px-4 py-3 text-white">
            <p className="font-display text-sm uppercase tracking-tight">Roleplay chat</p>
            <span className="text-[0.65rem] font-bold uppercase tracking-[0.1em] text-[var(--accent-text)]">Speak or type</span>
          </div>
          {/* Scrollable chat area */}
          <div
            className="min-h-[260px] max-h-[480px] flex-1 space-y-3 overflow-y-auto p-4"
            ref={chatEndRef}
          >
            {turns.length === 0 && !thinking && !listening ? (
              <p className="text-sm leading-relaxed text-white/60">
                Pick a scene or upload a picture. Then tap the mic or type a line to start the roleplay.
              </p>
            ) : null}
            {turns.map((t, i) => (
              <div key={i} className="space-y-2">
                {/* Tutor message with English toggle */}
                {t.reply && (
                  <div className="flex items-start gap-2">
                    {/* Tutor badge */}
                    <span
                      className="rounded bg-zinc-900/45 backdrop-blur-md border border-white/10 px-2.5 py-0.5 text-xs font-medium text-white/60"
                    >
                      {showEnglish ? "Tutor (EN)" : "Tutor"}
                    </span>
                    <p
                      className="font-display text-base font-medium leading-relaxed max-w-[85%]"
                    >
                      {showEnglish
                        ? `${t.reply} (English: ${t.replyEnglish ?? ""})`
                        : t.reply}
                    </p>
                    {t.replyEnglish && !showEnglish && (
                      <p className="mt-1 text-xs text-white/60">🇬🇧 {t.replyEnglish}</p>
                    )}
                  </div>
                )}

                {/* User message */}
                {t.user && t.user !== "" && (
                  <div className="flex items-start gap-2">
                    <p
                      className="max-w-[85%] rounded-[0.3rem] border-2 border-white/10 bg-white/5 backdrop-blur-lg px-4 py-2 text-white text-sm"
                    >
                      {t.user}
                    </p>
                  </div>
                )}

                {/* Corrections badges */}
                {t.corrections.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {t.corrections.map((c, ci) => (
                      <div
                        key={ci}
                        className="rounded-lg border border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-2 text-xs"
                      >
                        <span className="font-semibold text-white">You said:</span> {c.said}
                        <span className="font-semibold text-emerald-400"> →</span> {c.fix}
                        <p className="text-white/60">{c.why}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {thinking ? (
              <p className="text-sm text-white/60">Thinking…</p>
            ) : null}
            {listening ? (
              <p className="text-sm text-white/60">Listening… {interim}</p>
            ) : null}
          </div>

          <div className="space-y-2.5 border-t-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-3">
          {/* Talk button + text input */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={`btn ${listening ? "btn-secondary" : "btn-primary"} btn-sm`}
              onClick={() => (listening ? stopListening() : startListening())}
              disabled={!supportsVoice || thinking}
            >
              {listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            {listening || !supportsVoice ? null : (
              <span className="text-xs text-white/60">
                Tap Talk, speak mixed English/{languageRef.name}, then Stop.
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const input = form.elements.namedItem("text") as HTMLInputElement;
              const val = input.value;
              input.value = "";
              void sendText(val);
            }}
            className="flex gap-2"
          >
            <input
              name="text"
              type="text"
              className="flex-1 rounded-[0.3rem] border-2 border-white/10 bg-white/5 px-3 py-2 min-h-[44px] text-sm"
              placeholder={`Type in ${languageRef.name} or English…`}
            />
            <button
              type="submit"
              className="btn min-h-[44px] btn-secondary btn-sm"
              disabled={thinking}
            >
              Send
            </button>
          </form>
          </div>
        </div>
      </div>
    </div>
  );
}
