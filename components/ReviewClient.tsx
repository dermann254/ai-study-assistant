"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Download, Play, RotateCcw, Trash, Volume2, X } from "lucide-react";
import {
  buildReviewExport,
  dueCards,
  formatDueLabel,
  groupDueByLanguage,
  oldestCards,
  queueForCard,
  type DueGroup,
} from "@/lib/review";
import { speakPhrase, type SpokenWith } from "@/lib/speech-client";
import { useLanguageContext } from "@/lib/language-context";
import { loadCards, saveCards, saveReviewQueueIds, storageAvailable } from "@/lib/storage";
import type { LanguageRef, ReviewCard } from "@/lib/types";

function languageRefForCard(card: ReviewCard): LanguageRef {
  return { code: card.languageCode ?? "other", name: card.languageName, locale: card.locale };
}

function formatDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export function ReviewClient({ configured }: { configured: boolean }) {
  const { voiceGender } = useLanguageContext();
  const router = useRouter();
  const [cards, setCards] = useState<ReviewCard[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(0);
  const [savingOff, setSavingOff] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [voicesHeard, setVoicesHeard] = useState<Record<string, SpokenWith>>({});

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setCards(loadCards());
      setNow(Date.now());
      setSavingOff(!storageAvailable());
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function startReview(ids: string[]) {
    setNotice(null);
    if (ids.length === 0) return;
    if (!configured) {
      setNotice("Add NVIDIA_API_KEY to .env.local, then restart the app, to start a review session.");
      return;
    }
    if (!saveReviewQueueIds(ids)) {
      setNotice("Saving is off in this browser, so a review session cannot start.");
      return;
    }
    router.push("/session?mode=review");
  }

  function practiceNow(card: ReviewCard) {
    const queue = queueForCard(cards, card.id, now);
    startReview(queue.length > 0 ? queue.map((item) => item.id) : [card.id]);
  }

  function practiceDue(group: DueGroup) {
    startReview(group.cards.slice(0, 8).map((card) => card.id));
  }

  function practiceAnyway() {
    startReview(oldestCards(cards, 5).map((card) => card.id));
  }

  function downloadCards() {
    const blob = new Blob([buildReviewExport(cards, Date.now())], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "say-it-again-fixes.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function deleteCard(id: string) {
    const next = cards.filter((card) => card.id !== id);
    setCards(next);
    setConfirmId(null);
    if (!saveCards(next)) {
      setSavingOff(true);
      setNotice("Saving is off in this browser. This delete will not be kept after you close the tab.");
    }
  }

  async function hear(card: ReviewCard) {
    if (playingId) return;
    setPlayingId(card.id);
    try {
      const used = await speakPhrase(card.fix, languageRefForCard(card), 1, voiceGender);
      setVoicesHeard((previous) => ({ ...previous, [card.id]: used }));
    } finally {
      setPlayingId(null);
    }
  }

  function renderCard(card: ReviewCard, options: { allowPractice: boolean }) {
    const confirming = confirmId === card.id;
    const voice = voicesHeard[card.id];
    return (
      <li key={card.id} className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="tag bg-[var(--brand-primary)] text-[var(--brand-primary-text)]">{card.languageName}</span>
          <span className="tag">{formatDueLabel(card, now)}</span>
          <span className="text-xs text-ink-soft">
            Review step: {card.intervalDays} day{card.intervalDays === 1 ? "" : "s"}
          </span>
        </div>

        <p className="mt-3 break-words font-display text-xl font-semibold leading-snug">
          <span className="mark">{card.fix}</span>
        </p>
        <dl className="mt-2.5 grid gap-1 text-sm sm:grid-cols-[5.5rem_1fr] sm:gap-x-3">
          <dt className="eyebrow pt-0.5 !text-[0.65rem]">You said</dt>
          <dd className="said break-words">{card.said}</dd>
          <dt className="eyebrow pt-0.5 !text-[0.65rem]">Why</dt>
          <dd className="text-ink-soft">{card.why}</dd>
        </dl>
        {card.materialTitle ? (
          <p className="mt-2 text-xs text-ink-soft">From material: {card.materialTitle}</p>
        ) : null}

        {confirming ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border-[1.5px] border-ink bg-canvas p-3" role="group" aria-label="Confirm delete">
            <p className="mr-auto text-sm font-semibold">Delete this fix? It will be removed from your saved fixes.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => deleteCard(card.id)}>
              Delete
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmId(null)}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => hear(card)}
              disabled={playingId !== null}
              aria-label={`Hear it: ${card.fix}`}
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              {playingId === card.id ? "Getting voice…" : "Hear it"}
            </button>
            {options.allowPractice ? (
              <button
                type="button"
                className="btn btn-mint btn-sm"
                onClick={() => practiceNow(card)}
                aria-label={`Practice now: ${card.fix}`}
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Practice now
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost btn-sm ml-auto text-coral-deep"
              onClick={() => setConfirmId(card.id)}
              aria-label={`Delete fix: ${card.fix}`}
            >
              <Trash className="h-4 w-4" aria-hidden="true" />
              Delete
            </button>
          </div>
        )}

        {voice === "browser" ? <p className="mt-2 text-xs font-medium text-ink-soft">Playing with your device voice.</p> : null}
        {voice === "magpie" ? <p className="mt-2 text-xs font-medium text-ink-soft">Playing with the NVIDIA voice.</p> : null}
        {voice === "none" ? (
          <p className="mt-2 text-xs font-medium text-coral-deep">
            No voice is available on this device for this language. The text is still here.
          </p>
        ) : null}
      </li>
    );
  }

  if (!loaded) {
    return (
      <div>
        <p className="eyebrow">Review</p>
        <h1 className="mt-4 font-display text-4xl uppercase leading-[0.95] tracking-tight sm:text-6xl">Fixes that stick</h1>
        <p className="mt-6 text-sm text-ink-soft" role="status">
          Loading your saved fixes…
        </p>
      </div>
    );
  }

  const due = dueCards(cards, now);
  const groups = groupDueByLanguage(cards, now);
  const upcoming = cards.filter((card) => card.dueAt > now).sort((a, b) => a.dueAt - b.dueAt || a.createdAt - b.createdAt);
  const recentlySaved = [...cards].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);

  return (
    <div>
      <section className="max-w-3xl">
        <p className="eyebrow">Spaced review</p>
        <h1 className="mt-4 font-display text-4xl uppercase leading-[0.95] tracking-tight sm:text-6xl">Fixes that stick.</h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft sm:text-lg">
          Every correction from your sessions lands here. Say it right when it comes back, and it waits longer next time.
        </p>
        <p className="mt-3 max-w-2xl text-xs leading-relaxed text-ink-soft">
          Fixes come back after 1, 3, 7 and 14 days. A correct retry moves a fix to the next step. A miss brings it back
          tomorrow.
        </p>
      </section>

      {!configured ? (
        <div className="mt-6 rounded-2xl border-[1.5px] border-dashed border-ink bg-surface p-4 text-sm leading-relaxed text-ink-soft" role="note">
          <span className="font-semibold text-ink">Review sessions need the NVIDIA key.</span> Add{" "}
          <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[0.85em]">NVIDIA_API_KEY=nvapi-…</code> to{" "}
          <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[0.85em]">.env.local</code> and restart the app. You can
          still browse and delete your saved fixes here.
        </div>
      ) : null}

      {savingOff ? (
        <p className="mt-5 rounded-2xl border-[1.5px] border-coral/60 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-deep" role="status">
          Saving is off in this browser. Changes here will not be kept when you close the tab.
        </p>
      ) : null}

      {notice ? (
        <div
          className="mt-5 flex items-start gap-2 rounded-2xl border-[1.5px] border-ink bg-[var(--brand-primary)] px-4 py-3 text-sm font-medium text-[var(--brand-primary-text)]"
          role="status"
          aria-live="polite"
        >
          <span className="flex-1">{notice}</span>
          <button type="button" className="rounded p-1 hover:bg-ink/10" onClick={() => setNotice(null)} aria-label="Dismiss notice">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {cards.length === 0 ? (
        <section className="card mt-8 p-6 sm:p-8" aria-labelledby="empty-review-heading">
          <p className="eyebrow">All clear</p>
          <h2 id="empty-review-heading" className="mt-3 font-display text-2xl uppercase leading-none sm:text-3xl">
            No fixes saved yet.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
            Start a conversation. Every correction the tutor gives you is saved here automatically, and comes back tomorrow for
            a quick retry.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link href="/" className="btn btn-primary">
              Start on Home
            </Link>
            <Link href="/library" className="btn btn-secondary">
              Browse the Library
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="mt-8" aria-labelledby="due-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="due-heading" className="font-display text-2xl uppercase leading-none tracking-tight sm:text-3xl">
                  Due now
                </h2>
                <p className="mt-1 text-sm text-ink-soft" aria-live="polite">
                  {due.length > 0
                    ? `${due.length} fix${due.length === 1 ? "" : "es"} ready. One language per session, up to 8 fixes.`
                    : "Nothing is due right now. Your fixes are waiting for their next date."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {groups.length > 0 ? (
                  <button type="button" className="btn btn-primary" onClick={() => practiceDue(groups[0])}>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Practice due ({Math.min(groups[0].cards.length, 8)})
                  </button>
                ) : (
                  <button type="button" className="btn btn-secondary" onClick={practiceAnyway}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Practice anyway
                  </button>
                )}
                <button type="button" className="btn btn-secondary" onClick={downloadCards}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Export list
                </button>
              </div>
            </div>

            {groups.length > 0 ? (
              <div className="mt-4 space-y-6">
                {groups.map((group) => (
                  <div key={group.key} aria-labelledby={`group-${group.key}`}>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                      <h3 id={`group-${group.key}`} className="font-display text-xl font-bold">
                        {group.languageName}{" "}
                        <span className="font-sans text-sm font-medium text-ink-soft">· {group.cards.length} due</span>
                      </h3>
                      {group.key !== groups[0].key ? (
                        <button type="button" className="btn btn-mint btn-sm" onClick={() => practiceDue(group)}>
                          Practice {Math.min(group.cards.length, 8)} in {group.languageName}
                        </button>
                      ) : (
                        <span className="text-xs text-ink-soft">Starts first: oldest due date</span>
                      )}
                    </div>
                    <ul className="space-y-4">{group.cards.map((card) => renderCard(card, { allowPractice: true }))}</ul>
                  </div>
                ))}
              </div>
            ) : null}

            {due.length === 0 ? (
              <div className="mt-4 rounded-2xl border-[1.5px] border-dashed border-ink/40 bg-surface/60 p-4 text-sm leading-relaxed text-ink-soft">
                Have a few spare minutes? <span className="font-semibold text-ink">Practice anyway</span> opens your 5 oldest
                fixes. A correct retry moves each one to its next review step.
              </div>
            ) : null}
          </section>

          {upcoming.length > 0 ? (
            <section className="mt-12" aria-labelledby="upcoming-heading">
              <h2 id="upcoming-heading" className="font-display text-2xl uppercase leading-none tracking-tight sm:text-3xl">
                Coming up
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {upcoming.length} fix{upcoming.length === 1 ? "" : "es"} due later. You can still practice one early.
              </p>
              <ul className="mt-4 space-y-4">{upcoming.map((card) => renderCard(card, { allowPractice: true }))}</ul>
            </section>
          ) : null}

          <section className="mt-12" aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="font-display text-xl font-bold tracking-tight">
              Recently saved
            </h2>
            <ul className="mt-3 space-y-2">
              {recentlySaved.map((card) => (
                <li
                  key={`recent-${card.id}`}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-xl border border-ink/15 bg-surface/70 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-semibold">
                    <span className="mark">{card.fix}</span>
                  </span>
                  <span className="text-xs text-ink-soft">
                    {card.languageName} · saved {formatDate(card.createdAt)}
                  </span>
                  <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-mint-deep">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Saved
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
