"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, Play, Pause } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { VoiceToggle } from "@/components/VoiceToggle";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

interface ExerciseOption {
  label: string;
  text: string;
}

interface Exercise {
  question: string;
  questionEn: string;
  type: "mcq" | "tf";
  options: ExerciseOption[];
  answer: string;
  proof: string;
}

interface ExerciseData {
  title: string;
  text: string;
  translation: string;
  exercises: Exercise[];
  vocabulary: string[];
  dialogue?: { speaker: string; role: "host" | "guest"; text: string; locale?: string }[];
}

export function HoerenClient() {
  const [level, setLevel] = useState<string>("B1");
  const [topic, setTopic] = useState<string>("everyday life");
  const [data, setData] = useState<ExerciseData | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState<boolean[]>([]);
  const [showQuestionTranslations, setShowQuestionTranslations] = useState(false);
  const [gradeResult, setGradeResult] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const [library, setLibrary] = useState<{ id: string; title: string; topics: { id: string; title: string; text: string }[] }[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>("");
  const [dictationMode, setDictationMode] = useState(false);
  const [dictationText, setDictationText] = useState("");

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [examMode, setExamMode] = useState(true);
  const [playCount, setPlayCount] = useState(0);
  const [savedWords, setSavedWords] = useState<Set<number>>(new Set());

  const { resolveLanguage, voiceGender, skillLabels } = useLanguageContext();
  const [languageRef, setLanguageRef] = useState(() => resolveLanguage());

  useEffect(() => {
    const ctx = resolveLanguage();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLanguageRef(ctx);
  }, [resolveLanguage]);

  useEffect(() => {
    fetch("/api/library")
      .then((r) => r.json())
      .then((json) => {
        if (Array.isArray(json?.sources)) setLibrary(json.sources);
      })
      .catch(() => {});
  }, []);

  // Audio element setup
  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;
    audio.addEventListener("timeupdate", () => setCurrentTime(audio.currentTime));
    audio.addEventListener("loadedmetadata", () => setDuration(audio.duration));
    audio.addEventListener("ended", () => setPlaying(false));
    audio.addEventListener("play", () => setPlaying(true));
    audio.addEventListener("pause", () => setPlaying(false));
    return () => {
      audio.pause();
      audio.src = "";
    };
  }, []);

  // Update playback rate when speed changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  async function loadAudio() {
    if (!data?.text) return;
    if (examMode && playCount >= 2) return;
    setAudioLoading(true);
    try {
      // Build dialogue if available, otherwise single text
      const body: Record<string, unknown> = {
        language: languageRef,
        gender: voiceGender,
        speed,
      };
      if (data.dialogue && data.dialogue.length > 0) {
        body.dialogue = data.dialogue;
      } else {
        body.text = data.text;
      }
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error?.message ?? "TTS failed");
      }
      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("audio/")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.playbackRate = speed;
          await audioRef.current.play();
          setPlayCount((c) => c + 1);
        }
      } else {
        // Fallback: try JSON format
        const json = await res.json();
        if (json.fallback) throw new Error("Server requested fallback");
        if (json.audio) {
          const url = `data:audio/mp3;base64,${json.audio}`;
          setAudioUrl(url);
          if (audioRef.current) {
            audioRef.current.src = url;
            audioRef.current.playbackRate = speed;
            await audioRef.current.play();
            setPlayCount((c) => c + 1);
          }
        }
      }
    } catch (e) {
      // Offline fallback: use speechSynthesis
      if (!navigator.onLine) {
        try {
          window.speechSynthesis.cancel();
          await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              resolve();
            };
            const voices = window.speechSynthesis.getVoices();
            if (voices.length > 0) {
              finish();
              return;
            }
            window.speechSynthesis.addEventListener("voiceschanged", finish, { once: true });
            setTimeout(finish, 1000);
          });
          const utterance = new SpeechSynthesisUtterance(data?.text ?? "");
          utterance.lang = languageRef.locale ?? languageRef.code;
          utterance.rate = speed;
          utterance.onend = () => setPlaying(false);
          window.speechSynthesis.speak(utterance);
          setPlaying(true);
          setPlayCount((c) => c + 1);
        } catch {
          setNotice("Could not play audio offline.");
        }
      } else {
        setNotice(e instanceof Error ? e.message : "Could not load audio");
      }
    } finally {
      setAudioLoading(false);
    }
  }

  function togglePlay() {
    if (!audioRef.current || !audioUrl) {
      void loadAudio();
      return;
    }
    if (playing) {
      audioRef.current.pause();
    } else {
      if (examMode && playCount >= 2 && audioRef.current.ended) {
        return; // exam mode: no replay after 2 plays
      }
      void audioRef.current.play();
    }
  }

  function seek(e: React.ChangeEvent<HTMLInputElement>) {
    if (audioRef.current) {
      audioRef.current.currentTime = Number(e.target.value);
    }
  }

  function formatTime(s: number) {
    if (!isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  async function load() {
    setLoading(true);
    setNotice(null);
    setRevealed(false);
    setAnswers({});
    setChecked([]);
    setAudioUrl(null);
    setPlayCount(0);
    setCurrentTime(0);
    setDuration(0);
    setDictationText("");
    try {
      let sourceText = "";
      if (languageRef.code === "de") {
        for (const s of library) {
          const t = s.topics.find((x) => x.id === selectedTopic);
          if (t) { sourceText = t.text ?? ""; break; }
        }
      }
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level, topic, kind: "listening", sourceText, language: languageRef }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not load exercise.");
      const exercises = Array.isArray(json.exercises)
        ? json.exercises.map((e: unknown) => {
            if (typeof e === "string") return { question: e, questionEn: "", type: "mcq" as const, options: [], answer: "", proof: "" };
            const o = e as Record<string, unknown>;
            const type = o.type === "tf" ? "tf" : "mcq";
            const options = Array.isArray(o.options)
              ? o.options.map((opt: unknown) => {
                  const oo = opt as Record<string, unknown>;
                  return { label: String(oo.label ?? ""), text: String(oo.text ?? "") };
                })
              : [];
            return {
              question: String(o.question ?? o.q ?? ""),
              questionEn: String(o.questionEn ?? o.question_en ?? ""),
              type,
              options,
              answer: String(o.answer ?? o.a ?? ""),
              proof: String(o.proof ?? o.quote ?? ""),
            };
          })
        : [];
      // Generate dialogue from text if not provided
      const dialogue = Array.isArray(json.dialogue) ? json.dialogue : undefined;
      setData({
        title: json.title ?? "Listening exercise",
        text: json.text ?? "",
        translation: json.translation ?? "",
        exercises,
        vocabulary: Array.isArray(json.vocabulary) ? json.vocabulary : [],
        dialogue,
      });
      setChecked(exercises.map(() => false));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not load exercise.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function checkAnswer(i: number) {
    setChecked((prev) => {
      const next = [...prev];
      next[i] = true;
      return next;
    });
  }

  function isCorrect(i: number) {
    const ex = data?.exercises[i];
    if (!ex) return false;
    const userAns = (answers[i] ?? "").trim().toLowerCase();
    const correctAns = ex.answer.trim().toLowerCase();
    if (ex.type === "tf") {
      // Normalize true/false answers
      const normalize = (s: string) => {
        if (s === "true" || s === "richtig" || s === "wahr" || s === "vrai" || s === "verdadero" || s === "vero") return "true";
        if (s === "false" || s === "falsch" || s === "faux" || s === "falso") return "false";
        return s;
      };
      return normalize(userAns) === normalize(correctAns);
    }
    return userAns === correctAns;
  }

  async function saveWord(word: string, index: number) {
    try {
      // Fetch existing cards, append new word, re-sync
      const res = await fetch("/api/review/cards");
      const json = await res.json();
      const existing = Array.isArray(json?.cards) ? json.cards : [];
      const newCard = {
        id: `hw_${Date.now()}_${index}`,
        languageCode: languageRef.code,
        languageName: languageRef.name,
        locale: languageRef.locale ?? null,
        said: word,
        fix: "",
        why: "Saved from listening exercise",
        source: "listening",
        materialTitle: data?.title ?? "",
        createdAt: Date.now(),
        intervalDays: 1,
        successes: 0,
      };
      await fetch("/api/review/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards: [...existing, newCard] }),
      });
      setSavedWords((prev) => new Set(prev).add(index));
    } catch {
      // ignore
    }
  }

  const trueLabel = languageRef.code === "de" ? "Richtig" : languageRef.code === "fr" ? "Vrai" : languageRef.code === "es" ? "Verdadero" : languageRef.code === "it" ? "Vero" : "True";
  const falseLabel = languageRef.code === "de" ? "Falsch" : languageRef.code === "fr" ? "Faux" : languageRef.code === "es" ? "Falso" : languageRef.code === "it" ? "Falso" : "False";

  return (
    <div className="mx-auto w-full max-w-[1440px] py-2">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">{skillLabels.listen} · Listening</p>
          <h1 className="font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-4xl">Listen and understand</h1>
        </div>
        <div className="flex items-center gap-2">
          <VoiceToggle />
          <label className="text-xs font-semibold text-ink-soft">Level</label>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="rounded-full border-[1.5px] border-ink bg-surface px-3 py-1.5 text-sm min-h-[44px]">
            {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="card p-4 sm:p-5">
        <label className="text-xs font-semibold text-ink-soft">Topic</label>
        <div className="mt-1 flex gap-2">
          <input value={topic} onChange={(e) => setTopic(e.target.value)} className="flex-1 rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2 min-h-[44px] text-sm" placeholder="everyday life" />
          <button type="button" className="btn min-h-[44px] btn-primary btn-sm" onClick={() => void load()} disabled={loading}>
            {loading ? "Loading…" : "New exercise"}
          </button>
        </div>
      </div>

      {languageRef.code === "de" ? (
        <div className="card mt-3 p-3">
          <label className="text-xs font-semibold text-ink-soft">Book source (optional)</label>
          <select value={selectedTopic} onChange={(e) => setSelectedTopic(e.target.value)} className="mt-1 w-full rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2 min-h-[44px] text-sm">
            <option value="">— none —</option>
            {library.map((s) => (
              <optgroup key={s.id} label={s.title}>
                {s.topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.title}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      ) : null}

      {notice ? <p className="mt-3 text-sm text-coral-deep">{notice}</p> : null}

      {loading && !data ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-ink-soft"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : null}

      {data ? (
        <div className="mt-6 space-y-4">
          {/* Audio Player */}
          <div className="card p-4 sm:p-5">
            <p className="mini-label">Exercise</p>
            <h2 className="mt-1 font-display text-xl font-bold">{data.title}</h2>
            <p className="mt-2 text-sm text-ink-soft">Listen to the {languageRef.name} audio, then answer the questions.</p>

            {/* Player bar */}
            <div className="mt-3 rounded-xl border-[1.5px] border-ink bg-surface p-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="btn min-h-[44px] btn-primary btn-sm"
                  onClick={togglePlay}
                  disabled={audioLoading || (examMode && playCount >= 2 && !!audioUrl && !playing)}
                >
                  {audioLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {audioLoading ? "Loading…" : playing ? "Pause" : "Play audio"}
                </button>

                {/* Progress bar */}
                <div className="flex-1">
                  <input
                    type="range"
                    min={0}
                    max={duration || 1}
                    step={0.1}
                    value={currentTime}
                    onChange={seek}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-ink-soft">
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                {/* Speed pills */}
                <div className="flex gap-1">
                  <button
                    type="button"
                    className={`rounded-full border-[1.5px] border-ink px-2 py-1 text-xs font-semibold min-h-[32px] ${speed === 0.8 ? "bg-ink text-surface" : "bg-surface"}`}
                    onClick={() => setSpeed(0.8)}
                  >
                    0.8x
                  </button>
                  <button
                    type="button"
                    className={`rounded-full border-[1.5px] border-ink px-2 py-1 text-xs font-semibold min-h-[32px] ${speed === 1.0 ? "bg-ink text-surface" : "bg-surface"}`}
                    onClick={() => setSpeed(1.0)}
                  >
                    1.0x
                  </button>
                </div>
              </div>

              {/* Mode toggle */}
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  className={`rounded-full border-[1.5px] border-ink px-3 py-1 text-xs font-semibold min-h-[32px] ${examMode ? "bg-ink text-surface" : "bg-surface"}`}
                  onClick={() => setExamMode(true)}
                >
                  Exam Mode (Max 2 Plays)
                </button>
                <button
                  type="button"
                  className={`rounded-full border-[1.5px] border-ink px-3 py-1 text-xs font-semibold min-h-[32px] ${!examMode ? "bg-ink text-surface" : "bg-surface"}`}
                  onClick={() => setExamMode(false)}
                >
                  Practice Mode (Unlimited)
                </button>
              </div>
              {examMode ? (
                <p className="mt-1 text-xs text-ink-soft">Plays used: {playCount}/2</p>
              ) : null}
            </div>
          </div>

          {/* Dictation toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn min-h-[44px] btn-secondary btn-sm"
              onClick={() => setDictationMode((v) => !v)}
            >
              {dictationMode ? "Switch to Comprehension" : "Switch to Dictation Mode"}
            </button>
          </div>

          {dictationMode ? (
            <div className="card p-4 sm:p-5">
              <p className="mini-label">Dictation</p>
              <p className="mt-1 text-sm text-ink-soft">Type what you hear.</p>
              <textarea
                value={dictationText}
                onChange={(e) => setDictationText(e.target.value)}
                className="mt-2 w-full rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2 text-sm min-h-[120px]"
                placeholder="Type here…"
              />
            </div>
          ) : (
            <div className="card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="mini-label">Questions</p>
                <button type="button" className="btn min-h-[44px] btn-secondary btn-sm" onClick={() => setShowQuestionTranslations((v) => !v)}>
                  {showQuestionTranslations ? "Hide English" : "Show English translation"}
                </button>
              </div>
              <div className="mt-2 space-y-4">
                {data.exercises.map((ex, i) => {
                  const userAns = answers[i] ?? "";
                  const isCorrectResult = checked[i] ? isCorrect(i) : null;
                  return (
                    <div key={i} className="space-y-2 rounded-xl border-[1.5px] border-ink bg-surface p-3">
                      <p className="text-sm font-medium">{i + 1}. {ex.question}</p>
                      {showQuestionTranslations && ex.questionEn ? (
                        <p className="text-xs text-ink-soft">{ex.questionEn}</p>
                      ) : null}

                      {ex.type === "mcq" ? (
                        <div className="space-y-1">
                          {ex.options.map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => {
                                if (!checked[i]) {
                                  setAnswers((prev) => ({ ...prev, [i]: opt.label }));
                                }
                              }}
                              className={`w-full rounded-lg border-[1.5px] border-ink px-3 py-2 text-left text-sm min-h-[44px] transition-colors ${
                                checked[i]
                                  ? opt.label === ex.answer
                                    ? "bg-mint/30 border-mint-deep"
                                    : opt.label === userAns
                                      ? "bg-coral/20 border-coral-deep"
                                      : "bg-surface"
                                  : userAns === opt.label
                                    ? "bg-ink/10"
                                    : "bg-surface hover:bg-ink/5"
                              }`}
                            >
                              <span className="font-bold mr-2">{opt.label}.</span> {opt.text}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          {[trueLabel, falseLabel].map((label) => {
                            const val = label === trueLabel ? "true" : "false";
                            const correctVal = ex.answer.toLowerCase().includes("richtig") || ex.answer.toLowerCase().includes("true") || ex.answer.toLowerCase().includes("vrai") || ex.answer.toLowerCase().includes("verdadero") || ex.answer.toLowerCase().includes("vero") ? "true" : "false";
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() => {
                                  if (!checked[i]) {
                                    setAnswers((prev) => ({ ...prev, [i]: val }));
                                  }
                                }}
                                className={`flex-1 rounded-lg border-[1.5px] border-ink px-3 py-2 text-sm font-semibold min-h-[44px] transition-colors ${
                                  checked[i]
                                    ? val === correctVal
                                      ? "bg-mint/30 border-mint-deep"
                                      : val === (answers[i] ?? "")
                                        ? "bg-coral/20 border-coral-deep"
                                        : "bg-surface"
                                    : (answers[i] ?? "") === val
                                      ? "bg-ink/10"
                                      : "bg-surface hover:bg-ink/5"
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        className="btn min-h-[44px] btn-secondary btn-sm"
                        onClick={() => checkAnswer(i)}
                        disabled={checked[i] || !(answers[i] ?? "").trim()}
                      >
                        Check
                      </button>

                      {checked[i] ? (
                        <div className={`text-xs ${isCorrectResult ? "text-mint-deep" : "text-coral-deep"}`}>
                          <p className="font-semibold">{isCorrectResult ? "Correct!" : "Not quite."}</p>
                          {!isCorrectResult ? <p>Answer: {ex.answer}</p> : null}
                          {ex.proof ? (
                            <p className="mt-1 text-ink-soft italic">Proof: &ldquo;{ex.proof}&rdquo;</p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : null}

      {data ? (
        <div className="mt-4 space-y-4">
          {data.vocabulary.length > 0 ? (
            <div className="card p-4 sm:p-5">
              <p className="mini-label">Vocabulary</p>
              <ul className="mt-2 space-y-1 text-sm">
                {data.vocabulary.map((v, i) => {
                  const word = v.split(" - ")[0]?.trim() ?? v;
                  return (
                    <li key={i} className="flex items-center justify-between gap-2">
                      <span>{v}</span>
                      <button
                        type="button"
                        className="btn min-h-[32px] btn-secondary btn-sm text-xs"
                        onClick={() => void saveWord(word, i)}
                        disabled={savedWords.has(i)}
                      >
                        {savedWords.has(i) ? "Saved" : "+ Save Word"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div className="card p-4 sm:p-5">
            <button type="button" className="btn min-h-[44px] btn-secondary btn-sm" onClick={() => setRevealed((v) => !v)}>
              {revealed ? "Hide text" : `Reveal ${languageRef.name} text`}
            </button>
            {revealed ? (
              <div className="mt-3 space-y-2">
                <p className="text-sm leading-relaxed">{data.text}</p>
                <button
                  type="button"
                  className="btn min-h-[32px] btn-ghost btn-sm text-xs"
                  onClick={() => setShowTranslation((v) => !v)}
                >
                  {showTranslation ? "Hide translation" : "Show English translation"}
                </button>
                {showTranslation ? (
                  <p className="text-xs text-ink-soft">{data.translation}</p>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-6">
        <Link href="/" className="btn min-h-[44px] btn-ghost btn-sm"><ArrowRight className="h-4 w-4 rotate-180" /> Home</Link>
      </div>
    </div>
  );
}
