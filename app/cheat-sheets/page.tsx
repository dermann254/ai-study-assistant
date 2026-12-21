"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { useLanguageContext } from "@/lib/language-context";
import { VoiceToggle } from "@/components/VoiceToggle";
import { useAuth } from "@/components/AuthProvider";
import { getLanguageFlag, LANGUAGES, PRIMARY_LANGUAGES } from "@/lib/languages";
import { buildSheetQuiz, getCheatSheets, type CheatExample, type CheatSheet, type CheatTier } from "@/lib/cheat-sheets-data";
import { speakText, stopPlayback } from "@/lib/speech-client";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Globe,
  Languages,
  LoaderCircle,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";

type TierFilter = "all" | "beginner" | "intermediate";

const SUPPORTED_LANGUAGES = PRIMARY_LANGUAGES
  .map((code) => LANGUAGES.find((language) => language.code === code))
  .filter((item): item is (typeof LANGUAGES)[number] => Boolean(item));

const SECTION_COLORS = ["border-coral", "border-mint-deep", "border-cobalt", "border-ink"];

function tierBadge(tier: CheatTier): string {
  if (tier === "beginner") return "Beginner · A1–A2";
  if (tier === "intermediate") return "Intermediate · B1–B2";
  return "All levels";
}

export default function CheatSheetsPage() {
  const { languageCode, setLanguageCode, targetConfig, resolveLanguage, voiceGender } = useLanguageContext();
  const auth = useAuth();
  const nativeLanguage = auth.user?.nativeLanguage ?? "en";
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const [query, setQuery] = useState("");
  const [customSheets, setCustomSheets] = useState<Record<string, CheatSheet[]>>({});
  const [topic, setTopic] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const [quizMode, setQuizMode] = useState(false);
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [showReading, setShowReading] = useState(true);

  const isJapanese = languageCode === "ja";
  const isArabic = languageCode === "ar";

  const sheets = useMemo(
    () => [...(customSheets[languageCode] ?? []), ...getCheatSheets(languageCode)],
    [customSheets, languageCode],
  );
  const activeSheet = useMemo(() => sheets.find((sheet) => sheet.id === activeSheetId) ?? null, [sheets, activeSheetId]);
  const quiz = useMemo(() => (activeSheet ? buildSheetQuiz(activeSheet) : []), [activeSheet]);

  const levelFilters: Array<{ id: TierFilter; label: string }> = [
    { id: "all", label: "All levels" },
    { id: "beginner", label: "Beginner · A1–A2" },
    { id: "intermediate", label: "Intermediate · B1–B2" },
  ];

  const filteredSheets = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sheets.filter((sheet) => {
      const matchesTier = tierFilter === "all" || sheet.tier === tierFilter || sheet.tier === "all";
      if (!matchesTier) return false;
      if (!needle) return true;
      const haystack = [
        sheet.title,
        sheet.kicker,
        sheet.blurb,
        sheet.intro,
        sheet.tip,
        ...sheet.sections.flatMap((section) => [
          section.title,
          ...(section.headers ?? []),
          ...(section.rows ?? []).flat(),
          ...(section.bullets ?? []),
        ]),
        ...sheet.examples.flatMap((example) => [example.target, example.translation, example.reading ?? "", example.romaji ?? ""]),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [sheets, tierFilter, query]);

  const closeSheet = useCallback(() => {
    stopPlayback();
    setActiveSheetId(null);
    setQuizMode(false);
    setSelected({});
    setSpeakingKey(null);
    setShowReading(true);
  }, []);

  useEffect(() => {
    setActiveSheetId(null);
    setQuizMode(false);
    setSelected({});
    setTierFilter("all");
    setQuery("");
    setGenerateError("");
    setSpeakingKey(null);
    setShowReading(true);
    stopPlayback();
  }, [languageCode]);

  useEffect(() => {
    if (!activeSheet) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeSheet();
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [activeSheet, closeSheet]);

  useEffect(() => () => stopPlayback(), []);

  function openSheet(sheet: CheatSheet) {
    stopPlayback();
    setSpeakingKey(null);
    setActiveSheetId(sheet.id);
    setQuizMode(false);
    setSelected({});
    setShowReading(true);
  }

  async function handleSpeak(text: string, key: string) {
    if (speakingKey === key) {
      stopPlayback();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    try {
      const used = await speakText({
        text,
        language: resolveLanguage(),
        gender: voiceGender,
        onEnd: () => setSpeakingKey((current) => (current === key ? null : current)),
      });
      if (used === "none") setSpeakingKey((current) => (current === key ? null : current));
    } catch {
      setSpeakingKey((current) => (current === key ? null : current));
    }
  }

  async function generateCustomSheet(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = topic.trim();
    if (cleaned.length < 2 || generating) return;
    setGenerating(true);
    setGenerateError("");
    try {
      const response = await fetch("/api/cheat-sheets/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageCode: targetConfig.code, topic: cleaned, level: targetConfig.examList.length > 0 ? "A1–B2" : "A1–B2", nativeLanguage }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json?.error?.message ?? "Could not generate the cheat sheet.");
      const sheet = json.sheet as CheatSheet;
      if (!sheet || !Array.isArray(sheet.sections) || !Array.isArray(sheet.examples)) {
        throw new Error("The generated sheet was incomplete. Try again.");
      }
      setCustomSheets((prev) => ({ ...prev, [languageCode]: [sheet, ...(prev[languageCode] ?? [])] }));
      setTopic("");
      setTierFilter("all");
      setQuery("");
      openSheet(sheet);
    } catch (error) {
      setGenerateError(error instanceof Error ? error.message : "Could not generate the cheat sheet.");
    } finally {
      setGenerating(false);
    }
  }

  function answerQuestion(index: number, option: string) {
    setSelected((prev) => (prev[index] ? prev : { ...prev, [index]: option }));
  }

  const answeredCount = Object.keys(selected).length;
  const score = quiz.reduce((total, question, index) => total + (selected[index] === question.answer ? 1 : 0), 0);
  const quizComplete = quiz.length > 0 && answeredCount >= quiz.length;

  function renderExampleText(example: CheatExample) {
    return (
      <div className={isArabic ? "min-w-0 flex-1 text-right" : "min-w-0 flex-1"}>
        {isJapanese && showReading && example.reading ? (
          <p className="text-xs font-bold leading-relaxed text-coral-deep" lang="ja">
            {example.reading}
          </p>
        ) : null}
        <p
          dir={isArabic ? "rtl" : undefined}
          lang={isArabic ? "ar" : isJapanese ? "ja" : languageCode}
          className={
            isArabic
              ? "font-arabic text-2xl font-semibold leading-[1.9] text-ink sm:text-[1.75rem]"
              : isJapanese
                ? "text-lg font-bold leading-relaxed text-ink sm:text-xl"
                : "text-base font-bold leading-snug text-ink"
          }
        >
          {example.target}
        </p>
        {isJapanese && showReading && example.romaji ? (
          <p className="mt-0.5 text-xs italic text-ink-soft" lang="ja-Latn">
            {example.romaji}
          </p>
        ) : null}
        <p dir="ltr" className={`mt-1 text-sm text-ink-soft ${isArabic ? "text-left" : ""}`}>
          {example.translation}
        </p>
      </div>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
          <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
            <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
            Quick reference · {targetConfig.flag} {targetConfig.name}
          </div>
          <h1 className="mt-4 max-w-4xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
            {targetConfig.name} <span className="text-[var(--brand-primary)]">cheat sheets</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-surface/80">
            Color-coded reference tables, example sentences with audio and a 5-question mini-quiz for each sheet. Switch language, filter by level or search any topic.
          </p>

          <div className="mt-4">
            <VoiceToggle />
          </div>

          <div className="mt-6">
            <p className="flex items-center gap-1.5 text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[var(--brand-primary)]">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" /> Language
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
                        : "border-surface/40 bg-ink/30 text-surface hover:border-[var(--brand-border)] hover:text-[var(--brand-primary)]"
                    }`}
                  >
                    <span aria-hidden="true">{getLanguageFlag(item.code)}</span>
                    {item.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {targetConfig.grammarHighlights.map((highlight) => (
              <span key={highlight} className="rounded-[0.2rem] border border-[var(--brand-border)]/50 bg-ink/40 px-2.5 py-1 text-xs font-bold text-[var(--brand-primary)]">
                {highlight}
              </span>
            ))}
          </div>
        </section>

        <section className="mt-8 card rounded-[0.5rem] p-5 text-ink sm:p-6" aria-label="Cheat sheet filters and custom generator">
          <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <label htmlFor="sheet-search" className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">
                Instant search
              </label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
                <input
                  id="sheet-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Search ${targetConfig.name} topics, tables or examples…`}
                  className="min-h-[46px] w-full rounded-[0.25rem] border-2 border-ink/30 bg-surface py-2.5 pl-10 pr-3 text-sm font-bold text-ink"
                />
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Level</p>
              <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Level filter">
                {levelFilters.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setTierFilter(filter.id)}
                    aria-pressed={tierFilter === filter.id}
                    className={`min-h-[46px] rounded-[0.25rem] border-2 px-3 py-2 text-xs font-bold transition-colors ${
                      tierFilter === filter.id
                        ? "border-ink bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                        : "border-ink/25 bg-surface text-ink hover:border-ink"
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={(event) => void generateCustomSheet(event)} className="mt-5 rounded-[0.25rem] border-2 border-dashed border-ink/40 bg-canvas p-4">
            <label htmlFor="custom-topic" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-ink">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Generate Custom Cheat Sheet
            </label>
            <p className="mt-1 text-xs text-ink-soft">
              Type any {targetConfig.name} grammar topic. The AI builds tables, examples and a quiz in your active language.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                id="custom-topic"
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder={isJapanese ? "e.g. て-form uses, conditional たら" : isArabic ? "e.g. إضافة، الأفعال الخمسة" : "e.g. Dative verbs, relative clauses"}
                maxLength={120}
                className="min-h-[46px] flex-1 rounded-[0.25rem] border-2 border-ink/30 bg-surface px-3 py-2.5 text-sm font-bold text-ink"
              />
              <button type="submit" disabled={generating || topic.trim().length < 2} className="btn btn-primary min-h-[46px]">
                {generating ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                {generating ? "Generating…" : "Generate Custom Cheat Sheet"}
              </button>
            </div>
            {generating ? <p className="mt-2 text-xs text-ink-soft" role="status">The AI is building your {targetConfig.name} sheet. This can take up to 45 seconds.</p> : null}
            {generateError ? <p className="mt-2 text-xs font-bold text-coral-deep" role="alert">{generateError}</p> : null}
          </form>
        </section>

        <section className="mt-8" aria-labelledby="sheets-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Reference library</p>
              <h2 id="sheets-heading" className="mt-2 font-display text-2xl uppercase leading-none tracking-tight text-ink sm:text-3xl">
                {sheets.length} {targetConfig.name} sheet{sheets.length === 1 ? "" : "s"}
              </h2>
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">
              {targetConfig.flag} {targetConfig.name} · {targetConfig.currency}
            </p>
          </div>

          {filteredSheets.length === 0 ? (
            <div className="mt-6 rounded-[0.5rem] border-2 border-dashed border-ink/40 bg-surface p-8 text-center text-ink">
              <BookOpen className="mx-auto h-8 w-8 text-ink-soft" aria-hidden="true" />
              {sheets.length === 0 ? (
                <>
                  <p className="mt-3 font-display text-xl uppercase text-ink">No cheat sheets for {targetConfig.name} yet.</p>
                  <p className="mt-2 text-sm text-ink-soft">Cheat sheets are available for German, French, Spanish, Italian, Portuguese, Japanese, and Arabic. Switch the target language or generate a custom sheet.</p>
                </>
              ) : (
                <>
                  <p className="mt-3 font-display text-xl uppercase text-ink">No sheets match this filter.</p>
                  <p className="mt-2 text-sm text-ink-soft">Clear the search or choose All levels.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setTierFilter("all");
                    }}
                    className="btn btn-secondary mt-4 min-h-[44px]"
                  >
                    Clear filters
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredSheets.map((sheet) => (
                <button
                  key={sheet.id}
                  type="button"
                  onClick={() => openSheet(sheet)}
                  className="card flex flex-col gap-2 p-5 text-left text-ink transition-transform hover:-translate-y-0.5 hover:border-[var(--brand-border)]"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-[0.2rem] border border-ink/30 bg-canvas px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-ink-soft">
                      {tierBadge(sheet.tier)}
                    </span>
                    {sheet.custom ? (
                      <span className="rounded-[0.2rem] border border-coral bg-coral/10 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-coral-deep">
                        AI custom
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-ink-soft">{sheet.kicker}</p>
                  <h3 className="font-display text-xl uppercase leading-none tracking-tight text-ink">{sheet.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-soft">{sheet.blurb}</p>
                  <p className="mt-auto pt-2 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-ink-soft">
                    {sheet.sections.length} sections · {sheet.examples.length} examples
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.08em] text-ink">
                    Open sheet <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      {activeSheet ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/70 p-0 sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeSheet();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sheet-modal-title"
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-[0.5rem] border-2 border-ink bg-surface p-5 text-ink shadow-hard sm:rounded-[0.5rem] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-[0.2rem] border border-ink/30 bg-canvas px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-ink-soft">
                    {targetConfig.flag} {targetConfig.name} · {activeSheet.kicker}
                  </span>
                  <span className="rounded-[0.2rem] border border-ink/30 bg-[var(--brand-primary)]/60 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-ink">
                    {tierBadge(activeSheet.tier)}
                  </span>
                </div>
                <h2 id="sheet-modal-title" className="mt-2 font-display text-2xl uppercase leading-none tracking-tight text-ink sm:text-3xl">
                  {activeSheet.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeSheet}
                aria-label="Close cheat sheet"
                className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-[0.25rem] border-2 border-ink bg-surface text-ink hover:bg-[var(--brand-primary)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-ink-soft">{activeSheet.intro}</p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {isJapanese ? (
                <button
                  type="button"
                  onClick={() => setShowReading((value) => !value)}
                  aria-pressed={showReading}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-[0.25rem] border-2 px-3 py-1.5 text-xs font-bold ${
                    showReading ? "border-ink bg-[var(--brand-primary)] text-[var(--brand-primary-text)]" : "border-ink/30 bg-surface text-ink"
                  }`}
                >
                  <Languages className="h-4 w-4" aria-hidden="true" />
                  Furigana + romaji: {showReading ? "On" : "Off"}
                </button>
              ) : null}
              {!quizMode ? (
                <button
                  type="button"
                  onClick={() => {
                    stopPlayback();
                    setSpeakingKey(null);
                    setSelected({});
                    setQuizMode(true);
                  }}
                  className="btn btn-primary min-h-[40px] text-xs"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Practice This Sheet (5 Quick Questions)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setQuizMode(false);
                    setSelected({});
                  }}
                  className="btn btn-secondary min-h-[40px] text-xs"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" /> Back to sheet
                </button>
              )}
              {isArabic && !quizMode ? (
                <span className="rounded-[0.2rem] border border-ink/25 bg-canvas px-2 py-1 text-[0.68rem] font-bold uppercase tracking-[0.06em] text-ink-soft">
                  Arabic text is shown right-to-left in a larger size
                </span>
              ) : null}
            </div>

            {quizMode ? (
              <div className="mt-5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[0.25rem] border-2 border-ink bg-ink p-3 text-surface">
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--brand-primary)]">
                    Practice quiz · {answeredCount} / {quiz.length} answered
                  </p>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-surface/80">Score: {score} / {quiz.length}</p>
                </div>

                <div className="mt-4 space-y-4">
                  {quiz.map((question, index) => {
                    const chosen = selected[index];
                    const answered = Boolean(chosen);
                    const example = activeSheet.examples[index];
                    return (
                      <div key={`${activeSheet.id}-q-${index}`} className="rounded-[0.25rem] border-2 border-ink/25 bg-canvas p-4">
                        <p className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-ink-soft">Question {index + 1} · Choose the English meaning</p>
                        {isJapanese && showReading && example?.reading ? (
                          <p className="mt-2 text-xs font-bold text-coral-deep" lang="ja">{example.reading}</p>
                        ) : null}
                        <p
                          dir={isArabic ? "rtl" : undefined}
                          lang={isArabic ? "ar" : isJapanese ? "ja" : languageCode}
                          className={
                            isArabic
                              ? "mt-1 font-arabic text-2xl font-semibold leading-[1.9] text-ink"
                              : "mt-1 text-lg font-bold text-ink"
                          }
                        >
                          {question.prompt}
                        </p>
                        {isJapanese && showReading && example?.romaji ? (
                          <p className="mt-0.5 text-xs italic text-ink-soft" lang="ja-Latn">{example.romaji}</p>
                        ) : null}
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {question.options.map((option) => {
                            const isCorrect = option === question.answer;
                            const isChosen = chosen === option;
                            let style = "border-ink/25 bg-surface text-ink hover:border-ink";
                            if (answered) {
                              if (isCorrect) style = "border-mint-deep bg-mint/30 text-ink";
                              else if (isChosen) style = "border-coral bg-coral/10 text-coral-deep";
                              else style = "border-ink/15 bg-surface text-ink-soft";
                            }
                            return (
                              <button
                                key={option}
                                type="button"
                                dir="ltr"
                                disabled={answered}
                                onClick={() => answerQuestion(index, option)}
                                aria-pressed={isChosen}
                                className={`min-h-[46px] rounded-[0.25rem] border-2 px-3 py-2 text-left text-sm font-bold transition-colors ${style}`}
                              >
                                {option}
                                {answered && isCorrect ? <span className="ml-2 text-[0.65rem] font-bold uppercase tracking-[0.06em] text-mint-deep">Correct</span> : null}
                                {answered && isChosen && !isCorrect ? <span className="ml-2 text-[0.65rem] font-bold uppercase tracking-[0.06em] text-coral-deep">Your choice</span> : null}
                              </button>
                            );
                          })}
                        </div>
                        {answered && chosen !== question.answer ? (
                          <p className="mt-2 text-xs font-bold text-ink">Correct answer: {question.answer}</p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {quizComplete ? (
                  <div className="mt-5 rounded-[0.25rem] border-2 border-ink bg-[var(--brand-primary)] p-4 text-[var(--brand-primary-text)]">
                    <p className="font-display text-2xl uppercase leading-none">Quiz complete: {score} / {quiz.length}</p>
                    <p className="mt-2 text-sm">
                      {score === quiz.length
                        ? "Perfect score. Try another sheet or generate a custom one."
                        : score >= 3
                          ? "Good work. Review the examples and try again for a perfect score."
                          : "Review the sheet again, then retry the quiz."}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setSelected({})} className="btn btn-primary min-h-[42px] text-xs">
                        <RotateCcw className="h-4 w-4" aria-hidden="true" /> Try again
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQuizMode(false);
                          setSelected({});
                        }}
                        className="btn btn-secondary min-h-[42px] text-xs"
                      >
                        <BookOpen className="h-4 w-4" aria-hidden="true" /> Back to sheet
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-5">
                  {activeSheet.sections.map((section, sectionIndex) => (
                    <section key={`${activeSheet.id}-sec-${sectionIndex}`} className={`rounded-[0.25rem] border-2 border-ink/20 border-l-[8px] bg-canvas p-4 ${SECTION_COLORS[sectionIndex % SECTION_COLORS.length]}`}>
                      <h3 className="font-display text-lg uppercase leading-none tracking-tight text-ink">{section.title}</h3>
                      {section.headers && section.rows ? (
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full min-w-[28rem] border-collapse text-sm">
                            <thead>
                              <tr className="bg-ink text-surface">
                                {section.headers.map((header) => (
                                  <th key={header} className="border border-ink px-3 py-2 text-left text-[0.68rem] font-bold uppercase tracking-[0.06em]">
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {section.rows.map((row, rowIndex) => (
                                <tr key={`${sectionIndex}-row-${rowIndex}`} className={rowIndex % 2 === 0 ? "bg-surface" : "bg-canvas"}>
                                  {row.map((cell, cellIndex) => (
                                    <td key={`${sectionIndex}-${rowIndex}-${cellIndex}`} dir="auto" className="border border-ink/25 px-3 py-2 align-top text-ink">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : null}
                      {section.bullets ? (
                        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink">
                          {section.bullets.map((bullet) => (
                            <li key={bullet} dir="auto">{bullet}</li>
                          ))}
                        </ul>
                      ) : null}
                    </section>
                  ))}
                </div>

                <section className="mt-6" aria-label="Examples">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-xl uppercase leading-none tracking-tight text-ink">Examples with audio</h3>
                    <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-ink-soft">Press play to hear each sentence</p>
                  </div>
                  <div className="mt-3 space-y-2">
                    {activeSheet.examples.map((example, index) => {
                      const key = `${activeSheet.id}-example-${index}`;
                      const playing = speakingKey === key;
                      return (
                        <div key={key} className="flex items-start justify-between gap-3 rounded-[0.25rem] border-2 border-ink/20 bg-canvas p-3">
                          {renderExampleText(example)}
                          <button
                            type="button"
                            onClick={() => void handleSpeak(example.target, key)}
                            aria-label={playing ? `Stop audio: ${example.target}` : `Play audio: ${example.target}`}
                            aria-pressed={playing}
                            className={`inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-full border-2 border-ink transition-colors ${
                              playing ? "bg-ink text-[var(--brand-primary)]" : "bg-surface text-ink hover:bg-[var(--brand-primary)]"
                            }`}
                          >
                            {playing ? <Square className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>

                <div className="mt-5 rounded-[0.25rem] border-2 border-ink bg-[var(--brand-primary)]/70 p-4 text-sm text-[var(--brand-primary-text)]">
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.1em]">Study tip</p>
                  <p className="mt-1 leading-relaxed">{activeSheet.tip}</p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-ink-soft">
                    {targetConfig.examList.length > 0 ? `Useful for ${targetConfig.examList.join(", ")}.` : "Useful for daily practice."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setSpeakingKey(null);
                      setSelected({});
                      setQuizMode(true);
                    }}
                    className="btn btn-primary min-h-[44px]"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Practice This Sheet (5 Quick Questions)
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
