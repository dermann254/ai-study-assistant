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
  // Fallback for older rows without saved activity dates.
  if (streakDays <= 0) return dates;
  const anchor = lastActiveDate ? parseLocalDate(lastActiveDate) : startOfDay(new Date());
  for (let i = 0; i < streakDays; i += 1) {
    const day = new Date(anchor);
    day.setDate(anchor.getDate() - i);
    dates.add(dayKey(day));
  }
  return dates;
}

export default function LearnProgressPage() {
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
            setError("Log in to see your lesson progress.");
            setLoading(false);
          }
          return;
        }
        if (!progressRes.ok) {
          if (!cancelled) {
            setError("Could not load lesson progress.");
            setLoading(false);
          }
          return;
        }
        const progressJson = await progressRes.json();
        const libJson = libRes.ok ? await libRes.json() : null;
        const sources = Array.isArray(libJson?.sources) ? libJson.sources : [];
        const total = sources.reduce(
          (sum: number, source: { topics?: unknown[] }) =>
            sum + (Array.isArray(source?.topics) ? source.topics.length : 0),
          0,
        );
        if (!cancelled) {
          setProgress(progressJson?.progress ?? null);
          setTotalChapters(total);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError("Could not load lesson progress.");
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [language.languageCode, auth.user]);

  const completed = progress?.completedChapters ?? [];
  const percent = totalChapters > 0 ? Math.min(100, Math.round((completed.length / totalChapters) * 100)) : 0;
  const activeDays = buildStreakDays(
    progress?.streakDays ?? 0,
    progress?.lastActiveDate ?? null,
    progress?.activityDates ?? [],
  );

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
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-secondary)] shadow-hard sm:p-8 lg:p-12">
          <div className="flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)] inline-flex">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" /> Lesson progress
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {language.targetConfig.name} <span className="text-[var(--accent-text)]">{progress?.cefrLevel ?? "—"}</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/60">
            Track completed chapters, see your badges, and keep your streak alive.
          </p>
        </section>

        {loading && (
          <p className="mt-10 flex items-center gap-2 text-[var(--text-secondary)]">
            <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading lesson progress…
          </p>
        )}

        {error && (
          <div className="mt-10 rounded-xl border-2 border-red-500 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <section className="mt-10 card p-5 sm:p-6 rounded-[0.5rem]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <GraduationCap className="h-5 w-5 text-[var(--accent-text)]" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Lesson completion</p>
                    <p className="text-3xl font-bold text-[var(--text-primary)]">
                      {completed.length}
                      {totalChapters > 0 ? ` of ${totalChapters}` : ""} chapters
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Flame className="h-5 w-5 text-red-400" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Streak</p>
                    <p className="text-3xl font-bold text-[var(--text-primary)]">{progress?.streakDays ?? 0} days</p>
                  </div>
                </div>
              </div>
              <div className="mt-4 h-2 w-full rounded-full border-2 border-white/30 bg-white/10">
                <div
                  className="h-full rounded-full border-2 border-[var(--brand-border)] bg-[var(--brand-primary)] transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">{percent}% of available chapters complete</p>
            </section>

            <section className="mt-10 card p-5 sm:p-6 rounded-[0.5rem]">
              <div className="flex items-center gap-2 mb-4">
                <Flame className="h-5 w-5 text-red-400" aria-hidden="true" />
                <h2 className="font-display text-2xl uppercase tracking-tight text-[var(--text-secondary)]">Streak calendar</h2>
              </div>
              <p className="mb-4 text-sm text-[var(--text-secondary)]">Last 28 days. Each highlighted day is an active study day.</p>
              <div className="grid grid-cols-7 gap-2">
                {calendarDays.map((day) => {
                  const isActive = activeDays.has(dayKey(day));
                  const isToday = dayKey(day) === dayKey(today);
                  return (
                    <div
                      key={dayKey(day)}
                      title={day.toLocaleDateString()}
                      className={`flex aspect-square items-center justify-center rounded-[0.25rem] border-2 text-[0.6rem] font-bold ${isActive ? "border-red-500 bg-red-500 text-[var(--text-secondary)]" : "border-white/30 bg-[var(--bg-base)] text-[var(--text-secondary)]"} ${isToday ? "ring-2 ring-[var(--accent)]" : ""}`}
                    >
                      {day.getDate()}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="mt-10 card p-5 sm:p-6 rounded-[0.5rem]">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <h2 className="font-display text-2xl uppercase tracking-tight text-[var(--text-secondary)]">Completed chapters</h2>
              </div>
              {completed.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  No chapters completed yet. Start a lesson on the{" "}
                  <Link href="/learn" className="font-bold underline">
                    Learn page
                  </Link>.
                </p>
              ) : (
                <ul className="space-y-2">
                  {completed.map((chapter, i) => (
                    <li key={i} className="flex items-center gap-3 rounded-xl border-2 border-[var(--border-panel)] bg-[var(--bg-base)] p-3">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-[var(--text-primary)]">{chapter}</span>
                      <span className="ml-auto rounded-[0.2rem] border border-emerald-600 bg-emerald-500/20 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-emerald-400">
                        Completed
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-6">
                <Link href="/learn" className="btn btn-primary min-h-[44px] inline-flex items-center">
                  Continue learning
                </Link>
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}