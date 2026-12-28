"use client";

import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { LANGUAGES, getLanguageFlag } from "@/lib/languages";
import { getLevelTestQuestions } from "@/lib/level-test-bank";
import Link from "next/link";
import { useState } from "react";

export default function LevelTestPage() {
  const { languageCode, targetConfig, setLanguageCode } = useLanguageContext();
  const [showSwitcher, setShowSwitcher] = useState(false);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-secondary)] shadow-hard sm:p-8 lg:p-12">
          <div className="flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)] inline-flex">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Level test · {targetConfig.flag} {targetConfig.name}
          </div>
          <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            Find your {targetConfig.name} <span className="text-[var(--accent-text)]">level in 10 questions</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/60">
            No login needed. Answer ten {targetConfig.name} grammar and vocabulary questions from A1 to B2. Get your
            estimated CEFR level, your weakest topic, and a one-click jump to a matching lesson.
          </p>
        </section>

        <section className="mt-10 card border-t-[10px] p-5 sm:p-6" aria-labelledby="start-heading">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--border-panel)] pb-4">
            <div>
              <p className="eyebrow">Diagnostic quiz</p>
              <h2 id="start-heading" className="mt-3 font-display text-2xl uppercase leading-none tracking-tight sm:text-3xl">
                Start now
              </h2>
            </div>
            <div className="relative">
              <button
                type="button"
                className="btn btn-secondary min-h-[44px]"
                onClick={() => setShowSwitcher((prev) => !prev)}
              >
                {targetConfig.flag} {targetConfig.name}
              </button>
              {showSwitcher ? (
                <div className="absolute right-0 top-full z-20 mt-2 w-48 rounded-[0.5rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg shadow-hard">
                  {LANGUAGES.filter((lang) => getLevelTestQuestions(lang.code).length > 0).map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      className={`flex w-full items-center gap-2 px-3 py-2 text-sm font-bold ${
                        lang.code === languageCode
                          ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                          : "text-[var(--text-primary)] hover:bg-[var(--bg-base)]"
                      }`}
                      onClick={() => setLanguageCode(lang.code)}
                    >
                      <span>{getLanguageFlag(lang.code)}</span>
                      <span>{lang.name}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <Link
              href="/level-test/start"
              className="btn btn-primary min-h-[48px]"
            >
              Begin quiz
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}