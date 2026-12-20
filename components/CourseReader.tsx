"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Headphones,
  HelpCircle,
  Lightbulb,
  LoaderCircle,
  MessageCircle,
  Play,
  Sparkles,
  Square,
  Target,
  Volume2,
  XCircle,
} from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { ShadowingStudio } from "@/components/ShadowingStudio";
import { PdfCanvasViewer } from "@/components/PdfCanvasViewer";
import { speakText, stopPlayback } from "@/lib/speech-client";
import { findVoiceEntryByLanguageName } from "@/src/config/voices";
import type {
  MaterialAudioTrack,
  SourceSummary,
  StudyGuideResponse,
  TopicSummary,
} from "@/lib/types";

type Panel = "quiz" | "dialogue" | "grammar" | null;

function clampPage(value: number, total: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(Math.max(1, Math.trunc(value)), Math.max(1, total));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function badgeClass(badge: string): string {
  const key = badge.toUpperCase();
  if (key.includes("KURSBUCH")) return "bg-sun";
  if (key.includes("ARBEITSBUCH") || key.includes("ÜBUNGSBUCH")) return "bg-mint";
  if (key.includes("ÜBUNGEN")) return "bg-coral text-surface";
  if (key.includes("AUDIO")) return "bg-cobalt text-surface";
  if (key.includes("LEHRER")) return "bg-canvas";
  if (key.includes("GRAMMATIK")) return "bg-ink text-sun";
  return "bg-surface";
}

export function CourseReader({
  source,
  chapters,
  chaptersLoading,
  initialPage,
  initialTopicTitle,
  configured,
  onBack,
}: {
  source: SourceSummary;
  chapters: TopicSummary[];
  chaptersLoading: boolean;
  initialPage: number;
  initialTopicTitle?: string | null;
  configured: boolean;
  onBack: () => void;
}) {
  const language = useLanguageContext();
  const voiceGender = language.voiceGender;
  const targetLanguageName = language.resolveLanguage().name;
  // Speak the book's own language, not the app's selected language.
  const bookEntry =
    findVoiceEntryByLanguageName(source.targetLanguage) ??
    findVoiceEntryByLanguageName(source.badges?.find((badge) => badge !== "ALL LEVELS"));
  const bookLanguage = bookEntry
    ? { code: bookEntry.code, name: bookEntry.name, locale: bookEntry.locale }
    : language.resolveLanguage();
  const bookLanguageName = bookLanguage.name;
  const initialTotalPages = Math.max(1, source.pageCount || 1);
  const [page, setPage] = useState(() => clampPage(initialPage, initialTotalPages));
  const [pageInput, setPageInput] = useState(() => String(clampPage(initialPage, initialTotalPages)));
  const [zoom, setZoom] = useState(1);
  const [fitToWidth, setFitToWidth] = useState(true);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const totalPages = Math.max(1, pdfPageCount || source.pageCount || 1);

  const goToPage = useCallback(
    (next: number) => {
      const target = clampPage(next, totalPages);
      setPage(target);
      setPageInput(String(target));
    },
    [totalPages]
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) return;
      if (event.key === "ArrowLeft") { event.preventDefault(); goToPage(page - 1); }
      if (event.key === "ArrowRight") { event.preventDefault(); goToPage(page + 1); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, goToPage]);

  const [audioOpen, setAudioOpen] = useState(false);
  const [audioTracks, setAudioTracks] = useState<MaterialAudioTrack[] | null>(null);
  const [audioFolder, setAudioFolder] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioTrackIndex, setAudioTrackIndex] = useState(0);

  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const autoJumpedRef = useRef(false);
  const pageImageRef = useRef<{ pageNumber: number; dataUrl: string } | null>(null);
  const pageImageWaitersRef = useRef<Array<(image: { pageNumber: number; dataUrl: string } | null) => void>>([]);
  const guideMetaRef = useRef<{ page: number; usedImage: boolean } | null>(null);
  const guideLoadingRef = useRef(false);
  const loadGuideRef = useRef<((targetPage: number, outputLanguage?: "target" | "en") => void) | null>(null);

  const handlePageImage = useCallback((image: { pageNumber: number; dataUrl: string } | null) => {
    pageImageRef.current = image;
    const waiters = pageImageWaitersRef.current;
    pageImageWaitersRef.current = [];
    for (const resolve of waiters) resolve(image);
    if (!image) return;
    const meta = guideMetaRef.current;
    if (meta && meta.page === image.pageNumber && !meta.usedImage && !guideLoadingRef.current) {
      // The first guide request ran before the page was drawn. Refresh it now
      // so the server can OCR the rendered page image.
      loadGuideRef.current?.(image.pageNumber);
    }
  }, []);

  const waitForPageImage = useCallback((targetPage: number, timeoutMs: number): Promise<string | null> => {
    const current = pageImageRef.current;
    if (current && current.pageNumber === targetPage) return Promise.resolve(current.dataUrl);
    return new Promise((resolve) => {
      let settled = false;
      let timer = 0;
      const waiters = pageImageWaitersRef.current;
      const waiter = (image: { pageNumber: number; dataUrl: string } | null) => {
        if (image && image.pageNumber === targetPage) finish(image.dataUrl);
      };
      const finish = (dataUrl: string | null) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const index = waiters.indexOf(waiter);
        if (index >= 0) waiters.splice(index, 1);
        resolve(dataUrl);
      };
      timer = window.setTimeout(() => finish(null), timeoutMs);
      waiters.push(waiter);
    });
  }, []);

  const [guideData, setGuideData] = useState<StudyGuideResponse | null>(null);
  const [guideLoading, setGuideLoading] = useState(true);
  const [guideError, setGuideError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<Panel>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [speaking, setSpeaking] = useState(false);
  const [speechLoading, setSpeechLoading] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [showEnglishGuide, setShowEnglishGuide] = useState(false);
  const [englishGuideData, setEnglishGuideData] = useState<StudyGuideResponse | null>(null);

  useEffect(() => {
    autoJumpedRef.current = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPage(clampPage(initialPage, totalPages));
    setPageInput(String(clampPage(initialPage, totalPages)));
  }, [initialPage, totalPages, source.id]);

  // When a ready book is opened from its card, start on the first indexed chapter
  // instead of an unreadable cover page.
  useEffect(() => {
    if (autoJumpedRef.current || initialTopicTitle || initialPage !== 1 || chapters.length === 0) return;
    const firstPage = chapters[0]?.pageStart ?? 1;
    if (firstPage > 1) {
      autoJumpedRef.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPage(clampPage(firstPage, totalPages));
    }
  }, [chapters, initialPage, initialTopicTitle, totalPages]);

  const loadGuide = useCallback(
    async (targetPage: number, outputLanguage: "target" | "en" = "target") => {
      const requestId = ++requestIdRef.current;
      abortRef.current?.abort();
      abortRef.current = null;
      setGuideLoading(true);
      setGuideError(null);
      setActivePanel(null);
      setQuizAnswers({});
      setSpeechError(null);
      setSpeaking(false);
      setSpeechLoading(false);
      stopPlayback();

      // The browser renders the PDF page, so send that image for OCR when the
      // server cannot read the page text (for example scanned books in production).
      const pageImage = await waitForPageImage(targetPage, 9000);
      if (requestIdRef.current !== requestId) return;
      guideMetaRef.current = { page: targetPage, usedImage: Boolean(pageImage) };

      let lastMessage = "The AI study coach could not analyse this page.";
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const controller = new AbortController();
        abortRef.current = controller;
        let timedOut = false;
        const timeout = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, 170_000);
        try {
          const response = await fetch("/api/materials/guide", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sourceId: source.id,
              page: targetPage,
              mode: "guide",
              targetLanguage: targetLanguageName,
              outputLanguage,
              ...(pageImage ? { pageImage } : {}),
            }),
            signal: controller.signal,
            cache: "no-store",
          });
          const payload = (await response.json().catch(() => null)) as
            | StudyGuideResponse
            | { error?: { message?: string; retryable?: boolean } }
            | null;
          window.clearTimeout(timeout);
          if (requestIdRef.current !== requestId) return;
          if (!response.ok || !payload || !("page" in payload)) {
            const errorObject = payload && "error" in payload ? payload.error : undefined;
            lastMessage = errorObject?.message ?? "The study coach is busy right now.";
            if (attempt === 0 && (errorObject?.retryable ?? true)) {
              await delay(900);
              continue;
            }
            if (outputLanguage === "en") setEnglishGuideData(null);
            else setGuideData(null);
            setGuideError(lastMessage);
            setGuideLoading(false);
            return;
          }
          if (outputLanguage === "en") {
            setEnglishGuideData(payload as StudyGuideResponse);
          } else {
            setGuideData(payload as StudyGuideResponse);
            const lateImage = pageImageRef.current;
            if (!pageImage && lateImage && lateImage.pageNumber === targetPage && guideMetaRef.current) {
              // The page image arrived while the first request was in flight.
              // Ask once more with the image so the server can read the page.
              guideMetaRef.current = { page: targetPage, usedImage: false };
              window.setTimeout(() => {
                if (requestIdRef.current === requestId) loadGuideRef.current?.(targetPage);
              }, 0);
            }
          }
          setGuideLoading(false);
          return;
        } catch {
          window.clearTimeout(timeout);
          if (requestIdRef.current !== requestId) return;
          if (timedOut) {
            lastMessage = "Reading this page took too long. Tap Retry to try again.";
            break;
          }
          if (attempt === 0) {
            await delay(1000);
            continue;
          }
          lastMessage = "Could not reach the study coach. Check the app server and try again.";
        }
      }
      if (requestIdRef.current !== requestId) return;
      if (outputLanguage === "en") setEnglishGuideData(null);
      else setGuideData(null);
      setGuideError(lastMessage);
      setGuideLoading(false);
    },
    [source.id, targetLanguageName, waitForPageImage, setActivePanel, setGuideData, setGuideError, setGuideLoading, setQuizAnswers, setSpeaking, setSpeechError, setSpeechLoading],
  );

  useEffect(() => {
    guideLoadingRef.current = guideLoading;
  }, [guideLoading]);

  useEffect(() => {
    loadGuideRef.current = loadGuide;
  }, [loadGuide]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShowEnglishGuide(false);
    setEnglishGuideData(null);
    void loadGuide(page, "target");
    return () => {
      requestIdRef.current += 1;
      abortRef.current?.abort();
      stopPlayback();
    };
  }, [page, loadGuide]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPageInput(String(page));
  }, [page]);

  useEffect(() => {
    if (!source.audio || audioTracks !== null) return;
    let cancelled = false;
    fetch(`/api/materials/audio?id=${encodeURIComponent(source.id)}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Audio list failed");
        const data = (await response.json()) as { folder?: string; tracks?: MaterialAudioTrack[] };
        if (cancelled) return;
        const tracks = Array.isArray(data.tracks) ? data.tracks : [];
        setAudioTracks(tracks);
        setAudioFolder(data.folder ?? source.audio?.folder ?? null);
        const firstPlayable = tracks.findIndex((track) => track.playable);
        setAudioTrackIndex(firstPlayable >= 0 ? firstPlayable : 0);
      })
      .catch(() => {
        if (!cancelled) {
          setAudioError("Could not load the companion audio list.");
          setAudioTracks([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [source.audio, source.id, audioTracks]);

  function submitPageInput(event: FormEvent) {
    event.preventDefault();
    goToPage(Number(pageInput));
  }

  const displayedGuideData = showEnglishGuide && englishGuideData ? englishGuideData : guideData;
  const guide = displayedGuideData?.guide;
  const needsOcr = displayedGuideData?.needsOcr === true;
  const pageText = guideData?.pageText ?? "";
  const dialogueLines = guide?.dialogue ?? [];
  const phraseLines = guide?.phrases ?? [];
  const quiz = guide?.quiz ?? [];

  async function practiceDialogue() {
    setActivePanel("dialogue");
    setSpeechError(null);
    const lines = dialogueLines.map((item) => `${item.speaker}: ${item.line}`);
    const text =
      lines.length > 0
        ? lines.join("\n")
        : phraseLines.length > 0
          ? phraseLines.map((item) => item.german).join(". ")
          : pageText.split("\n").slice(0, 6).join(". ");
    if (!text.trim()) {
      setSpeechError("No dialogue or phrases are ready on this page yet.");
      return;
    }
    setSpeechLoading(true);
    try {
      const used = await speakText({
        text: text.slice(0, 1200),
        language: bookLanguage,
        gender: voiceGender,
        onEnd: () => setSpeaking(false),
      });
      if (used === "none") {
        setSpeechError("Voice playback is not available in this browser.");
        setSpeaking(false);
      } else {
        setSpeaking(true);
      }
    } catch {
      setSpeechError("Could not play the dialogue. Try again.");
      setSpeaking(false);
    } finally {
      setSpeechLoading(false);
    }
  }

  function stopDialogue() {
    stopPlayback();
    setSpeaking(false);
  }

  const currentTrack = audioTracks && audioTracks.length > 0 ? audioTracks[audioTrackIndex] : null;
  // Track the page number that the audio selection is based on
  const [selectedPage, setSelectedPage] = useState(page);

  // Update selectedPage when page changes
  useEffect(() => {
    setSelectedPage(page);
  }, [page]);

  // Auto-detect and auto-select matching audio track when page or audio tracks change
  useEffect(() => {
    if (!audioTracks || audioTracks.length === 0) return;
    // Use detected audio_tracks from guide data if available
    const detectedTracks = displayedGuideData?.audio_tracks ?? [];
    // Match detected CD/Track against loaded audio file list
    // Find the first audio track that matches any detected CD/Track pair
    let matchedTrack: MaterialAudioTrack | undefined;
    for (const detected of detectedTracks) {
      const found = audioTracks.find((t) => t.cd === detected.cd && t.track === detected.track);
      if (found) {
        matchedTrack = found;
        break;
      }
    }
    // Fall back to first track with a CD/Track if no match found
    const fallbackTrack = matchedTrack ?? audioTracks.find((t) => t.cd !== null && t.track !== null) ?? audioTracks[0];
    if (currentTrack && currentTrack.index !== fallbackTrack?.index) {
      setAudioTrackIndex(fallbackTrack?.index ?? 0);
    }
  }, [audioTracks, page, currentTrack, displayedGuideData]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to library
        </button>
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
          Course Reader &amp; Tutor View
        </p>
      </div>

      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="tag bg-ink text-sun">{source.sublevel || source.level || "Study"}</span>
              {(source.badges ?? []).filter((badge) => badge !== "ALL LEVELS").map((badge) => (
                <span key={badge} className={`tag ${badgeClass(badge)}`}>
                  {badge}
                </span>
              ))}
            </div>
            <h2 className="mt-2 font-display text-xl uppercase leading-tight tracking-tight sm:text-2xl">
              {source.title}
            </h2>
            {initialTopicTitle ? (
              <p className="mt-1 text-sm text-ink-soft">Opened topic: {initialTopicTitle}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-soft">
            <span className="tag">
              <FileText className="h-3 w-3" aria-hidden="true" />
              {pdfPageCount > 0 || source.pageCount > 1 ? `${totalPages} pages` : "Loading pages…"}
            </span>
            {source.audio ? (
              <span className="tag">
                <Headphones className="h-3 w-3" aria-hidden="true" />
                {source.audio.playableCount > 0
                  ? `${source.audio.playableCount} audio tracks`
                  : `${source.audio.trackCount} audio files`}
              </span>
            ) : null}
            <a
              className="btn btn-secondary btn-sm"
              href={`/api/materials/file?id=${encodeURIComponent(source.file ?? source.id)}&download=1`}
              download
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download PDF
            </a>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        {/* Left pane: PDF viewer, page/chapter navigation and audio */}
        <section className="card flex min-w-0 flex-col overflow-hidden" aria-label="Course PDF reader">
          <div className="flex flex-wrap items-center gap-2 border-b-2 border-ink bg-canvas/60 p-3">
            <button
              type="button"
              className="icon-btn"
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <form onSubmit={submitPageInput} className="flex items-center gap-1.5">
              <label htmlFor="reader-page" className="text-xs font-semibold uppercase tracking-wider">
                Page
              </label>
              <input
                id="reader-page"
                type="number"
                min={1}
                max={totalPages}
                value={pageInput}
                onChange={(event) => setPageInput(event.target.value)}
                className="input w-16 !rounded-[0.25rem] !px-2 !py-1 text-center text-sm"
              />
              <span className="text-xs text-ink-soft">of {totalPages}</span>
              <button type="submit" className="btn btn-secondary btn-sm !px-2.5 !py-1">
                Go
              </button>
            </form>
            <button
              type="button"
              className="icon-btn"
              onClick={() => goToPage(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="ms-auto min-w-[10rem] flex-1 sm:max-w-xs">
              <label htmlFor="reader-chapter" className="sr-only">
                Jump to chapter
              </label>
              <select
                id="reader-chapter"
                className="input !rounded-[0.25rem] !px-2 !py-1.5 text-xs"
                value={page}
                onChange={(event) => goToPage(Number(event.target.value))}
                disabled={chapters.length === 0}
              >
                <option value={page}>
                  {chaptersLoading
                    ? "Loading chapters…"
                    : chapters.length > 0
                      ? `Page ${page} · jump to chapter…`
                      : `Page ${page} · no chapter index`}
                </option>
                {chapters.map((chapter) => (
                  <option key={chapter.id} value={chapter.pageStart ?? 1}>
                    p. {chapter.pageStart ?? 1} · {chapter.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 border-b-2 border-ink bg-surface p-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setFitToWidth(false); setZoom((z) => Math.max(0.5, z - 0.25)); }}>-</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setFitToWidth(true); setZoom(1); }}>Fit</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setFitToWidth(false); setZoom((z) => Math.min(3, z + 0.25)); }}>+</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setFitToWidth(false); setZoom(1); }}>100%</button>
            <span className="text-xs text-ink-soft">{Math.round(zoom * 100)}%</span>
          </div>
          <div className="relative flex min-h-[420px] items-center justify-center overflow-auto bg-[#525659] p-3 lg:min-h-[68vh]">
            <PdfCanvasViewer
              url={`/api/materials/file?id=${encodeURIComponent(source.file ?? source.id)}`}
              pageNumber={page}
              zoom={zoom}
              fitToWidth={fitToWidth}
              onPageCount={(count) => setPdfPageCount(count)}
              onPageImage={handlePageImage}
            />
          </div>

          {source.audio ? (
            <div className="border-t-2 border-ink bg-surface p-3">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 text-left"
                onClick={() => setAudioOpen((value) => !value)}
                aria-expanded={audioOpen}
              >
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <Headphones className="h-4 w-4" aria-hidden="true" />
                  Companion audio
                  {source.audio ? (
                    <span className="tag bg-mint">
                      {source.audio.trackCount} files
                    </span>
                  ) : null}
                </span>
                <span className="text-xs text-ink-soft">{audioOpen ? "Hide" : "Show"}</span>
              </button>
              {audioOpen ? (
                <div className="mt-3 space-y-2">
                  {audioError ? <p className="text-xs font-medium text-coral-deep">{audioError}</p> : null}
                  {audioTracks === null ? (
                    <p className="flex items-center gap-2 text-xs text-ink-soft">
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Loading audio tracks…
                    </p>
                  ) : audioTracks.length === 0 ? (
                    <p className="text-xs text-ink-soft">
                      No audio files were found in {audioFolder ?? "the companion folder"}.
                    </p>
                  ) : (
                    <>
                      <label htmlFor="reader-audio-track" className="sr-only">
                        Choose companion audio track
                      </label>
                      <select
                        id="reader-audio-track"
                        className="input !rounded-[0.25rem] !px-2 !py-1.5 text-xs"
                        value={audioTrackIndex}
                        onChange={(event) => setAudioTrackIndex(Number(event.target.value))}
                      >
                        {audioTracks.map((track) => (
                          <option key={track.index} value={track.index}>
                            {track.name}
                            {track.group ? ` (${track.group})` : ""}
                            {track.cd !== null ? ` CD${track.cd}` : ""}
                            {track.track !== null ? ` Track${track.track}` : ""}
                            {track.playable ? "" : " · converted to MP3"}
                          </option>
                        ))}
                      </select>
                      {currentTrack ? (
                        currentTrack.playable ? (
                          <audio
                            key={currentTrack.url}
                            controls
                            preload="none"
                            src={currentTrack.url}
                            className="w-full"
                          >
                            Your browser cannot play this audio track.
                          </audio>
                        ) : (
                          <p className="rounded-[0.25rem] border border-ink/30 bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-soft">
                            {audioFolder ?? "This audio folder"} contains {currentTrack.ext.toUpperCase()} files.
                            Browsers cannot play WMA directly. Use an MP3 workbook audio folder, or open this WMA file on your computer.
                          </p>
                        )
                      ) : null}
                    </>
                  )}
                  <p className="text-[0.7rem] text-ink-soft">
                    Folder: {audioFolder ?? source.audio.folder}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Right pane: AI Study Coach */}
        <section
          className="card flex min-w-0 flex-col overflow-hidden lg:max-h-[calc(68vh+64px)]"
          aria-label="AI Study Coach"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink bg-ink p-3 text-surface">
            <h3 className="flex items-center gap-2 font-display text-base uppercase tracking-tight text-sun">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI Study Coach
            </h3>
            <span className="tag bg-surface">Page {page}</span>
            {targetLanguageName !== "English" ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (showEnglishGuide) {
                    setShowEnglishGuide(false);
                  } else {
                    setShowEnglishGuide(true);
                    if (!englishGuideData) void loadGuide(page, "en");
                  }
                }}
              >
                {showEnglishGuide ? `Show Original (${targetLanguageName})` : "Translate to English"}
              </button>
            ) : null}
          </div>

          <div className="min-h-[360px] flex-1 space-y-4 overflow-y-auto p-4">
            {guideLoading ? (
              <div className="space-y-3">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {source.status === "needs_ocr" || page === 1
                    ? "Reading this page and building your study guide…"
                    : "Analysing this page…"}
                </p>
                <p className="text-xs leading-relaxed text-ink-soft">
                  Text pages open fast. Scanned pages are rendered one page at a time and read with AI OCR on demand.
                </p>
                <div className="space-y-2" aria-hidden="true">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-canvas" />
                  <div className="h-4 w-full animate-pulse rounded bg-canvas" />
                  <div className="h-20 w-full animate-pulse rounded bg-canvas" />
                </div>
              </div>
            ) : guideError ? (
              <div className="rounded-[0.35rem] border-2 border-ink bg-sun p-4" role="alert">
                <p className="font-semibold">The study coach could not finish this page.</p>
                <p className="mt-1 text-sm leading-relaxed">{guideError}</p>
                <button type="button" className="btn btn-secondary btn-sm mt-3" onClick={() => void loadGuide(page)}>
                  Retry this page
                </button>
              </div>
            ) : guideData ? (
              <>
                {guideData.warning ? (
                  <div className="rounded-[0.35rem] border-[1.5px] border-ink bg-sun px-3 py-2 text-xs leading-relaxed" role="status">
                    {guideData.warning}
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="tag">
                    <FileText className="h-3 w-3" aria-hidden="true" />
                    {guideData.textSource === "ocr"
                      ? "Read with AI OCR"
                      : guideData.textSource === "native"
                        ? "PDF text layer"
                        : needsOcr
                          ? "Scanned page"
                          : "Page text"}
                  </span>
                  {!configured ? <span className="tag bg-canvas">AI key missing</span> : null}
                </div>

                <div>
                  <p className="mini-label">Chapter focus</p>
                  <h4 className="mt-1 font-display text-lg leading-snug">{guide?.title || `Page ${page}`}</h4>
                  {guide?.summary ? (
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{guide.summary}</p>
                  ) : null}
                </div>

                {guide?.keyTakeaways && guide.keyTakeaways.length > 0 ? (
                  <div>
                    <p className="mini-label flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                      Key takeaways &amp; what to grasp
                    </p>
                    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed">
                      {guide.keyTakeaways.map((item, index) => (
                        <li key={`${index}-${item.slice(0, 20)}`} className="flex gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" aria-hidden="true" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {guide?.grammarRules && guide.grammarRules.length > 0 ? (
                  <div>
                    <p className="mini-label">Grammar rules on this page</p>
                    <ul className="mt-2 space-y-1 text-sm leading-relaxed">
                      {guide.grammarRules.map((rule, index) => (
                        <li key={`${index}-${rule.slice(0, 20)}`} className="flex gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cobalt" aria-hidden="true" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {guide?.vocabulary && guide.vocabulary.length > 0 ? (
                  <div>
                    <p className="mini-label">Essential vocabulary</p>
                    <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                      {guide.vocabulary.map((item, index) => (
                        <li
                          key={`${index}-${item.german.slice(0, 20)}`}
                          className="rounded-[0.25rem] border border-ink/20 bg-canvas px-2.5 py-1.5 text-xs leading-relaxed"
                        >
                          <span className="font-semibold">{item.german}</span>
                          <span className="text-ink-soft"> — {item.english}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {guide?.phrases && guide.phrases.length > 0 ? (
                  <div>
                    <p className="mini-label">Real-life phrases</p>
                    <ul className="mt-2 space-y-1.5 text-sm leading-relaxed">
                      {guide.phrases.map((item, index) => (
                        <li key={`${index}-${item.german.slice(0, 20)}`}>
                          <span className="font-semibold">{item.german}</span>
                          <span className="block text-xs text-ink-soft">{item.english}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {guide?.examFocus &&
                ((guide.examFocus.memorize?.length ?? 0) > 0 || (guide.examFocus.skim?.length ?? 0) > 0) ? (
                  <div className="rounded-[0.35rem] border-[1.5px] border-ink bg-canvas p-3">
                    <p className="mini-label flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5" aria-hidden="true" />
                      Exam / practical focus
                    </p>
                    {guide.examFocus.memorize?.length ? (
                      <div className="mt-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-coral-deep">Memorize</p>
                        <ul className="mt-1 space-y-1 text-sm leading-relaxed">
                          {guide.examFocus.memorize.map((item, index) => (
                            <li key={`${index}-${item.slice(0, 20)}`}>+ {item}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {guide.examFocus.skim?.length ? (
                      <div className="mt-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Skim</p>
                        <ul className="mt-1 space-y-1 text-sm leading-relaxed text-ink-soft">
                          {guide.examFocus.skim.map((item, index) => (
                            <li key={`${index}-${item.slice(0, 20)}`}>– {item}</li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {guide.examFocus.why ? (
                      <p className="mt-2 text-xs leading-relaxed text-ink-soft">{guide.examFocus.why}</p>
                    ) : null}
                  </div>
                ) : null}

                {(!guide?.keyTakeaways || guide.keyTakeaways.length === 0) && pageText ? (
                  <div>
                    <p className="mini-label">Page text excerpt</p>
                    <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-[0.3rem] border border-ink/20 bg-canvas p-3 text-xs leading-relaxed">
                      {pageText.slice(0, 1800)}
                    </p>
                  </div>
                ) : null}

                <div>
                  <p className="mini-label">One-click practice</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={`btn btn-sm ${activePanel === "quiz" ? "btn-primary" : "btn-mint"}`}
                      onClick={() => setActivePanel((current) => (current === "quiz" ? null : "quiz"))}
                      aria-pressed={activePanel === "quiz"}
                      disabled={pageText.length === 0 && quiz.length === 0}
                    >
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      Quiz me on this page
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${speechLoading || (dialogueLines.length === 0 && phraseLines.length === 0 && !pageText) ? "bg-zinc-200 text-zinc-500 border-zinc-400" : activePanel === "dialogue" ? "btn-primary" : "btn-secondary"}`}
                      onClick={() => void practiceDialogue()}
                      aria-pressed={activePanel === "dialogue"}
                      disabled={speechLoading || (dialogueLines.length === 0 && phraseLines.length === 0 && !pageText)}
                      title={dialogueLines.length === 0 && phraseLines.length === 0 && !pageText ? "No dialogue or example sentences on this page." : undefined}
                    >
                      {speechLoading ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      Practice this dialogue aloud
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${activePanel === "grammar" ? "btn-primary" : "btn-secondary"}`}
                      onClick={() => setActivePanel((current) => (current === "grammar" ? null : "grammar"))}
                      aria-pressed={activePanel === "grammar"}
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      Explain grammar
                    </button>
                  </div>
                  <p className="mt-1.5 text-[0.7rem] text-ink-soft">
                    Dialogue playback uses your selected {voiceGender === "male" ? "male" : "female"} {bookLanguageName} voice.
                  </p>
                </div>

                {activePanel === "quiz" ? (
                  <div className="rounded-[0.35rem] border-2 border-ink bg-surface p-3" role="region" aria-label="Page quiz">
                    <p className="font-display text-sm uppercase">Quiz: page {page}</p>
                    {quiz.length === 0 ? (
                      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                        The coach did not return quiz questions for this page. Try Retry this page.
                      </p>
                    ) : (
                      <ol className="mt-3 space-y-4">
                        {quiz.map((question, questionIndex) => {
                          const selected = quizAnswers[questionIndex];
                          const answered = typeof selected === "number";
                          const correct = selected === question.answerIndex;
                          return (
                            <li key={`${questionIndex}-${question.question.slice(0, 30)}`}>
                              <p className="text-sm font-semibold leading-snug">
                                {questionIndex + 1}. {question.question}
                              </p>
                              <div className="mt-1.5 space-y-1">
                                {question.options.map((option, optionIndex) => {
                                  const isChosen = selected === optionIndex;
                                  const isRight = optionIndex === question.answerIndex;
                                  const classes = !answered
                                    ? "border-ink/25 bg-canvas hover:bg-sun"
                                    : isRight
                                      ? "border-mint-deep bg-mint"
                                      : isChosen
                                        ? "border-coral-deep bg-coral/15"
                                        : "border-ink/15 bg-canvas opacity-70";
                                  return (
                                    <button
                                      key={`${optionIndex}-${option.slice(0, 20)}`}
                                      type="button"
                                      className={`block w-full rounded-[0.25rem] border-[1.5px] px-2.5 py-1.5 text-left text-xs leading-relaxed ${classes}`}
                                      onClick={() =>
                                        setQuizAnswers((previous) =>
                                          previous[questionIndex] !== undefined
                                            ? previous
                                            : { ...previous, [questionIndex]: optionIndex },
                                        )
                                      }
                                      disabled={answered}
                                    >
                                      {option}
                                    </button>
                                  );
                                })}
                              </div>
                              {answered ? (
                                <p className={`mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed ${correct ? "text-mint-deep" : "text-coral-deep"}`}>
                                  {correct ? (
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>
                                    {correct
                                      ? "Correct! "
                                      : `Not quite. The answer is “${question.options[question.answerIndex]}”. `}
                                    {question.explanation}
                                  </span>
                                </p>
                              ) : null}
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                ) : null}

                {activePanel === "dialogue" ? (
                  <div className="rounded-[0.35rem] border-2 border-ink bg-surface p-3" role="region" aria-label="Dialogue practice">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-display text-sm uppercase">Practice this dialogue aloud</p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => void practiceDialogue()}
                          disabled={speechLoading}
                        >
                          {speechLoading ? (
                            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {speaking ? "Play again" : "Play dialogue"}
                        </button>
                        {speaking ? (
                          <button type="button" className="btn btn-secondary btn-sm" onClick={stopDialogue}>
                            <Square className="h-3.5 w-3.5" aria-hidden="true" />
                            Stop
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <p className="mt-1 text-[0.7rem] text-ink-soft">
                      <Volume2 className="mr-1 inline h-3 w-3" aria-hidden="true" />
                      {bookLanguageName} voice: {voiceGender === "male" ? "Male" : "Female"}
                    </p>
                    {speechError ? (
                      <p className="mt-2 text-xs font-medium text-coral-deep" role="status">
                        {speechError}
                      </p>
                    ) : null}
                    {dialogueLines.length > 0 ? (
                      <ol className="mt-3 space-y-2">
                        {dialogueLines.map((line, index) => (
                          <li key={`${index}-${line.line.slice(0, 20)}`} className="text-sm leading-relaxed">
                            <span className="tag mr-1.5">{line.speaker}</span>
                            <span className="font-semibold">{line.line}</span>
                            {line.translation ? (
                              <span className="block pl-1 text-xs text-ink-soft">{line.translation}</span>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    ) : phraseLines.length > 0 ? (
                      <ul className="mt-3 space-y-1.5 text-sm leading-relaxed">
                        {phraseLines.map((item, index) => (
                          <li key={`${index}-${item.german.slice(0, 20)}`}>
                            <span className="font-semibold">{item.german}</span>
                            <span className="block text-xs text-ink-soft">{item.english}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-xs text-ink-soft">No dialogue was found on this page.</p>
                    )}
                    {dialogueLines.length > 0 ? (
                      <ShadowingStudio text={dialogueLines.map((line) => line.line).join(" ")} language={bookLanguage} />
                    ) : null}
                  </div>
                ) : null}

                {activePanel === "grammar" ? (
                  <div className="rounded-[0.35rem] border-2 border-ink bg-surface p-3" role="region" aria-label="Grammar explanation">
                    <p className="font-display text-sm uppercase">Grammar explained</p>
                    {guide?.grammarExplanation ? (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{guide.grammarExplanation}</p>
                    ) : (
                      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                        No grammar rule was found on this page. Try another page or Retry.
                      </p>
                    )}
                    {guide?.grammarRules && guide.grammarRules.length > 0 ? (
                      <ul className="mt-2 space-y-1 text-xs leading-relaxed">
                        {guide.grammarRules.map((rule, index) => (
                          <li key={`${index}-${rule.slice(0, 20)}`}>• {rule}</li>
                        ))}
                      </ul>
                    ) : null}
                    {guide?.phrases && guide.phrases.length > 0 ? (
                      <div className="mt-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Examples from this page</p>
                        <ul className="mt-1 space-y-1 text-xs leading-relaxed">
                          {guide.phrases.slice(0, 3).map((item, index) => (
                            <li key={`${index}-${item.german.slice(0, 20)}`}>
                              <span className="font-semibold">{item.german}</span> — {item.english}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {needsOcr && !pageText ? (
                  <div className="rounded-[0.35rem] border-[1.5px] border-dashed border-ink bg-canvas p-3 text-xs leading-relaxed">
                    This page is a scanned image and could not be read yet. The PDF is still shown on the left.
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm mt-2"
                      onClick={() => void loadGuide(page)}
                      disabled={guideLoading}
                    >
                      Retry OCR on this page
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
