"use client";

import { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import RoadmapWizard from "@/components/RoadmapWizard";
import { Check, CheckCircle2 } from "lucide-react";

type Milestone = {
  id: string;
  label: string;
  done: boolean;
  order: number;
};

type Roadmap = {
  id: string;
  userId: string;
  persona: string;
  goal: string;
  currentLevel: string;
  targetExam: string;
  targetDate: string;
  dailyStudyMinutes: number;
  completionPercent: number;
  milestones: Milestone[];
  createdAt: string;
  updatedAt: string;
};

export const dynamic = "force-dynamic";

export default function RoadmapPage() {
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [relocationBudget, setRelocationBudget] = useState<{
    countryCode: string;
    visaType: string;
    cityTier: string;
    targetTotal: number;
    currentSavings: number;
    currency: string;
    updatedAt: string;
  } | null>(null);

  async function fetchRoadmap() {
    const res = await fetch("/api/roadmap", { cache: "no-store" });
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const json = await res.json();
    setRoadmap(json?.roadmap ?? null);
    setLoading(false);
  }

  useEffect(() => {
    void fetchRoadmap();
    try {
      const raw = localStorage.getItem("relocation-budget");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.targetTotal === "number") {
          setRelocationBudget(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  async function toggleMilestone(id: string) {
    if (!roadmap) return;
    const next = roadmap.milestones.map((m) =>
      m.id === id ? { ...m, done: !m.done } : m
    );
    const doneCount = next.filter((m) => m.done).length;
    const percent =
      next.length > 0 ? Math.round((doneCount / next.length) * 100) : 0;
    setSaving(true);
    try {
      const res = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          persona: roadmap.persona,
          goal: roadmap.goal,
          currentLevel: roadmap.currentLevel,
          targetExam: roadmap.targetExam,
          targetDate: roadmap.targetDate,
          dailyStudyMinutes: roadmap.dailyStudyMinutes,
          milestones: next,
          completionPercent: percent,
        }),
      });
      if (!res.ok) return;
      const json = await res.json();
      setRoadmap(json?.roadmap ?? null);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10">
          <p className="text-[var(--text-secondary)]">Loading your roadmapâ€¦</p>
        </main>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-secondary)] shadow-hard sm:p-8 lg:p-12">
          <div className="flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)] inline-flex">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Study & Relocation Roadmap
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            Build your <span className="text-[var(--accent-text)]">personal roadmap</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/60">
            Answer five questions about your goal, your level, and your timeline. We save a journey tracker with a
            completion bar and milestone checklist to your profile.
          </p>
        </section>

        {roadmap ? (
          <>
            <section className="mt-10 card border-t-[10px] p-5 sm:p-6 rounded-[0.5rem]">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <p className="eyebrow text-[0.68rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                    Your saved roadmap
                  </p>
                  <h2 className="mt-1 font-display text-2xl uppercase leading-none tracking-tight text-[var(--text-secondary)]">
                    {roadmap.goal}
                  </h2>
                </div>
                <div className="text-right">
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                    Completion
                  </p>
                  <p className="text-3xl font-bold text-[var(--accent-text)]">
                    {roadmap.completionPercent}%
                  </p>
                </div>
              </div>
              <div className="h-1 w-full rounded-full border-2 border-white/30 bg-white/10 mb-4">
                <div
                  className="h-full rounded-full border-2 border-[var(--brand-border)] bg-[var(--brand-primary)] transition-all duration-300"
                  style={{ width: `${roadmap.completionPercent}%` }}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Level</p>
                  <p className="text-[var(--text-primary)]">{roadmap.currentLevel}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Target exam</p>
                  <p className="text-[var(--text-primary)]">{roadmap.targetExam}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Target date</p>
                  <p className="text-[var(--text-primary)]">{roadmap.targetDate}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Study time</p>
                  <p className="text-[var(--text-primary)]">{roadmap.dailyStudyMinutes} min / day</p>
                </div>
              </div>
            </section>

            {relocationBudget && (
              <section className="mt-10 card border-t-[10px] p-5 sm:p-6 rounded-[0.5rem]" aria-labelledby="funding-heading">
                <div className="flex items-center gap-2 mb-4">
                  <h2 id="funding-heading" className="font-display text-2xl uppercase tracking-tight text-[var(--text-secondary)]">
                    Visa &amp; Relocation Funding Milestone
                  </h2>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm mb-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Target budget</p>
                    <p className="text-[var(--text-primary)] font-bold">{relocationBudget.currency} {Math.round(relocationBudget.targetTotal).toLocaleString("en-US")}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Current savings</p>
                    <p className="text-[var(--text-primary)] font-bold">{relocationBudget.currency} {Math.round(relocationBudget.currentSavings).toLocaleString("en-US")}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Visa type</p>
                    <p className="text-[var(--text-primary)]">{relocationBudget.visaType}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">City tier</p>
                    <p className="text-[var(--text-primary)]">{relocationBudget.cityTier}</p>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full border-2 border-white/30 bg-white/10 mb-2">
                  <div
                    className="h-full rounded-full border-2 border-[var(--brand-border)] bg-[var(--brand-primary)] transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.round((relocationBudget.currentSavings / relocationBudget.targetTotal) * 100))}%` }}
                  />
                </div>
                <p className="text-sm text-[var(--text-secondary)] mb-3">
                  {Math.round((relocationBudget.currentSavings / relocationBudget.targetTotal) * 100)}% Funded
                  {relocationBudget.currentSavings >= relocationBudget.targetTotal ? " - Proof of Funds complete!" : ` - ${relocationBudget.currency} ${Math.round(relocationBudget.targetTotal - relocationBudget.currentSavings).toLocaleString("en-US")} remaining`}
                </p>
                <a
                  href="/tools/blocked-account"
                  className="inline-flex items-center gap-2 text-sm font-bold text-[var(--accent-text)] underline"
                >
                  Update Budget
                </a>
              </section>
            )}
            <section className="mt-10 card border-t-[10px] p-5 sm:p-6 rounded-[0.5rem]" aria-labelledby="milestones-heading">
              <div className="flex items-center gap-2 mb-6">
                <CheckCircle2 className="h-5 w-5 text-[var(--text-secondary)]" aria-hidden="true" />
                <h2 id="milestones-heading" className="font-display text-2xl uppercase tracking-tight text-[var(--text-secondary)]">
                  Journey tracker
                </h2>
              </div>
              <p className="mb-4 text-sm text-[var(--text-secondary)]">
                Check off each milestone as you complete it. Your completion bar updates automatically.
              </p>
              <div className="space-y-2">
                {[...roadmap.milestones].sort((a, b) => a.order - b.order).map((m) => (
                  <label
                    key={m.id}
                    className={`flex items-center gap-3 rounded-[0.25rem] border-2 px-3 py-2.5 transition-colors ${
                      m.done
                        ? "border-green bg-green/10"
                        : "border-white/40 hover:border-[var(--border-panel)]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={m.done}
                      onChange={() => void toggleMilestone(m.id)}
                      disabled={saving}
                      className={`shrink-0 rounded border-2 text-[var(--accent-text)] focus:ring-0 ${
                        m.done ? "bg-[var(--brand-primary)]" : "bg-transparent"
                      }`}
                    />
                    <span className={`text-sm font-semibold ${
                      m.done ? "text-green" : "text-[var(--text-primary)]"
                    }`}>{m.label}</span>
                    {m.done && (
                      <Check className="ml-auto h-4 w-4 text-green shrink-0" aria-hidden="true" />
                    )}
                  </label>
                ))}
              </div>
              {saving && (
                <p className="mt-3 text-xs text-[var(--text-secondary)]">Updatingâ€¦</p>
              )}
            </section>
          </>
        ) : (
          <div className="mt-10 text-center py-10 text-[var(--text-secondary)]">
            <p>You have not saved a roadmap yet.</p>
            <p className="mt-2 text-sm">Answer the questions below to create one.</p>
          </div>
        )}

        <div className="mt-10">
          <RoadmapWizard />
        </div>
      </main>
    </>
  );
}
