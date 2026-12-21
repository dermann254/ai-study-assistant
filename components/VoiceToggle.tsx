"use client";

import { useLanguageContext } from "@/lib/language-context";

export function VoiceToggle() {
  const { voiceGender, setVoiceGender } = useLanguageContext();

  return (
    <div className="flex items-center gap-2">
      <span className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">Voice:</span>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-ink px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${voiceGender === "female" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"}`}
        onClick={() => setVoiceGender("female")}
        aria-pressed={voiceGender === "female"}
        aria-label="Female voice"
      >
        ♀ Female
      </button>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-ink px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${voiceGender === "male" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"}`}
        onClick={() => setVoiceGender("male")}
        aria-pressed={voiceGender === "male"}
        aria-label="Male voice"
      >
        ♂ Male
      </button>
    </div>
  );
}