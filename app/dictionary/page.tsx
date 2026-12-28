"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dictionaryEntrySchema } from "@/lib/dictionary-validation";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { useAuth } from "@/components/AuthProvider";
import { getLanguageFlag, LANGUAGES, PRIMARY_LANGUAGES } from "@/lib/languages";
import { getDictionarySeed, getDictionarySeedByCategory, DICTIONARY_CATEGORIES } from "@/lib/dictionary-seed";
import { playNativeSpeech } from "@/lib/speak";
import { loadCards, saveCards } from "@/lib/storage";
import type { ReviewCard } from "@/lib/types";
import { Volume2, Search, BookOpen, LoaderCircle, Bookmark } from "lucide-react";

const SUPPORTED_LANGUAGES = PRIMARY_LANGUAGES
  .map((code) => LANGUAGES.find((language) => language.code === code))
  .filter((item): item is (typeof LANGUAGES)[number] => Boolean(item));

interface DictEntry {
  headword: string;
  reading?: string;
  partOfSpeech: string;
  cefrLevel: string;
  grammarBadge: string;
  definitions: string[];
  collocations: string[];
  examples: { target: string; translation: string }[];
  confusableNote?: string;
}

export default function DictionaryPage() {
  const { languageCode, setLanguageCode, targetConfig, resolveLanguage, voiceGender, jaVoiceStyle } = useLanguageContext();
  const auth = useAuth();
  const nativeCode = auth.user?.nativeLanguage ?? "en";
  const nativeLanguage = LANGUAGES.find((item) => item.code === nativeCode)?.name ?? nativeCode;

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [results, setResults] = useState<DictEntry[]>([]);
  const [error, setError] = useState("");
  const searchVersion = useRef(0);
  const [loading, setLoading] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [savedWords, setSavedWords] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);
  const [allSavedWords, setAllSavedWords] = useState<DictEntry[]>([]);
  const [showSeed, setShowSeed] = useState(true);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const seedEntries = useMemo(
    () => getDictionarySeedByCategory(languageCode, category),
    [languageCode, category],
  );

  useEffect(() => {
    setQuery("");
    setResults([]);
    setShowSeed(true);
    setCategory("All");
  }, [languageCode]);

  useEffect(() => {
    const cards = loadCards();
    const saved = new Set(
      cards
        .filter((c) => c.source === "dictionary" && c.languageCode === languageCode)
        .map((c) => c.said),
    );
    setSavedWords(saved);
  }, [languageCode]);

  const search = useCallback(
    async (q: string, version: number) => {
      if (!q.trim()) {
        setResults([]);
        setShowSeed(true);
        return;
      }
      setShowSeed(false);
      setError("");
      setLoading(true);
      try {
        const response = await fetch("/api/dictionary/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: q.trim(),
            targetLanguage: languageCode,
            nativeLanguage,
          }),
        });
        const json = await response.json();
        if (version !== searchVersion.current) return;
        const parsed = dictionaryEntrySchema.safeParse(json?.entry);
        if (response.ok && json?.success && parsed.success) {
          setResults([parsed.data]);
        } else {
          setResults([]);
          setError(json?.error?.message ?? "Could not look up the word. Try again.");
        }
      } catch {
        if (version !== searchVersion.current) return;
        setResults([]);
        setError("Could not reach the dictionary. Try again.");
      } finally {
        if (version === searchVersion.current) setLoading(false);
      }
    },
    [languageCode, nativeLanguage],
  );

  useEffect(() => {
    const version = ++searchVersion.current;
    setLoading(false);
    setError("");
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!query.trim()) {
      setResults([]);
      setShowSeed(true);
      return;
    }
    searchTimeout.current = setTimeout(() => {
      void search(query, version);
    }, 600);
    return () => {
      searchVersion.current += 1;
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [query, search]);

  async function handleSpeak(text: string, key: string) {
    if (speakingKey === key) return;
    setSpeakingKey(key);
    try {
      const lang = resolveLanguage();
      await playNativeSpeech({ text, languageCode: lang.code, voiceGender, jaVoiceStyle });
    } catch {
      // ignore
    } finally {
      setSpeakingKey(null);
    }
  }

  async function saveToReview(entry: DictEntry) {
    if (savedWords.has(entry.headword)) return;
    // Add to local saved words state
    const newEntry: DictEntry = {
      headword: entry.headword,
      definitions: entry.definitions ?? [],
      collocations: entry.collocations ?? [],
      examples: entry.examples ?? [],
      partOfSpeech: entry.partOfSpeech,
      cefrLevel: entry.cefrLevel,
      grammarBadge: entry.grammarBadge,
      confusableNote: entry.confusableNote,
    };
    const updatedSaved = [...allSavedWords, newEntry];
    setAllSavedWords(updatedSaved);

    // Build ReviewCard objects for the newly saved word
    const newCard: ReviewCard = {
      id: `dict_${entry.headword}_${Date.now()}`,
      languageCode,
      languageName: targetConfig.name,
      locale: targetConfig.locale,
      said: entry.headword,
      fix: entry.definitions?.[0] ?? "",
      why: entry.examples?.[0]?.target ?? "",
      source: "dictionary",
      createdAt: Date.now(),
      dueAt: Date.now(),
      intervalDays: 1,
      successes: 0,
    };

    // Merge with existing localStorage cards: remove old dictionary cards for same headword, keep others
    const existing = loadCards();
    const filtered = existing.filter(
      (c) => !(c.source === "dictionary" && c.languageCode === languageCode && c.said === entry.headword),
    );
    const merged = [...filtered, newCard];

    // saveCards persists to localStorage AND syncs to API (delete+replace)
    saveCards(merged);
    setSavedWords((prev) => new Set(prev).add(entry.headword));
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast("Saved to Review Deck");
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }

  async function saveSeedToReview(seed: { headword: string; partOfSpeech: string; cefrLevel: string; grammarBadge: string; definition: string; example: string; exampleTranslation: string }) {
    if (savedWords.has(seed.headword)) return;
    const newCard: ReviewCard = {
      id: `dict_${seed.headword}_${Date.now()}`,
      languageCode,
      languageName: targetConfig.name,
      locale: targetConfig.locale,
      said: seed.headword,
      fix: seed.definition,
      why: seed.example,
      source: "dictionary",
      createdAt: Date.now(),
      dueAt: Date.now(),
      intervalDays: 1,
      successes: 0,
    };
    const existing = loadCards();
    const filtered = existing.filter(
      (c) => !(c.source === "dictionary" && c.languageCode === languageCode && c.said === seed.headword),
    );
    const merged = [...filtered, newCard];
    saveCards(merged);
    setSavedWords((prev) => new Set(prev).add(seed.headword));
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast("Saved to Review Deck");
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }

  const isArabic = languageCode === "ar";
  const isJapanese = languageCode === "ja";

  function renderEntry(entry: DictEntry, idx: number) {
    const key = `entry-${idx}`;
    return (
      <div key={key} className="rounded-[0.5rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg p-4 shadow-hard sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                dir={isArabic ? "rtl" : undefined}
                lang={isArabic ? "ar" : isJapanese ? "ja" : languageCode}
                className={`font-display text-2xl uppercase leading-none tracking-tight text-[var(--text-primary)] ${isArabic ? "font-arabic text-3xl" : ""} ${isJapanese ? "text-2xl" : ""}`}
              >
                {entry.headword}
              </h3>
              {entry.reading ? (
                <span className="text-sm text-[var(--text-secondary)]">{entry.reading}</span>
              ) : null}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="rounded-[0.2rem] border border-white/30 bg-[var(--bg-base)] px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                {entry.partOfSpeech}
              </span>
              <span className="rounded-[0.2rem] border border-white/30 bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-[var(--brand-soft-text)]">
                {entry.cefrLevel}
              </span>
              {entry.grammarBadge ? (
                <span className="rounded-[0.2rem] border border-white/30 bg-[var(--bg-base)] px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                  {entry.grammarBadge}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => handleSpeak(entry.headword, `head-${key}`)}
              aria-label={`Play pronunciation: ${entry.headword}`}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] text-[var(--text-primary)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)]"
            >
              <Volume2 className={`h-4 w-4 ${speakingKey === `head-${key}` ? "animate-pulse" : ""}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => saveToReview(entry)}
              disabled={savedWords.has(entry.headword)}
              aria-label={savedWords.has(entry.headword) ? "Saved to Review Deck" : "Save to Review Deck"}
              className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border-2 transition-colors ${
                savedWords.has(entry.headword)
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]"
                  : "border-[var(--border-panel)] bg-[var(--bg-panel)] text-[var(--text-primary)] hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)]"
              }`}
            >
              <Bookmark
                className="h-4 w-4"
                fill={savedWords.has(entry.headword) ? "var(--accent-primary)" : "none"}
                stroke={savedWords.has(entry.headword) ? "var(--accent-primary)" : "currentColor"}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {entry.definitions?.length ? (
          <div className="mt-4">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Definitions</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-[var(--text-primary)]">
              {entry.definitions.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {entry.collocations?.length ? (
          <div className="mt-3">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Collocations</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {entry.collocations.map((c, i) => (
                <span key={i} className="rounded-[0.2rem] border border-white/20 bg-[var(--bg-base)] px-2 py-0.5 text-xs font-bold text-[var(--text-primary)]">
                  {c}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {entry.examples?.length ? (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Examples</p>
            {entry.examples.map((ex, i) => (
              <div key={i} className="flex items-start justify-between gap-3 rounded-[0.25rem] border-2 border-white/20 bg-[var(--bg-panel)] backdrop-blur-lg p-3">
                <div className="min-w-0 flex-1">
                  <p
                    dir={isArabic ? "rtl" : undefined}
                    lang={isArabic ? "ar" : isJapanese ? "ja" : languageCode}
                    className={`text-sm font-bold text-[var(--text-primary)] ${isArabic ? "font-arabic text-base" : ""}`}
                  >
                    {ex.target}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{ex.translation}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSpeak(ex.target, `ex-${key}-${i}`)}
                  aria-label={`Play: ${ex.target}`}
                  className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] text-[var(--text-primary)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)]"
                >
                  <Volume2 className={`h-3.5 w-3.5 ${speakingKey === `ex-${key}-${i}` ? "animate-pulse" : ""}`} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {entry.confusableNote ? (
          <div className="mt-3 rounded-[0.25rem] border-2 border-red-500 bg-red-500/10 p-3">
            <p className="text-xs font-bold text-red-400">⚠️ {entry.confusableNote}</p>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-[var(--border-panel)] p-5 text-[var(--text-primary)] shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--accent-text)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Smart Dictionary · {targetConfig.flag} {targetConfig.name}
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {targetConfig.name} <span className="text-[var(--accent-text)]">dictionary</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
            Search any word or phrase in {targetConfig.name} or {nativeLanguage}. Get grammar details, collocations, examples with audio, and save words to your review deck.
          </p>

          <div className="mt-6">
            <p className="flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[var(--accent-text)]">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Language
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Target language">
              {SUPPORTED_LANGUAGES.map((item) => {
                const active = item.code === languageCode;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLanguageCode(item.code)}
                    aria-pressed={active}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[0.25rem] border-2 px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                        : "border-white/40 bg-white/30 text-[var(--text-secondary)] hover:border-[var(--brand-border)] hover:text-[var(--accent-text)]"
                    }`}
                  >
                    <span aria-hidden="true">{getLanguageFlag(item.code)}</span>
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mt-8 card rounded-[0.5rem] p-5 text-[var(--text-primary)] sm:p-6" aria-label="Dictionary search">
          <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <label htmlFor="dict-search" className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                Search (bidirectional: {targetConfig.name} ↔ {nativeLanguage})
              </label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden="true" />
                <input
                  id="dict-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Type a word in ${targetConfig.name} or ${nativeLanguage}…`}
                  className="min-h-[46px] w-full rounded-[0.25rem] border-2 border-white/30 bg-[var(--bg-panel)] py-2.5 pl-10 pr-3 text-sm font-bold text-[var(--text-primary)]"
                />
                {loading ? (
                  <LoaderCircle className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--text-secondary)]" aria-hidden="true" />
                ) : null}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">Category</p>
              <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Category filter">
                {DICTIONARY_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    aria-pressed={category === cat}
                    className={`min-h-[46px] rounded-[0.25rem] border-2 px-3 py-2 text-xs font-bold transition-colors ${
                      category === cat
                        ? "border-[var(--border-panel)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                        : "border-white/25 bg-[var(--bg-panel)] text-[var(--text-primary)] hover:border-[var(--border-panel)]"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {showSeed ? (
          <section className="mt-8" aria-labelledby="seed-heading">
            <div className="mb-4">
              <p className="eyebrow">Essential words</p>
              <h2 id="seed-heading" className="mt-2 font-display text-2xl uppercase leading-none tracking-tight text-[var(--text-primary)] sm:text-3xl">
                {seedEntries.length} {targetConfig.name} words
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {seedEntries.map((entry, idx) => (
                <div
                  key={`seed-${idx}`}
                  className="rounded-[0.5rem] border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] backdrop-blur-lg p-4 shadow-hard"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3
                        dir={isArabic ? "rtl" : undefined}
                        lang={isArabic ? "ar" : isJapanese ? "ja" : languageCode}
                        className={`font-display text-lg uppercase leading-none tracking-tight text-[var(--text-primary)] ${isArabic ? "font-arabic text-xl" : ""}`}
                      >
                        {entry.headword}
                      </h3>
                      {entry.reading ? (
                        <span className="text-xs text-[var(--text-secondary)]">{entry.reading}</span>
                      ) : null}
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        <span className="rounded-[0.2rem] border border-white/30 bg-[var(--bg-base)] px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                          {entry.partOfSpeech}
                        </span>
                        <span className="rounded-[0.2rem] border border-white/30 bg-[var(--brand-accent-soft)] px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-[var(--brand-soft-text)]">
                          {entry.cefrLevel}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">{entry.grammarBadge}</p>
                      <p className="mt-1.5 text-sm text-[var(--text-primary)]">{entry.definition}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSpeak(entry.headword, `seed-${idx}`)}
                        aria-label={`Play: ${entry.headword}`}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border-2 border-[var(--border-panel)] bg-[var(--bg-panel)] text-[var(--text-primary)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)]"
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${speakingKey === `seed-${idx}` ? "animate-pulse" : ""}`} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => saveSeedToReview(entry)}
                        disabled={savedWords.has(entry.headword)}
                        aria-label={savedWords.has(entry.headword) ? "Saved to Review Deck" : "Save to Review Deck"}
                        className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border-2 transition-colors ${
                          savedWords.has(entry.headword)
                            ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]"
                            : "border-[var(--border-panel)] bg-[var(--bg-panel)] text-[var(--text-primary)] hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)]"
                        }`}
                      >
                        <Bookmark
                          className="h-4 w-4"
                          fill={savedWords.has(entry.headword) ? "var(--accent-primary)" : "none"}
                          stroke={savedWords.has(entry.headword) ? "var(--accent-primary)" : "currentColor"}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1">
                    {entry.collocations.slice(0, 2).map((c, i) => (
                      <span key={i} className="mr-1 inline-block rounded-[0.2rem] border border-white/20 bg-[var(--bg-base)] px-2 py-0.5 text-[0.6rem] font-bold text-[var(--text-primary)]">
                        {c}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2 rounded-[0.25rem] border border-white/20 bg-[var(--bg-panel)] backdrop-blur-lg p-2">
                    <p
                      dir={isArabic ? "rtl" : undefined}
                      lang={isArabic ? "ar" : isJapanese ? "ja" : languageCode}
                      className={`text-xs font-bold text-[var(--text-primary)] ${isArabic ? "font-arabic" : ""}`}
                    >
                      {entry.example}
                    </p>
                    <p className="mt-0.5 text-[0.6rem] text-[var(--text-secondary)]">{entry.exampleTranslation}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {results.length > 0 ? (
          <section className="mt-8 space-y-4" aria-labelledby="results-heading">
            <h2 id="results-heading" className="font-display text-2xl uppercase leading-none tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Results
            </h2>
            {results.map((entry, idx) => renderEntry(entry, idx))}
          </section>
        ) : null}

        {error ? <p role="alert" className="mt-6 text-red-400">{error}</p> : null}

        {!error && !showSeed && !loading && results.length === 0 && query.trim() ? (
          <div className="mt-8 rounded-[0.5rem] border-2 border-dashed border-white/40 bg-[var(--bg-panel)] backdrop-blur-lg p-8 text-center text-[var(--text-primary)]">
            <BookOpen className="mx-auto h-8 w-8 text-[var(--text-secondary)]" aria-hidden="true" />
            <p className="mt-3 font-display text-xl uppercase text-[var(--text-primary)]">No results found.</p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">Try a different word or phrase.</p>
          </div>
        ) : null}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-zinc-900/90 backdrop-blur-xl border border-white/15 shadow-lg text-sm font-medium text-white transition-all">
          {toast}
        </div>
      )}
      </main>
    </>
  );
}