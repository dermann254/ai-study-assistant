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
        className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]"
      >
        Style:
      </span>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-white/10 px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${jaVoiceStyle === "anime" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
        onClick={() => setJaVoiceStyle("anime")}
        aria-pressed={jaVoiceStyle === "anime"}
        aria-label="Anime style"
      >
        ✨ Anime
      </button>
      <button
        type="button"
        className={`rounded-[0.2rem] border border-white/10 px-2 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] ${jaVoiceStyle === "standard" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
        onClick={() => setJaVoiceStyle("standard")}
        aria-pressed={jaVoiceStyle === "standard"}
        aria-label="Standard style"
      >
        🎓 Standard
      </button>
    </div>
  );
}
