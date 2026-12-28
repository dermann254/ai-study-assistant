"use client";

import { SiteHeader } from "@/components/SiteHeader";
import { StartForm } from "@/components/StartForm";
import { HearItButton } from "@/components/HearItButton";
import { SkillLinks } from "@/components/SkillLinks";
import { CefrReadinessCard } from "@/components/CefrReadinessCard";
import { useLanguageContext } from "@/lib/language-context";
import { JaVoiceStyleToggle } from "@/components/JaVoiceStyleToggle";
import { getLanguage } from "@/lib/languages";

export const dynamic = "force-dynamic";

const WAVE_BARS = [14, 26, 18, 34, 22, 40, 16, 28, 20];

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

  return (
    <>
      <SiteHeader />
      <main className="relative mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10 lg:pt-10">
        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-zinc-900/80 via-zinc-950/90 to-black p-6 text-white shadow-2xl backdrop-blur-xl sm:p-10 lg:p-14">
          {/* Animated background orbs */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-[var(--accent)]/10 blur-3xl animate-pulse" style={{ animationDuration: "4s" }} />
            <div className="absolute -bottom-20 -right-20 h-96 w-96 rounded-full bg-[var(--accent)]/5 blur-3xl animate-pulse" style={{ animationDuration: "6s", animationDelay: "1s" }} />
            <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/5 blur-3xl" />
          </div>

          <div className="relative grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)] backdrop-blur-sm">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--accent)]" aria-hidden="true" />
                Voice-first language tutor
              </p>
              <h1 className="mt-6 font-display text-4xl font-bold leading-[0.95] tracking-tight sm:text-6xl xl:text-7xl">
                Say it.
                <br />
                <span className="bg-gradient-to-r from-white via-white to-[var(--accent)] bg-clip-text text-transparent">
                  Mess it up.
                </span>
                <br />
                <span className="mt-2 inline-block -rotate-1 bg-[var(--brand-primary)] px-2 pb-1 text-[var(--brand-primary-text)]">Say it again.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
                Talk naturally with a tutor that jokes about the mistake, never about you. It waits through your pauses, fixes what you said, and brings every fix back at the right time.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#setup" className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-bold uppercase tracking-wider text-[var(--brand-primary-text)] shadow-lg shadow-[var(--accent)]/25 transition-all duration-200 hover:scale-105 hover:shadow-xl hover:shadow-[var(--accent)]/30 active:scale-95">
                  Set up practice
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                </a>
                <a href="#skills" className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-6 py-3 text-sm font-bold uppercase tracking-wider text-white backdrop-blur-sm transition-all duration-200 hover:bg-white/10 hover:border-white/30 active:scale-95">
                  Pick a skill
                </a>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                <a href="/mock-exam" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white">🎯 Exam Prep</a>
                <a href="/roadmap" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white">✈️ Moving Abroad</a>
                <a href="/session?mode=free" className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/80 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white">🗣️ Everyday Speaking</a>
              </div>
              <div className="mt-8 flex flex-wrap gap-2">
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/60 backdrop-blur-sm">Waits for your pauses</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/60 backdrop-blur-sm">Any task, any topic</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/60 backdrop-blur-sm">Fixes that come back</span>
              </div>
            </div>

            <aside className="lg:col-span-5" aria-label="A sample correction from a tutor session">
              <div className="relative rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-2xl shadow-2xl">
                <div className="absolute -top-3 -right-3 rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--brand-primary-text)] shadow-lg">
                  Sample win
                </div>
                <div className="space-y-4">
                  <div className="rounded-2xl bg-white/5 p-4 backdrop-blur-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-white/40">You said</p>
                    <p className="mt-2 text-base leading-relaxed text-white/80" dir={sampleDir}>{example}</p>
                  </div>
                  <div className="flex items-center justify-center">
                    <div className="h-8 w-px bg-gradient-to-b from-white/20 to-transparent" />
                  </div>
                  <div className="rounded-2xl border border-[var(--accent)]/20 bg-[var(--accent)]/5 p-4 backdrop-blur-sm">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-text)]">Say instead</p>
                    <p className="mt-2 font-display text-xl font-bold leading-snug text-white" dir={sampleDir}>{corrected}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <HearItButton />
                    <span className="rounded-full bg-[var(--accent)]/20 px-3 py-1 text-xs font-semibold text-[var(--accent-text)]">Saved for review</span>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                    <span className="text-xs font-medium text-white/40">Voice:</span>
                    <button
                      type="button"
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${voiceGender === "female" ? "bg-[var(--accent)] text-[var(--brand-primary-text)] shadow-lg shadow-[var(--accent)]/20" : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"}`}
                      onClick={() => setVoiceGender("female")}
                    >
                      ♀ Female
                    </button>
                    <button
                      type="button"
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${voiceGender === "male" ? "bg-[var(--accent)] text-[var(--brand-primary-text)] shadow-lg shadow-[var(--accent)]/20" : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"}`}
                      onClick={() => setVoiceGender("male")}
                    >
                      ♂ Male
                    </button>
                    <JaVoiceStyleToggle />
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Wave animation strip */}
        <div className="mt-6 flex items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-sm">
          {WAVE_BARS.map((height, index) => (
            <div
              key={index}
              className="w-1.5 rounded-full bg-[var(--accent)] opacity-60 transition-all"
              style={{ height: `${height}px` }}
            />
          ))}
          <span className="ml-4 text-xs font-medium uppercase tracking-widest text-white/40">Speak · Fix · Repeat</span>
        </div>

        <CefrReadinessCard />
        <div id="setup" className="mt-10 scroll-mt-28 sm:mt-14">
          <StartForm />
        </div>

        <section id="skills" className="mt-14 scroll-mt-28 sm:mt-20" aria-labelledby="skills-heading">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">Four ways to train</p>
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
              <p className="text-xs font-semibold uppercase tracking-widest text-[var(--accent-text)]">Exam prep, roadmap & country tools</p>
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
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl transition-all duration-300 hover:scale-[1.02] hover:border-[var(--accent)]/30 hover:bg-white/10 hover:shadow-lg hover:shadow-[var(--accent)]/5"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[var(--accent)]/5 blur-2xl transition-all group-hover:bg-[var(--accent)]/10" />
                <p className="text-xs font-semibold uppercase tracking-wider text-white/40">{card.label}</p>
                <h3 className="mt-3 font-display text-xl font-bold tracking-tight text-white">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/50">{card.desc}</p>
                <div className="mt-4 flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] opacity-0 transition-all group-hover:opacity-100">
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
            <span className="h-1 w-1 rounded-full bg-[var(--accent)]" />
            Speak · Fix · Repeat
          </span>
        </footer>
      </main>
    </>
  );
}
