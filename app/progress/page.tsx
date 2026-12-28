"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { useAuth } from "@/components/AuthProvider";
import { CheckCircle2, Flame, GraduationCap, LoaderCircle } from "lucide-react";

interface Progress {
  cefrLevel: string;
  streakDays: number;
  lastActiveDate: string | null;
  activityDates: string[];
  completedChapters: string[];
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseLocalDate(value: string): Date {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  return startOfDay(new Date(value));
}

function buildStreakDays(
  streakDays: number,
  lastActiveDate: string | null,
  activityDates: string[],
): Set<string> {
  const dates = new Set<string>();
  if (activityDates.length > 0) {
    for (const value of activityDates) dates.add(value);
    return dates;
  }
  if (streakDays <= 0) return dates;
  const anchor = lastActiveDate ? parseLocalDate(lastActiveDate) : startOfDay(new Date());
  for (let i = 0; i < streakDays; i += 1) {
    const day = new Date(anchor);
    day.setDate(anchor.getDate() - i);
    dates.add(dayKey(day));
  }
  return dates;
}

export default function ProgressPage() {
  const language = useLanguageContext();
  const auth = useAuth();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [totalChapters, setTotalChapters] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [progressRes, libRes] = await Promise.all([
          fetch(`/api/progress?language=${encodeURIComponent(language.languageCode)}`, { cache: "no-store" }),
          fetch(`/api/library?language=${encodeURIComponent(language.languageCode)}`, { cache: "no-store" }),
        ]);
        if (progressRes.status === 401) {
          if (!cancelled) {
            setError("Log in to see your progress.");
            setLoading(false);
          }
          return;
        }
        if (!progressRes.ok) {
          if (!cancelled) {
            setError("Could not load progress.");
            setLoading(false);
          }
          return;
        }
        const progressJson = await progressRes.json();
        const libJson = libRes.ok ? await libRes.json() : null;
        if (!cancelled) {
          setProgress(progressJson?.progress ?? null);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError("Could not load progress.");
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [language.languageCode, auth.user]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10 lg:pt-10">
          <p className="text-[var(--text-secondary)]">Loading progress…</p>
        </main>
      </>
    );
  }

  const completed = progress?.completedChapters ?? [];
  const today = startOfDay(new Date());
  const calendarDays: Date[] = [];
  for (let i = 27; i >= 0; i -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    calendarDays.push(day);
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10 lg:pt-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-secondary)] shadow-hard sm:p-8 lg:p-12">
          <div className="flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)] inline-flex">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" /> Your progress
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {language.targetConfig.name} <span className="text-[var(--accent-text)]">{progress?.cefrLevel ?? "—"}</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/60">
            Your CEFR level, streak, and completed chapters.
          </p>
        </section>

        {error && (
          <div className="mt-10 rounded-xl border-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
            {error}
          </div>
        )}

        {!error && progress && (
          <>
            <section className="mt-10 card p-5 sm:p-6 rounded-[0.5rem]">
              <div className="flex items-center justify-between gap-4 text-sm">
                <div className="flex items-center gap-3">
                  <Flame className="h-5 w-5 text-red-400" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Streak</p>
                    <p className="text-3xl font-bold text-[var(--text-primary)]">{progress.streakDays} days</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <GraduationCap className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">CEFR level</p>
                    <p className="text-3xl font-bold text-[var(--accent-text)]">{progress.cefrLevel}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Chapters done</p>
                    <p className="text-3xl font-bold text-[var(--text-primary)]">{progress.completedChapters.length}</p>
                  </div>
                </div>
              </div>
              {progress.lastActiveDate && (
                <p className="mt-4 text-xs text-[var(--text-secondary)]">
                  Last active: {parseLocalDate(progress.lastActiveDate).toLocaleDateString()}
                </p>
              )}
            </section>

            <section className="mt-10 card p-5 sm:p-6 rounded-[0.5rem]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-2xl uppercase tracking-tight text-[var(--text-secondary)]">
                  Completed chapters
                </h2>
                <a href="/learn/progress" className="btn btn-secondary btn-sm">
                  Lesson dashboard
                </a>
              </div>
              {progress.completedChapters.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  No chapters completed yet. Start a lesson on the Learn page.
                </p>
              ) : (
                <ul className="space-y-2">
                  {progress.completedChapters.map((chapter, i) => (
                    <li key={i} className="flex items-center gap-3 rounded-xl border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-[var(--text-primary)]">{chapter}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </>
  );
}
