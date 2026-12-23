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

function getHeroSample(languageCode: string): { wrongPhrase: string; correctPhrase: string; dir?: "ltr" | "rtl" } {
  const preset = getLanguage(languageCode);
  if (preset?.heroSample) return preset.heroSample;
  return { wrongPhrase: "Gestern ich gehen ins Kino.", correctPhrase: "Gestern bin ich ins Kino gegangen." };
}

export default function HomePage() {
  const { languageCode, resolveLanguage, voiceGender, setVoiceGender, jaVoiceStyle, setJaVoiceStyle } = useLanguageContext();
  const language = { voiceGender, setVoiceGender };
  const resolved = resolveLanguage();
  const sample = getHeroSample(resolved.code === "other" ? languageCode : resolved.code);
  const example = sample.wrongPhrase;
  const corrected = sample.correctPhrase;
  const sampleDir = sample.dir ?? "ltr";

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10 lg:pt-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
                <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" /> Voice-first language tutor
              </p>
              <h1 className="mt-5 font-display text-[2.7rem] uppercase leading-[0.9] tracking-[-0.02em] text-surface sm:text-6xl xl:text-7xl">
                Say it.
                <br />
                Mess it up.
                <br />
                <span className="mt-2 inline-block -rotate-1 bg-[var(--brand-primary)] px-2 pb-1 text-[var(--brand-primary-text)]">Say it again.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-surface/80 sm:text-lg">
                Talk naturally with a tutor that jokes about the mistake, never about you. It waits through your pauses, fixes what you said, and brings every fix back at the right time.
              </p>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <a href="#setup" className="btn btn-primary min-h-[48px]">
                  Set up practice
                </a>
                <a href="#skills" className="btn btn-secondary min-h-[48px]">
                  Pick a skill
                </a>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href="/mock-exam" className="rounded-full border border-surface/50 px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-surface hover:bg-surface/10">🎯 Exam Prep (DELE / Goethe)</a>
                <a href="/roadmap" className="rounded-full border border-surface/50 px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-surface hover:bg-surface/10">✈️ Moving Abroad</a>
                <a href="/session?mode=free" className="rounded-full border border-surface/50 px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-surface hover:bg-surface/10">🗣️ Everyday Speaking</a>
              </div>
              <ul className="mt-7 flex flex-wrap gap-2 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-surface">
                <li className="border border-surface/50 px-2.5 py-1.5">Waits for your pauses</li>
                <li className="border border-surface/50 px-2.5 py-1.5">Any task, any topic</li>
                <li className="border border-surface/50 px-2.5 py-1.5">Fixes that come back</li>
              </ul>
            </div>

            <aside className="hero-stage lg:col-span-5" aria-label="A sample correction from a tutor session">
              <div className="echo-card echo-back" aria-hidden="true">
                <span className="font-display text-base uppercase tracking-tight text-ink">Say it again.</span>
              </div>
              <div className="echo-card echo-mid" aria-hidden="true">
                <span className="flex items-end gap-1.5">
                  {WAVE_BARS.map((height, index) => (
                    <span key={index} className="w-2 bg-ink" style={{ height }} />
                  ))}
                </span>
              </div>
              <figure className="echo-card echo-front">
                <figcaption className="mini-label">A small win from a chat</figcaption>
                <p className="mini-label mt-5">You said</p>
                <p className="said mt-1 text-base" dir={sampleDir}>{example}</p>
                <div className="mt-4 border-t-2 border-dashed border-ink/30 pt-4">
                  <p className="mini-label">Say</p>
                  <p className="mt-1 font-display text-xl leading-snug sm:text-2xl">
                    <span className="mark" dir={sampleDir}>{corrected}</span>
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <HearItButton />
                  <span className="tag bg-[var(--brand-primary)] text-[var(--brand-primary-text)]">Saved for review</span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">Voice:</span>
                  <button
                    type="button"
                    className={`rounded-[0.2rem] border border-ink px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${voiceGender === "female" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"}`}
                    onClick={() => setVoiceGender("female")}
                  >
                    ♀ Female
                  </button>
                  <button
                    type="button"
                    className={`rounded-[0.2rem] border border-ink px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${voiceGender === "male" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"}`}
                    onClick={() => setVoiceGender("male")}
                  >
                    ♂ Male
                  </button>
                  <JaVoiceStyleToggle />
                </div>
              </figure>
            </aside>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-[0.3rem] border-2 border-ink bg-ink px-4 py-2.5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)] sm:px-5">
          <span>Speak</span>
          <span aria-hidden="true">✦</span>
          <span>Get corrected</span>
          <span aria-hidden="true">✦</span>
          <span>Hear the fix</span>
          <span aria-hidden="true">✦</span>
          <span>Say it again</span>
        </div>

        <CefrReadinessCard />
        <div id="setup" className="mt-8 scroll-mt-28 sm:mt-12">
          <StartForm />
        </div>

        <section id="skills" className="mt-12 scroll-mt-28 sm:mt-16" aria-labelledby="skills-heading">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
            <div>
              <p className="eyebrow">Four ways to train</p>
              <h2 id="skills-heading" className="mt-3 font-display text-3xl uppercase leading-none tracking-tight sm:text-5xl">
                Practice a skill
              </h2>
            </div>
            <p className="max-w-xs text-sm font-medium leading-relaxed text-ink-soft">
              Four focused modes. Pick one and get straight to work.
            </p>
          </div>
          <SkillLinks />
        </section>

        <section className="mt-12 scroll-mt-28 sm:mt-16" aria-labelledby="tools-heading">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-ink pb-4">
            <div>
              <p className="eyebrow">Exam prep, roadmap & country tools</p>
              <h2 id="tools-heading" className="mt-3 font-display text-3xl uppercase leading-none tracking-tight sm:text-5xl">
                Go deeper
              </h2>
            </div>
            <p className="max-w-xs text-sm font-medium leading-relaxed text-ink-soft">
              Level test, mock exams, cheat sheets, and life & career tools.
            </p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <a href="/level-test" className="card group min-w-0 border-t-[6px] p-5 transition-transform hover:-translate-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">10-min level test</p>
              <h3 className="mt-2 font-display text-xl uppercase tracking-tight">Find your level</h3>
              <p className="mt-2 text-sm text-ink-soft">Find your CEFR level & weak spots.</p>
            </a>
            <a href="/mock-exam" className="card group min-w-0 border-t-[6px] p-5 transition-transform hover:-translate-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Official mock exams</p>
              <h3 className="mt-2 font-display text-xl uppercase tracking-tight">Timed simulator</h3>
              <p className="mt-2 text-sm text-ink-soft">Timed exam simulator (DELE / Goethe / DELF / JLPT).</p>
            </a>
            <a href="/cheat-sheets" className="card group min-w-0 border-t-[6px] p-5 transition-transform hover:-translate-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Cheat sheets</p>
              <h3 className="mt-2 font-display text-xl uppercase tracking-tight">Quick tables</h3>
              <p className="mt-2 text-sm text-ink-soft">8+ quick grammar & connector tables.</p>
            </a>
            <a href="/tools" className="card group min-w-0 border-t-[6px] p-5 transition-transform hover:-translate-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Country tools</p>
              <h3 className="mt-2 font-display text-xl uppercase tracking-tight">Life & career</h3>
              <p className="mt-2 text-sm text-ink-soft">CV Builder, Visa Budget & Net Salary.</p>
            </a>
          </div>
        </section>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-5 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-ink-soft">
          <span>Say It Again · Voice-first language tutor</span>
          <span>Speak · Fix · Repeat</span>
        </footer>
      </main>
    </>
  );
}