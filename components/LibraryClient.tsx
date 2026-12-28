"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Download,
  FileText,
  Headphones,
  LoaderCircle,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { BookCover } from "@/components/BookCover";
import { CourseReader } from "@/components/CourseReader";
import { useLanguageContext } from "@/lib/language-context";
import { getDeviceStorageUsage, listOfflineBooks, saveBookOffline, deleteOfflineBook, getBookSourceUrl, updateBookExtractedPages, updateBookGuide } from "@/lib/offline-storage";
import { cachePdfWorker } from "@/lib/pdf-worker-client";
import { extractPdfTextClientSide } from "@/lib/client-pdf-extractor";
import { LANGUAGES } from "@/lib/languages";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";
import type {
  LibraryResponse,
  LibrarySection,
  SourceSummary,
  TopicSummary,
} from "@/lib/types";

const LEVEL_FILTERS = ["all", "A1", "A2", "B1", "B2", "C1", "C2"] as const;

const SECTIONS: Array<{ id: LibrarySection; code: string; title: string; blurb: string }> = [
  {
    id: "A1",
    code: "A1",
    title: "A1 — Beginner",
    blurb: "Start here: first words, everyday situations and simple dialogues.",
  },
  {
    id: "A2",
    code: "A2",
    title: "A2 — Elementary",
    blurb: "Build everyday confidence and short conversations.",
  },
  {
    id: "B1",
    code: "B1",
    title: "B1 — Intermediate",
    blurb: "Longer texts, opinions, work and exam-style tasks.",
  },
  {
    id: "B2",
    code: "B2",
    title: "B2 — Upper-Intermediate",
    blurb: "Complex topics, connected study series and mixed exercises.",
  },
  {
    id: "C1-C2",
    code: "C1–C2",
    title: "C1 & C2 — Advanced",
    blurb: "Advanced grammar, style and near-native precision.",
  },
  {
    id: "Reference & Grammar",
    code: "REF",
    title: "Reference & Grammar — All Levels",
    blurb: "Use with any course for quick rule checks and extra exercises.",
  },
];

type OpenCoursebook = (typeof OPEN_COURSEBOOKS)[number];

interface DownloadJob {
  jobId: string;
  bookId: string;
  bookTitle: string;
  status: "queued" | "downloading_pdf" | "downloading_audio" | "done" | "error";
  progress: number;
  totalTracks: number;
  completedTracks: number;
  currentTrack?: string;
  message: string;
  filePath?: string;
  downloadUrl?: string;
  audioTrackCount?: number;
  error?: string;
  includeAudio: boolean;
  createdAt: number;
  updatedAt: number;
}

function fileHref(source: SourceSummary, download = false): string {
  const id = source.file ?? source.id;
  return `/api/materials/file?id=${encodeURIComponent(id)}${download ? "&download=1" : ""}`;
}

function triggerBrowserDownload(url: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function isUserUpload(source: SourceSummary): boolean {
  return source.scope === "user" && Boolean(source.file);
}

/** Resolve the language code of a book, falling back to the selected target language. */
function languageCodeForSource(source: SourceSummary, fallbackCode: string): string {
  if (source.languageCode) return source.languageCode;
  const name =
    source.targetLanguage ??
    source.badges?.find((badge) => LANGUAGES.some((item) => item.name.toLowerCase() === badge.toLowerCase()));
  if (name) {
    const match = LANGUAGES.find((item) => item.name.toLowerCase() === name.toLowerCase());
    if (match) return match.code;
  }
  return fallbackCode;
}

/**
 * PUT a file straight to its presigned R2 URL, reporting upload progress.
 * fetch() cannot report upload progress, so this uses XMLHttpRequest.
 * Resolves true when R2 accepted the upload, false when it failed (for
 * example when bucket CORS blocks the cross-origin PUT).
 */
function putFileToPresignedUrl(
  url: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url, true);
      xhr.setRequestHeader("Content-Type", "application/pdf");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };
      xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
      xhr.onerror = () => resolve(false);
      xhr.onabort = () => resolve(false);
      xhr.ontimeout = () => resolve(false);
      xhr.send(file);
    } catch {
      resolve(false);
    }
  });
}

async function downloadUserFile(key: string): Promise<void> {
  const res = await fetch(`/api/download?key=${encodeURIComponent(key)}`);
  if (!res.ok) return;
  const json = await res.json();
  const url = (json as { url?: string }).url;
  if (url) window.location.href = url;
}

function sectionOf(source: SourceSummary): LibrarySection {
  if (source.section) return source.section;
  if (source.kind === "grammar") return "Reference & Grammar";
  if (source.level === "A1" || source.level === "A2" || source.level === "B1" || source.level === "B2") {
    return source.level;
  }
  if (source.level === "C1" || source.level === "C2") return "C1-C2";
  return "B1";
}

function matchesLevel(source: SourceSummary, filter: string): boolean {
  if (filter === "all") return true;
  const section = sectionOf(source);
  if (section === "Reference & Grammar") return true;
  if (filter === "C1" || filter === "C2") return section === "C1-C2";
  return section === filter || source.level === filter;
}

function badgeClass(badge: string): string {
  const key = badge.toUpperCase();
  if (key.includes("KURSBUCH")) return "bg-[var(--accent)] text-[var(--brand-primary-text)]";
  if (key.includes("ARBEITSBUCH") || key.includes("ÜBUNGSBUCH")) return "bg-white/5";
  if (key.includes("ÜBUNGEN")) return "bg-[var(--brand-secondary)] text-[var(--brand-secondary-text)]";
  if (key.includes("AUDIO")) return "bg-[var(--accent)] text-[var(--brand-primary-text)]";
  if (key.includes("LEHRER")) return "bg-zinc-900/45 backdrop-blur-md border border-white/10";
  if (key.includes("GRAMMATIK")) return "bg-white/5 backdrop-blur-lg text-[var(--accent-text)]";
  return "bg-white/5";
}

function foldSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function LibraryClient({ configured }: { configured: boolean }) {
  const language = useLanguageContext();
  const [sources, setSources] = useState<SourceSummary[]>([]);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [discoverAll, setDiscoverAll] = useState(false);
  const [includeAudio, setIncludeAudio] = useState(false);
  const [downloadJob, setDownloadJob] = useState<DownloadJob | null>(null);
  type DownloadStatus = "idle" | "downloading" | "generating" | "done" | "error" | "blocked";
  const [downloadState, setDownloadState] = useState<{
    status: DownloadStatus;
    book: OpenCoursebook | null;
    progress: number;
    message: string;
    error: string | null;
  }>({ status: "idle", book: null, progress: 0, message: "", error: null });
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [query, setQuery] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [offlineBooks, setOfflineBooks] = useState<any[]>([]);
  const [storageUsage, setStorageUsage] = useState<{ usedMB: number; quotaMB: number } | null>(null);
  const [offlineDownloadProgress, setOfflineDownloadProgress] = useState<Record<string, number>>({});
  const [offlineDownloadErrors, setOfflineDownloadErrors] = useState<Record<string, string>>({});
  const [offlinePdfUrl, setOfflinePdfUrl] = useState<string | null>(null);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadLanguage, setUploadLanguage] = useState<string>(language.resolveLanguage().code);
  const [uploadLevel, setUploadLevel] = useState<string>("B1");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadCompression, setUploadCompression] = useState<{ originalSize: number; compressedSize: number; compressed: boolean; ratio: number } | null>(null);
  const [isSyncingR2, setIsSyncingR2] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null);
  const [syncStatusError, setSyncStatusError] = useState<string | null>(null);

  const [selected, setSelected] = useState<{
    sourceId: string;
    page: number;
    topicTitle?: string | null;
  } | null>(null);
  const [chapters, setChapters] = useState<TopicSummary[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const chapterRequestRef = useRef(0);

  function triggerBrowserDownloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function finishDownload(blob: Blob, book: OpenCoursebook): Promise<void> {
    const lang =
      LANGUAGES.find((l) => l.name.toLowerCase() === book.language.toLowerCase()) ??
      LANGUAGES.find((l) => l.code === book.language.toLowerCase().slice(0, 2)) ??
      LANGUAGES[0];
    await saveBookOffline(
      {
        id: `open_${book.id}`,
        title: book.title,
        languageCode: lang.code,
        level: book.cefrLevel,
        source: "local",
        pageCount: 0,
      },
      blob,
    );
    triggerBrowserDownloadBlob(blob, book.fileName);
    setDownloadState({ status: "done", book, progress: 100, message: "✓ Saved to Library & Downloads", error: null });
  }

  async function startDownload(book: OpenCoursebook): Promise<void> {
    setDownloadState({ status: "downloading", book, progress: 0, message: "Downloading coursebook PDF…", error: null });
    try {
      const res = await fetch(`/api/books/discover/proxy?id=${encodeURIComponent(book.id)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        if (json?.available === false) {
          // External host blocked — offer instant AI coursebook or open mirror
          setDownloadState({ status: "blocked", book, progress: 0, message: "External source blocked direct download", error: null });
          return;
        }
        const err = json?.error;
        throw new Error(typeof err === "string" ? err : typeof err?.message === "string" ? err.message : "Failed to fetch from source");
      }

      const contentLength = res.headers.get("content-length");
      const total = contentLength ? parseInt(contentLength, 10) : 0;
      const reader = res.body?.getReader();
      if (!reader) throw new Error("No response body");

      const chunks: Uint8Array[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.length;
          if (total > 0) {
            const percent = Math.round((received / total) * 100);
            setDownloadState((prev) => ({ ...prev, progress: percent, message: `Downloading: ${((received / 1024 / 1024).toFixed(1))} MB / ${((total / 1024 / 1024).toFixed(1))} MB (${percent}%)` }));
          } else {
            setDownloadState((prev) => ({ ...prev, message: `Downloading: ${((received / 1024 / 1024).toFixed(1))} MB` }));
          }
        }
      }

      const blob = new Blob(chunks as BlobPart[], { type: "application/pdf" });
      setDownloadState((prev) => ({ ...prev, progress: 100, message: "Classifying chapters…" }));
      await finishDownload(blob, book);
    } catch (error) {
      setDownloadState({ status: "error", book, progress: 0, message: "", error: error instanceof Error ? error.message : "Download failed" });
    }
  }

  async function generateInstantCoursebook(book: OpenCoursebook): Promise<void> {
    setDownloadState({ status: "generating", book, progress: 0, message: "Generating instant coursebook…", error: null });
    try {
      const res = await fetch("/api/books/discover/generate-instant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: book.id,
          title: book.title,
          language: book.language,
          cefrLevel: book.cefrLevel,
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        const err = json?.error;
        throw new Error(typeof err === "string" ? err : typeof err?.message === "string" ? err.message : "Instant coursebook generation failed");
      }
      const blob = await res.blob();
      await finishDownload(blob, book);
    } catch (error) {
      setDownloadState({ status: "error", book, progress: 0, message: "", error: error instanceof Error ? error.message : "Instant coursebook generation failed" });
    }
  }

  function startPolling(jobId: string): void {
    stopPolling();
    let running = true;
    const tick = async () => {
      if (!running) return;
      try {
        const res = await fetch(`/api/materials/download-oer?jobId=${encodeURIComponent(jobId)}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (res.ok && json.ok) {
          const nextJob = json.job as DownloadJob;
          setDownloadJob(nextJob);
          if (nextJob.status === "done") {
            running = false;
            stopPolling();
            window.location.reload();
          } else if (nextJob.status === "error") {
            running = false;
            stopPolling();
          }
        } else {
          running = false;
          stopPolling();
        }
      } catch {
        running = false;
        stopPolling();
      }
    };
    tick();
    pollRef.current = setInterval(tick, 2000);
  }

  function stopPolling(): void {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  async function handleUpload(): Promise<void> {
    if (!uploadFile) return;
    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);
    setUploadCompression(null);
    setUploadProgress(null);
    try {
      const file = uploadFile;
      // Ask the server for a presigned R2 PUT URL and upload the PDF straight
      // to R2. If the browser blocks the cross-origin PUT (bucket CORS does
      // not allow it), fall back to sending the PDF in 4 MiB chunks.
      const initRes = await fetch("/api/books/upload/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, size: file.size }),
      });
      const initJson = await initRes.json().catch(() => ({}));
      if (!initRes.ok) {
        throw new Error(initJson?.error?.message ?? "Upload failed.");
      }
      const { uploadId, chunkSize, totalChunks, presignedPutUrl } = initJson as {
        uploadId: string;
        chunkSize: number;
        totalChunks: number;
        presignedPutUrl?: string | null;
      };
      let uploadedDirectly = false;
      if (presignedPutUrl) {
        setUploadProgress(0);
        uploadedDirectly = await putFileToPresignedUrl(presignedPutUrl, file, setUploadProgress);
      }
      if (!uploadedDirectly) {
        // Direct upload failed (for example bucket CORS blocked it): send the
        // PDF through the chunked fallback instead.
        setUploadProgress(0);
        for (let index = 0; index < totalChunks; index += 1) {
          const start = index * chunkSize;
          const chunk = file.slice(start, Math.min(file.size, start + chunkSize));
          const chunkRes = await fetch(
            `/api/books/upload/chunk?uploadId=${encodeURIComponent(uploadId)}&index=${index}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/octet-stream" },
              body: chunk,
            },
          );
          if (!chunkRes.ok) {
            const errJson = await chunkRes.json().catch(() => ({}));
            throw new Error(errJson?.error?.message ?? "Upload failed.");
          }
          setUploadProgress(Math.round(((index + 1) / totalChunks) * 100));
        }
      }
      const res = await fetch("/api/books/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uploadId,
          fileName: file.name,
          size: file.size,
          language: uploadLanguage,
          level: uploadLevel,
        }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error?.message ?? "Upload failed.");
      }
      const json = await res.json();
      setUploadSuccess(json?.targetLanguage ?? uploadLanguage);
      setUploadCompression(json?.compression ?? null);
      setUploadFile(null);
      setUploadLanguage(language.resolveLanguage().code);
      setReloadKey((value) => value + 1);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  }

  async function handleLocalImport(): Promise<void> {
    if (!uploadFile) return;
    setUploading(true);
    setUploadError(null);
    try {
      const lang = LANGUAGES.find((l) => l.code === uploadLanguage);
      const bookId = `local_${Date.now()}`;
      const record = await saveBookOffline(
        {
          id: bookId,
          title: uploadFile.name,
          languageCode: uploadLanguage,
          level: uploadLevel,
          source: "local",
          pageCount: 0,
        },
        uploadFile,
      );
      // Extract text client-side
      const { extractedPages, chapters } = await extractPdfTextClientSide(
        uploadFile,
        (page, total) => {
          setOfflineDownloadProgress((prev) => ({
            ...prev,
            [bookId]: Math.round((page / total) * 100),
          }));
        },
      );
      await updateBookExtractedPages(bookId, extractedPages, chapters);
      // Generate a study guide from the first page of extracted text
      const firstPageText = extractedPages[1] ?? Object.values(extractedPages)[0] ?? "";
      if (firstPageText) {
        try {
          const res = await fetch("/api/materials/guide-from-text", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pageText: firstPageText, targetLanguage: uploadLanguage }),
          });
          if (res.ok) {
            const guide = await res.json();
            await updateBookGuide(bookId, guide);
          }
        } catch {
          // ignore guide generation errors during import
        }
      }
      setOfflineBooks((prev) => [...prev, record]);
      setStorageUsage(await getDeviceStorageUsage());
      setUploadSuccess(`Imported locally: ${uploadFile.name}`);
      setUploadFile(null);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Local import failed.");
    } finally {
      setUploading(false);
    }
  }

  async function syncFromR2(): Promise<void> {
    setIsSyncingR2(true);
    setSyncStatusMessage(null);
    setSyncStatusError(null);
    try {
      const res = await fetch("/api/books/sync-r2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        const err = json?.error;
        const detail =
          typeof err === "string"
            ? err
            : typeof err?.message === "string"
            ? err.message
            : typeof json?.message === "string"
            ? json.message
            : "Sync failed.";
        throw new Error(detail);
      }
      // API returns syncedPdfs (number) and syncedAudio (number)
      if (json.syncedAudio > 0) {
        setIncludeAudio(true);
      }
      // Reload library data since sync inserted new books into Supabase
      setReloadKey((value) => value + 1);
      const msg = `✓ Synced ${json.syncedPdfs} PDFs & ${json.syncedAudio} audio tracks from R2 (ai-assistant)`;
      setSyncStatusMessage(msg);
    } catch (error) {
      console.error("Sync from R2 failed:", error);
      const detail = error instanceof Error ? error.message : "Unknown error";
      setSyncStatusError(`Sync failed: ${detail}`);
    } finally {
      setIsSyncingR2(false);
    }
  }

  async function downloadForOffline(source: SourceSummary): Promise<void> {
    const bookId = source.id;
    setOfflineDownloadProgress((prev) => ({ ...prev, [bookId]: 0 }));
    setOfflineDownloadErrors((prev) => {
      if (!(bookId in prev)) return prev;
      const next = { ...prev };
      delete next[bookId];
      return next;
    });
    try {
      let sourceUrl: string;
      if (isUserUpload(source)) {
        // User uploads live in private storage; get a signed URL first.
        const res = await fetch(`/api/download?key=${encodeURIComponent(source.file!)}`);
        if (!res.ok) throw new Error("Could not get the download link for this file.");
        const json = (await res.json()) as { url?: string };
        if (!json.url) throw new Error("Could not get the download link for this file.");
        sourceUrl = json.url;
      } else {
        sourceUrl = `/api/materials/file?id=${encodeURIComponent(source.file ?? source.id)}&download=1`;
      }
      // Keep a copy of the PDF.js worker so this book opens with the network off.
      await cachePdfWorker();
      const record = await saveBookOffline(
        {
          id: bookId,
          title: source.title,
          languageCode: languageCodeForSource(source, language.languageCode),
          level: source.level ?? "B1",
          source: "r2",
          pageCount: source.pageCount,
        },
        sourceUrl,
        (percent) => {
          setOfflineDownloadProgress((prev) => ({ ...prev, [bookId]: percent }));
        },
      );
      setOfflineBooks((prev) => [...prev.filter((b) => b.id !== bookId), record]);
      setStorageUsage(await getDeviceStorageUsage());
    } catch (error) {
      console.error("Offline download failed:", error);
      const detail = error instanceof Error && error.message ? error.message : "try again.";
      setOfflineDownloadErrors((prev) => ({
        ...prev,
        [bookId]: `Could not save this book for offline reading (${detail})`,
      }));
    } finally {
      setOfflineDownloadProgress((prev) => {
        const next = { ...prev };
        delete next[bookId];
        return next;
      });
    }
  }

  useEffect(() => {
    // Save the PDF.js worker on this device so books downloaded earlier also
    // open while offline. Does nothing when already saved or when offline.
    void cachePdfWorker();
    return () => {
      stopPolling();
    };
  }, []);

  useEffect(() => {
    setUploadLanguage(language.languageCode);
  }, [language.languageCode]);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = window.localStorage.getItem("sayitagain.libraryLevel");
        if (saved && (LEVEL_FILTERS as readonly string[]).includes(saved)) setLevelFilter(saved);
      } catch {
        // ignore
      }
    });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem("sayitagain.libraryLevel", levelFilter);
    } catch {
      // ignore
    }
  }, [levelFilter]);

  // Load offline books and storage usage on mount
  useEffect(() => {
    (async () => {
      try {
        const books = await listOfflineBooks();
        setOfflineBooks(books);
        const usage = await getDeviceStorageUsage();
        setStorageUsage(usage);
      } catch {
        // ignore
      }
    })();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const trimmed = query.trim();
    const timer = window.setTimeout(
      async () => {
        setLoading(true);
        setError(null);
        try {
          const params = new URLSearchParams({ language: language.languageCode });
          if (trimmed) params.set("q", trimmed);
          const url = `/api/library?${params.toString()}`;
          const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
          if (!response.ok) throw new Error("Library request failed");
          const data = (await response.json()) as LibraryResponse;
          setSources(Array.isArray(data.sources) ? data.sources : []);
          setTopics(trimmed && Array.isArray(data.topics) ? data.topics : []);
        } catch (requestError) {
          if ((requestError as Error).name !== "AbortError") {
            setError("Could not load your library. Check that the app server is running, then try again.");
          }
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      },
      trimmed ? 250 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, reloadKey, language.languageCode]);

  const sortedSources = useMemo(
    () =>
      sources
        .map((source, index) => ({ source, index }))
        .sort((a, b) => (a.source.order ?? 9999) - (b.source.order ?? 9999) || a.index - b.index)
        .map((item) => item.source),
    [sources],
  );

  const visibleSources = useMemo(
    () => sortedSources.filter((source) => matchesLevel(source, levelFilter)),
    [sortedSources, levelFilter],
  );
  const visibleSourceIds = useMemo(() => new Set(visibleSources.map((source) => source.id)), [visibleSources]);
  const sourceById = useMemo(() => new Map(sources.map((source) => [source.id, source])), [sources]);

  const groupedSections = useMemo(
    () =>
      SECTIONS.map((section) => ({
        ...section,
        sources: visibleSources.filter((source) => sectionOf(source) === section.id),
      })).filter((section) => section.sources.length > 0),
    [visibleSources],
  );

  const trimmedQuery = query.trim();
  const matchingBooks = useMemo(() => {
    if (!trimmedQuery) return [];
    const needle = foldSearch(trimmedQuery);
    return visibleSources.filter((source) => foldSearch(source.title).includes(needle));
  }, [trimmedQuery, visibleSources]);

  const matchingTopics = useMemo(
    () => topics.filter((topic) => visibleSourceIds.has(topic.sourceId)),
    [topics, visibleSourceIds],
  );

  const selectedSource = selected ? sourceById.get(selected.sourceId) ?? null : null;

  async function openReader(sourceId: string, page = 1, topicTitle?: string | null) {
    const requestId = ++chapterRequestRef.current;
    setSelected({ sourceId, page: Math.max(1, page), topicTitle: topicTitle ?? null });
    setChapters([]);
    setChaptersLoading(true);
    // Check if book is available offline and load blob URL
    try {
      const offlineBook = offlineBooks.find((b) => b.id === sourceId);
      if (offlineBook) {
        const blobUrl = await getBookSourceUrl(sourceId);
        setOfflinePdfUrl(blobUrl);
      } else {
        setOfflinePdfUrl(null);
      }
    } catch {
      setOfflinePdfUrl(null);
    }
    try {
      const response = await fetch(`/api/library?source=${encodeURIComponent(sourceId)}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Source request failed");
      const data = (await response.json()) as LibraryResponse;
      if (chapterRequestRef.current !== requestId) return;
      setChapters(Array.isArray(data.topics) ? data.topics : []);
    } catch {
      if (chapterRequestRef.current === requestId) setChapters([]);
    } finally {
      if (chapterRequestRef.current === requestId) setChaptersLoading(false);
    }
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeReader() {
    chapterRequestRef.current += 1;
    setSelected(null);
    setChapters([]);
    setChaptersLoading(false);
    setOfflinePdfUrl(null);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (selectedSource && selected) {
    return (
      <CourseReader
        key={`${selectedSource.id}-${selected.page}`}
        source={selectedSource}
        chapters={chapters}
        chaptersLoading={chaptersLoading}
        initialPage={selected.page}
        initialTopicTitle={selected.topicTitle}
        configured={configured}
        onBack={closeReader}
        offlinePdfUrl={offlinePdfUrl}
      />
    );
  }

  return (
    <div>
      <section className="max-w-3xl">
        <p className="eyebrow">Library</p>
        <h1 className="mt-4 font-display text-4xl uppercase leading-[0.95] tracking-tight sm:text-6xl">
          Your course shelf, A1 to C2.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-white/60 sm:text-lg">
          Open any coursebook in the split-screen reader. Read the real PDF, listen to companion audio, and let the AI
          Study Coach explain the active page.
        </p>
      </section>

      {!configured ? (
        <div className="mt-6 rounded-2xl border-[1.5px] border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-4 text-sm leading-relaxed text-white/60" role="note">
          <span className="font-semibold text-white">PDF reading and audio work without a key.</span> To use the AI Study
          Coach, add{" "}
          <code className="rounded bg-zinc-900/45 backdrop-blur-md border border-white/10 px-1 py-0.5 font-mono text-[0.85em]">NVIDIA_API_KEY=nvapi-…</code> to{" "}
          <code className="rounded bg-zinc-900/45 backdrop-blur-md border border-white/10 px-1 py-0.5 font-mono text-[0.85em]">.env.local</code> and restart the app.
        </div>
      ) : null}

      {error ? (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border-[1.5px] border-white/10 bg-white/5 backdrop-blur-lg p-4" role="alert">
          <p className="text-sm font-medium">{error}</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReloadKey((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : null}

      {storageUsage ? (
        <div className="mt-4 rounded-2xl border-[1.5px] border-white/10 bg-white/5 backdrop-blur-lg p-4 text-sm">
          <p className="font-semibold">Offline Library: {storageUsage.usedMB} MB used on device</p>
          {offlineBooks.filter((book) => book.languageCode === language.languageCode).length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {offlineBooks.filter((book) => book.languageCode === language.languageCode).map((book) => (
                <span key={book.id} className="text-xs bg-zinc-900/45 backdrop-blur-md border border-white/10 px-2 py-1 rounded-lg border border-white/10">
                  {book.title} ({(book.sizeBytes / 1024 / 1024).toFixed(1)} MB)
                  <button
                    type="button"
                    className="ml-1 text-white"
                    onClick={async () => {
                      await deleteOfflineBook(book.id);
                      setOfflineBooks((prev) => prev.filter((b) => b.id !== book.id));
                      setStorageUsage(await getDeviceStorageUsage());
                    }}
                  >
                    Remove
                  </button>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setDiscoverOpen(true)}>
          Discover Free Coursebooks
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={isSyncingR2}
          onClick={() => void syncFromR2()}
        >
          {isSyncingR2 ? "↻ SYNCING FROM R2..." : "↻ Sync from R2 Bucket"}
        </button>
      </div>

      {syncStatusMessage ? (
        <div className="mt-4 rounded-xl border-[1.5px] border-green-500 bg-green-500/20 px-4 py-3 text-sm font-medium text-white" role="status">
          {syncStatusMessage}
        </div>
      ) : null}

      {syncStatusError ? (
        <div className="mt-4 rounded-xl border-[1.5px] border-[#DC2626] bg-[#DC2626]/20 px-4 py-3 text-sm font-medium text-white" role="alert">
          {syncStatusError}
        </div>
      ) : null}

      <div className="mt-6 rounded-xl border-[1.5px] border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-4 sm:p-5">
        <p className="eyebrow">Add your own PDF</p>
        <h3 className="mt-1 font-display text-xl uppercase leading-none tracking-tight">Upload a coursebook</h3>
        <p className="mt-2 text-sm leading-relaxed text-white/60">
          Choose a PDF and its language. It will appear in the library only when that target language is selected.
        </p>
        <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] items-end" onSubmit={(event) => {
          event.preventDefault();
          void handleUpload();
        }}>
          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="upload-file" className="sr-only">Choose a PDF file</label>
            <input
              id="upload-file"
              type="file"
              accept=".pdf"
              className="block w-full text-sm text-white file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-white/5 backdrop-blur-lg file:text-[var(--accent-text)] hover:file:bg-white/5 backdrop-blur-lg"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                setUploadFile(file);
                if (file) setUploadError(null);
              }}
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2 items-end sm:items-end">
            <label htmlFor="upload-language" className="sr-only">Book language</label>
            <select
              id="upload-language"
              value={uploadLanguage}
              onChange={(event) => setUploadLanguage(event.target.value)}
              className="input !rounded-[0.3rem] !py-3 text-sm"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
            <label htmlFor="upload-level" className="sr-only">Book CEFR level</label>
            <select
              id="upload-level"
              value={uploadLevel}
              onChange={(event) => setUploadLevel(event.target.value)}
              className="input !rounded-[0.3rem] !py-3 text-sm"
              aria-label="Book CEFR level"
            >
              {["A1", "A2", "B1", "B2", "C1", "C2"].map((lvl) => (
                <option key={lvl} value={lvl}>{lvl}</option>
              ))}
            </select>
            <div className="mt-2 rounded-xl border bg-white/5 backdrop-blur-lg p-3 text-xs text-white/60">
              <p className="font-semibold">Device Only (No Cloud)</p>
              <p className="mt-1">Import PDF directly to browser storage. The file stays on your device—no upload to R2.
                <br/>Use "Quiz Me" with AI Tutor on extracted text only.</p>
            </div>
          </div>
          <button
            type="submit"
            disabled={!uploadFile || uploading}
            className={`btn ${uploading || !uploadFile ? "btn-secondary" : "btn-primary"} btn-sm`}
          >
            {uploading ? (uploadProgress !== null ? `Uploading… ${uploadProgress}%` : "Uploading…") : "Upload PDF"}
          </button>
          <button
            type="button"
            disabled={!uploadFile || uploading}
            className="btn btn-outline btn-sm"
            onClick={() => handleLocalImport()}
          >
            {uploading ? "Importing…" : "Import Local (Device Only)"}
          </button>
        </form>
        {uploadError ? (
          <p className="mt-2 text-sm font-medium text-white" role="alert">
            {uploadError}
          </p>
        ) : null}
        {uploadSuccess ? (
          <div className="mt-2 space-y-1" role="status">
            <p className="text-sm font-medium text-white">
              Uploaded as {uploadSuccess}. Refresh the library to see it.
            </p>
            {uploadCompression?.compressed ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-xs font-bold text-white">
                Compressed {uploadCompression.ratio}% ({(uploadCompression.originalSize / 1024 / 1024).toFixed(1)} MB → {(uploadCompression.compressedSize / 1024 / 1024).toFixed(1)} MB)
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <form className="mt-6" role="search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="library-search" className="sr-only">
          Search your study material
        </label>
        <div className="relative max-w-2xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/60" aria-hidden="true" />
          <input
            id="library-search"
            type="search"
            className="input !rounded-[0.3rem] !py-3.5 !pl-11 !pr-11 text-base"
            placeholder="Search a book or topic: Perfekt, Arzt, Wochenende…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
          {query ? (
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 hover:bg-white/5 backdrop-blur-lg"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-white/60">
          Search understands umlauts: <span className="font-medium">Ubung</span> finds{" "}
          <span className="font-medium">Übung</span>.
        </p>
      </form>

      {discoverOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/45 backdrop-blur-md border border-white/10 p-4">
          <div className="max-h-[80vh] w-full max-w-3xl overflow-auto rounded-2xl border-2 border-white/10 bg-white/5 backdrop-blur-lg p-5 shadow-hard">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-xl uppercase">Discover Free Coursebooks</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDiscoverOpen(false)}>Close</button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input className="input !rounded-[0.3rem] !py-2 text-sm" placeholder="Search" value={discoverQuery} onChange={(e) => setDiscoverQuery(e.target.value)} />
              <label className="flex items-center gap-2 text-xs font-bold">
                <input type="checkbox" checked={discoverAll} onChange={(e) => setDiscoverAll(e.target.checked)} />
                All verified languages
              </label>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input type="checkbox" checked={includeAudio} onChange={(e) => setIncludeAudio(e.target.checked)} />
                Include companion audio
              </label>
            </div>
            <ul className="mt-4 space-y-3">
              {OPEN_COURSEBOOKS.filter((book) => (discoverAll || book.language === language.resolveLanguage().name) && (!discoverQuery || book.title.toLowerCase().includes(discoverQuery.toLowerCase()) || book.language.toLowerCase().includes(discoverQuery.toLowerCase())))
                .slice(0, 40)
                .map((book) => (
                  <li key={book.id} className="rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-bold">{book.title}</p>
                        <p className="text-xs text-white/60">{book.language} · {book.cefrLevel} · {book.license}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {downloadState.book?.id === book.id && downloadState.status === "blocked" ? (
                          <>
                            <span className="text-xs font-medium text-white">External source blocked direct download</span>
                            {book.language === "Japanese" && (
                              <span className="text-xs text-orange-600 mt-1">⚠ Japanese text may render as blank boxes (no CJK font embedded).</span>
                            )}
                            <div className="flex flex-col gap-1 mt-1">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => generateInstantCoursebook(book)}
                              >
                                ✨ Generate Instant AI Coursebook
                              </button>
                              <a
                                href={book.infoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-outline btn-sm"
                              >
                                Open Source Mirror ↗
                              </a>
                            </div>
                          </>
                        ) : downloadState.book?.id === book.id && downloadState.status === "generating" ? (
                          <>
                            <span className="text-xs font-medium text-white/60">{downloadState.message}</span>
                            {downloadState.error ? (
                              <>
                                <span className="text-xs font-medium text-white">{downloadState.error}</span>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm mt-2"
                                  onClick={() => generateInstantCoursebook(book)}
                                >
                                  Try Again
                                </button>
                              </>
                            ) : null}
                          </>
                        ) : downloadState.book?.id === book.id && downloadState.status === "done" ? (
                          <>
                            <span className="text-xs font-bold text-white">{downloadState.message}</span>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setDiscoverOpen(false)}
                            >
                              Open Book →
                            </button>
                          </>
                        ) : downloadState.book?.id === book.id && downloadState.status === "error" ? (
                          <>
                            <span className="text-xs font-medium text-white">{downloadState.error}</span>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => startDownload(book)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
                            </button>
                          </>
                        ) : downloadState.book?.id === book.id && downloadState.status === "downloading" ? (
                          <>
                            <span className="text-xs font-medium text-white/60">{downloadState.message}</span>
                            <div className="w-48 h-1.5 bg-white/5 rounded-full overflow-hidden mt-1">
                              <div className="h-full bg-[var(--accent)] transition-all duration-300" style={{ width: `${downloadState.progress}%` }} />
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => startDownload(book)}
                          >
                            Download & Classify
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by level">
        <span className="mini-label">Level</span>
        {LEVEL_FILTERS.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={levelFilter === level}
            onClick={() => setLevelFilter(level)}
            className={`chip ${levelFilter === level ? "chip-active" : ""}`}
          >
            {level === "all" ? "ALL" : level}
          </button>
        ))}
      </div>

      {trimmedQuery ? (
        <section className="mt-9" aria-labelledby="search-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="search-heading" className="font-display text-2xl uppercase leading-none tracking-tight sm:text-3xl">
              Search results
            </h2>
            <p className="text-sm text-white/60" aria-live="polite">
              {loading
                ? "Searching…"
                : `${matchingBooks.length + matchingTopics.length} result${
                    matchingBooks.length + matchingTopics.length === 1 ? "" : "s"
                  } for “${trimmedQuery}”`}
            </p>
          </div>

          {loading && matchingBooks.length === 0 && matchingTopics.length === 0 ? (
            <div className="mt-4 grid gap-4 md:grid-cols-2" aria-hidden="true">
              {[0, 1].map((item) => (
                <div key={item} className="card h-36 animate-pulse bg-white/5" />
              ))}
            </div>
          ) : matchingBooks.length === 0 && matchingTopics.length === 0 ? (
            <div className="card mt-4 p-5 sm:p-6">
              <p className="font-display text-xl font-semibold">No books or topics match “{trimmedQuery}”.</p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/60">
                Try a simpler word like Perfekt, Arzt or Wochenende. Search looks in book titles, topic titles and page
                text.
              </p>
              <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => setQuery("")}>
                Clear search
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-8">
              {matchingBooks.length > 0 ? (
                <div>
                  <h3 className="mini-label">Matching books</h3>
                  <ul className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {matchingBooks.map((source) => (
                      <li key={source.id}>
                        <div className="card flex flex-col transition hover:-translate-y-0.5 hover:shadow-hard">
                        <button
                          type="button"
                          className="group flex w-full flex-1 items-start gap-4 p-4 text-left"
                          onClick={() => void openReader(source.id, 1)}
                          aria-label={`Open ${source.title} in course reader`}
                        >
                          <BookCover source={source} className="h-32 w-24" compact />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="tag bg-white/5 backdrop-blur-lg text-[var(--accent-text)]">{source.sublevel || source.level || "Study"}</span>
                              {(source.badges ?? []).filter((badge) => badge !== "ALL LEVELS").map((badge) => (
                                <span key={badge} className={`tag ${badgeClass(badge)}`}>
                                  {badge}
                                </span>
                              ))}
                            </span>
                            <span className="mt-2 block font-display text-base leading-snug">{source.title}</span>
                            <span className="mt-2 flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)]">
                              Open course reader <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          </span>
                        </button>
                        <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-2">
                          <span className="text-xs text-white/60">PDF coursebook</span>
                          <div className="flex items-center gap-3">
                            <div className="flex flex-col items-end gap-1">
                              {offlineBooks.some((b) => b.id === source.id) ? (
                                <span className="text-xs font-bold text-white">✓ Offline</span>
                              ) : offlineDownloadProgress[source.id] !== undefined ? (
                                <span className="text-xs text-white/60">{offlineDownloadProgress[source.id]}%</span>
                              ) : (
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)] hover:underline"
                                  onClick={() => void downloadForOffline(source)}
                                  aria-label={`Download ${source.title} for offline`}
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                  Download for Offline
                                </button>
                              )}
                              {offlineDownloadErrors[source.id] ? (
                                <span className="max-w-[14rem] text-left text-xs font-medium text-white" role="alert">
                                  {offlineDownloadErrors[source.id]}
                                </span>
                              ) : null}
                            </div>
                            {isUserUpload(source) ? (
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)] hover:underline"
                                onClick={() => void downloadUserFile(source.file!)}
                                aria-label={`Download ${source.title} PDF`}
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                Download PDF
                              </button>
                            ) : (
                              <a
                                className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)] hover:underline"
                                href={fileHref(source, true)}
                                download
                                aria-label={`Download ${source.title} PDF`}
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                Download PDF
                              </a>
                            )}
                          </div>
                        </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {matchingTopics.length > 0 ? (
                <div>
                  <h3 className="mini-label">Matching topics</h3>
                  <ul className="mt-3 grid gap-4 md:grid-cols-2">
                    {matchingTopics.map((topic) => {
                      const source = sourceById.get(topic.sourceId);
                      const coverSource: SourceSummary = source ?? {
                        id: topic.sourceId,
                        title: topic.sourceTitle,
                        level: topic.sourceLevel ?? null,
                        status: topic.sourceStatus ?? "ready",
                        topicCount: 0,
                        topics: [],
                        pageCount: topic.sourcePageCount ?? 1,
                        kind: "other",
                        section: topic.sourceSection,
                        cover: topic.cover ?? null,
                        badges: topic.badges ?? [],
                      };
                      return (
                        <li key={topic.id} className="card flex items-start gap-4 p-4 sm:p-5">
                          <BookCover source={coverSource} className="h-28 w-20" compact />
                          <div className="min-w-0 flex-1">
                            <p className="mini-label">{topic.sourceTitle}</p>
                            <h4 className="mt-1 font-display text-base font-semibold leading-snug">{topic.title}</h4>
                            <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-white/60">{topic.preview}</p>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm mt-3"
                              onClick={() => void openReader(topic.sourceId, topic.pageStart ?? 1, topic.title)}
                              aria-label={`Open ${topic.title} in course reader on page ${topic.pageStart ?? 1}`}
                            >
                              Open page {topic.pageStart ?? 1}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </section>
      ) : loading && sources.length === 0 ? (
        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="card h-40 animate-pulse bg-white/5" />
          ))}
        </div>
      ) : groupedSections.length === 0 ? (
        <div className="card mt-9 p-5 sm:p-6">
          <p className="font-display text-xl font-semibold">No books in this level yet.</p>
          <p className="mt-1.5 text-sm leading-relaxed text-white/60">
            Pick ALL to see every coursebook, or run the library builder to refresh the content.
          </p>
        </div>
      ) : (
        <div className="mt-9 space-y-12">
          {groupedSections.map((section) => (
            <section key={section.id} id={`section-${section.code.toLowerCase()}`} aria-labelledby={`section-${section.id}`}>
              <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b-2 border-white/10 pb-2">
                <div>
                  <p className="mini-label">CEFR Level Section</p>
                  <h2 id={`section-${section.id}`} className="mt-1 flex items-center gap-2.5 font-display text-2xl uppercase leading-none tracking-tight sm:text-3xl">
                    <span className="rounded-[0.2rem] border-2 border-white/10 bg-white/5 backdrop-blur-lg px-2 py-1 text-base text-[var(--accent-text)]">
                      {section.code}
                    </span>
                    {section.title}
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/60">{section.blurb}</p>
                </div>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
                  {section.sources.length} book{section.sources.length === 1 ? "" : "s"} in study order
                </p>
              </div>

              <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {section.sources.map((source) => (
                  <li key={source.id}>
                    <div className="card flex h-full flex-col transition hover:-translate-y-0.5 hover:shadow-hard">
                    <button
                      type="button"
                      className="group flex w-full flex-1 items-start gap-4 p-4 text-left"
                      onClick={() => void openReader(source.id, 1)}
                      aria-label={`Open ${source.title} in course reader`}
                    >
                      <BookCover source={source} className="h-36 w-[6.5rem]" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="tag bg-white/5 backdrop-blur-lg text-[var(--accent-text)]">{source.sublevel || source.level || "Study"}</span>
                          {(source.badges ?? []).filter((badge) => badge !== "ALL LEVELS").map((badge) => (
                            <span key={badge} className={`tag ${badgeClass(badge)}`}>
                              {badge}
                            </span>
                          ))}
                        </span>
                        <span className="mt-2 block font-display text-base leading-snug">{source.title}</span>
                        <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/60">
                          <span className="inline-flex items-center gap-1">
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            {source.pageCount} pages
                          </span>
                          {source.status === "needs_ocr" ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-white">
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              Scanned · AI reads pages on demand
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                              {source.topicCount} topic{source.topicCount === 1 ? "" : "s"}
                            </span>
                          )}
                          {source.audio ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-white">
                              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                              {source.audio.playableCount > 0
                                ? `${source.audio.playableCount} playable tracks`
                                : "Audio folder included"}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)]">
                          Open reader
                          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </span>
                    </button>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-2">
                      <span className="text-xs text-white/60">PDF coursebook</span>
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col items-end gap-1">
                          {offlineBooks.some((b) => b.id === source.id) ? (
                            <span className="text-xs font-bold text-white">✓ Offline</span>
                          ) : offlineDownloadProgress[source.id] !== undefined ? (
                            <span className="text-xs text-white/60">{offlineDownloadProgress[source.id]}%</span>
                          ) : (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)] hover:underline"
                              onClick={() => void downloadForOffline(source)}
                              aria-label={`Download ${source.title} for offline`}
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Download for Offline
                            </button>
                          )}
                          {offlineDownloadErrors[source.id] ? (
                            <span className="max-w-[14rem] text-left text-xs font-medium text-white" role="alert">
                              {offlineDownloadErrors[source.id]}
                            </span>
                          ) : null}
                        </div>
                        {isUserUpload(source) ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)] hover:underline"
                            onClick={() => void downloadUserFile(source.file!)}
                            aria-label={`Download ${source.title} PDF`}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Download PDF
                          </button>
                        ) : (
                          <a
                            className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-text)] hover:underline"
                            href={fileHref(source, true)}
                            download
                            aria-label={`Download ${source.title} PDF`}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Download PDF
                          </a>
                        )}
                      </div>
                    </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {loading && sources.length > 0 ? (
        <p className="mt-4 flex items-center gap-2 text-xs text-white/60" aria-live="polite">
          <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Refreshing library…
        </p>
      ) : null}
    </div>
  );
}
