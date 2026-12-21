"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { useAuth } from "@/components/AuthProvider";
import { getLevelTestQuestions, levelFromScore, levelLabel, shuffleQuestions } from "@/lib/level-test-bank";
import type { PlacementQuestion } from "@/lib/level-test-bank";

type Answer = Record<number, number>;

function weakestTopic(questions: PlacementQuestion[], answers: Answer): string {
  const topicWrong: Record<string, { wrong: number; total: number }> = {};
  questions.forEach((q) => {
    if (!topicWrong[q.topic]) topicWrong[q.topic] = { wrong: 0, total: 0 };
    topicWrong[q.topic].total += 1;
    if (answers[q.id] !== q.answerIndex) topicWrong[q.topic].wrong += 1;
  });
  let worst = "";
  let worstRate = -1;
  Object.entries(topicWrong).forEach(([topic, stats]) => {
    if (stats.total === 0) return;
    const rate = stats.wrong / stats.total;
    if (rate > worstRate) {
      worstRate = rate;
      worst = topic;
    }
  });
  return worst || "General";
}


export default function LevelTestStart() {
  const { languageCode, targetConfig } = useLanguageContext();
  const auth = useAuth();
  const nativeLanguage = auth.user?.nativeLanguage ?? "en";
  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Answer>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; level: string; weak: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setAnswers({});
      setSubmitted(false);
      setResult(null);
      try {
        const res = await fetch("/api/level-test/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ languageCode, nativeLanguage }),
        });
        const json = await res.json().catch(() => ({}));
        if (!cancelled && Array.isArray(json.questions)) {
          setQuestions(json.questions);
        } else if (!cancelled) {
          const fallback = getLevelTestQuestions(languageCode);
          setQuestions(shuffleQuestions(fallback));
        }
      } catch {
        if (!cancelled) {
          const fallback = getLevelTestQuestions(languageCode);
          setQuestions(shuffleQuestions(fallback));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [languageCode, nativeLanguage]);

  function handleAnswer(questionId: number, optionIndex: number) {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }

  function allAnswered(): boolean {
    return questions.every((q) => answers[q.id] !== undefined);
  }

  function calculateScore(): number {
    return questions.filter((q) => answers[q.id] === q.answerIndex).length;
  }

  async function handleSubmit() {
    if (!allAnswered()) return;
    setSubmitting(true);
    try {
      const score = calculateScore();
      const level = levelFromScore(score);
      const weak = weakestTopic(questions, answers);
      try {
        localStorage.setItem(
          "say-it-again:level-test",
          JSON.stringify({ score, level, weakest: weak, languageCode, at: Date.now() }),
        );
      } catch {
        // ignore
      }
      setResult({ score, level, weak });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  function retake() {
    setAnswers({});
    setSubmitted(false);
    setResult(null);
    const fallback = getLevelTestQuestions(languageCode);
    setQuestions(shuffleQuestions(fallback));
  }

  const languageName = targetConfig.name;

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
          <p className="text-sm text-ink-soft">Loading questions…</p>
        </main>
      </>
    );
  }

  if (questions.length === 0) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
          <p className="text-sm text-ink-soft">No level test questions for {targetConfig.name} yet.</p>
          <p className="mt-2 text-ink-soft">Level test questions are available for German, French, Spanish, Italian, Portuguese, Japanese, and Arabic. Switch the target language to try again.</p>
        </main>
      </>
    );
  }

  if (submitted && result) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
          <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
            <div className="flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)] inline-flex">
              <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
              Level test result
            </div>
            <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
              Your {languageName} level:
              <span className="text-[var(--brand-primary)]"> {result.level} · {levelLabel(result.level)}</span>
            </h1>
            <p className="mt-4 text-base leading-relaxed text-surface/80">
              You scored <strong>{result.score} of {questions.length}</strong>. Your weakest topic is{" "}
              <strong>{result.weak}</strong>.
            </p>
          </section>

          <section className="mt-10 card border-t-[10px] p-5 sm:p-6">
            <h2 className="font-display text-2xl uppercase tracking-tight text-surface">Review your answers</h2>
            <div className="mt-6 space-y-4">
              {questions.map((q) => {
                const userIdx = answers[q.id];
                const correct = userIdx === q.answerIndex;
                return (
                  <div key={q.id} className="rounded-[0.25rem] border-2 p-3 sm:p-4">
                    <p className="text-sm font-bold text-ink-soft">{q.id}. {q.question}</p>
                    <div className="mt-2 text-sm text-ink">
                      Your answer:&nbsp;
                      <span className={`font-bold ${correct ? "text-green" : "text-coral"}`}>
                        {q.options[userIdx ?? -1] ?? "—"}
                      </span>{" "}
                      {correct ? "" : `(correct: ${q.options[q.answerIndex]})`}
                    </div>
                    <p className="mt-1 text-xs text-ink-soft/80">
                      {q.level} · {q.topic}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="mt-10 card border-t-[10px] p-5 sm:p-6">
            <h2 className="font-display text-2xl uppercase tracking-tight text-surface">Next step</h2>
            <p className="mt-2 text-base text-ink-soft">
              Start a lesson at your level to practice {result.weak.toLowerCase()}.
            </p>
            <div className="mt-6 flex gap-3">
              <a href={`/learn?topic=${encodeURIComponent(result.weak)}`} className="btn btn-primary min-h-[44px]">
                Practice {result.weak}
              </a>
              <button
                type="button"
                onClick={retake}
                className="btn btn-secondary min-h-[44px]"
              >
                Retake test
              </button>
            </div>
          </section>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
          <div className="flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)] inline-flex">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Level test · {targetConfig.flag} {languageName}
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            Find your {languageName} <span className="text-[var(--brand-primary)]">level in 10 questions</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-surface/80">
            Answer ten grammar and vocabulary questions from A1 to B2. Get your estimated CEFR level,
            your weakest topic, and a one-click jump to a matching lesson.
          </p>
        </section>

        <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }} className="mt-10 space-y-6">
          <div className="flex items-center justify-between text-[0.68rem] font-bold uppercase tracking-[0.12em] text-surface">
            <span>Question 1 of {questions.length}</span>
          </div>
          <div className="h-1 w-full rounded-full border-2 border-surface/30 bg-ink/10">
            <div
              className="h-full rounded-full border-2 border-[var(--brand-border)] bg-[var(--brand-primary)]"
              style={{ width: `${((Object.keys(answers).length / questions.length) * 100).toFixed(0)}%` }}
            />
          </div>

          <div className="space-y-8">
            {questions.map((q) => (
              <section key={q.id} className="card p-5 sm:p-6 rounded-[0.5rem]">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-ink-soft">
                    {q.id} of {questions.length} · {q.level}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-surface">{q.topic}</span>
                </div>
                <p className="mb-4 text-base font-semibold text-ink">{q.question}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, i) => {
                    const selected = answers[q.id] === i;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAnswer(q.id, i)}
                        className={`flex items-center gap-2 rounded-[0.25rem] border-2 px-4 py-3 text-left text-sm font-bold transition-colors ${
                          selected
                            ? "border-[var(--brand-border)] bg-[var(--brand-primary)]/10 text-ink"
                            : "border-surface/50 text-ink-soft hover:border-surface"
                        }`}
                      >
                        <span
                          className={`shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center text-[10px] font-bold ${
                            selected
                              ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                              : "border-surface/50 text-ink-soft"
                          }`}
                          aria-hidden="true"
                        >
                          {String.fromCharCode(65 + i)}
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <div className="mt-10 flex items-center justify-between">
            <button
              type="button"
              disabled={!allAnswered()}
              className="btn btn-secondary min-h-[44px] disabled:opacity-50 disabled:pointer-events-none"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              Back to top
            </button>
            <button
              type="submit"
              disabled={!allAnswered() || submitting}
              className={`btn btn-primary min-h-[44px] flex items-center gap-2 ${
                !allAnswered() ? "opacity-50 pointer-events-none" : ""
              }`}
            >
              {submitting ? "Scoring..." : "See my result"}
            </button>
          </div>

          {!allAnswered() && (
            <p className="mt-4 text-sm text-coral">
              Please answer all questions before submitting.
            </p>
          )}
        </form>
      </main>
    </>
  );
}