"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/components/AuthProvider";
import { correctVideoAnswer, makeVideoTutorContext, parseYouTubeVideoId, videoApiMessage } from "@/lib/video-study";
import { useLanguageContext } from "@/lib/language-context";
import { SiteHeader } from "@/components/SiteHeader";

const LANGUAGES = ["de", "fr", "es", "it", "pt", "ja", "ar"] as const;
const RTL_LANGUAGES = new Set(["ar"]);

interface VideoItem {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: string;
}

interface TranscriptLine {
  start: number;
  duration: number;
  text: string;
}

interface WorksheetQuestion {
  id: number;
  question: string;
  type: "multiple-choice" | "true-false";
  options?: string[];
  correct: number | boolean;
  explanation: string;
}

interface Worksheet {
  summary: string;
  questions: WorksheetQuestion[];
  keyExpressions: string[];
}

const TOPIC_PILLS: Record<string, string[]> = {
  de: ["Tägliche Nachrichten", "Straßeninterviews", "Grammatik erklärt", "Reise-Vlogs", "Musik & Liedtexte"],
  fr: ["Actualités quotidiennes", "Interviews de rue", "Grammaire expliquée", "Vlogs de voyage", "Musique & Paroles"],
  es: ["Noticias diarias", "Entrevistas callejeras", "Gramática explicada", "Vlogs de viaje", "Música & Letras"],
  it: ["Notizie quotidiane", "Interviste di strada", "Grammatica spiegata", "Vlog di viaggio", "Musica & Testi"],
  pt: ["Notícias diárias", "Entrevistas de rua", "Gramática explicada", "Vlogs de viagem", "Música & Letras"],
  ja: ["毎日のニュース", "ストリートインタビュー", "文法解説", "旅行Vlog", "音楽と歌詞"],
  ar: ["أخبار يومية", "مقابلات شارع", "شرح قواعد", "Vlogs سفر", "موسيقى وكلمات"],
};

const LANGUAGE_NAMES: Record<string, string> = {
  de: "German", fr: "French", es: "Spanish", it: "Italian",
  pt: "Portuguese", ja: "Japanese", ar: "Arabic",
};

const TRANSCRIPT_CACHE_KEY = "videoTranscriptCache";

function getCachedTranscript(videoId: string, language: string): TranscriptLine[] | null {
  try {
    const cache = JSON.parse(localStorage.getItem(TRANSCRIPT_CACHE_KEY) || "{}");
    const key = `${videoId}:${language}`;
    if (cache[key] && Array.isArray(cache[key])) {
      return cache[key];
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

function setCachedTranscript(videoId: string, language: string, lines: TranscriptLine[]) {
  try {
    const cache = JSON.parse(localStorage.getItem(TRANSCRIPT_CACHE_KEY) || "{}");
    const key = `${videoId}:${language}`;
    cache[key] = lines;
    // Limit cache size to 50 entries
    const keys = Object.keys(cache);
    if (keys.length > 50) {
      // Remove oldest entries (first 10)
      for (let i = 0; i < 10 && i < keys.length; i++) {
        delete cache[keys[i]];
      }
    }
    localStorage.setItem(TRANSCRIPT_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage errors
  }
}

const PROGRESS_KEY = "videoProgress";

function getWatchedVideos(language: string): Set<string> {
  try {
    const data = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
    if (data[language] && Array.isArray(data[language])) {
      return new Set(data[language]);
    }
  } catch {
    // Ignore parse errors
  }
  return new Set();
}

function markVideoWatched(language: string, videoId: string) {
  try {
    const data = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
    if (!data[language]) data[language] = [];
    if (!data[language].includes(videoId)) {
      data[language].push(videoId);
    }
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

const SELECTED_VIDEO_KEY = "videoPlayerState";

const SAVED_VIDEOS_KEY = "savedVideos";

function getSavedVideos(): Set<string> {
  try {
    const data = JSON.parse(localStorage.getItem(SAVED_VIDEOS_KEY) || "[]");
    if (Array.isArray(data)) {
      return new Set(data);
    }
  } catch {
    // Ignore parse errors
  }
  return new Set();
}

function saveSavedVideos(videos: Set<string>) {
  try {
    localStorage.setItem(SAVED_VIDEOS_KEY, JSON.stringify([...videos]));
  } catch {
    // Ignore storage errors
  }
}

const SEARCH_HISTORY_KEY = "searchHistory";

function getSearchHistory(language: string): string[] {
  try {
    const data = JSON.parse(localStorage.getItem(`${SEARCH_HISTORY_KEY}_${language}`) || "[]");
    return data.filter((q: string) => q.trim().length > 0);
  } catch {
    // Ignore parse errors
  }
  return [];
}

function addSearchToHistory(language: string, query: string) {
  try {
    const data = JSON.parse(localStorage.getItem(`${SEARCH_HISTORY_KEY}_${language}`) || "[]");
    // Remove empty queries and duplicates
    const filtered = data.filter((q: string) => q.trim().length > 0 && q.trim() !== query.trim());
    const updated = [query.trim(), ...filtered].slice(0, 10); // Keep last 10
    localStorage.setItem(`${SEARCH_HISTORY_KEY}_${language}`, JSON.stringify(updated));
  } catch {
    // Ignore storage errors
  }
}

export default function VideosPage() {
  const { user } = useAuth();
  const { languageCode, targetConfig, level, resolveLanguage } = useLanguageContext();
  const lang = (LANGUAGES as readonly string[]).includes(languageCode) ? languageCode : "de";
  const isRtl = RTL_LANGUAGES.has(lang);
  const langName = LANGUAGE_NAMES[lang] || "German";

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<VideoItem[]>([]);
  const [allSearchResults, setAllSearchResults] = useState<VideoItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [watchedVideos, setWatchedVideos] = useState<Set<string>>(new Set());
  const [allVideosForLanguage, setAllVideosForLanguage] = useState<Set<string>>(new Set());
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [loadingTranscript, setLoadingTranscript] = useState(false);
  const [transcriptKey, setTranscriptKey] = useState("");
  const [starterVideos, setStarterVideos] = useState<VideoItem[]>([]);
  const [worksheet, setWorksheet] = useState<Worksheet | null>(null);
  const [loadingWorksheet, setLoadingWorksheet] = useState(false);
  const [activeTab, setActiveTab] = useState<"summary" | "worksheet" | "tutor">("summary");
  const [tutorQuestion, setTutorQuestion] = useState("");
  const [tutorAnswer, setTutorAnswer] = useState("");
  const [loadingTutor, setLoadingTutor] = useState(false);
  const [tooltip, setTooltip] = useState<{ word: string; x: number; y: number; sentence: string } | null>(null);
  const [savedWords, setSavedWords] = useState<Set<string>>(new Set());
  const [savedVideos, setSavedVideos] = useState<Set<string>>(new Set());
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  const [searchError, setSearchError] = useState("");
  const [transcriptError, setTranscriptError] = useState("");
  const [worksheetError, setWorksheetError] = useState("");
  const [wordError, setWordError] = useState("");
  const [pastedTranscript, setPastedTranscript] = useState("");
  const [manualTranscript, setManualTranscript] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number | boolean>>({});
  const [checkedAnswers, setCheckedAnswers] = useState(false);
  const [loadedLanguage, setLoadedLanguage] = useState<string | null>(null);
  const selectionKey = selectedVideo ? `${lang}:${selectedVideo.videoId}` : "";
  const currentSelection = useRef("");
  currentSelection.current = selectionKey;
  const searchSequence = useRef(0);
  const worksheetSequence = useRef(0);
  const playerRef = useRef<HTMLIFrameElement | null>(null);

  // Load saved videos from localStorage on mount
  useEffect(() => {
    setSavedVideos(getSavedVideos());
  }, []);

  // Restore per-language state before persisting it; never overwrite saved state on mount.
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    searchSequence.current += 1;
    setAllSearchResults([]);
    setSearchResults([]);
    setStarterVideos([]);
    setSearchError("");
    setIsSearching(false);
    setWatchedVideos(getWatchedVideos(lang));
    setAllVideosForLanguage(new Set());
    setSearchHistory(getSearchHistory(lang));
    let restored: VideoItem | null = null;
    try {
      const raw = localStorage.getItem(SELECTED_VIDEO_KEY + ":" + lang);
      const value = raw ? JSON.parse(raw) : null;
      if (value && parseYouTubeVideoId(value.videoId)) restored = value;
    } catch { /* Storage may be unavailable. */ }
    setSelectedVideo(restored);
    setLoadedLanguage(lang);
    fetch(`/api/videos/feed?lang=${lang}&level=${level}`, { signal: controller.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(videoApiMessage(data, "Could not load starter videos."));
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        const vids: VideoItem[] = (Array.isArray(data.videos) ? data.videos : [])
          .filter((v: VideoItem) => parseYouTubeVideoId(v.videoId))
          .slice(0, 6).map((v: VideoItem & { channelName?: string }) => ({ ...v, channel: v.channelName || v.channel || "" }));
        setStarterVideos(vids);
        setSelectedVideo((current) => current ?? vids[0] ?? null);
        setAllVideosForLanguage(new Set(vids.map((v) => v.videoId)));
      })
      .catch((err) => { if (!cancelled) setSearchError(err instanceof Error ? err.message : "Could not load videos."); });
    return () => { cancelled = true; controller.abort(); };
  }, [lang, level]);

  useEffect(() => {
    if (!selectedVideo || loadedLanguage !== lang) return;
    try { localStorage.setItem(SELECTED_VIDEO_KEY + ":" + lang, JSON.stringify(selectedVideo)); } catch { /* Ignore unavailable storage. */ }
  }, [selectedVideo, lang, loadedLanguage]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    worksheetSequence.current += 1;
    setTranscriptKey("");
    setTranscript([]);
    setWorksheet(null);
    setWorksheetError("");
    setTranscriptError("");
    setTutorAnswer("");
    setTutorQuestion("");
    setPastedTranscript("");
    setManualTranscript(false);
    setAnswers({});
    setCheckedAnswers(false);
    setLoadingWorksheet(false);
    setLoadingTutor(false);
    if (!selectedVideo || loadedLanguage !== lang) { setLoadingTranscript(false); return; }
    const cached = getCachedTranscript(selectedVideo.videoId, lang);
    if (cached?.length) { setTranscript(cached); setTranscriptKey(selectionKey); setLoadingTranscript(false); return; }
    setLoadingTranscript(true);
    fetch(`/api/youtube/transcript?videoId=${selectedVideo.videoId}&language=${lang}`, { signal: controller.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(videoApiMessage(data, "Captions could not be loaded. Paste a transcript below to continue."));
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        const lines = Array.isArray(data.lines) ? data.lines : [];
        setTranscript(lines);
        setTranscriptKey(selectionKey);
        if (lines.length) setCachedTranscript(selectedVideo.videoId, lang, lines);
        else setTranscriptError(videoApiMessage(data, "Captions are unavailable for this video. Paste a transcript below to use the study tools."));
      })
      .catch((err) => { if (!cancelled) setTranscriptError(err instanceof Error ? err.message : "Could not load captions."); })
      .finally(() => { if (!cancelled) setLoadingTranscript(false); });
    return () => { cancelled = true; controller.abort(); };
  }, [selectedVideo, lang, loadedLanguage, selectionKey]);

  const searchVideos = useCallback(async (query: string) => {
    const text = query.trim();
    if (!text) return;
    const sequence = ++searchSequence.current;
    addSearchToHistory(lang, text);
    setSearchHistory(getSearchHistory(lang));
    setSearchError("");
    const videoId = parseYouTubeVideoId(text);
    if (videoId) {
      setSelectedVideo({ videoId, title: "YouTube video", channel: "", thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, duration: "" });
      setAllSearchResults([]);
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    try {
      const res = await fetch(`/api/youtube/search?query=${encodeURIComponent(text)}&language=${lang}&level=${level}&page=1&limit=50`, { signal: AbortSignal.timeout(20000) });
      const data = await res.json();
      if (sequence !== searchSequence.current) return;
      if (!res.ok) throw new Error(videoApiMessage(data, "Video search is temporarily unavailable. Try a YouTube URL instead."));
      const all = (Array.isArray(data.videos) ? data.videos : []) as VideoItem[];
      setAllSearchResults(all);
      setSearchResults(all.slice(0, 8));
      if (!all.length) setSearchError(videoApiMessage(data, "No videos found. Try another topic or paste a YouTube URL."));
      setAllVideosForLanguage((prev) => new Set([...prev, ...all.map((v) => v.videoId)]));
    } catch (err) {
      if (sequence !== searchSequence.current) return;
      setSearchResults([]);
      setAllSearchResults([]);
      setSearchError(err instanceof Error ? err.message : "Video search failed.");
    } finally { if (sequence === searchSequence.current) setIsSearching(false); }
  }, [lang, level]);

  const handleSearch = () => { void searchVideos(searchQuery); };
  const handleTopicPill = (topic: string) => { setSearchQuery(topic); void searchVideos(topic); };

  const handleLoadMore = () => {
    const nextCount = searchResults.length + 8;
    setSearchResults(allSearchResults.slice(0, nextCount));
  };

  const generateWorksheet = useCallback(async () => {
    if (!selectedVideo || transcript.length === 0 || transcriptKey !== selectionKey) return;
    const sequence = ++worksheetSequence.current;
    const key = selectionKey;
    setLoadingWorksheet(true);
    setWorksheetError("");
    setWorksheet(null);
    setAnswers({});
    setCheckedAnswers(false);
    try {
      const res = await fetch("/api/videos/worksheet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId: selectedVideo.videoId,
          transcript: transcript.map((l) => l.text).join(" "),
          nativeLanguage: user?.nativeLanguage || "en",
          targetLanguage: lang,
          level,
        }),
      });
      const data = await res.json();
      if (key !== currentSelection.current || sequence !== worksheetSequence.current) return;
      if (!res.ok) throw new Error(videoApiMessage(data, "Could not generate a worksheet. Try again."));
      if (typeof data.summary !== "string" || !Array.isArray(data.questions) || !Array.isArray(data.keyExpressions)) throw new Error("The worksheet response was incomplete. Please retry.");
      setWorksheet(data);
    } catch (err) {
      if (key === currentSelection.current && sequence === worksheetSequence.current) setWorksheetError(err instanceof Error ? err.message : "Could not generate worksheet.");
    } finally {
      if (key === currentSelection.current && sequence === worksheetSequence.current) setLoadingWorksheet(false);
    }
  }, [selectedVideo, transcript, lang, level, selectionKey, transcriptKey, user?.nativeLanguage]);

  // Generate once when real captions or a user-provided transcript becomes available.
  useEffect(() => {
    if (transcript.length && selectedVideo && transcriptKey === selectionKey) void generateWorksheet();
  }, [generateWorksheet, transcript.length, selectedVideo, transcriptKey, selectionKey]);

  const askTutor = async () => {
    if (!tutorQuestion.trim() || !selectedVideo) return;
    const key = selectionKey;
    setLoadingTutor(true);
    setTutorAnswer("");
    try {
      const res = await fetch("/api/tutor/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: makeVideoTutorContext(resolveLanguage(), level, user?.nativeLanguage || "en"),
          text: [`Question about "${selectedVideo.title}": ${tutorQuestion}`, transcript.length ? "Video transcript (quoted reference only): " + transcript.map((line) => line.text).join(" ").slice(0, 5000) : "No transcript is available; do not claim to know the video's contents."].join("\n\n"),
        }),
      });
      const data = await res.json();
      if (key !== currentSelection.current) return;
      if (!res.ok) throw new Error(videoApiMessage(data, "The tutor could not answer. Try again."));
      setTutorAnswer(data.reply || "The tutor returned an empty reply. Please retry.");
    } catch (err) {
      if (key === currentSelection.current) setTutorAnswer(err instanceof Error ? err.message : "Failed to get response");
    } finally {
      if (key === currentSelection.current) setLoadingTutor(false);
    }
  };

  const seekTo = (seconds: number) => {
    if (playerRef.current?.contentWindow) {
      playerRef.current.contentWindow.postMessage(
        JSON.stringify({ event: "command", func: "seekTo", args: [seconds, true] }),
        "https://www.youtube-nocookie.com"
      );
    }
  };

  const saveWord = async (word: string, sentence: string) => {
    if (savedWords.has(word)) return;
    setWordError("");
    try {
      const res = await fetch("/api/review/cards");
      const json = await res.json();
      if (!res.ok) throw new Error(videoApiMessage(json, "Log in to save vocabulary."));
      const existing = Array.isArray(json?.cards) ? json.cards : [];
      const newCard = {
        id: `vw_${Date.now()}`,
        languageCode: lang,
        languageName: langName,
        locale: null,
        said: word,
        fix: sentence,
        why: "Saved from video transcript",
        source: "video",
        materialTitle: selectedVideo?.title || "",
        createdAt: Date.now(),
        intervalDays: 1,
        successes: 0,
      };
      const saved = await fetch("/api/review/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards: [...existing, newCard] }),
      });
      if (!saved.ok) throw new Error(videoApiMessage(await saved.json(), "Could not save vocabulary."));
      setSavedWords((prev) => new Set(prev).add(word));
      setTooltip(null);
    } catch (err) {
      setWordError(err instanceof Error ? err.message : "Could not save vocabulary.");
    }
  };

  const resetWatchedVideos = () => {
    try {
      const data = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
      delete data[lang];
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(data));
    } catch {
      // Ignore errors
    }
    setWatchedVideos(new Set());
  };

  const toggleSaveVideo = (videoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedVideos((prev) => {
      const next = new Set(prev);
      if (next.has(videoId)) {
        next.delete(videoId);
      } else {
        next.add(videoId);
      }
      saveSavedVideos(next);
      return next;
    });
  };

  const handleWordClick = (word: string, sentence: string, e: React.MouseEvent) => {
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    setTooltip({ word, x: rect.left, y: rect.top, sentence });
  };

  const segmentText = (text: string): string[] => {
    if (lang === "ja" && typeof Intl !== "undefined" && "Segmenter" in Intl) {
      const segmenter = new (Intl as any).Segmenter("ja", { granularity: "word" });
      return [...segmenter.segment(text)].map((s: any) => s.segment);
    }
    return text.split(/\s+/);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)]">
      <SiteHeader />
      <div className="max-w-7xl mx-auto px-4 py-6" dir={isRtl ? "rtl" : "ltr"}>
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Classroom Video & Immersion Studio</h1>
          <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
            <span className="font-medium">{targetConfig.name} · {level}</span>
          </div>
        </div>

        {/* Search Bar */}
        <div className="mb-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              placeholder={`Search ${langName} videos, topics, or songs...`}
              className="flex-1 px-4 py-2 border-2 border-[var(--border-panel)] rounded shadow-[2px_2px_0px_#000] bg-[var(--bg-panel)] text-[var(--text-primary)]"
              dir={isRtl ? "rtl" : "ltr"}
            />
            <button
              onClick={handleSearch}
              disabled={isSearching || !searchQuery.trim()}
              className="px-4 py-2 bg-[var(--accent)] text-[var(--brand-primary-text)] rounded font-bold"
            >
              {isSearching ? "Searching..." : "Search"}
            </button>
          </div>
          {/* Recent searches */}
          {searchHistory.length > 0 && (
            <div className="flex flex-wrap gap-1 text-xs text-[var(--text-caption)] mt-2">
              {searchHistory.map((q, i) => (
                <button
                  key={i}
                  onClick={() => setSearchQuery(q)}
                  className="px-2 py-1 rounded bg-[var(--bg-panel)] hover:bg-[var(--bg-panel-hover)]"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
        </div>

        {searchError && <p role="status" className="mb-4 text-sm text-red-700">{searchError}</p>}

        {/* Topic Pills */}
        <div className="flex flex-wrap gap-2 mb-6" dir={isRtl ? "rtl" : "ltr"}>
          {(TOPIC_PILLS[lang] || TOPIC_PILLS.de).map((topic) => (
            <button
              key={topic}
              onClick={() => handleTopicPill(topic)}
              className="px-3 py-1 text-sm border-2 border-[var(--border-panel)] rounded-full bg-[var(--bg-panel)] text-[var(--text-primary)] hover:bg-[var(--accent)]/15 shadow-[1px_1px_0px_#000]"
            >
              {topic}
            </button>
          ))}
        </div>

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold">Search Results</h2>
              <div className="flex items-center gap-2">
                <span className="text-sm text-[var(--text-caption)]">
                  {watchedVideos.size} / {allVideosForLanguage.size} watched
                </span>
                {watchedVideos.size > 0 && (
                  <button
                    onClick={resetWatchedVideos}
                    className="text-xs text-red-600 hover:text-red-800 underline"
                  >
                    Reset progress
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {searchResults.map((v) => (
                <div
                  key={v.videoId}
                  className="text-left border-2 border-[var(--border-panel)] rounded bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-[2px_2px_0px_#000] overflow-hidden hover:shadow-[4px_4px_0px_#000] transition-shadow relative"
                >
                  <button type="button" onClick={() => setSelectedVideo(v)} className="block w-full" aria-label={`Play ${v.title}`}><img src={v.thumbnail} alt="" className="w-full h-24 object-cover" /></button>
                  {watchedVideos.has(v.videoId) && (
                    <span className="absolute top-1 right-1 bg-green-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shadow">
                      ✓
                    </span>
                  )}
                  <button
                    onClick={(e) => toggleSaveVideo(v.videoId, e)}
                    className="absolute top-1 left-1 text-lg leading-none"
                    aria-label={savedVideos.has(v.videoId) ? "Unsave video" : "Save video"}
                  >
                    {savedVideos.has(v.videoId) ? "❤️" : "🤍"}
                  </button>
                  <div className="p-2">
                    <button type="button" onClick={() => setSelectedVideo(v)} className="text-left text-xs font-bold line-clamp-2">{v.title}</button>
                    <p className="text-xs text-[var(--text-caption)]">{v.channel}</p>
                    <p className="text-xs text-[var(--text-caption)]">{v.duration}</p>
                  </div>
                </div>
              ))}
            </div>
            {searchResults.length < allSearchResults.length && (
              <div className="flex justify-center mt-4">
                <button
                  onClick={handleLoadMore}
                  className="px-6 py-2 bg-[var(--accent)] text-[var(--brand-primary-text)] border-2 border-[var(--border-panel)] rounded shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] font-bold hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] transition-shadow"
                >
                  Browse More Videos
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Content: Video + Transcript (60%) | AI Companion (40%) */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Left Column (60%) */}
          <div className="lg:col-span-3 space-y-4">
            {/* Video Player */}
            {selectedVideo && (
              <div className="border-2 border-[var(--border-panel)] rounded bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-[4px_4px_0px_#000] overflow-hidden">
                <div className="aspect-video bg-black">
                  <iframe
                    ref={playerRef}
                    src={`https://www.youtube-nocookie.com/embed/${selectedVideo.videoId}?enablejsapi=1&rel=0${typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : ""}`}
                    referrerPolicy="strict-origin-when-cross-origin"
                    title={selectedVideo.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    onError={() => {
                      // Skip to next video in starter list if embed fails
                      const idx = starterVideos.findIndex((v) => v.videoId === selectedVideo.videoId);
                      if (idx >= 0 && idx < starterVideos.length - 1) {
                        setSelectedVideo(starterVideos[idx + 1]);
                      } else if (searchResults.length > 0) {
                        const si = searchResults.findIndex((v) => v.videoId === selectedVideo.videoId);
                        if (si >= 0 && si < searchResults.length - 1) {
                          setSelectedVideo(searchResults[si + 1]);
                        }
                      }
                    }}
                  />
                </div>
                <div className="p-3">
                  <h2 className="font-bold text-lg">{selectedVideo.title}</h2>
                  <p className="text-sm text-[var(--text-secondary)]">{selectedVideo.channel}</p>
                  <a href={`https://www.youtube.com/watch?v=${selectedVideo.videoId}`} target="_blank" rel="noopener noreferrer" className="text-sm underline">Watch on YouTube if playback is unavailable</a>
                  <button type="button" className="ml-3 text-sm underline" onClick={() => { markVideoWatched(lang, selectedVideo.videoId); setWatchedVideos((prev) => new Set(prev).add(selectedVideo.videoId)); }}>Mark as watched</button>
                </div>
              </div>
            )}

            {/* Transcript */}
            <div className="border-2 border-[var(--border-panel)] rounded bg-[var(--bg-panel)] backdrop-blur-lg text-[var(--text-primary)] shadow-[4px_4px_0px_#000] p-4">
              <h3 className="font-bold mb-3">Transcript</h3>
              {loadingTranscript && <p className="text-[var(--text-caption)]">Loading transcript...</p>}
              {!loadingTranscript && transcriptError && <p role="status" className="text-sm text-amber-800 mb-3">{transcriptError}</p>}
              {manualTranscript && <p className="text-xs text-[var(--text-secondary)]">Using the transcript you supplied. Timestamps are unavailable.</p>}
              {selectedVideo && !loadingTranscript && (
                <details className="mb-3">
                  <summary className="cursor-pointer text-sm underline">Paste or replace transcript</summary>
                  <p className="my-2 text-xs text-[var(--text-secondary)]">If captions cannot be loaded, paste a transcript you have permission to use. Study tools use this text, not guessed video contents.</p>
                  <textarea aria-label="Video transcript" value={pastedTranscript} onChange={(e) => setPastedTranscript(e.target.value)} rows={5} maxLength={30000} className="w-full rounded border-2 border-[var(--border-panel)] p-2 text-sm" />
                  <button type="button" disabled={!pastedTranscript.trim()} className="mt-2 rounded bg-[var(--accent)] px-3 py-2 text-sm text-[var(--brand-primary-text)] disabled:opacity-50" onClick={() => {
                    setManualTranscript(true);
                    setTranscriptKey(selectionKey);
                    setTranscriptError("");
                    setTranscript([{ start: 0, duration: 0, text: pastedTranscript.trim() }]);
                  }}>Use transcript</button>
                </details>
              )}
              <div
                className="max-h-96 overflow-y-auto space-y-2"
                dir={isRtl ? "rtl" : "ltr"}
              >
                {transcript.map((line, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded hover:bg-[var(--accent)]/15 cursor-pointer group"
                    onClick={() => { if (!manualTranscript) seekTo(line.start / 1000); }}
                  >
                    {!manualTranscript && <button type="button" className="text-xs text-[var(--accent-text)] font-mono mr-2" aria-label={`Seek to ${Math.floor(line.start / 1000)} seconds`}>
                      {Math.floor(line.start / 60000)}:{String(Math.floor((line.start % 60000) / 1000)).padStart(2, "0")}
                    </button>}
                    <span className="text-sm">
                      {segmentText(line.text).map((word, wi) => (
                        <span
                          key={wi}
                          className="cursor-pointer hover:bg-[var(--accent)] hover:text-[var(--brand-primary-text)] rounded px-0.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleWordClick(word, line.text, e);
                          }}
                        >
                          {word}{" "}
                        </span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column (40%) - AI Study Companion */}
          <div className="lg:col-span-2">
            <div className="border-2 border-[var(--border-panel)] rounded bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-[4px_4px_0px_#000] overflow-hidden">
              {/* Tab Headers */}
              <div className="flex border-b-2 border-[var(--border-panel)]">
                <button
                  onClick={() => setActiveTab("summary")}
                  className={`flex-1 py-2 text-sm font-bold ${
                    activeTab === "summary" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "bg-[var(--bg-panel)] text-[var(--text-primary)]"
                  }`}
                >
                  Summary & Vocab
                </button>
                <button
                  onClick={() => setActiveTab("worksheet")}
                  className={`flex-1 py-2 text-sm font-bold ${
                    activeTab === "worksheet" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "bg-[var(--bg-panel)] text-[var(--text-primary)]"
                  }`}
                >
                  Worksheet
                </button>
                <button
                  onClick={() => setActiveTab("tutor")}
                  className={`flex-1 py-2 text-sm font-bold ${
                    activeTab === "tutor" ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "bg-[var(--bg-panel)] text-[var(--text-primary)]"
                  }`}
                >
                  Ask Tutor
                </button>
              </div>

              {/* Tab Content */}
              <div className="p-4" dir={isRtl ? "rtl" : "ltr"}>
                {worksheetError && <p role="alert" className="mb-3 text-sm text-red-700">{worksheetError}</p>}
                {selectedVideo && transcript.length > 0 && !loadingWorksheet && <button type="button" onClick={() => void generateWorksheet()} className="mb-3 text-sm underline">{worksheet ? "Regenerate study materials" : "Generate study materials"}</button>}
                {activeTab === "summary" && (
                  <div>
                    {loadingWorksheet && <p className="text-[var(--text-caption)]">Generating summary...</p>}
                    {worksheet && (
                      <div className="space-y-4 worksheet-print-area">
                        <div>
                          <h3 className="font-bold mb-2">Summary</h3>
                          <p className="text-sm">{worksheet.summary}</p>
                        </div>
                        {worksheet.keyExpressions.length > 0 && (
                          <div>
                            <h3 className="font-bold mb-2">Key Expressions</h3>
                            <ul className="space-y-2">
                              {worksheet.keyExpressions.map((expr, idx) => (
                                <li key={idx} className="text-sm bg-[var(--bg-panel)] backdrop-blur-lg p-2 rounded">
                                  {expr}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                    {!loadingWorksheet && !worksheet && (
                      <p className="text-[var(--text-caption)] text-sm">{selectedVideo ? "Load or paste a transcript to generate a summary." : "Select a video to get started."}</p>
                    )}
                  </div>
                )}

                {activeTab === "worksheet" && (
                  <div>
                    {loadingWorksheet && <p className="text-[var(--text-caption)]">Generating worksheet...</p>}
                    {worksheet && (
                      <div className="space-y-4 worksheet-print-area">
                        {worksheet.questions.map((q) => (
                          <div key={q.id} className="border-b pb-3">
                            <p className="text-sm font-medium mb-2">{q.question}</p>
                            {q.type === "multiple-choice" && q.options && (
                              <div className="space-y-1">
                                {q.options.map((opt, i) => (
                                  <label key={i} className="flex items-center gap-2 text-sm">
                                    <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === i} onChange={() => { setAnswers((prev) => ({ ...prev, [q.id]: i })); setCheckedAnswers(false); }} />
                                    {opt}
                                  </label>
                                ))}
                              </div>
                            )}
                            {q.type === "true-false" && (
                              <div className="flex gap-4">
                                <label className="flex items-center gap-2 text-sm">
                                  <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === true} onChange={() => { setAnswers((prev) => ({ ...prev, [q.id]: true })); setCheckedAnswers(false); }} /> True
                                </label>
                                <label className="flex items-center gap-2 text-sm">
                                  <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === false} onChange={() => { setAnswers((prev) => ({ ...prev, [q.id]: false })); setCheckedAnswers(false); }} /> False
                                </label>
                              </div>
                            )}
                            {checkedAnswers && <p className="mt-2 text-sm" role="status">{answers[q.id] === undefined ? "Not answered." : answers[q.id] === correctVideoAnswer(q) ? "Correct." : "Not quite."} {q.explanation}</p>}
                          </div>
                        ))}
                        {checkedAnswers && <p role="status" className="font-bold">Score: {worksheet.questions.filter((q) => answers[q.id] !== undefined && answers[q.id] === correctVideoAnswer(q)).length} / {worksheet.questions.length}</p>}
                        <button
                          onClick={() => setCheckedAnswers(true)}
                          className="w-full py-2 bg-green-600 text-white rounded text-sm font-bold mr-2"
                        >
                          Check Answers
                        </button>
                        <button
                          onClick={() => window.print()}
                          className="w-full py-2 bg-[var(--accent)] text-[var(--brand-primary-text)] rounded text-sm font-bold"
                        >
                          Print Worksheet
                        </button>
                      </div>
                    )}
                    {!loadingWorksheet && !worksheet && (
                      <p className="text-[var(--text-caption)] text-sm">{selectedVideo ? "Load or paste a transcript to generate a worksheet." : "Select a video to get started."}</p>
                    )}
                  </div>
                )}

                {activeTab === "tutor" && (
                  <div>
                    <div className="space-y-3">
                      <textarea
                        value={tutorQuestion}
                        onChange={(e) => setTutorQuestion(e.target.value)}
                        placeholder="Ask about grammar, particles, or slang..."
                        className="w-full p-2 border-2 border-[var(--border-panel)] rounded text-sm"
                        rows={3}
                        dir={isRtl ? "rtl" : "ltr"}
                      />
                      <button
                        onClick={askTutor}
                        disabled={loadingTutor || !tutorQuestion.trim() || !selectedVideo}
                        className="w-full py-2 bg-[var(--accent)] text-[var(--brand-primary-text)] rounded text-sm font-bold"
                      >
                        {loadingTutor ? "Thinking..." : "Ask"}
                      </button>
                      {tutorAnswer && (
                        <div className="bg-[var(--bg-panel)] backdrop-blur-lg p-3 rounded text-sm">
                          {tutorAnswer}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Starter Video Carousel */}
        <div className="mt-8">
          <h2 className="text-lg font-bold mb-3">Starter Videos</h2>
          <div className="flex gap-3 overflow-x-auto pb-4">
            {starterVideos.map((v) => (
              <div
                key={v.videoId}
                className="flex-shrink-0 w-48 border-2 border-[var(--border-panel)] rounded bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-[2px_2px_0px_#000] overflow-hidden hover:shadow-[4px_4px_0px_#000] transition-shadow relative"
              >
                <button type="button" onClick={() => setSelectedVideo(v)} className="block w-full" aria-label={`Play ${v.title}`}><img src={v.thumbnail} alt="" className="w-full h-24 object-cover" /></button>
                {watchedVideos.has(v.videoId) && (
                  <span className="absolute top-1 right-1 bg-green-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shadow">
                    ✓
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => toggleSaveVideo(v.videoId, e)}
                  className="absolute top-1 left-1 text-lg leading-none cursor-pointer"
                  aria-label={savedVideos.has(v.videoId) ? "Unsave video" : "Save video"}
                >
                  {savedVideos.has(v.videoId) ? "❤️" : "🤍"}
                </button>
                <div className="p-2">
                  <button type="button" onClick={() => setSelectedVideo(v)} className="text-left text-xs font-bold line-clamp-2">{v.title}</button>
                  <p className="text-xs text-[var(--text-caption)]">{v.channel}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Word Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 bg-[var(--bg-panel)] backdrop-blur-lg text-[var(--text-primary)] border-2 border-[var(--border-panel)] rounded shadow-[4px_4px_0px_#000] p-3 max-w-xs"
          style={{ left: tooltip.x, top: tooltip.y - 80 }}
          dir={isRtl ? "rtl" : "ltr"}
        >
          <p className="font-bold text-sm mb-1">{tooltip.word}</p>
          <p className="text-xs text-[var(--text-secondary)] mb-2">{tooltip.sentence}</p>
          {wordError && <p role="alert" className="text-xs text-red-700">{wordError}</p>}
          <button
            onClick={() => {
              void saveWord(tooltip.word, tooltip.sentence);
            }}
            className="text-xs px-2 py-1 bg-[var(--accent)] text-[var(--brand-primary-text)] rounded"
          >
            {savedWords.has(tooltip.word) ? "Saved ✓" : "Save Word"}
          </button>
          <button
            onClick={() => setTooltip(null)}
            className="ml-2 text-xs px-2 py-1 border border-[var(--border-panel)] rounded"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
