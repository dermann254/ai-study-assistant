"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Clock, LoaderCircle } from "lucide-react";

interface MockTask {
  prompt: string;
  promptEn: string;
  type: string;
  answer: string;
}

interface MockSection {
  name: string;
  timeMinutes: number;
  tasks: MockTask[];
}

interface MockExam {
  board: string;
  level: string;
  title: string;
  sections: MockSection[];
  totalMinutes: number;
}

interface Props {
  board: string;
  level: string;
  language?: { code: string; name: string; locale: string | null };
  onBack: () => void;
}

export function ExamMockClient({ board, level, language, onBack }: Props) {
  const [exam, setExam] = useState<MockExam | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showEn, setShowEn] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<{ section: string; correct: number; total: number }[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setNotice(null);
      try {
        const res = await fetch("/api/exam/mock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ board, level, language }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "Could not load exam.");
        if (cancelled) return;
        setExam(json as MockExam);
      } catch (e) {
        if (!cancelled) setNotice(e instanceof Error ? e.message : "Could not load exam.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [board, level, language]);

  function setAnswer(key: string, value: string) {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  }

  function submit() {
    if (!exam) return;
    const breakdown: { section: string; correct: number; total: number }[] = [];
    for (const section of exam.sections) {
      let correct = 0;
      for (let i = 0; i < section.tasks.length; i++) {
        const task = section.tasks[i];
        const key = `${section.name}-${i}`;
        const userAns = (answers[key] ?? "").trim().toLowerCase();
        const expected = (task.answer ?? "").trim().toLowerCase();
        if (expected && userAns && (userAns === expected || expected.includes(userAns) || userAns.includes(expected))) {
          correct++;
        }
      }
      breakdown.push({ section: section.name, correct, total: section.tasks.length });
    }
    setScore(breakdown);
    setSubmitted(true);
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] py-6">
        <p className="flex items-center gap-2 text-sm text-white/60"><LoaderCircle className="h-4 w-4 animate-spin" /> Generating mock exam…</p>
      </div>
    );
  }

  if (notice) {
    return (
      <div className="mx-auto w-full max-w-[1440px] py-6">
        <p className="text-sm text-red-400">{notice}</p>
        <button type="button" className="btn min-h-[44px] btn-secondary btn-sm mt-3" onClick={onBack}>Back</button>
      </div>
    );
  }

  if (!exam) return null;

  if (submitted) {
    const totalCorrect = score.reduce((a, s) => a + s.correct, 0);
    const totalTasks = score.reduce((a, s) => a + s.total, 0);
    const pct = totalTasks > 0 ? Math.round((totalCorrect / totalTasks) * 100) : 0;
    return (
      <div className="mx-auto w-full max-w-[1440px] py-6">
        <button type="button" className="btn min-h-[44px] btn-ghost btn-sm mb-4" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back to exam info
        </button>
        <div className="card p-5 sm:p-7">
          <h2 className="font-display text-3xl uppercase leading-none">Exam Results</h2>
          <p className="mt-2 text-sm text-white/60">
            {exam.title} — {exam.level} — Score: {totalCorrect}/{totalTasks} ({pct}%)
          </p>
          <div className="mt-4 space-y-2">
            {score.map((s, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl border-[1.5px] border-white/10 bg-white/5 px-4 py-2 text-sm">
                <span className="font-medium">{s.section}</span>
                <span>{s.correct}/{s.total}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-white/60">
            {pct >= 60 ? "You passed! (60% is the typical passing threshold.)" : "Keep practising — aim for at least 60%."}
          </p>
          <button type="button" className="btn min-h-[44px] btn-primary btn-sm mt-4" onClick={() => { setSubmitted(false); setAnswers({}); setScore([]); }}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] py-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <button type="button" className="btn min-h-[44px] btn-ghost btn-sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-white/60" />
          <span className="text-xs text-white/60">{exam.totalMinutes} min total</span>
          <button type="button" className="btn min-h-[44px] btn-secondary btn-sm" onClick={() => setShowEn((v) => !v)}>
            {showEn ? "Hide English" : "Show English"}
          </button>
        </div>
      </div>

      <h1 className="font-display text-2xl uppercase leading-[1.05] sm:text-3xl">{exam.title}</h1>
      <p className="mt-1 text-sm text-white/60">{exam.board.toUpperCase()} — {exam.level}</p>

      <div className="mt-6 space-y-6">
        {exam.sections.map((section, si) => (
          <div key={si} className="card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">{section.name}</h2>
              <span className="text-xs text-white/60">{section.timeMinutes} min</span>
            </div>
            <div className="mt-3 space-y-4">
              {section.tasks.map((task, ti) => {
                const key = `${section.name}-${ti}`;
                return (
                  <div key={ti} className="space-y-1">
                    <p className="text-sm font-medium">{ti + 1}. {task.prompt}</p>
                    {showEn && task.promptEn ? (
                      <p className="text-xs text-white/60">{task.promptEn}</p>
                    ) : null}
                    {task.type === "writing" || task.type === "speaking" ? (
                      <textarea
                        value={answers[key] ?? ""}
                        onChange={(e) => setAnswer(key, e.target.value)}
                        rows={3}
                        className="mt-1 w-full rounded-xl border-[1.5px] border-white/10 bg-white/5 px-3 py-2 min-h-[44px] text-sm"
                        placeholder="Your answer…"
                      />
                    ) : (
                      <input
                        value={answers[key] ?? ""}
                        onChange={(e) => setAnswer(key, e.target.value)}
                        className="mt-1 w-full rounded-xl border-[1.5px] border-white/10 bg-white/5 px-3 py-2 min-h-[44px] text-sm"
                        placeholder="Your answer…"
                      />
                    )}
                    <p className="text-[10px] uppercase tracking-wide text-white/60/60">{task.type}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <button type="button" className="btn min-h-[44px] btn-primary" onClick={submit}>
          Submit Exam
        </button>
      </div>
    </div>
  );
}
