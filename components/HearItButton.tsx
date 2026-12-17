"use client";

import { useState } from "react";
import { LoaderCircle, Volume2 } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { speakText } from "@/lib/speech-client";

const SAMPLE_FIX = "Gestern bin ich ins Kino gegangen.";
const SAMPLE_LANGUAGE = { code: "de", name: "German", locale: "de-DE" };

/** "Hear it aloud" button for the hero sample correction. Uses the selected assistant voice gender. */
export function HearItButton() {
  const { voiceGender } = useLanguageContext();
  const [busy, setBusy] = useState(false);

  async function hear() {
    if (busy) return;
    setBusy(true);
    try {
      await speakText({
        text: SAMPLE_FIX,
        language: SAMPLE_LANGUAGE,
        gender: voiceGender,
        onEnd: () => setBusy(false),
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
