"use client";

import { useMemo, useState } from "react";
import { Mic, MessagesSquare } from "lucide-react";
import { SprechenClient } from "@/components/SprechenClient";
import { SpeakingExamRoom } from "@/components/SpeakingExamRoom";
import { VoiceToggle } from "@/components/VoiceToggle";
import { JaVoiceStyleToggle } from "@/components/JaVoiceStyleToggle";
import { useLanguageContext } from "@/lib/language-context";
import { getFallbackSpeaking, normalizeMockLevel } from "@/lib/mock-exam-fallback";

const LEVELS = ["A1", "A2", "B1", "B2"] as const;

export function SprechenTabs() {
  const language = useLanguageContext();
  const [tab, setTab] = useState<"exam" | "roleplay">("exam");
  const [level, setLevel] = useState(() => normalizeMockLevel(language.level));
  const [transcript, setTranscript] = useState("");

  const speaking = useMemo(
    () => getFallbackSpeaking(language.languageCode, level),
    [language.languageCode, level],
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink pb-4">
        <div>
          <p className="eyebrow">{language.skillLabels.speak} · Speaking</p>
          <h1 className="mt-2 font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-4xl">
            Speaking exam room
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VoiceToggle />
          <JaVoiceStyleToggle />
          <div className="inline-flex rounded-[0.25rem] border-2 border-ink bg-surface p-1" role="tablist" aria-label="Speaking mode">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "exam"}
              onClick={() => setTab("exam")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[0.2rem] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] ${
                tab === "exam" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"
              }`}
            >
              <Mic className="h-4 w-4" aria-hidden="true" /> Exam room
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "roleplay"}
              onClick={() => setTab("roleplay")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[0.2rem] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] ${
                tab === "roleplay" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"
              }`}
            >
              <MessagesSquare className="h-4 w-4" aria-hidden="true" /> Roleplay with a scene
            </button>
          </div>
        </div>
      </div>

      {tab === "exam" ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Exam level</span>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value as typeof level)}
              aria-label="Exam level"
              className="min-h-[42px] rounded-[0.25rem] border-2 border-ink bg-surface px-3 py-1.5 text-sm font-bold text-ink"
            >
              {LEVELS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <span className="text-xs text-ink-soft">
              {language.targetConfig.flag} {language.targetConfig.name} · Part 1 joint planning + Part 2 presentation
            </span>
          </div>
          <SpeakingExamRoom
            key={`${language.languageCode}-${level}`}
            speaking={speaking}
            languageCode={language.languageCode}
            languageName={language.targetConfig.name}
            level={level}
            transcript={transcript}
            onTranscriptChange={setTranscript}
          />
        </>
      ) : (
        <SprechenClient />
      )}
    </div>
  );
}
