"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, Play } from "lucide-react";
import { speakText, unlockAudio } from "@/lib/speech-client";
import { useLanguageContext } from "@/lib/language-context";
import { VoiceToggle } from "@/components/VoiceToggle";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

interface Exercise {
  question: string;
  questionEn: string;
  answer: string;
}

interface ExerciseData {
  title: string;
  text: string;
  translation: string;
  exercises: Exercise[];
  vocabulary: string[];
}

export function HoerenClient() {
  const [level, setLevel] = useState<string>("B1");
  const [topic, setTopic] = useState<string>("everyday life");
  const [data, setData] = useState<ExerciseData | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [answers, setAnswers] = useState<string[]>([]);
  const [checked, setChecked] = useState<boolean[]>([]);
  const [showQuestionTranslations, setShowQuestionTranslations] = useState(false);
  const [gradeResult, setGradeResult] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const [library, setLibrary] = useState<{ id: string; title: string; topics: { id: string; title: string; text: string }[] }[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>("");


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

  async function load() {
    setLoading(true);
    setNotice(null);
    setRevealed(false);
    setAnswers([]);
    setChecked([]);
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
            if (typeof e === "string") return { question: e, questionEn: "", answer: "" };
            const o = e as Record<string, unknown>;
            return {
              question: String(o.question ?? o.q ?? ""),
              questionEn: String(o.questionEn ?? o.question_en ?? o.questionEnglish ?? ""),
              answer: String(o.answer ?? o.a ?? ""),
            };
          })
        : [];
      setData({
        title: json.title ?? "Listening exercise",
        text: json.text ?? "",
        translation: json.translation ?? "",
        exercises,
        vocabulary: Array.isArray(json.vocabulary) ? json.vocabulary : [],
      });
      setAnswers(exercises.map(() => ""));
      setChecked(exercises.map(() => false));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not load exercise.");
    } finally {
      setLoading(false);
    }
  }

  async function play() {
    if (!data?.text) return;
    unlockAudio();
    setPlaying(true);
    try {
      await speakText({
        text: data.text,
        language: languageRef,
        gender: voiceGender,
        onEnd: () => setPlaying(false),
      });
    } finally {
      setPlaying(false);
    }
  }

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function gradeAll() {
    if (!data) return;
    setGrading(true);
    setGradeResult(null);
    try {
      const qa = data.exercises.map((ex, i) => `Q${i + 1}: ${ex.question}\nExpected: ${ex.answer}\nUser: ${answers[i] ?? ""}`).join("\n\n");
      const context = {
        language: languageRef,
        level,
        tease: "playful",
        mode: "free",
        history: [],
      };
      const res = await fetch("/api/tutor/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context,
          text: `Grade my answers for this ${level} listening exercise. Text: ${data.text}\n\n${qa}\n\nExplain any mistakes in ${languageRef.name} (with English gloss).`,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not grade.");
      setGradeResult(json.reply ?? "No feedback.");
    } catch (e) {
      setGradeResult(e instanceof Error ? e.message : "Could not grade.");
    } finally {
      setGrading(false);
    }
  }

  function checkAnswer(i: number) {
    setChecked((prev) => {
      const next = [...prev];
      next[i] = true;
      return next;
    });
  }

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
          <div className="card p-4 sm:p-5">
            <p className="mini-label">Exercise</p>
            <h2 className="mt-1 font-display text-xl font-bold">{data.title}</h2>
            <p className="mt-2 text-sm text-ink-soft">Listen to the {languageRef.name} audio, then answer the questions.</p>
            <button type="button" className="btn min-h-[44px] btn-primary btn-sm mt-3" onClick={() => void play()} disabled={playing}>
              <Play className="h-4 w-4" /> {playing ? "Playing…" : "Play audio"}
            </button>
          </div>

          <div className="card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="mini-label">Questions</p>
              <button type="button" className="btn min-h-[44px] btn-secondary btn-sm" onClick={() => setShowQuestionTranslations((v) => !v)}>
                {showQuestionTranslations ? "Hide English" : "Show English translation"}
              </button>
            </div>
            <div className="mt-2 space-y-3">
              {data.exercises.map((ex, i) => {
                const isCorrect = checked[i] && answers[i].trim().toLowerCase() === ex.answer.trim().toLowerCase();
                return (
                  <div key={i} className="space-y-1">
                    <p className="text-sm font-medium">{i + 1}. {ex.question}</p>
                    {showQuestionTranslations && ex.questionEn ? (
                      <p className="text-xs text-ink-soft">{ex.questionEn}</p>
                    ) : null}
                    <div className="flex gap-2">
                      <input
                        value={answers[i] ?? ""}
                        onChange={(e) => {
                          const next = [...answers];
                          next[i] = e.target.value;
                          setAnswers(next);
                        }}
                        className="flex-1 rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2 min-h-[44px] text-sm"
                        placeholder="Your answer…"
                      />
                      <button type="button" className="btn min-h-[44px] btn-secondary btn-sm" onClick={() => checkAnswer(i)}>
                        Check
                      </button>
                    </div>
                    {checked[i] ? (
                      <p className={`text-xs ${isCorrect ? "text-mint-deep" : "text-coral-deep"}`}>
                        {isCorrect ? "Correct!" : `Not quite. Answer: ${ex.answer}`}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              className="btn min-h-[44px] btn-primary btn-sm mt-3"
              disabled={grading || data.exercises.length === 0}
              onClick={() => void gradeAll()}
            >
              {grading ? "Grading…" : "Check Answers with AI"}
            </button>
            {gradeResult ? (
              <div className="mt-3 rounded-xl border-[1.5px] border-ink bg-surface p-3 text-sm whitespace-pre-wrap">{gradeResult}</div>
            ) : null}
          </div>

          {data.vocabulary.length > 0 ? (
            <div className="card p-4 sm:p-5">
              <p className="mini-label">Vocabulary</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {data.vocabulary.map((v, i) => <li key={i}>{v}</li>)}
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
                <p className="text-xs text-ink-soft">{data.translation}</p>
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
