import { getLanguage } from "./languages";
import {
  VOICE_REGISTRY,
  getBrowserLocale,
  getMagpieVoiceId,
  getVoiceEntry,
  type VoiceGender,
} from "@/src/config/voices";

export type { VoiceGender };

export const VOICE_GENDER_STORAGE_KEY = "sayitagain_voice_gender";

/** Read the saved assistant voice gender, defaulting to female. */
export function loadStoredVoiceGender(): VoiceGender {
  if (typeof window === "undefined") return "female";
  try {
    const value = window.localStorage.getItem(VOICE_GENDER_STORAGE_KEY);
    return value === "male" ? "male" : "female";
  } catch {
    return "female";
  }
}

/** Save the assistant voice gender so it persists across reloads and routes. */
export function saveStoredVoiceGender(gender: VoiceGender): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_GENDER_STORAGE_KEY, gender);
  } catch {
    // ignore
  }
}

/** Preferred NVIDIA Magpie voice ID for a language and gender, or null when Magpie does not support it. */
export function getMappedVoiceId(languageCode: string, gender: VoiceGender): string | null {
  return getMagpieVoiceId(languageCode, gender);
}

export interface VoiceConfig {
  voiceId: string; // NVIDIA Magpie voice ID (e.g. "Magpie-Multilingual.DE-DE.Mia")
  locale: string; // Locale code (e.g. "de-DE")
  name: string; // Display name (e.g. "German Female")
  gender: VoiceGender;
}

/**
 * Compatibility view of the centralized voice registry, keyed by language code.
 * Only languages supported by NVIDIA Magpie TTS appear here; all other
 * languages use the browser speechSynthesis fallback from `src/config/voices.ts`.
 */
export const VOICE_CONFIG: Record<string, { female: VoiceConfig; male: VoiceConfig }> = Object.fromEntries(
  VOICE_REGISTRY.filter((entry) => entry.magpieSupported).map((entry) => [
    entry.code,
    {
      female: {
        voiceId: entry.femaleVoiceId ?? "",
        locale: entry.magpieLocale ?? entry.locale,
        name: `${entry.name} Female`,
        gender: "female" as const,
      },
      male: {
        voiceId: entry.maleVoiceId ?? "",
        locale: entry.magpieLocale ?? entry.locale,
        name: `${entry.name} Male`,
        gender: "male" as const,
      },
    },
  ]),
);

// Helper: get voice config for a language code
export function useVoiceConfig(languageCode: string): { female: VoiceConfig; male: VoiceConfig } {
  const entry = getVoiceEntry(languageCode) ?? getVoiceEntry("en");
  const config = entry ? VOICE_CONFIG[entry.code] : undefined;
  if (config) return config;
  return VOICE_CONFIG.en;
}

// Helper: get the browser locale for a language code
export function getLocale(languageCode: string): string {
  const entry = getVoiceEntry(languageCode);
  if (entry) return entry.browserLocale;
  const lang = getLanguage(languageCode);
  if (lang && lang.locale) return lang.locale;
  return "en-US";
}

export { getBrowserLocale };
