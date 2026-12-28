"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getLanguage, getTargetLanguageConfig, resolveLanguage, getSkillLabels, getExamBodies, OTHER_LANGUAGE_CODE, isLevel, isTease, type TargetLanguageConfig } from "@/lib/languages";
import { languageThemeTokens } from "@/lib/theme";
import { applyLanguageTheme } from "@/lib/languageTheme";
import { Level, Tease } from "@/lib/types";

import { saveSettings, loadSettingsFromProfile, sessionStore, BRIEF_KEY, QUEUE_KEY, clearSessionChats } from "@/lib/storage";
import { loadStoredVoiceGender, saveStoredVoiceGender, type VoiceGender } from "@/lib/voices";

export const LANGUAGE_CONTEXT_KEY = "sayitagain:language-context:v1";
export const TARGET_LANG_COOKIE = "active_target_lang";
export const JA_VOICE_STYLE_KEY = "ja_voice_style";

export type JaVoiceStyle = "standard" | "anime";

function loadStoredJaVoiceStyle(): JaVoiceStyle {
  if (typeof window === "undefined") return "anime";
  try {
    const stored = localStorage.getItem(JA_VOICE_STYLE_KEY);
    if (stored === "standard" || stored === "anime") return stored;
  } catch {
    // ignore
  }
  return "anime";
}

function saveStoredJaVoiceStyle(style: JaVoiceStyle): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(JA_VOICE_STYLE_KEY, style);
  } catch {
    // ignore
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

function writeCookie(name: string, value: string): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=31536000; SameSite=Lax`;
  } catch {
    // ignore
  }
}

export interface LanguageContextValue {
  languageCode: string;
  customLanguage: string;
  customLocale: string;
  level: Level;
  tease: Tease;
  voiceGender: VoiceGender;
  setVoiceGender: (gender: VoiceGender) => void;
  jaVoiceStyle: JaVoiceStyle;
  setJaVoiceStyle: (style: JaVoiceStyle) => void;
  setLanguageCode: (code: string) => void;
  setCustomLanguage: (name: string) => void;
  setCustomLocale: (locale: string) => void;
  setLevel: (level: Level) => void;
  setTease: (tease: Tease) => void;
  resolveLanguage: () => { code: string; name: string; locale: string | null };
  targetConfig: TargetLanguageConfig;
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
  const [jaVoiceStyle, setJaVoiceStyleState] = useState<JaVoiceStyle>("anime");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVoiceGenderState(loadStoredVoiceGender());
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setJaVoiceStyleState(loadStoredJaVoiceStyle());
  }, []);

  // Restore the saved selection from localStorage first. Only fall back to the
  // remote profile when this browser has no saved selection. This keeps the
  // chosen language when the learner opens another page from the top nav.
  useEffect(() => {
    let cancelled = false;
    async function boot() {
      let hasLocal = false;
      const cookieCode = readCookie(TARGET_LANG_COOKIE);
      if (cookieCode && (cookieCode === OTHER_LANGUAGE_CODE || getLanguage(cookieCode))) {
        setLanguageCodeState(cookieCode);
        hasLocal = true;
      }
      try {
        const raw = localStorage.getItem(LANGUAGE_CONTEXT_KEY);
        if (raw) {
          const data = JSON.parse(raw) as Record<string, unknown>;
          const storedCode = typeof data.languageCode === "string" ? data.languageCode : "";
          if (!hasLocal && (storedCode === OTHER_LANGUAGE_CODE || getLanguage(storedCode))) {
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

  const setJaVoiceStyle = useCallback((style: JaVoiceStyle) => {
    setJaVoiceStyleState(style);
    saveStoredJaVoiceStyle(style);
  }, []);

  const setLanguageCode = useCallback((code: string) => {
    setLanguageCodeState(code);
    writeCookie(TARGET_LANG_COOKIE, code);
  }, []);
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
      jaVoiceStyle: JaVoiceStyle;
    } = {
      languageCode,
      customLanguage,
      customLocale,
      level,
      tease,
      jaVoiceStyle,
    };
    saveSettings({ ...settings, level: settings.level as Level, tease: settings.tease as Tease });
    try {
      localStorage.setItem(LANGUAGE_CONTEXT_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    writeCookie(TARGET_LANG_COOKIE, languageCode);
  }, [hydrated, languageCode, customLanguage, customLocale, level, tease, jaVoiceStyle]);

  // Wipe all client-side exercise/session state when the target language changes
  // so the new language starts with a clean slate.
  const prevLanguageCode = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated || prevLanguageCode.current === null) {
      prevLanguageCode.current = languageCode;
      return;
    }
    if (prevLanguageCode.current !== languageCode) {
      // Clear session-scoped brief and review queue
      try {
        sessionStore()?.removeItem(BRIEF_KEY);
        sessionStore()?.removeItem(QUEUE_KEY);
        clearSessionChats();
      } catch {
        // ignore
      }
      // Notify all page components to reset their active exercise/session state
      window.dispatchEvent(
        new CustomEvent("sayitagain:language-changed", { detail: { languageCode } }),
      );
      prevLanguageCode.current = languageCode;
    }
  }, [hydrated, languageCode]);

  const languageRef = useMemo(
    () => resolveLanguage({ languageCode, customLanguage, customLocale }),
    [languageCode, customLanguage, customLocale],
  );
  const targetConfig = useMemo(() => getTargetLanguageConfig(languageRef.code), [languageRef.code]);

  useEffect(() => {
    const theme = targetConfig.theme;
    if (!theme || typeof document === "undefined") return;
    const root = document.documentElement;
    for (const [token, value] of Object.entries(languageThemeTokens(theme))) {
      root.style.setProperty(token, value);
    }
    root.dataset.targetLanguage = languageRef.code;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme.primary);
  }, [targetConfig, languageRef.code]);

  useEffect(() => {
    applyLanguageTheme(languageRef.code);
  }, [languageRef.code]);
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
      jaVoiceStyle,
      setJaVoiceStyle,
      setLanguageCode,
      setCustomLanguage,
      setCustomLocale,
      setLevel,
      setTease,
      resolveLanguage: resolveLanguageStable,
      targetConfig,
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
      jaVoiceStyle,
      setJaVoiceStyle,
      setLanguageCode,
      setCustomLanguage,
      setCustomLocale,
      setLevel,
      setTease,
      resolveLanguageStable,
      targetConfig,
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
