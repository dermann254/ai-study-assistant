"use client";

import { useState } from "react";
import { LoaderCircle, Volume2 } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { getLanguage } from "@/lib/languages";
import { playNativeSpeech } from "@/lib/speak";

/** "Hear it aloud" button for the hero sample correction. Uses the selected assistant voice gender. */
export function HearItButton() {
  const { languageCode, voiceGender, jaVoiceStyle, resolveLanguage } = useLanguageContext();
  const [busy, setBusy] = useState(false);

  const resolved = resolveLanguage();
  const preset = getLanguage(resolved.code) ?? getLanguage(languageCode);
  const sample = preset?.heroSample;
  const text = sample?.correctPhrase ?? "Say it again.";
  const langRef = preset ? { code: preset.code, name: preset.name, locale: preset.locale } : { code: languageCode, name: resolved.name, locale: resolved.locale };

  async function hear() {
    if (busy) return;
    setBusy(true);
    try {
      await playNativeSpeech({
        text,
        languageCode: langRef.code,
        voiceGender,
        jaVoiceStyle,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="btn btn-primary btn-sm min-h-[40px]"
      onClick={() => void hear()}
      disabled={busy}
      aria-label="Hear the corrected sentence aloud"
    >
      {busy ? (
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      )}
      {busy ? "Playing…" : "Hear it aloud"}
    </button>
  );
}