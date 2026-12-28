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
    () => getFallbackSpeaking(language.languageCode, level) ?? null,
    [language.languageCode, level],
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-2 border-white/10 pb-4">
        <div>
          <p className="eyebrow">{language.skillLabels.speak} · Speaking</p>
          <h1 className="mt-2 font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-4xl">
            Speaking exam room
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <VoiceToggle />
          <JaVoiceStyleToggle />
          <div className="inline-flex rounded-[0.25rem] border-2 border-white/10 bg-white/5 p-1" role="tablist" aria-label="Speaking mode">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "exam"}
              onClick={() => setTab("exam")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[0.2rem] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] ${
                tab === "exam" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
                tab === "roleplay" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <MessagesSquare className="h-4 w-4" aria-hidden="true" /> Roleplay with a scene
            </button>
          </div>
        </div>
      </div>

      {tab === "exam" ? (
        <>
          {speaking ? (
            <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Exam level</span>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value as typeof level)}
              aria-label="Exam level"
              className="min-h-[42px] rounded-[0.25rem] border-2 border-white/10 bg-white/5 px-3 py-1.5 text-sm font-bold text-[var(--text-primary)]"
            >
              {LEVELS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <span className="text-xs text-[var(--text-secondary)]">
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
            <div className="card p-5 sm:p-6">
              <p className="eyebrow">Exam room</p>
              <h2 className="mt-2 font-display text-xl uppercase tracking-tight text-[var(--text-primary)]">No local exam content for {language.targetConfig.name} at {level}</h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">A local speaking exam exists only at B1 for this language. Pick B1, or generate an AI-powered mock exam from the Mock Exams page.</p>
            </div>
          )}
        </>
      ) : (
        <SprechenClient />
      )}
    </div>
  );
}
