"use client";

import { useEffect, useState } from "react";
import { GraduationCap, LoaderCircle, Volume2 } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { speakText } from "@/lib/speech-client";

// Shared lesson schema - enforced in AI prompt and used by frontend
interface LessonData {
  title: string;
  description: string;
  phrases: { german: string; english: string; context?: string }[];
  grammarPoints: string[];
  registerComparison: { formal: { german: string; english: string }; casual: { german: string; english: string } };
  exercises: { prompt: string; hint?: string; sampleAnswer: string }[];
  speakingTask: { scenario: string; expected: string };
  language?: string;
  level?: string;
  note?: string;
}

interface LessonStage {
  id: string;
  title: string;
  content: string;
}

export function LearnClient() {
  const language = useLanguageContext();
  const [topic, setTopic] = useState("Everyday conversation");
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [drillAnswers, setDrillAnswers] = useState<Record<number, string>>({});
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    try {
      const topicParam = new URLSearchParams(window.location.search).get("topic");
      if (topicParam) setTopic(topicParam.slice(0, 80));
    } catch {
      // ignore
    }
  }, []);

  // Defensive mapping: map AI JSON to LessonData, handling varied key names
  function mapLessonData(raw: any): LessonData {
    // Map phrases: handle both {german, english, context} and {target, english, natural} schemas
    const rawPhrases = raw?.phrases ?? [];
    const phrases: { german: string; english: string; context?: string }[] = rawPhrases.map((p: any) => ({
      german: p?.german ?? p?.target ?? "",
      english: p?.english ?? "",
      context: p?.context ?? p?.natural ?? undefined,
    }));
    // Map grammar: handle both string and array
    const grammarPoints: string[] = Array.isArray(raw?.grammarPoints ?? raw?.grammar)
      ? [...raw.grammarPoints ?? raw.grammar]
      : [raw?.grammar ?? raw?.grammarPoints ?? ""];
    // Map register comparison: handle varied key names
    const registerComparison = {
      formal: { german: raw?.registerComparison?.formal?.german ?? raw?.formal?.german ?? "", english: raw?.registerComparison?.formal?.english ?? raw?.formal?.english ?? "" },
      casual: { german: raw?.registerComparison?.casual?.german ?? raw?.casual?.german ?? "", english: raw?.registerComparison?.casual?.english ?? raw?.casual?.english ?? "" },
    };
    // Map exercises: handle both {prompt, hint, sampleAnswer} and {prompt, answer} schemas
    const rawExercises = raw?.exercises ?? raw?.drills ?? [];
    const exercises: { prompt: string; hint?: string; sampleAnswer: string }[] = rawExercises.map((e: any) => ({
      prompt: e?.prompt ?? e?.question ?? "",
      hint: e?.hint ?? undefined,
      sampleAnswer: e?.sampleAnswer ?? e?.answer ?? "",
    }));
    // Map speaking task
    const speakingTask = {
      scenario: raw?.speakingTask?.scenario ?? raw?.scenario ?? "",
      expected: raw?.speakingTask?.expected ?? raw?.expected ?? "",
    };
    // Return mapped data with defaults
    return {
      title: raw?.title ?? "Lesson",
      description: raw?.description ?? "",
      phrases,
      grammarPoints,
      registerComparison,
      exercises: exercises.slice(0, 3),
      speakingTask,
    } as LessonData;
  }

  async function generate() {
    setLoading(true);
    setError(null);
    setCompleted(false);
    setStageIndex(0);
    setDrillAnswers({});
    try {
      const ref = language.resolveLanguage();
      const res = await fetch("/api/learn/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: ref, level: language.level, topic }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not load lesson.");
      // Map the AI response to our strict schema
      setLesson(mapLessonData(json));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load lesson.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language.languageCode, language.level]);

  async function play(text: string) {
    if (!text) return;
    const ref = language.resolveLanguage();
    await speakText({ text, language: ref, gender: language.voiceGender });
  }

  async function markComplete() {
    const chapter = `${lesson?.title ?? topic} (${language.level})`;
    await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetLanguage: language.languageCode, cefrLevel: language.level, completedChapter: chapter }),
    }).catch(() => undefined);
    setCompleted(true);
  }

  // Use mapped lesson data instead of direct access
  const lessonData = lesson ?? { title: "Lesson", description: "", phrases: [], grammarPoints: [], registerComparison: { formal: { german: "", english: "" }, casual: { german: "", english: "" } }, exercises: [], speakingTask: { scenario: "", expected: "" } };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <GraduationCap className="h-6 w-6" />
        <h1 className="font-display text-2xl uppercase">Learn</h1>
        <input
          className="rounded-xl border-2 border-ink bg-surface px-3 py-2 text-sm"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Topic"
        />
        <button type="button" className="btn btn-primary btn-sm" onClick={generate} disabled={loading}>
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Generate lesson"}
        </button>
      </div>

      {error ? <p className="text-sm text-coral-deep">{error}</p> : null}

      {lessonData ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="card p-4">
              <p className="eyebrow">{lessonData.language ?? "German"} · {lessonData.level ?? "A1"}</p>
              <h2 className="mt-2 font-display text-xl uppercase">{lessonData.title}</h2>
              <div className="mt-4 flex flex-col gap-2">
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border-2 border-ink bg-surface p-3">
                    <p className="mini-label">Formal / Exam</p>
                    <p className="mt-1 text-sm font-bold">{lessonData.registerComparison?.formal?.german ?? ""} — {lessonData.registerComparison?.formal?.english ?? ""}</p>
                  </div>
                  <div className="rounded-xl border-2 border-ink bg-surface p-3">
                    <p className="mini-label">Everyday Casual</p>
                    <p className="mt-1 text-sm font-bold">{lessonData.registerComparison?.casual?.german ?? ""} — {lessonData.registerComparison?.casual?.english ?? ""}</p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStageIndex((i) => Math.max(0, i - 1))} disabled={stageIndex === 0}>
                  Previous
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setStageIndex((i) => Math.min((lesson?.phrases?.length ?? 1) - 1, i + 1))} disabled={stageIndex === (lesson?.phrases?.length ?? 1) - 1}>
                  Next
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={markComplete} disabled={completed}>
                  {completed ? "Completed" : "Mark chapter complete"}
                </button>
              </div>
            </div>
          </aside>
          <section className="lg:col-span-9">
            <div className="card p-5 sm:p-7">
              <h3 className="font-display text-2xl uppercase">{lessonData.title}</h3>
              <p className="mt-2 text-sm text-ink-soft">{lessonData.description}</p>

              {lessonData.phrases && lessonData.phrases.length > 0 && (
                <div className="mt-4 space-y-2">
                  {lessonData.phrases.map((phrase, i) => (
                    <div key={i} className="rounded-xl border-2 border-ink bg-canvas p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold">{phrase.german}</p>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => play(phrase.german)}>
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-xs text-ink-soft">{phrase.english}{phrase.context ? " Casual: " + phrase.context : ""}</p>
                    </div>
                  ))}
                </div>
              )}

              {lessonData.grammarPoints && lessonData.grammarPoints.length > 0 && (
                <p className="mt-4 text-sm"><strong>Grammar:</strong> {lessonData.grammarPoints.join()}</p>
              )}

              {lessonData.exercises && lessonData.exercises.length > 0 && (
                <div className="mt-4 space-y-3">
                  {lessonData.exercises.map((exercise, i) => (
                    <div key={i} className="rounded-xl border-2 border-ink bg-canvas p-3">
                      <p className="text-sm font-bold">{exercise.prompt}</p>
                      <input
                        className="mt-2 w-full rounded-xl border-2 border-ink bg-surface px-3 py-2 text-sm"
                        value={drillAnswers[i] ?? ""}
                        onChange={(e) => setDrillAnswers((prev) => ({ ...prev, [i]: e.target.value }))}
                        placeholder="Type your answer"
                      />
                      {drillAnswers[i] ? <p className="mt-1 text-xs text-ink-soft">Model: {exercise.sampleAnswer}</p> : null}
                    </div>
                  ))}
                </div>
              )}

              {lessonData.speakingTask && (
                <div className="mt-4 rounded-xl border-2 border-ink bg-canvas p-3">
                  <p className="text-sm font-bold">{lessonData.speakingTask?.scenario}</p>
                  {lessonData.speakingTask?.expected ? <p className="mt-1 text-xs text-ink-soft">Expected: {lessonData.speakingTask?.expected}</p> : null}
                </div>
              )}

              {lessonData.note ? <p className="mt-2 text-xs text-ink-soft">{lessonData.note}</p> : null}

              <div className="mt-6 flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStageIndex((i) => Math.max(0, i - 1))} disabled={stageIndex === 0}>
                  Previous
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setStageIndex((i) => Math.min((lesson?.phrases?.length ?? 1) - 1, i + 1))} disabled={stageIndex === (lesson?.phrases?.length ?? 1) - 1}>
                  Next
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={markComplete} disabled={completed}>
                  {completed ? "Completed" : "Mark chapter complete"}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : loading ? (
        <p className="flex items-center gap-2 text-sm text-ink-soft"><LoaderCircle className="h-4 w-4 animate-spin" /> Generating lesson…</p>
      ) : null}
    </div>
  );
}