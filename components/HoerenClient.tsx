"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, Play, Pause } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { VoiceToggle } from "@/components/VoiceToggle";
import { JaVoiceStyleToggle } from "@/components/JaVoiceStyleToggle";
import { AudioPlayer } from "@/components/AudioPlayer";
import { QuestionCard } from "@/components/QuestionCard";
import { getBrowserLocale } from "@/src/config/voices";
import { registerAudioOwner, stopOtherAudio } from "@/lib/audio-bus";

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

  const { resolveLanguage, voiceGender, jaVoiceStyle, skillLabels } = useLanguageContext();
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
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration);
    const onEnded = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    const unregister = registerAudioOwner("hoeren", () => {
      audio.pause();
      setPlaying(false);
    });
    return () => {
      unregister();
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
    };
  }, []);

  // Update playback rate when speed changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  const synthProgressTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const synthUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const synthStartTime = useRef<number>(0);
  const synthDuration = useRef<number>(0);

  function stopSynthProgress() {
    if (synthProgressTimer.current) {
      clearInterval(synthProgressTimer.current);
      synthProgressTimer.current = null;
    }
  }

  function estimateDurationSec(text: string, rate: number): number {
    const charsPerSec = 4.5 * rate;
    return Math.max(1, Math.ceil(text.length / charsPerSec));
  }

  function speakWithBrowserSynthesis(txt: string, rate: number): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    if (!synth) return;
    stopOtherAudio("hoeren");
    audioRef.current?.pause();
    synth.cancel();
    stopSynthProgress();

    // Use the registry's BCP-47 browser locale for this language
    const locale = getBrowserLocale(languageRef.code) || "en-US";

    const availableVoices = synth.getVoices();
    const matchingVoices = availableVoices.filter(
      (voice) => voice.lang && voice.lang.startsWith(languageRef.code)
    );

    if (matchingVoices.length === 0) {
      setNotice("No voice available for this language.");
      setAudioLoading(false);
      setPlaying(false);
      return;
    }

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

    const utterance = new SpeechSynthesisUtterance(txt);
    utterance.voice = voice;
    utterance.lang = locale;
    utterance.rate = rate;
    utterance.pitch = 1;

    synthDuration.current = estimateDurationSec(txt, rate);
    setDuration(synthDuration.current);
    synthStartTime.current = Date.now();
    let elapsed = 0;

    synthUtteranceRef.current = utterance;

    utterance.onend = () => {
      stopSynthProgress();
      setPlaying(false);
      setCurrentTime(0);
      synthUtteranceRef.current = null;
    };
    utterance.onerror = () => {
      stopSynthProgress();
      setPlaying(false);
      setCurrentTime(0);
      synthUtteranceRef.current = null;
    };

    synth.speak(utterance);
    setPlaying(true);

    synthProgressTimer.current = setInterval(() => {
      elapsed = (Date.now() - synthStartTime.current) / 1000;
      if (elapsed >= synthDuration.current) {
        stopSynthProgress();
        setPlaying(false);
        setCurrentTime(synthDuration.current);
      } else {
        setCurrentTime(elapsed);
      }
    }, 100);
  }

  async function loadAudio() {
    if (!data?.text) return;
    if (examMode && playCount >= 2) return;
    stopOtherAudio("hoeren");
    setAudioLoading(true);
    try {
      // Build dialogue if available, otherwise single text
      const body: Record<string, unknown> = {
        language: languageRef,
        gender: voiceGender,
        ...(jaVoiceStyle ? { jaVoiceStyle } : {}),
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

      const contentType = res.headers.get("content-type") ?? "";

      if (contentType.includes("audio/")) {
        // Server returned real audio/mpeg bytes
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        if (audioRef.current) {
          stopOtherAudio("hoeren");
          audioRef.current.src = url;
          audioRef.current.playbackRate = speed;
          await audioRef.current.play();
          setPlayCount((c) => c + 1);
        }
      } else {
        // { useBrowserFallback: true } or any non-audio reply: use the browser voice.
        speakWithBrowserSynthesis(data.text, speed);
        setPlayCount((c) => c + 1);
      }
    } catch (e) {
      // /api/tts threw or network failed — use browser speechSynthesis, no error shown
      speakWithBrowserSynthesis(data.text, speed);
      setPlayCount((c) => c + 1);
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
      // A fresh play is one starting from the beginning or after the track ended.
      // Resuming after a pause does not count as a new play.
      const isFreshPlay = audioRef.current.ended || audioRef.current.currentTime === 0;
      if (examMode && isFreshPlay && playCount >= 2) {
        return; // exam mode: no replay after 2 plays
      }
      if (isFreshPlay) {
        setPlayCount((c) => c + 1);
      }
      stopOtherAudio("hoeren");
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
    setData(null);
    try {
      let sourceText = "";
      for (const s of library) {
        const t = s.topics.find((x) => x.id === selectedTopic);
        if (t) { sourceText = t.text ?? ""; break; }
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
  }, [languageRef.code, level]);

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
          <JaVoiceStyleToggle />
          <label className="text-xs font-semibold text-white/60">Level</label>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="rounded-full border-[1.5px] border-white/10 bg-white/5 px-3 py-1.5 text-sm min-h-[44px]">
            {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="card p-4 sm:p-5">
        <label className="text-xs font-semibold text-white/60">Topic</label>
        <div className="mt-1 flex gap-2">
          <input value={topic} onChange={(e) => setTopic(e.target.value)} className="flex-1 rounded-xl border-[1.5px] border-white/10 bg-white/5 px-3 py-2 min-h-[44px] text-sm" placeholder="everyday life" />
          <button type="button" className="btn min-h-[44px] btn-primary btn-sm" onClick={() => void load()} disabled={loading}>
            {loading ? "Loading…" : "New exercise"}
          </button>
        </div>
      </div>

      <div className="card mt-3 p-3">
        <label className="text-xs font-semibold text-white/60">Book source (optional)</label>
        <select value={selectedTopic} onChange={(e) => setSelectedTopic(e.target.value)} className="mt-1 w-full rounded-xl border-[1.5px] border-white/10 bg-white/5 px-3 py-2 min-h-[44px] text-sm">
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

      {notice ? <p className="mt-3 text-sm text-red-400">{notice}</p> : null}

      {loading && !data ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-white/60"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : null}

      {data ? (
        <div className="mt-6 space-y-4">
          {/* Audio Player */}
          <div className="card p-4 sm:p-5">
            <p className="mini-label">Exercise</p>
            <h2 className="mt-1 font-display text-xl font-bold">{data.title}</h2>
            <p className="mt-2 text-sm text-white/60">Listen to the {languageRef.name} audio, then answer the questions.</p>

            {/* Player bar */}
            <div className="mt-3">
              <AudioPlayer
                audioUrl={audioUrl}
                audioLoading={audioLoading}
                playing={playing}
                currentTime={currentTime}
                duration={duration}
                speed={speed}
                examMode={examMode}
                playCount={playCount}
                onTogglePlay={togglePlay}
                onSeek={seek}
                onSpeedChange={setSpeed}
                onExamModeChange={setExamMode}
                formatTime={formatTime}
              />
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
              <p className="mt-1 text-sm text-white/60">Type what you hear.</p>
              <textarea
                value={dictationText}
                onChange={(e) => setDictationText(e.target.value)}
                className="mt-2 w-full rounded-xl border-[1.5px] border-white/10 bg-white/5 px-3 py-2 text-sm min-h-[120px]"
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
                {data.exercises.map((ex, i) => (
                  <QuestionCard
                    key={i}
                    exercise={ex}
                    index={i}
                    userAns={answers[i] ?? ""}
                    checked={checked}
                    answers={answers}
                    setAnswers={setAnswers}
                    checkAnswer={checkAnswer}
                    isCorrect={isCorrect}
                    showQuestionTranslations={showQuestionTranslations}
                    trueLabel={trueLabel}
                    falseLabel={falseLabel}
                  />
                ))}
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
                  <p className="text-xs text-white/60">{data.translation}</p>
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
