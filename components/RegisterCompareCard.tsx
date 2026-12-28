"use client";

import { Volume2 } from "lucide-react";
import type { LessonStage } from "@/lib/lesson";

interface RegisterCompareCardProps {
  formal: LessonStage["formal"];
  casual: LessonStage["casual"];
  onPlay: (text: string) => void;
  isRtl: boolean;
  isJa?: boolean;
  showFurigana?: boolean;
}

export function RegisterCompareCard({ formal, casual, onPlay, isRtl, isJa = false, showFurigana = false }: RegisterCompareCardProps) {
  if (!formal.target && !casual.target) return null;
  return (
    <section className="card p-5 sm:p-6 rise-in-2" dir={isRtl ? "rtl" : "ltr"}>
      <h4 className="font-display text-lg uppercase tracking-tight mb-4">Register Comparison</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {formal.target ? (
          <div className="rounded-xl border border-blue-400/30 bg-blue-500/10 backdrop-blur-xl p-4 min-w-0 break-words [overflow-wrap:anywhere]">
            <span className="inline-flex items-center rounded-full bg-blue-500/20 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-blue-300 mb-2">
              Formal / Exam
            </span>
            <div className="flex items-start justify-between gap-2 mt-1">
              <p className="font-bold text-white break-words [overflow-wrap:anywhere]">{formal.target}</p>
              <button
                type="button"
                onClick={() => void onPlay(formal.target)}
                aria-label={`Hear: ${formal.target}`}
                className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-blue-400 hover:text-zinc-950 transition-colors"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">{formal.english}</p>
            {isJa && showFurigana && formal.romaji ? (
              <p className="mt-1 text-xs text-[var(--text-caption)] break-words [overflow-wrap:anywhere]" dir="ltr">({formal.romaji})</p>
            ) : null}
            <p className="mt-2 text-[0.65rem] text-[var(--text-caption)] break-words [overflow-wrap:anywhere]">
              Use in exams, academic writing, and professional settings.
            </p>
          </div>
        ) : null}
        {casual.target ? (
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 backdrop-blur-xl p-4 min-w-0 break-words [overflow-wrap:anywhere]">
            <span className="inline-flex items-center rounded-full bg-amber-500/20 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-amber-300 mb-2">
              Everyday Casual
            </span>
            <div className="flex items-start justify-between gap-2 mt-1">
              <p className="font-bold text-white break-words [overflow-wrap:anywhere]">{casual.target}</p>
              <button
                type="button"
                onClick={() => void onPlay(casual.target)}
                aria-label={`Hear: ${casual.target}`}
                className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-[var(--accent-primary)] hover:text-[var(--accent-foreground)] transition-colors"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]">{casual.english}</p>
            {isJa && showFurigana && casual.romaji ? (
              <p className="mt-1 text-xs text-[var(--text-caption)] break-words [overflow-wrap:anywhere]" dir="ltr">({casual.romaji})</p>
            ) : null}
            <p className="mt-2 text-[0.65rem] text-[var(--text-caption)] break-words [overflow-wrap:anywhere]">
              Use in daily conversation, with friends, and informal messages.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
