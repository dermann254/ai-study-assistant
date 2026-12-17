"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getLanguage, resolveLanguage, getSkillLabels, getExamBodies, OTHER_LANGUAGE_CODE, isLevel, isTease } from "@/lib/languages";
import { Level, Tease } from "@/lib/types";

import { saveSettings, loadSettingsFromProfile } from "@/lib/storage";
import { loadStoredVoiceGender, saveStoredVoiceGender, type VoiceGender } from "@/lib/voices";

export const LANGUAGE_CONTEXT_KEY = "sayitagain:language-context:v1";

export interface LanguageContextValue {
  languageCode: string;
  customLanguage: string;
  customLocale: string;
  level: Level;
  tease: Tease;
  voiceGender: VoiceGender;
  setVoiceGender: (gender: VoiceGender) => void;
  setLanguageCode: (code: string) => void;
  setCustomLanguage: (name: string) => void;
  setCustomLocale: (locale: string) => void;
  setLevel: (level: Level) => void;
  setTease: (tease: Tease) => void;
  resolveLanguage: () => { code: string; name: string; locale: string | null };
  skillLabels: { speak: string; listen: string; read: string; write: string };
  examBodies: { name: string; url: string; description: string }[];
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [languageCode, setLanguageCodeState] = useState<string>("de");
  const [customLanguage, setCustomLanguageState] = useState<string>("");
  const [customLocale, setCustomLocaleState] = useState<string>("");
  const [level, setLevelState] = useState<Level>("A2");
  const [tease, setTeaseState] = useState<Tease>("playful");
  const [voiceGender, setVoiceGenderState] = useState<VoiceGender>("female");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVoiceGenderState(loadStoredVoiceGender());
  }, []);

  // Restore the saved selection from localStorage first. Only fall back to the
  // remote profile when this browser has no saved selection. This keeps the
  // chosen language when the learner opens another page from the top nav.
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      let hasLocal = false;
      try {
        const raw = localStorage.getItem(LANGUAGE_CONTEXT_KEY);
        if (raw) {
          const data = JSON.parse(raw) as Record<string, unknown>;
          const storedCode = typeof data.languageCode === "string" ? data.languageCode : "";
          if (storedCode === OTHER_LANGUAGE_CODE || getLanguage(storedCode)) {
            setLanguageCodeState(storedCode);
            hasLocal = true;
          }
          if (typeof data.customLanguage === "string") {
            setCustomLanguageState(data.customLanguage.slice(0, 40));
          }
          if (typeof data.customLocale === "string") {
            setCustomLocaleState(data.customLocale.slice(0, 10));
          }
          if (data.level && isLevel(data.level)) {
            setLevelState(data.level);
          }
          if (data.tease && isTease(data.tease)) {
            setTeaseState(data.tease);
          }
        }
      } catch {
        // ignore
      }

      if (!hasLocal) {
        try {
          const profileSettings = await loadSettingsFromProfile();
          if (!cancelled && profileSettings) {
            setLanguageCodeState(profileSettings.languageCode);
            setLevelState(profileSettings.level);
          }
        } catch {
          // ignore
        }
      }
      if (!cancelled) setHydrated(true);
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  const setVoiceGender = useCallback((gender: VoiceGender) => {
    setVoiceGenderState(gender);
    saveStoredVoiceGender(gender);
  }, []);

  const setLanguageCode = useCallback((code: string) => setLanguageCodeState(code), []);
  const setCustomLanguage = useCallback((name: string) => setCustomLanguageState(name), []);
  const setCustomLocale = useCallback((locale: string) => setCustomLocaleState(locale), []);
  const setLevel = useCallback((lvl: Level) => setLevelState(lvl), []);
  const setTease = useCallback((next: Tease) => setTeaseState(next), []);

  useEffect(() => {
    if (!hydrated) return;
    const settings: {
      languageCode: string;
      customLanguage: string;
      customLocale: string;
      level: Level;
      tease: Tease;
    } = {
      languageCode,
      customLanguage,
      customLocale,
      level,
      tease,
    };
    saveSettings({ ...settings, level: settings.level as Level, tease: settings.tease as Tease });
    try {
      localStorage.setItem(LANGUAGE_CONTEXT_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [hydrated, languageCode, customLanguage, customLocale, level, tease]);

  const languageRef = useMemo(
    () => resolveLanguage({ languageCode, customLanguage, customLocale }),
    [languageCode, customLanguage, customLocale],
  );
  const skillLabels = useMemo(() => getSkillLabels(languageRef.code), [languageRef.code]);
  const examBodies = useMemo(() => getExamBodies(languageRef.code), [languageRef.code]);
  const resolveLanguageStable = useCallback(() => languageRef, [languageRef]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      languageCode,
      customLanguage,
      customLocale,
      level,
      tease,
      voiceGender,
      setVoiceGender,
      setLanguageCode,
      setCustomLanguage,
      setCustomLocale,
      setLevel,
      setTease,
      resolveLanguage: resolveLanguageStable,
      skillLabels,
      examBodies,
    }),
    [
      languageCode,
      customLanguage,
      customLocale,
      level,
      tease,
      voiceGender,
      setVoiceGender,
      setLanguageCode,
      setCustomLanguage,
      setCustomLocale,
      setLevel,
      setTease,
      resolveLanguageStable,
      skillLabels,
      examBodies,
    ],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguageContext() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguageContext must be used within a LanguageProvider");
  }
  return ctx;
}
