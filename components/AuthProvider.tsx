"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLanguageContext } from "@/lib/language-context";
import { LANGUAGE_CONTEXT_KEY } from "@/lib/language-context";
import { CARDS_KEY } from "@/lib/storage";
import type { AuthUser } from "@/lib/auth";
import type { Level } from "@/lib/types";

interface ProfilePatch {
  displayName?: string;
  targetLanguage?: string;
  nativeLanguage?: string;
  cefrLevel?: string;
  bio?: string;
  isPublicProfile?: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authOpen: boolean;
  authMode: "login" | "signup" | "profile";
  openAuth: (mode?: "login" | "signup" | "profile") => void;
  closeAuth: () => void;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, displayName?: string, nativeLanguage?: string, targetLanguage?: string, cefrLevel?: string) => Promise<void>;
  continueAsGuest: (targetLanguage?: string, cefrLevel?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<{ displayName: string; targetLanguage: string; cefrLevel: string; bio: string; isPublicProfile: boolean; nativeLanguage: string }>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

function clearUserData() {
  try {
    localStorage.removeItem(CARDS_KEY);
    localStorage.removeItem("say-it-again:review-queue");
    localStorage.removeItem("say-it-again:brief");
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const language = useLanguageContext();
  const languageRef = useRef(language);
  languageRef.current = language;
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup" | "profile">("login");
  const hydratedUserId = useRef<string | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmedProfile = useRef<{ targetLanguage: string; cefrLevel: string } | null>(null);
  const profileSyncQueue = useRef<Promise<void>>(Promise.resolve());
  const profileGeneration = useRef(0);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not refresh session.");
      const json = await res.json();
      const nextUser = json?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        if (hydratedUserId.current !== nextUser.id) {
          hydratedUserId.current = nextUser.id;
          profileGeneration.current += 1;
          confirmedProfile.current = { targetLanguage: nextUser.targetLanguage, cefrLevel: nextUser.cefrLevel };
          // Apply profile to language context.
          languageRef.current.setLanguageCode(nextUser.targetLanguage);
          languageRef.current.setLevel(nextUser.cefrLevel as Level);
          // Persist to localStorage immediately so the navbar/Library/etc.
          // reflect the saved profile settings on this device.
          try {
            localStorage.setItem(
              LANGUAGE_CONTEXT_KEY,
              JSON.stringify({
                languageCode: nextUser.targetLanguage,
                customLanguage: "",
                customLocale: "",
                level: nextUser.cefrLevel,
                tease: languageRef.current.tease,
              }),
            );
          } catch {
            // ignore
          }
          // Hydrate review cards from server.
          try {
            const cardsRes = await fetch("/api/review/cards", { cache: "no-store" });
            if (cardsRes.ok) {
              const cardsJson = await cardsRes.json();
              if (Array.isArray(cardsJson?.cards)) {
                localStorage.setItem(CARDS_KEY, JSON.stringify(cardsJson.cards));
              }
            }
          } catch {
            // ignore
          }
          // Touch progress.
          void fetch("/api/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ targetLanguage: nextUser.targetLanguage, cefrLevel: nextUser.cefrLevel }),
          }).catch(() => undefined);
        }
      } else {
        if (hydratedUserId.current) {
          clearUserData();
          hydratedUserId.current = null;
          profileGeneration.current += 1;
          confirmedProfile.current = null;
        }
      }
    } catch {
      // A transient network/server failure is not proof that the session ended.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshUser();
  }, [refreshUser]);

  // Serialize writes: returning to the original selection must also wait for
  // any in-flight write before comparing against the confirmed server state.
  useEffect(() => {
    if (!user || hydratedUserId.current !== user.id) return;
    const userId = user.id;
    const generation = profileGeneration.current;
    const desired = { targetLanguage: language.languageCode, cefrLevel: language.level };
    syncTimer.current = setTimeout(() => {
      profileSyncQueue.current = profileSyncQueue.current.then(async () => {
        if (hydratedUserId.current !== userId || profileGeneration.current !== generation) return;
        const latest = languageRef.current;
        if (latest.languageCode !== desired.targetLanguage || latest.level !== desired.cefrLevel) return;
        const confirmed = confirmedProfile.current;
        if (confirmed?.targetLanguage === desired.targetLanguage && confirmed.cefrLevel === desired.cefrLevel) return;
        try {
          const res = await fetch("/api/auth/profile", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(desired),
          });
          if (!res.ok) return;
          const json = await res.json();
          if (hydratedUserId.current !== userId || profileGeneration.current !== generation) return;
          const saved = json.user;
          if (saved?.id !== userId) return;
          confirmedProfile.current = { targetLanguage: saved.targetLanguage, cefrLevel: saved.cefrLevel };
          setUser((current) => current?.id === userId ? { ...current, targetLanguage: saved.targetLanguage, cefrLevel: saved.cefrLevel } : current);
        } catch {
          // Failed writes must not advance the confirmed baseline.
        }
      });
    }, 600);
    return () => {
      if (syncTimer.current) clearTimeout(syncTimer.current);
    };
  }, [user, language.languageCode, language.level]);

  const openAuth = useCallback((mode: "login" | "signup" | "profile" = "login") => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);

  const closeAuth = useCallback(() => setAuthOpen(false), []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        guestData: {
          settings: { targetLanguage: language.languageCode, cefrLevel: language.level },
          cards: safeParseCards(),
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message ?? "Could not log in.");
    await refreshUser();
    setAuthOpen(false);
  }, [language, refreshUser]);

  const signup = useCallback(async (email: string, password: string, displayName?: string, nativeLanguage?: string, targetLanguage?: string, cefrLevel?: string) => {
    const tl = targetLanguage ?? language.languageCode;
    const cl = cefrLevel ?? language.level;
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        displayName,
        targetLanguage: tl,
        nativeLanguage: nativeLanguage ?? "en",
        cefrLevel: cl,
        guestData: {
          settings: { targetLanguage: tl, cefrLevel: cl },
          cards: safeParseCards(),
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message ?? "Could not create account.");
    await refreshUser();
    setAuthOpen(false);
  }, [language, refreshUser]);

  const continueAsGuest = useCallback(async (targetLanguage?: string, cefrLevel?: string) => {
    const tl = targetLanguage ?? language.languageCode;
    const cl = cefrLevel ?? language.level;
    const res = await fetch("/api/auth/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetLanguage: tl,
        cefrLevel: cl,
        guestData: {
          settings: { targetLanguage: tl, cefrLevel: cl },
          cards: safeParseCards(),
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message ?? "Could not start guest session.");
    await refreshUser();
    setAuthOpen(false);
  }, [language, refreshUser]);

  const logout = useCallback(async () => {
    const res = await fetch("/api/auth/logout", { method: "POST" });
    if (!res.ok) throw new Error("Could not log out. Try again.");
    clearUserData();
    language.setLanguageCode("de");
    language.setLevel("A2");
    hydratedUserId.current = null;
    profileGeneration.current += 1;
    confirmedProfile.current = null;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    setUser(null);
  }, [language]);

  const updateProfile = useCallback(async (patch: ProfilePatch) => {
    profileGeneration.current += 1;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    await profileSyncQueue.current;
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: patch.displayName,
        targetLanguage: patch.targetLanguage,
        nativeLanguage: patch.nativeLanguage,
        cefrLevel: patch.cefrLevel,
        bio: patch.bio,
        isPublicProfile: patch.isPublicProfile,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message ?? "Could not update profile.");
    confirmedProfile.current = { targetLanguage: json.user.targetLanguage, cefrLevel: json.user.cefrLevel };
    setUser(json.user);
    // Sync the saved language/level into the language context immediately so
    // the Learn page, Library, Mock Exam, and Community study room reflect the
    // new values without a page reload.
    if (patch.targetLanguage) {
      language.setLanguageCode(patch.targetLanguage);
    }
    if (patch.cefrLevel) {
      language.setLevel(patch.cefrLevel as Level);
    }
    // Persist to localStorage so the values survive a refresh.
    try {
      localStorage.setItem(
        LANGUAGE_CONTEXT_KEY,
        JSON.stringify({
          languageCode: patch.targetLanguage ?? json.user?.targetLanguage ?? language.languageCode,
          customLanguage: "",
          customLocale: "",
          level: patch.cefrLevel ?? json.user?.cefrLevel ?? language.level,
          tease: language.tease,
        }),
      );
    } catch {
      // ignore
    }
  }, [language]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      authOpen,
      authMode,
      openAuth,
      closeAuth,
      refreshUser,
      login,
      signup,
      continueAsGuest,
      logout,
      updateProfile,
    }),
    [user, loading, authOpen, authMode, openAuth, closeAuth, refreshUser, login, signup, continueAsGuest, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function safeParseCards(): unknown[] {
  try {
    const raw = localStorage.getItem(CARDS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
