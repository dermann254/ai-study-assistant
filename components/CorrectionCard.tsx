"use client";

import { useState } from "react";
import { Check, RotateCcw, Turtle, Volume2 } from "lucide-react";
import { speakPhrase, type SpokenWith } from "@/lib/speech-client";
import { useLanguageContext } from "@/lib/language-context";
import type { LanguageRef } from "@/lib/types";

export interface CorrectionCardProps {
  said: string;
  fix: string;
  why: string;
  language: LanguageRef;
  onSayAgain?: () => void;
  disabled?: boolean;
  saved?: boolean;
}

export function CorrectionCard({ said, fix, why, language, onSayAgain, disabled, saved = true }: CorrectionCardProps) {
  const { voiceGender } = useLanguageContext();
  const [status, setStatus] = useState<"idle" | "loading" | SpokenWith>("idle");

  async function play(rate: number) {
    if (status === "loading") return;
    setStatus("loading");
    const used = await speakPhrase(fix, language, rate, voiceGender);
    setStatus(used);
  }

  const busy = status === "loading";

  return (
    <article className="card rise-in border-l-[10px] border-l-coral p-4 sm:p-5" aria-label="Correction">
      <dl className="space-y-2.5">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
          <dt className="mini-label w-16 shrink-0 pt-1">You said</dt>
          <dd className="said break-words text-[0.95rem]">{said}</dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
          <dt className="mini-label w-16 shrink-0 pt-1.5">Say</dt>
          <dd className="break-words font-display text-lg font-semibold leading-snug sm:text-xl">
            <span className="mark">{fix}</span>
          </dd>
        </div>
        <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
          <dt className="mini-label w-16 shrink-0 pt-1">Why</dt>
          <dd className="text-sm leading-relaxed text-ink-soft">{why}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => play(1)}
          disabled={busy || disabled}
          aria-label={`Hear it: ${fix}`}
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          Hear it
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => play(0.8)}
          disabled={busy || disabled}
          aria-label={`Hear it slowly: ${fix}`}
        >
          <Turtle className="h-4 w-4" aria-hidden="true" />
          Slow
        </button>
        {onSayAgain ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onSayAgain} disabled={disabled}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Say it again
          </button>
        ) : null}
        {saved ? (
          <span className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-mint-deep">
            Saved
            <Check className="h-4 w-4" aria-hidden="true" />
          </span>
        ) : null}
      </div>

      <div aria-live="polite">
        {status === "loading" ? <p className="mt-2 text-xs font-medium text-ink-soft">Getting the voice…</p> : null}
        {status === "magpie" ? <p className="mt-2 text-xs font-medium text-ink-soft">Playing with the NVIDIA voice.</p> : null}
        {status === "browser" ? <p className="mt-2 text-xs font-medium text-ink-soft">Playing with your device voice.</p> : null}
        {status === "none" ? (
          <p className="mt-2 text-xs font-medium text-coral-deep">
            No voice is available on this device for this language. The text is still here.
          </p>
        ) : null}
      </div>
    </article>
  );
}
