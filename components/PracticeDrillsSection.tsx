"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, Volume2 } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import type { LessonStage } from "@/lib/lesson";

interface DrillResult {
  isCorrect: boolean;
  score: number;
  correctedSentence: string;
  feedback: string;
  tip: string;
}

interface PracticeDrillsSectionProps {
  drills: LessonStage["drills"];
  scenario: string;
  expected: string;
  note: string;
  stageIndex: number;
  onPlay: (text: string) => void;
  isRtl: boolean;
}

export function PracticeDrillsSection({ drills, scenario, expected, note, stageIndex, onPlay, isRtl }: PracticeDrillsSectionProps) {
  const language = useLanguageContext();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [results, setResults] = useState<Record<number, DrillResult>>({});
  const [checking, setChecking] = useState<Record<number, boolean>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [roleplayLoading, setRoleplayLoading] = useState(false);

  async function checkAnswer(i: number, prompt: string, sampleAnswer: string) {
    const userAnswer = (answers[i] ?? "").trim();
    if (!userAnswer) return;
    setChecking((p) => ({ ...p, [i]: true }));
    try {
      const res = await fetch("/api/learn/check-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetLanguage: language.languageCode,
          cefrLevel: language.level,
          prompt,
          userAnswer,
          grammarContext: sampleAnswer,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not check answer.");
      setResults((p) => ({ ...p, [i]: json as DrillResult }));
    } catch {
      setResults((p) => ({
        ...p,
        [i]: { isCorrect: false, score: 0, correctedSentence: "", feedback: "Could not check. Try again.", tip: "" },
      }));
    } finally {
      setChecking((p) => ({ ...p, [i]: false }));
    }
  }

  async function startRoleplay() {
    setRoleplayLoading(true);
    try {
      const ref = language.resolveLanguage();
      const params = new URLSearchParams({
        scenario: scenario || "Practice conversation",
        level: language.level,
        language: ref.code,
      });
      window.location.href = `/session?${params.toString()}`;
    } finally {
      setRoleplayLoading(false);
    }
  }

  return (
    <section className="space-y-4" dir={isRtl ? "rtl" : "ltr"}>
      {drills.length > 0 ? (
        <div className="card p-5 sm:p-6 rise-in-4">
          <h4 className="font-display text-lg uppercase tracking-tight mb-4">Writing Drills</h4>
          <div className="space-y-4">
            {drills.map((drill, i) => {
              const result = results[i];
              const isChecking = checking[i];
              return (
                <div key={i} className="space-y-2">
                  <label className="text-sm font-bold text-white break-words [overflow-wrap:anywhere]">{drill.prompt}</label>
                  {drill.hint ? (
                    <p className="text-xs text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">Hint: {drill.hint}</p>
                  ) : null}
                  <div className="flex gap-2">
                    <input
                      value={answers[i] ?? ""}
                      onChange={(e) => setAnswers((p) => ({ ...p, [i]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void checkAnswer(i, drill.prompt, drill.sampleAnswer);
                      }}
                      className={`flex-1 rounded-xl border-2 px-3 py-2 text-sm min-h-[44px] bg-white/5 backdrop-blur-xl ${
                        result
                          ? result.isCorrect
                            ? "border-emerald-400"
                            : "border-amber-400"
                          : "border-white/10"
                      }`}
                      placeholder="Type your answer…"
                    />
                    <button
                      type="button"
                      onClick={() => void checkAnswer(i, drill.prompt, drill.sampleAnswer)}
                      disabled={isChecking || !(answers[i] ?? "").trim()}
                      className="btn btn-primary btn-sm min-h-[44px] shrink-0"
                    >
                      {isChecking ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Check Answer"}
                    </button>
                  </div>
                  {result ? (
                    <div
                      className={`rounded-xl border-2 p-3 text-sm ${
                        result.isCorrect ? "border-emerald-400/50 bg-emerald-500/10" : "border-amber-400/50 bg-amber-500/10"
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {result.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : (
                          <span className="text-amber-400 font-bold">!</span>
                        )}
                        <span className="font-bold">
                          {result.isCorrect ? "Correct!" : "Needs revision"}
                        </span>
                        {result.score > 0 ? (
                          <span className="ml-auto text-xs text-[var(--text-secondary)]">Score: {result.score}/100</span>
                        ) : null}
                      </div>
                      {result.correctedSentence ? (
                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                          <span className="font-semibold text-white">Corrected:</span> {result.correctedSentence}
                        </p>
                      ) : null}
                      {result.feedback ? (
                        <p className="text-xs text-[var(--text-secondary)] mt-1">{result.feedback}</p>
                      ) : null}
                      {result.tip ? (
                        <p className="text-xs text-[var(--text-caption)] mt-1 italic">Tip: {result.tip}</p>
                      ) : null}
                    </div>
                  ) : null}
                  {drill.sampleAnswer ? (
                    <button
                      type="button"
                      onClick={() => setRevealed((p) => ({ ...p, [i]: !p[i] }))}
                      className="text-xs text-[var(--text-secondary)] underline hover:text-[var(--accent-text)]"
                    >
                      {revealed[i] ? "Hide Sample Answer" : "Show Sample Answer"}
                    </button>
                  ) : null}
                  {revealed[i] && drill.sampleAnswer ? (
                    <p className="text-xs text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">
                      <span className="font-semibold text-white">Sample:</span> {drill.sampleAnswer}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {scenario ? (
        <div className="card p-5 sm:p-6 border-2 border-[var(--accent)]/40 bg-[var(--accent)]/5 rise-in-5">
          <span className="inline-flex items-center rounded-full bg-[var(--accent)]/20 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-[var(--accent-text)] mb-3">
            Voice Roleplay Mission
          </span>
          <p className="font-bold text-white break-words [overflow-wrap:anywhere] mb-1">{scenario}</p>
          {expected ? (
            <p className="text-xs text-[var(--text-secondary)] break-words [overflow-wrap:anywhere] mb-3">{expected}</p>
          ) : null}
          {note ? (
            <p className="text-xs text-[var(--text-caption)] break-words [overflow-wrap:anywhere] mb-3">{note}</p>
          ) : null}
          <button
            type="button"
            onClick={() => void startRoleplay()}
            disabled={roleplayLoading}
            className="btn btn-primary btn-sm min-h-[44px]"
          >
            {roleplayLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : "Start Voice Roleplay"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
