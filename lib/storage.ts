"use client";

import { DEFAULT_SETTINGS, getLanguage, isLevel, isTease, OTHER_LANGUAGE_CODE } from "@/lib/languages";
import type { MaterialBrief, ReviewCard, Settings } from "@/lib/types";

export const SETTINGS_KEY = "say-it-again:settings:v1";
export const CARDS_KEY = "say-it-again:reviews:v1";
export const BRIEF_KEY = "say-it-again:brief";
export const QUEUE_KEY = "say-it-again:review-queue";

function localStore(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function sessionStore(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** True when this browser lets the app keep settings and fixes. */
export function storageAvailable(): boolean {
  const store = localStore();
  if (!store) return false;
  try {
    const probe = "say-it-again:probe";
    store.setItem(probe, "1");
    store.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): Settings {
  const store = localStore();
  if (!store) return { ...DEFAULT_SETTINGS };
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const data = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>> | null;
    if (!data || typeof data !== "object") return { ...DEFAULT_SETTINGS };
    const languageCode =
      data.languageCode === OTHER_LANGUAGE_CODE || (typeof data.languageCode === "string" && getLanguage(data.languageCode))
        ? (data.languageCode as string)
        : DEFAULT_SETTINGS.languageCode;
    const customLanguage =
      typeof data.customLanguage === "string" ? data.customLanguage.slice(0, 40) : DEFAULT_SETTINGS.customLanguage;
    const customLocale =
      typeof data.customLocale === "string" ? data.customLocale.slice(0, 10) : DEFAULT_SETTINGS.customLocale;
    return {
      languageCode,
      customLanguage,
      customLocale,
      level: isLevel(data.level) ? data.level : DEFAULT_SETTINGS.level,
      tease: isTease(data.tease) ? data.tease : DEFAULT_SETTINGS.tease,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

// Anonymous user id stored in localStorage for profile sync
const USER_ID_KEY = "say-it-again:user-id:v1";

export function getUserId(): string {
  const store = localStore();
  if (!store) return "";
  try {
    let id = store.getItem(USER_ID_KEY);
    if (!id) {
      id = (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      store.setItem(USER_ID_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

export async function syncSettingsToProfile(settings: Settings): Promise<void> {
  try {
    const userId = getUserId();
    if (!userId) return;
    // Best-effort; ignore errors
    await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        target_language: settings.languageCode,
        cefr_level: settings.level,
      }),
    });
  } catch {
    // ignore
  }
}

export async function loadSettingsFromProfile(): Promise<Settings | null> {
  try {
    const userId = getUserId();
    if (!userId) return null;
    const res = await fetch(`/api/profile?user_id=${encodeURIComponent(userId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    const languageCode = data.targetLanguage ?? "de";
    const level = data.level ?? "A2";
    // Preserve existing localStorage values for fields not stored in Supabase
    const existing = loadSettings();
    return {
      languageCode: getLanguage(languageCode) ? languageCode : DEFAULT_SETTINGS.languageCode,
      customLanguage: existing.customLanguage,
      customLocale: existing.customLocale,
      level: isLevel(level) ? level : DEFAULT_SETTINGS.level,
      tease: existing.tease,
    };
  } catch {
    return null;
  }
}

export function saveSettings(settings: Settings): boolean {
  const store = localStore();
  if (!store) return false;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(settings));
    // Fire-and-forget sync to Supabase
    void syncSettingsToProfile(settings);
    return true;
  } catch {
    return false;
  }
}

function isReviewCard(value: unknown): value is ReviewCard {
  if (!value || typeof value !== "object") return false;
  const card = value as Record<string, unknown>;
  return (
    typeof card.id === "string" &&
    card.id.length > 0 &&
    (card.languageCode === null || typeof card.languageCode === "string") &&
    typeof card.languageName === "string" &&
    (card.locale === null || typeof card.locale === "string") &&
    typeof card.said === "string" &&
    typeof card.fix === "string" &&
    typeof card.why === "string" &&
    (card.source === "free" || card.source === "materials") &&
    typeof card.createdAt === "number" &&
    Number.isFinite(card.createdAt) &&
    typeof card.dueAt === "number" &&
    Number.isFinite(card.dueAt) &&
    typeof card.intervalDays === "number" &&
    Number.isFinite(card.intervalDays) &&
    typeof card.successes === "number" &&
    Number.isFinite(card.successes)
  );
}

export function loadCards(): ReviewCard[] {
  const store = localStore();
  if (!store) return [];
  try {
    const raw = store.getItem(CARDS_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(isReviewCard);
  } catch {
    return [];
  }
}

export function saveCards(cards: ReviewCard[]): boolean {
  const store = localStore();
  if (store) {
    try {
      store.setItem(CARDS_KEY, JSON.stringify(cards));
    } catch {
      // ignore
    }
  }
  if (typeof window !== "undefined") {
    void fetch("/api/review/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cards }),
    }).catch(() => undefined);
  }
  return true;
}

export function loadBrief(): MaterialBrief | null {
  const store = sessionStore();
  if (!store) return null;
  try {
    const raw = store.getItem(BRIEF_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<MaterialBrief> | null;
    if (!data || typeof data !== "object") return null;
    if (typeof data.sourceTitle !== "string" || !data.sourceTitle.trim()) return null;
    if (typeof data.topicTitle !== "string" || !data.topicTitle.trim()) return null;
    if (typeof data.text !== "string" || !data.text.trim()) return null;
    return {
      sourceTitle: data.sourceTitle.slice(0, 300),
      topicTitle: data.topicTitle.slice(0, 300),
      text: data.text.slice(0, 6000),
      languageCode: "de",
    };
  } catch {
    return null;
  }
}

export function saveBrief(brief: MaterialBrief): boolean {
  const store = sessionStore();
  if (!store) return false;
  try {
    store.setItem(
      BRIEF_KEY,
      JSON.stringify({
        sourceTitle: brief.sourceTitle.slice(0, 300),
        topicTitle: brief.topicTitle.slice(0, 300),
        text: brief.text.slice(0, 6000),
        languageCode: "de",
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearBrief(): void {
  try {
    sessionStore()?.removeItem(BRIEF_KEY);
  } catch {
    // ignore
  }
}

export function loadReviewQueueIds(): string[] {
  const store = sessionStore();
  if (!store) return [];
  try {
    const raw = store.getItem(QUEUE_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter((item): item is string => typeof item === "string").slice(0, 8);
  } catch {
    return [];
  }
}

export function saveReviewQueueIds(ids: string[]): boolean {
  const store = sessionStore();
  if (!store) return false;
  try {
    store.setItem(QUEUE_KEY, JSON.stringify(ids.slice(0, 8)));
    return true;
  } catch {
    return false;
  }
}

export function clearReviewQueueIds(): void {
  try {
    sessionStore()?.removeItem(QUEUE_KEY);
  } catch {
    // ignore
  }
}