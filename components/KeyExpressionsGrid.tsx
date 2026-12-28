"use client";

import { useState } from "react";
import { Volume2 } from "lucide-react";
import type { LessonStage } from "@/lib/lesson";

interface KeyExpressionsGridProps {
  phrases: LessonStage["phrases"];
  showTranslations: boolean;
  onToggleTranslations: () => void;
  onPlay: (text: string) => void;
  isRtl: boolean;
  isJa?: boolean;
  showFurigana?: boolean;
}

export function KeyExpressionsGrid({ phrases, showTranslations, onToggleTranslations, onPlay, isRtl, isJa = false, showFurigana = false }: KeyExpressionsGridProps) {
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);

  async function handlePlay(text: string, idx: number) {
    setPlayingIdx(idx);
    try { await onPlay(text); } finally { setPlayingIdx(null); }
  }

  return (
    <section className="card p-5 sm:p-6 rise-in-1">
      <div className="flex items-center justify-between gap-2 mb-4">
        <h4 className="font-display text-lg uppercase tracking-tight">Key Expressions</h4>
        <button
          type="button"
          onClick={onToggleTranslations}
          className="btn btn-secondary btn-sm"
        >
          {showTranslations ? "Hide Translations" : "Show Translations"}
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5" dir={isRtl ? "rtl" : "ltr"}>
        {phrases.map((phrase, i) => (
          <div
            key={i}
            className="rounded-xl border border-white/15 bg-white/5 backdrop-blur-xl p-3.5 min-w-0 break-words [overflow-wrap:anywhere]"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold text-white break-words [overflow-wrap:anywhere]">{phrase.target}</p>
              <button
                type="button"
                onClick={() => void handlePlay(phrase.target, i)}
                aria-label={`Hear: ${phrase.target}`}
                className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-[var(--accent)] hover:text-zinc-950 transition-colors"
              >
                {playingIdx === i ? (
                  <span className="inline-flex items-end gap-[2px] h-4">
                    <span className="w-[3px] rounded-sm bg-current animate-[eqBar_0.9s_ease-in-out_infinite]" style={{ animationDelay: "0s" }} />
                    <span className="w-[3px] rounded-sm bg-current animate-[eqBar_0.9s_ease-in-out_infinite]" style={{ animationDelay: "0.18s" }} />
                    <span className="w-[3px] rounded-sm bg-current animate-[eqBar_0.9s_ease-in-out_infinite]" style={{ animationDelay: "0.36s" }} />
                  </span>
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {showTranslations && phrase.english ? (
              <p className="mt-1.5 text-xs text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">{phrase.english}</p>
            ) : null}
            {isJa && showFurigana && phrase.romaji ? (
              <p className="mt-1 text-xs text-[var(--text-caption)] break-words [overflow-wrap:anywhere]" dir="ltr">({phrase.romaji})</p>
            ) : null}
            {phrase.context ? (
              <p className="mt-1 text-[0.65rem] text-[var(--text-caption)] break-words [overflow-wrap:anywhere]">{phrase.context}</p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
