"use client";

import { useEffect, useRef, useState } from "react";
import { GraduationCap, LoaderCircle, Volume2 } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { speakText } from "@/lib/speech-client";
import { normalizeLesson, type GuidedLesson } from "@/lib/lesson";
import { KeyExpressionsGrid } from "@/components/KeyExpressionsGrid";
import { RegisterCompareCard } from "@/components/RegisterCompareCard";
import { GrammarSpotlightCard } from "@/components/GrammarSpotlightCard";
import { PracticeDrillsSection } from "@/components/PracticeDrillsSection";

export function LearnClient() {
  const language = useLanguageContext();
  const isRtl = language.languageCode === "ar";
  const isJa = language.languageCode === "ja";
  const [topic, setTopic] = useState("Everyday conversation");
  const [lesson, setLesson] = useState<GuidedLesson | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stageIndex, setStageIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showTranslations, setShowTranslations] = useState(true);
  const [showFurigana, setShowFurigana] = useState(true);
  const requestId = useRef(0);

  async function generate(selectedTopic = topic) {
    const id = ++requestId.current;
    setLoading(true); setError(null); setLesson(null); setCompleted(false); setStageIndex(0);
    try {
      const ref = language.resolveLanguage();
      const res = await fetch("/api/learn/lesson", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ language: ref, level: language.level, topic: selectedTopic }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not load lesson.");
      const next = normalizeLesson(json, { language: ref.name, level: language.level });
      if (id === requestId.current) setLesson(next);
    } catch (e) {
      if (id === requestId.current) setError(e instanceof Error ? e.message : "Could not load lesson.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  useEffect(() => {
    const selectedTopic = new URLSearchParams(window.location.search).get("topic")?.slice(0, 80) || "Everyday conversation";
    setTopic(selectedTopic);
    void generate(selectedTopic);
    return () => { requestId.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language.languageCode, language.level]);

  async function play(text: string) {
    try { await speakText({ text, language: language.resolveLanguage(), gender: language.voiceGender }); }
    catch { setError("Could not play this phrase. Please try again."); }
  }

  async function markComplete() {
    if (!lesson || loading || saving) return;
    const id = requestId.current;
    setSaving(true); setError(null);
    try {
      const res = await fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetLanguage: language.languageCode, cefrLevel: language.level, completedChapter: lesson.title + " (" + language.level + ")" }) });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error?.message ?? "Could not save chapter progress. Please try again.");
      }
      if (id === requestId.current) setCompleted(true);
    } catch (e) { if (id === requestId.current) setError(e instanceof Error ? e.message : "Could not save progress."); }
    finally { setSaving(false); }
  }

  const stage = lesson?.stages[stageIndex];
  const dir = isRtl ? "rtl" : "ltr";

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10" dir={dir}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <GraduationCap className="h-6 w-6" aria-hidden="true" />
        <h1 className="font-display text-2xl uppercase break-words [overflow-wrap:anywhere]">Learn</h1>
        <input
          aria-label="Lesson topic"
          className="rounded-xl border-2 border-white/10 bg-white/5 px-3 py-2 text-sm min-h-[44px] min-w-0 break-words [overflow-wrap:anywhere]"
          value={topic}
          maxLength={80}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Topic"
          dir={dir}
        />
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void generate()} disabled={loading}>
          {loading ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Generating lesson…</> : "Generate lesson"}
        </button>
        {isJa ? (
          <button
            type="button"
            onClick={() => setShowFurigana((v) => !v)}
            className="btn btn-secondary btn-sm"
          >
            {showFurigana ? "Hide Romaji" : "Show Romaji"}
          </button>
        ) : null}
      </div>
      {error ? <p className="mb-4 text-sm text-red-400" role="alert">{error}</p> : null}
      {loading ? <p role="status" className="text-sm text-white/60">Generating your lesson…</p> : null}
      {lesson && stage ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <div className="card p-4">
              <p className="eyebrow">{lesson.language} · {lesson.level}</p>
              <h2 className="mt-2 font-display text-xl uppercase break-words [overflow-wrap:anywhere]">{lesson.title}</h2>
              <nav aria-label="Lesson stages" className="mt-4 flex flex-col gap-2">
                {lesson.stages.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-current={i === stageIndex ? "step" : undefined}
                    onClick={() => setStageIndex(i)}
                    className={`w-full text-left whitespace-normal break-words [overflow-wrap:anywhere] leading-snug px-3.5 py-3 rounded-xl flex items-start gap-3 transition-colors ${
                      i === stageIndex
                        ? "bg-[var(--accent-primary)] text-zinc-950 font-semibold"
                        : "bg-white/5 border border-white/10 text-white hover:bg-white/10"
                    }`}
                  >
                    <span className="shrink-0 inline-flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900/45 backdrop-blur-md border border-white/10 text-xs font-bold">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">{s.title}</span>
                  </button>
                ))}
              </nav>
            </div>
          </aside>
          <section
            key={stageIndex}
            className="lg:col-span-9 space-y-5 animate-[rise-in_0.3s_ease-out_both]"
            aria-label="Current lesson stage"
          >
            <div className="card p-5 sm:p-7">
              <p className="eyebrow">Stage {stageIndex + 1} of {lesson.stages.length}</p>
              <h3 className="mt-2 font-display text-2xl uppercase break-words [overflow-wrap:anywhere]">{stage.title}</h3>
              {stage.content ? (
                <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">{stage.content}</p>
              ) : null}
            </div>

            {stage.phrases.length > 0 ? (
              <KeyExpressionsGrid
                phrases={stage.phrases}
                showTranslations={showTranslations}
                onToggleTranslations={() => setShowTranslations((v) => !v)}
                onPlay={play}
                isRtl={isRtl}
                isJa={isJa}
                showFurigana={showFurigana}
              />
            ) : null}

            <RegisterCompareCard formal={stage.formal} casual={stage.casual} onPlay={play} isRtl={isRtl} isJa={isJa} showFurigana={showFurigana} />

            <GrammarSpotlightCard grammar={stage.grammar} isRtl={isRtl} />

            <PracticeDrillsSection
              drills={stage.drills}
              scenario={stage.scenario}
              expected={stage.expected}
              note={stage.note}
              stageIndex={stageIndex}
              onPlay={play}
              isRtl={isRtl}
            />

            {isJa && showFurigana ? (
              <div className="card p-4 text-xs text-[var(--text-caption)]">
                Romaji pronunciation helpers are shown beneath Japanese phrases when available.
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStageIndex((i) => Math.max(0, i - 1))} disabled={stageIndex === 0}>Previous</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setStageIndex((i) => Math.min(lesson.stages.length - 1, i + 1))} disabled={stageIndex >= lesson.stages.length - 1}>Next</button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void markComplete()} disabled={completed || saving}>{saving ? "Saving…" : completed ? "Completed" : "Mark chapter complete"}</button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
