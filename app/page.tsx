import { SiteHeader } from "@/components/SiteHeader";
import { StartForm } from "@/components/StartForm";
import { HearItButton } from "@/components/HearItButton";
import { SkillLinks } from "@/components/SkillLinks";
import { CefrReadinessCard } from "@/components/CefrReadinessCard";
import { isAiConfigured } from "@/lib/ai";

export const dynamic = "force-dynamic";

const WAVE_BARS = [14, 26, 18, 34, 22, 40, 16, 28, 20];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-[0.2rem] border border-sun/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-sun">
                <span className="h-1.5 w-1.5 bg-sun" aria-hidden="true" />
                Voice-first language tutor
              </p>
              <h1 className="mt-5 font-display text-[2.7rem] uppercase leading-[0.9] tracking-[-0.02em] text-surface sm:text-6xl xl:text-7xl">
                Say it.
                <br />
                Mess it up.
                <br />
                <span className="mt-2 inline-block -rotate-1 bg-sun px-2 pb-1 text-ink">Say it again.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-surface/80 sm:text-lg">
                Talk naturally with a tutor that jokes about the mistake, never about you. It waits through your pauses, fixes
                what you said, and brings every fix back at the right time.
              </p>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <a href="#setup" className="btn btn-primary min-h-[48px]">
                  Set up practice
                </a>
                <a href="#skills" className="btn btn-secondary min-h-[48px]">
                  Pick a skill
                </a>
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
                <p className="said mt-1 text-base">Gestern ich gehen ins Kino.</p>
                <div className="mt-4 border-t-2 border-dashed border-ink/30 pt-4">
                  <p className="mini-label">Say</p>
                  <p className="mt-1 font-display text-xl leading-snug sm:text-2xl">
                    <span className="mark">Gestern bin ich ins Kino gegangen.</span>
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <HearItButton />
                  <span className="tag bg-sun">Saved for review</span>
                </div>
              </figure>
            </aside>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-[0.3rem] border-2 border-ink bg-ink px-4 py-2.5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-sun sm:px-5">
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
          <StartForm configured={isAiConfigured()} />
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

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-5 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-ink-soft">
          <span>Say It Again · Voice-first language tutor</span>
          <span>Speak · Fix · Repeat</span>
        </footer>
      </main>
    </>
  );
}
