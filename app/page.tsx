"use client";

import { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { StartForm } from "@/components/StartForm";
import { HearItButton } from "@/components/HearItButton";
import { SkillLinks } from "@/components/SkillLinks";
import { CefrReadinessCard } from "@/components/CefrReadinessCard";
import { useLanguageContext } from "@/lib/language-context";
import { JaVoiceStyleToggle } from "@/components/JaVoiceStyleToggle";
import { getLanguage } from "@/lib/languages";

export const dynamic = "force-dynamic";

const SCENARIO_PROMPTS: Record<string, string> = {
  exam: "Help me prepare for an exam",
  moving: "Help me with moving abroad",
  everyday: "Help me with everyday speaking",
};

function getHeroSample(languageCode: string): { wrongPhrase: string; correctPhrase: string; dir?: "ltr" | "rtl" } | null {
  const preset = getLanguage(languageCode);
  if (preset?.heroSample) return preset.heroSample;
  return null;
}

export default function HomePage() {
  const { languageCode, resolveLanguage, voiceGender, setVoiceGender, jaVoiceStyle, setJaVoiceStyle } = useLanguageContext();
  const language = { voiceGender, setVoiceGender };
  const resolved = resolveLanguage();
  const sample = getHeroSample(resolved.code === "other" ? languageCode : resolved.code);
  const example = sample?.wrongPhrase ?? "Say it again.";
  const corrected = sample?.correctPhrase ?? "Say it correctly.";
  const sampleDir = sample?.dir ?? "ltr";
  const [scenarioPrompt, setScenarioPrompt] = useState<string | null>(null);

  function scrollToStudyDesk(prompt?: string) {
    if (prompt) setScenarioPrompt(prompt);
    const el = document.getElementById("study-desk");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        const input = el.querySelector("input, textarea") as HTMLElement | null;
        if (input) input.focus();
      }, 600);
    }
  }

  function scrollToSkills() {
    const el = document.getElementById("skills-grid");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <SiteHeader />
      <main className="relative mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10 lg:pt-10">
        {/* Hero Section - Centered Glassmorphic Showcase */}
        <section className="relative mx-auto max-w-4xl rounded-3xl bg-zinc-950/50 px-8 py-12 text-center backdrop-blur-2xl border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[var(--accent-primary)]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[var(--accent-primary)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent-primary)]" aria-hidden="true" />
            • VOICE-FIRST LANGUAGE TUTOR
          </p>
          <h1 className="mt-6 font-display text-4xl font-bold leading-[0.95] tracking-tight sm:text-6xl xl:text-7xl">
            Say it.
            <br />
            <span className="bg-gradient-to-r from-white via-white to-[var(--accent-primary)] bg-clip-text text-transparent">
              Mess it up.
            </span>
            <br />
            <span className="mt-2 inline-block -rotate-1 bg-[var(--brand-primary)] px-2 pb-1 text-[var(--brand-primary-text)]">Say it again.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
            Talk naturally with a tutor that jokes about the mistake, never about you. It waits through your pauses, fixes what you said, and brings every fix back at the right time.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => scrollToStudyDesk()}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-6 py-3 text-sm font-bold uppercase tracking-wider text-[var(--accent-foreground)] shadow-lg shadow-[var(--accent-primary)]/25 transition-all duration-200 hover:scale-105 hover:shadow-xl hover:shadow-[var(--accent-primary)]/30 active:scale-95"
            >
              SET UP PRACTICE →
            </button>
            <button
              type="button"
              onClick={scrollToSkills}
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold uppercase tracking-wider text-white backdrop-blur-sm transition-all duration-200 hover:bg-white/10 hover:border-white/30 active:scale-95"
            >
              PICK A SKILL
            </button>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => scrollToStudyDesk(SCENARIO_PROMPTS.exam)}
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white"
            >
              🎯 EXAM PREP
            </button>
            <button
              type="button"
              onClick={() => scrollToStudyDesk(SCENARIO_PROMPTS.moving)}
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white"
            >
              ✈️ MOVING ABROAD
            </button>
            <button
              type="button"
              onClick={() => scrollToStudyDesk(SCENARIO_PROMPTS.everyday)}
              className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white"
            >
              🗣️ EVERYDAY SPEAKING
            </button>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/60 backdrop-blur-sm">Waits for your pauses</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/60 backdrop-blur-sm">Any task, any topic</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/60 backdrop-blur-sm">Fixes that come back</span>
          </div>
          <div className="mt-6 flex items-center justify-center">
            <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium uppercase tracking-widest text-white/40 backdrop-blur-sm">
              SPEAK • FIX • REPEAT
            </div>
          </div>
        </section>

        <CefrReadinessCard />
        <div id="study-desk" className="mt-10 scroll-mt-28 sm:mt-14">
          <StartForm scenarioPrompt={scenarioPrompt} />
        </div>

        <section id="skills-grid" className="mt-14 scroll-mt-28 sm:mt-20" aria-labelledby="skills-heading">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-primary)]">Four ways to train</p>
              <h2 id="skills-heading" className="mt-2 font-display text-3xl font-bold leading-none tracking-tight sm:text-5xl">
                Practice a skill
              </h2>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-white/50">
              Four focused modes. Pick one and get straight to work.
            </p>
          </div>
          <SkillLinks />
        </section>

        <section className="mt-14 scroll-mt-28 sm:mt-20" aria-labelledby="tools-heading">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-primary)]">Exam prep, roadmap & country tools</p>
              <h2 id="tools-heading" className="mt-2 font-display text-3xl font-bold leading-none tracking-tight sm:text-5xl">
                Go deeper
              </h2>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-white/50">
              Level test, mock exams, cheat sheets, and life & career tools.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { href: "/level-test", label: "10-min level test", title: "Find your level", desc: "Find your CEFR level & weak spots." },
              { href: "/mock-exam", label: "Official mock exams", title: "Timed simulator", desc: "Timed exam simulator (DELE / Goethe / DELF / JLPT)." },
              { href: "/cheat-sheets", label: "Cheat sheets", title: "Quick tables", desc: "8+ quick grammar & connector tables." },
              { href: "/tools", label: "Country tools", title: "Life & career", desc: "CV Builder, Visa Budget & Net Salary." },
            ].map((card, i) => (
              <a
                key={card.href}
                href={card.href}
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl transition-all duration-300 hover:scale-[1.02] hover:border-[var(--accent-primary)]/30 hover:bg-white/10 hover:shadow-lg hover:shadow-[var(--accent-primary)]/5"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[var(--accent-primary)]/5 blur-2xl transition-all group-hover:bg-[var(--accent-primary)]/10" />
                <p className="text-xs font-semibold uppercase tracking-wider text-white/40">{card.label}</p>
                <h3 className="mt-3 font-display text-xl font-bold tracking-tight text-white">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/50">{card.desc}</p>
                <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] opacity-0 transition-all group-hover:opacity-100">
                  Explore
                  <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </div>
              </a>
            ))}
          </div>
        </section>

        <footer className="mt-20 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-white/30">
          <span className="font-medium">Say It Again · Voice-first language tutor</span>
          <span className="flex items-center gap-2">
            <span className="h-1 w-1 rounded-full bg-[var(--accent-primary)]" />
            Speak · Fix · Repeat
          </span>
        </footer>
      </main>

    </>
  );
}