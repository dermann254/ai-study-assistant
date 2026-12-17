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

export function StartForm({ configured }: { configured: boolean }) {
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
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState({ total: 0, due: 0, strong: 0 });
  const [savingOff, setSavingOff] = useState(false);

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
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const blocked = !loaded || !configured;

  function go(path: string) {
    if (blocked) return;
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
    router.push(path);
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
      <section className="card min-w-0 border-t-[10px] p-5 sm:p-7 lg:col-span-7" aria-labelledby="setup-heading">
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
            <p className="mt-2 text-xs text-ink-soft">{LEVEL_LABELS[level]}</p>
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
                    className={"rounded-2xl border-[1.5px] border-ink p-3 text-left transition-colors " + (active ? "bg-sun shadow-hard-sm" : "bg-surface hover:bg-canvas")}
                  >
                    <span className="block text-sm font-bold">{TEASE_LABELS[teaseOption].name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{TEASE_LABELS[teaseOption].hint}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-ink-soft">Jokes always target the mistake, never the person.</p>
          </fieldset>

          {!configured ? (
            <div className="rounded-2xl border-[1.5px] border-dashed border-ink bg-sun/60 p-4" role="note">
              <p className="font-display text-lg font-bold">One setup step first</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                Add your NVIDIA API key to{" "}
                <code className="rounded bg-surface px-1 py-0.5 font-mono text-[0.8em]">.env.local</code> in the project
                folder. Then restart the dev server. The key stays on the server and never reaches the browser.
              </p>
              <pre className="mt-3 overflow-x-auto rounded-xl border-[1.5px] border-ink bg-ink px-3 py-2.5 font-mono text-xs text-surface">
                NVIDIA_API_KEY=nvapi-your-key-here
              </pre>
              <p className="mt-2 text-xs text-ink-soft">
                You can still browse your Library and Review pages. Sessions start when the key is in place.
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              className="btn btn-primary w-full min-h-[50px] sm:w-auto"
              onClick={() => go("/session?mode=free")}
              disabled={blocked}
            >
              Free talk
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-secondary w-full min-h-[50px] sm:w-auto"
              onClick={() => go("/library")}
              disabled={blocked}
              title={!configured ? "Add NVIDIA_API_KEY to .env.local to start a session." : undefined}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" /> From my materials
            </button>
          </div>

          <div className="rounded-[0.3rem] border-2 border-ink bg-canvas p-3 shadow-hard-sm sm:p-4" aria-label="Your progress">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold">Your progress</p>
              <Link
                href="/review"
                className="text-xs font-semibold text-cobalt underline decoration-coral decoration-2 underline-offset-2 hover:text-cobalt-deep"
              >
                Open Review
              </Link>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2">
                <dt className="mini-label">Due now</dt>
                <dd className="mt-0.5 font-display text-3xl leading-none">{progress.due}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2">
                <dt className="mini-label">Saved fixes</dt>
                <dd className="mt-0.5 font-display text-3xl leading-none">{progress.total}</dd>
              </div>
              <div className="rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2">
                <dt className="mini-label">3+ correct</dt>
                <dd className="mt-0.5 font-display text-3xl leading-none">{progress.strong}</dd>
              </div>
            </dl>
            {progress.total === 0 ? (
              <p className="mt-2.5 text-xs leading-relaxed text-ink-soft">
                No fixes yet. Your first chat starts the list.
              </p>
            ) : null}
          </div>

          {savingOff ? (
            <p
              className="rounded-xl border border-coral/60 bg-coral/10 px-3 py-2 text-xs font-medium text-coral-deep"
              role="status"
            >
              Saving is off in this browser. Settings and fixes will not be kept when you close the tab.
            </p>
          ) : null}

          <p className="text-xs leading-relaxed text-ink-soft">
            Your browser recognizes your voice. Your text goes to NVIDIA for the tutor&apos;s reply and voice. Saved fixes stay
            in this browser.
          </p>
        </div>
      </section>

      <aside className="grid min-w-0 gap-5 lg:col-span-5" aria-label="What the tutor can do">
        <div className="rounded-card-lg border-2 border-ink bg-cobalt p-5 text-surface shadow-hard sm:p-6">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-sun">Ask for anything</p>
          <h2 className="mt-3 font-display text-2xl uppercase leading-[0.95] sm:text-3xl">
            Your tutor is not stuck on one script.
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-surface/90">
            Translate a sentence, explain a rule, quiz yourself, role-play a scene, check your writing, or ask for help with
            another task. Tap a quick chip to start a session with that prompt.
          </p>
          <ul className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold text-ink">
            {ASK_IDEAS.map((item) => (
              <li key={item} className="rounded-full border border-ink bg-surface px-2.5 py-1">
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <input
              type="text"
              className="flex-1 rounded-[0.3rem] border-2 border-ink bg-surface px-3 py-2 text-sm text-ink min-h-[44px]"
              placeholder="Type a request..."
              aria-label="Quick request"
            />
            <button
              type="button"
              className="btn btn-primary btn-sm min-h-[44px]"
              aria-label="Send"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm min-h-[44px]"
              aria-label="Speak"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface/20 px-3 py-2 text-xs leading-relaxed text-surface">
            <span className="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-sun" aria-hidden="true" />
            New: the mic waits through your pauses. Tap it once to talk hands-free.
          </p>
        </div>

        <div className="card p-5 sm:p-6">
          <p className="eyebrow">How it goes</p>
          <ol className="mt-3 space-y-3.5">
            <li className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[0.25rem] border-2 border-ink bg-ink font-display text-sm text-sun">
                1
              </span>
              <div>
                <p className="font-display text-base uppercase tracking-tight">Talk</p>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Tap or hold the big round button and speak. Pause as long as you need. Or type, if you prefer.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[0.25rem] border-2 border-ink bg-coral font-display text-sm text-ink">
                2
              </span>
              <div>
                <p className="font-display text-base uppercase tracking-tight">Laugh, then fix it</p>
                <p className="text-sm leading-relaxed text-ink-soft">
                  The tutor makes a friendly joke about the slip and says the correct sentence clearly.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[0.25rem] border-2 border-ink bg-mint font-display text-sm text-ink">
                3
              </span>
              <div>
                <p className="font-display text-base uppercase tracking-tight">Say it again</p>
                <p className="text-sm leading-relaxed text-ink-soft">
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
