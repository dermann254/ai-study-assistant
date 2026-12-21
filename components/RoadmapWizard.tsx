"use client";

import { useState } from "react";
import { ChevronRight, CheckCircle2, Target, Globe, ArrowRight, Check } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export type RoadmapPersona = "study" | "work" | "already_here";

const STEPS = [
  { key: "goal", label: "Your goal" },
  { key: "level", label: "Your German level" },
  { key: "exam", label: "Target exam" },
  { key: "date", label: "Target date" },
  { key: "time", label: "Daily study time" },
];

const JOURNEY = [
  { key: "research", label: "Research & Plan" },
  { key: "language", label: "Language Prep" },
  { key: "exam", label: "Exam Readiness" },
  { key: "documents", label: "Documents & Visa" },
  { key: "arrival", label: "Arrival" },
];

const GOALS: { value: RoadmapPersona; label: string }[] = [
  { value: "study", label: "Coming to Study" },
  { value: "work", label: "Coming to Work" },
  { value: "already_here", label: "Already in Germany" },
];

const LEVELS = ["A1", "A2", "B1", "B2"];
const EXAMS = ["Goethe", "telc"];

export default function RoadmapWizard() {
  const auth = useAuth();
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const [goal, setGoal] = useState<RoadmapPersona>("study");
  const [level, setLevel] = useState("A1");
  const [examBoard, setExamBoard] = useState("Goethe");
  const [examLevel, setExamLevel] = useState("A1");
  const [date, setDate] = useState("");
  const [minutes, setMinutes] = useState("30");

  function isLastStep() {
    return step === STEPS.length - 1;
  }

  function validateStep(): boolean {
    setError("");
    const current = STEPS[step].key;
    if (current === "date" && !date) {
      setError("Pick a target date.");
      return false;
    }
    if (current === "time") {
      const m = Number(minutes);
      if (!m || m < 5) {
        setError("Enter at least 5 minutes.");
        return false;
      }
    }
    return true;
  }

  function nextStep() {
    if (!validateStep()) return;
    if (step < STEPS.length - 1) setStep((s) => s + 1);
  }

  function prevStep() {
    if (step > 0) setStep((s) => s - 1);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!auth.user) {
      setError("Log in to save your roadmap.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const targetExam = `${examBoard} ${examLevel}`;
      const milestones = JOURNEY.map((item, index) => ({
        id: item.key,
        label: item.label,
        done: false,
        order: index,
      }));
      const res = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona: goal,
          goal: goal,
          currentLevel: level,
          targetExam,
          targetDate: date,
          dailyStudyMinutes: Number(minutes),
          milestones,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not save your roadmap.");
        return;
      }
      setDone(true);
    } catch {
      setError("Could not save your roadmap. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function progressPercent() {
    return Math.round(((step + 1) / STEPS.length) * 100);
  }

  if (done) {
    return (
      <section className="mx-auto w-full max-w-[32rem] py-10 px-4 sm:px-6 lg:px-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-text)]">
            <Check className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl uppercase leading-none tracking-tight text-surface">Roadmap saved</h2>
          <p className="max-w-sm text-base leading-relaxed text-ink-soft">
            Your journey tracker is ready. Come back to update your progress at any time.
          </p>
          <button
            onClick={() => { setDone(false); setStep(0); }}
            className="mt-6 btn btn-primary min-h-[44px]"
          >
            Start again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[34rem] px-4 py-10 sm:px-6 lg:px-10">
      <div className="mb-6 flex items-center justify-between text-[0.68rem] font-bold uppercase tracking-[0.12em] text-surface">
        <span>Step {step + 1} of {STEPS.length}</span>
        <span>{progressPercent()}% complete</span>
      </div>
      <div className="mb-10 h-1 w-full rounded-full border-2 border-surface/30 bg-ink/10">
        <div className="h-full rounded-full border-2 border-[var(--brand-border)] bg-[var(--brand-primary)]" style={{ width: `${progressPercent()}%` }} />
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 card p-6 sm:p-8 rounded-[0.5rem]">
        <div className="flex items-center gap-2 mb-4 text-sm font-bold uppercase tracking-[0.08em] text-surface">
          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
          <span>{STEPS[step].label}</span>
        </div>

        {STEPS[step].key === "goal" && (
          <>
            <p className="text-base leading-relaxed text-ink-soft">What brings you to Germany?</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {GOALS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setGoal(item.value)}
                  className={`flex flex-col items-center gap-2 rounded-[0.25rem] border-2 px-4 py-3 text-left font-bold text-[0.75rem] transition-colors ${
                    goal === item.value ? "border-[var(--brand-border)] bg-[var(--brand-primary)]/10 text-ink" : "border-surface/50 text-ink-soft hover:border-surface"
                  }`}
                >
                  <Target className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {STEPS[step].key === "level" && (
          <>
            <p className="text-base leading-relaxed text-ink-soft">What is your current German level?</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-4">
              {LEVELS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLevel(item)}
                  className={`rounded-[0.25rem] border-2 px-4 py-3 text-center font-bold text-[0.75rem] uppercase tracking-[0.06em] transition-colors ${
                    level === item ? "border-[var(--brand-border)] bg-[var(--brand-primary)]/10 text-ink" : "border-surface/50 text-ink-soft hover:border-surface"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </>
        )}

        {STEPS[step].key === "exam" && (
          <>
            <p className="text-base leading-relaxed text-ink-soft">Which exam do you want to take?</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {EXAMS.map((board) => (
                <div key={board} className="grid gap-2">
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-ink-soft">{board}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {LEVELS.map((item) => (
                      <button
                        key={`${board}-${item}`}
                        type="button"
                        onClick={() => { setExamBoard(board); setExamLevel(item); }}
                        className={`rounded-[0.25rem] border-2 px-3 py-2 text-center text-xs font-bold uppercase transition-colors ${
                          examBoard === board && examLevel === item ? "border-[var(--brand-border)] bg-[var(--brand-primary)]/10 text-ink" : "border-surface/50 text-ink-soft hover:border-surface"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {STEPS[step].key === "date" && (
          <>
            <p className="text-base leading-relaxed text-ink-soft">When do you want to take the exam?</p>
            <div className="mt-4">
              <label className="block mb-2 text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Target date</label>
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-4 py-3 text-sm font-bold text-ink placeholder-ink/40 focus:border-[var(--brand-border)] focus:outline-none"
              />
            </div>
          </>
        )}

        {STEPS[step].key === "time" && (
          <>
            <p className="text-base leading-relaxed text-ink-soft">How much time can you study each day?</p>
            <div className="mt-4 flex items-center gap-3">
              <input
                type="number"
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
                min="5"
                step="5"
                className="w-[4rem] rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-3 py-2 text-sm font-bold text-ink focus:border-[var(--brand-border)] focus:outline-none"
              />
              <span className="text-sm text-ink-soft">minutes per day</span>
            </div>
          </>
        )}

        {error && (
          <div className="rounded-[0.25rem] border-2 border-coral bg-coral/10 px-3 py-2 text-sm font-bold text-coral">
            {error}
          </div>
        )}

        <div className="mt-8 flex items-center justify-between">
          {step > 0 && (
            <button
              type="button"
              onClick={prevStep}
              className="btn btn-secondary min-h-[44px]"
            >
              Back
            </button>
          )}
          {isLastStep() ? (
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary min-h-[44px] flex items-center gap-2"
            >
              {submitting ? "Saving..." : "Save roadmap"}
            </button>
          ) : (
            <button
              type="button"
              onClick={nextStep}
              className="btn btn-primary min-h-[44px] flex items-center gap-2"
            >
              Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </form>

      {step === STEPS.length - 1 && (
        <section className="mt-10 card border-t-[10px] p-6 sm:p-8 rounded-[0.5rem]" aria-labelledby="journey-heading">
          <div className="flex items-center gap-2 mb-6 text-sm font-bold uppercase tracking-[0.12em] text-surface">
            <Globe className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 id="journey-heading" className="font-bold">Your journey tracker</h2>
          </div>
          <div className="grid gap-4">
            {JOURNEY.map((item, index) => {
              const isCurrent = index === step;
              const isDone = index < step;
              return (
                <div
                  key={item.key}
                  className={`flex items-center gap-3 rounded-[0.25rem] border-2 px-4 py-3 transition-colors ${
                    isDone ? "border-green bg-green/10 text-green" : isCurrent ? "border-[var(--brand-border)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]" : "border-surface/40 text-ink-soft"
                  }`}
                >
                  <div className="shrink-0 flex items-center justify-center rounded-full border-2 p-0.5">
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-green" aria-hidden="true" />
                    ) : (
                      <span className="h-4 w-4 rounded-full border-2 border-current flex items-center justify-center text-[10px] font-bold">
                        {index + 1}
                      </span>
                    )}
                  </div>
                  <span className="font-semibold text-[0.75rem]">{item.label}</span>
                  <span className="ml-auto text-[0.68rem] text-ink-soft">
                    {isDone ? "Done" : isCurrent ? "Now" : "Up next"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </section>
  );
}
