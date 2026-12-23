"use client";

import { useLanguageContext } from "@/lib/language-context";

/**
 * ✨ Anime Style / 🎓 Standard pill shown only when Japanese (`ja`) is the
 * target language. Renders right next to the ♀ Female / ♂ Male voice toggle.
 */
export function JaVoiceStyleToggle() {
  const { languageCode, jaVoiceStyle, setJaVoiceStyle } = useLanguageContext();

  if (languageCode !== "ja") return null;

  return (
    <div className="flex items-center gap-2">
      <span
        className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft"
      >
        Style:
      </span>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-ink px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${jaVoiceStyle === "anime" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"}`}
        onClick={() => setJaVoiceStyle("anime")}
        aria-pressed={jaVoiceStyle === "anime"}
        aria-label="Anime style"
      >
        ✨ Anime
      </button>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-ink px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${jaVoiceStyle === "standard" ? "bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "text-ink-soft hover:text-ink"}`}
        onClick={() => setJaVoiceStyle("standard")}
        aria-pressed={jaVoiceStyle === "standard"}
        aria-label="Standard style"
      >
        🎓 Standard
      </button>
    </div>
  );
}
