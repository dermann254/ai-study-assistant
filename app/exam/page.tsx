import { SiteHeader } from "@/components/SiteHeader";
import { ExamClient } from "@/components/ExamClient";

export const dynamic = "force-dynamic";

export default function ExamPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-secondary)] shadow-hard sm:p-8">
          <p className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Studying for an exam
          </p>
          <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            Pick your exam. <span className="text-[var(--accent-text)]">Learn what is tested.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/60">
            Choose an exam body for the language you are learning. See the levels, the parts, the time and the passing score.
            Then practise the matching skills in the Library and in free talk.
          </p>
        </section>

        <div className="mt-8">
          <ExamClient />
        </div>

        <section className="mt-10 card border-t-[10px] p-5 sm:p-6" aria-labelledby="prep-heading">
          <p className="eyebrow">Plan</p>
          <h2 id="prep-heading" className="mt-3 font-display text-2xl uppercase leading-none tracking-tight sm:text-3xl">
            How to prepare
          </h2>
          <ul className="mt-4 grid gap-2.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:grid-cols-2">
            <li className="border-l-4 border-[var(--brand-border)] pl-3">Take one full model test under real time. Check your score.</li>
            <li className="border-l-4 border-red-500 pl-3">Practise the weak part daily: reading, listening, writing or speaking.</li>
            <li className="border-l-4 border-[var(--accent)] pl-3">Use the Library to find topics at your level. Practise them in a session.</li>
            <li className="border-l-4 border-emerald-500 pl-3">Save your mistakes as fixes. Review them with spaced repetition.</li>
            <li className="border-l-4 border-[var(--border-panel)] pl-3">Speak aloud every day, even alone. The mic waits for your pauses.</li>
          </ul>
        </section>
      </main>
    </>
  );
}
