"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Mic } from "lucide-react";
import { LEVEL_LABELS, TEASE_LABELS } from "@/lib/languages";
import { dueCards } from "@/lib/review";
import { unlockAudio } from "@/lib/speech-client";
import { loadCards, saveSettings, storageAvailable } from "@/lib/storage";
import { useLanguageContext } from "@/lib/language-context";
import { saveStoredVoiceGender } from "@/lib/voices";
import { LEVELS, TEASE_LEVELS, type Level, type Tease } from "@/lib/types";

const ASK_IDEAS = ["Translate", "Explain grammar", "Quiz me", "Role-play", "Check writing", "Study plan"];

export function StartForm({ configured = true }: { configured?: boolean }) {
  const router = useRouter();
  const {
    languageCode: ctxLanguageCode,
    customLanguage: ctxCustomLanguage,
    customLocale: ctxCustomLocale,
    level,
    tease,
    resolveLanguage,
    voiceGender,
    setLevel,
    setTease,
  } = useLanguageContext();
  const [progress, setProgress] = useState({ total: 0, due: 0, strong: 0 });
  const [savingOff, setSavingOff] = useState(false);
  const [quickInput, setQuickInput] = useState("");

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const cards = loadCards();
      const now = Date.now();
      setProgress({
        total: cards.length,
        due: dueCards(cards, now).length,
        strong: cards.filter((card) => card.successes >= 3).length,
      });
      setSavingOff(!storageAvailable());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function go(path: string, prompt?: string) {
    const url = prompt ? `${path}?prompt=${encodeURIComponent(prompt)}` : path;
    // Read the active language and voice gender from the shared context (set by
    // the top navbar) and persist them right before launching the next page.
    const active = resolveLanguage();
    saveSettings({
      languageCode: active.code === "other" ? ctxLanguageCode : active.code,
      customLanguage: ctxCustomLanguage,
      customLocale: ctxCustomLocale,
      level,
      tease,
    });
    saveStoredVoiceGender(voiceGender);
    unlockAudio();
    router.push(url);
  }

  function submitQuickRequest() {
    const text = quickInput.trim();
    if (!text) return;
    go("/session?mode=free", text);
    setQuickInput("");
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
      <section className="card min-w-0 border-t-[10px] p-5 sm:p-7 lg:col-span-7 rise-in-1" aria-labelledby="setup-heading">
        <p className="eyebrow">Your study desk</p>
        <h2 id="setup-heading" className="mt-3 font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-4xl">
          Set up today&apos;s practice
        </h2>

        <div className="mt-6 grid gap-5">
          <fieldset>
            <legend className="mb-2 text-[0.68rem] font-bold uppercase tracking-[0.1em]">Level</legend>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((levelOption: Level) => (
                <button
                  key={levelOption}
                  type="button"
                  aria-pressed={level === levelOption}
                  className={`chip ${level === levelOption ? "chip-active" : ""}`}
                  onClick={() => setLevel(levelOption)}
                >
                  {levelOption}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">{LEVEL_LABELS[level]}</p>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Joke level</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {TEASE_LEVELS.map((teaseOption: Tease) => {
                const active = tease === teaseOption;
                return (
                  <button
                    key={teaseOption}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTease(teaseOption)}
                    className={"rounded-2xl border-[1.5px] border-white/10 p-3 text-left transition-colors " + (active ? "bg-[var(--accent)] text-[var(--brand-primary-text)] shadow-hard-sm" : "bg-black/50 hover:bg-black/50")}
                  >
                    <span className="block text-sm font-bold">{TEASE_LABELS[teaseOption].name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-[var(--text-secondary)]">{TEASE_LABELS[teaseOption].hint}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">Jokes always target the mistake, never the person.</p>
          </fieldset>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              className="btn btn-primary w-full min-h-[50px] sm:w-auto"
              onClick={() => go("/session?mode=free")}
            >
              Free talk
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-secondary w-full min-h-[50px] sm:w-auto"
              onClick={() => go("/library")}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" /> From my materials
            </button>
          </div>

          <div className="rounded-[0.3rem] border-2 border-white/10 bg-black/50 p-3 shadow-hard-sm sm:p-4" aria-label="Your progress">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold">Your progress</p>
              <Link
                href="/review"
                className="text-xs font-semibold text-[var(--accent-text)] underline decoration-[var(--accent)] decoration-2 underline-offset-2 hover:opacity-80"
              >
                Open Review
              </Link>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl border-[1.5px] border-white/10 bg-black/50 px-3 py-2">
                <dt className="mini-label">Due now</dt>
                <dd className="mt-0.5 font-display text-3xl leading-none">{progress.due}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-white/10 bg-black/50 px-3 py-2">
                <dt className="mini-label">Saved fixes</dt>
                <dd className="mt-0.5 font-display text-3xl leading-none">{progress.total}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-white/10 bg-black/50 px-3 py-2">
                <dt className="mini-label">3+ correct</dt>
                <dd className="mt-0.5 font-display text-3xl leading-none">{progress.strong}</dd>
              </div>
            </dl>
            {progress.total === 0 ? (
              <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                No fixes yet. Your first chat starts the list.
              </p>
            ) : null}
          </div>

          {savingOff ? (
            <p
              className="rounded-xl border border-[#DC2626]/60 bg-[#DC2626]/10 px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
              role="status"
            >
              Saving is off in this browser. Settings and fixes will not be kept when you close the tab.
            </p>
          ) : null}

          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Your browser recognizes your voice. Your text goes to NVIDIA for the tutor&apos;s reply and voice. Saved fixes stay
            in this browser.
          </p>
        </div>
      </section>

      <aside className="grid min-w-0 gap-5 lg:col-span-5" aria-label="What the tutor can do">
        <div className="rounded-card-lg border-2 border-white/10 bg-[var(--accent)] p-5 text-[var(--brand-primary-text)] shadow-hard sm:p-6">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--brand-primary-text)]">Ask for anything</p>
          <h2 className="mt-3 font-display text-2xl uppercase leading-[0.95] sm:text-3xl">
            Your tutor is not stuck on one script.
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--brand-primary-text)]">
            Translate a sentence, explain a rule, quiz yourself, role-play a scene, check your writing, or ask for help with
            another task. Tap a quick chip to start a session with that prompt.
          </p>
          <ul className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            {ASK_IDEAS.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  onClick={() => go("/session?mode=free", item)}
                  className="rounded-full border border-white/10 bg-[var(--bg-base)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:opacity-80"
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              value={quickInput}
              onChange={(event) => setQuickInput(event.target.value)}
              className="flex-1 rounded-[0.3rem] border-2 border-white/10 bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-primary)] min-h-[44px]"
              placeholder="Type a request..."
              aria-label="Quick request"
              onKeyDown={(event) => {
                if (event.key === "Enter") submitQuickRequest();
              }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm min-h-[44px]"
              aria-label="Send"
              onClick={submitQuickRequest}
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm min-h-[44px]"
              aria-label="Speak"
              onClick={() => go("/session?mode=free", quickInput.trim())}
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-[var(--bg-base)] px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)]">
            <span className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            New: the mic waits through your pauses. Tap it once to talk hands-free.
          </p>
        </div>

        <div className="card p-5 sm:p-6">
          <p className="eyebrow">How it goes</p>
          <ol className="mt-3 space-y-3.5">
            <li className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[0.25rem] border-2 border-white/10 bg-white/5 backdrop-blur-lg font-display text-sm text-[var(--accent-text)]">
                1
              </span>
              <div>
                <p className="font-display text-base uppercase tracking-tight">Talk</p>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Tap or hold the big round button and speak. Pause as long as you need. Or type, if you prefer.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[0.25rem] border-2 border-white/10 bg-[#DC2626] font-display text-sm text-[var(--text-primary)]">
                2
              </span>
              <div>
                <p className="font-display text-base uppercase tracking-tight">Laugh, then fix it</p>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  The tutor makes a friendly joke about the slip and says the correct sentence clearly.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[0.25rem] border-2 border-white/10 bg-[var(--accent)] font-display text-sm text-[var(--brand-primary-text)]">
                3
              </span>
              <div>
                <p className="font-display text-base uppercase tracking-tight">Say it again</p>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  Retry the fix right away. It comes back tomorrow, then after 3, 7, 16, 35 and 60 days.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </aside>
    </div>
  );
}
