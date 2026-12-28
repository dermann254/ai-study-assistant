"use client";

import { useEffect, useState } from "react";
import { useLanguageContext } from "@/lib/language-context";
import { useAuth } from "@/components/AuthProvider";
import Link from "next/link";

export function CefrReadinessCard() {
  const language = useLanguageContext();
  const auth = useAuth();
  const [readiness, setReadiness] = useState<number | null>(null);
  const [completed, setCompleted] = useState(0);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [libRes, progressRes] = await Promise.all([
          fetch(`/api/library?language=${encodeURIComponent(language.languageCode)}`, { cache: "no-store" }),
          fetch(`/api/progress?language=${encodeURIComponent(language.languageCode)}`, { cache: "no-store" }),
        ]);
        if (!libRes.ok || !progressRes.ok) return;
        const libJson = await libRes.json();
        const progressJson = await progressRes.json();
        const sources = Array.isArray(libJson?.sources) ? libJson.sources : [];
        const totalChapters = sources.reduce((sum: number, source: { topics?: unknown[] }) => sum + (Array.isArray(source?.topics) ? source.topics.length : 0), 0);
        const completedChapters = Array.isArray(progressJson?.progress?.completedChapters) ? progressJson.progress.completedChapters.length : 0;
        const pct = totalChapters > 0 ? Math.min(100, Math.round((completedChapters / totalChapters) * 100)) : 0;
        if (!cancelled) {
          setTotal(totalChapters);
          setCompleted(completedChapters);
          setReadiness(pct);
          setStreak(Number(progressJson?.progress?.streakDays ?? 0));
        }
      } catch {
        // ignore
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [language, language.languageCode, auth.user]);

  if (readiness === null) return null;

  return (
    <div className="mt-6 rounded-[0.35rem] border-2 border-white/10 bg-white/5 backdrop-blur-lg p-4 shadow-hard-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">CEFR readiness · {language.resolveLanguage().name}</p>
          <h3 className="mt-1 font-display text-2xl uppercase">{language.level} Readiness: {readiness}%</h3>
          <p className="mt-1 text-xs text-white/60">{completed} of {total} chapters complete · {streak}-day streak</p>
        </div>
        <Link href="/learn" className="btn btn-primary btn-sm">Continue next lesson</Link>
      </div>
    </div>
  );
}
