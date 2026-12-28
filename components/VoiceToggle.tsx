"use client";

import { useLanguageContext } from "@/lib/language-context";

export function VoiceToggle() {
  const { voiceGender, setVoiceGender } = useLanguageContext();

  return (
    <div className="flex items-center gap-2">
      <span className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">Voice:</span>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-white/10 px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${voiceGender === "female" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
        onClick={() => setVoiceGender("female")}
        aria-pressed={voiceGender === "female"}
        aria-label="Female voice"
      >
        ♀ Female
      </button>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-white/10 px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${voiceGender === "male" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
        onClick={() => setVoiceGender("male")}
        aria-pressed={voiceGender === "male"}
        aria-label="Male voice"
      >
        ♂ Male
      </button>
    </div>
  );
}