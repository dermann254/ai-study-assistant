"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Landmark, RefreshCw, X } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import {
  buildWikimediaCategoryUrl,
  extractCommonsPhotos,
  normalizeMediaLanguage,
  wikimediaCategoryFor,
  type CommonsPhoto,
} from "@/lib/media";

function preloadImage(url: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || signal.aborted) return resolve(false);
    const image = new Image();
    const finish = (loaded: boolean) => {
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      signal.removeEventListener("abort", abort);
      if (!loaded) image.src = "";
      resolve(loaded);
    };
    const abort = () => finish(false);
    const timer = setTimeout(() => finish(false), 8000);
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    signal.addEventListener("abort", abort, { once: true });
    image.src = url;
  });
}

/**
 * Full-screen historic photograph backdrop. It follows the active target
 * language, pulls a random CC/public-domain photograph from Wikimedia Commons,
 * preloads it, and crossfades the sharp image behind a contrast scrim.
 */
export function HistoricBackground() {
  const pathname = usePathname();
  const { languageCode } = useLanguageContext();
  const language = normalizeMediaLanguage(languageCode);
  // The Immersion Studio keeps just the backdrop and refresh control; the
  // floating photo-caption card does not belong in that view.
  const showCaptionCard = pathname !== "/listen";

  const [photo, setPhoto] = useState<CommonsPhoto | null>(null);
  const [previousUrl, setPreviousUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [captionVisible, setCaptionVisible] = useState(true);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const requestIdRef = useRef(0);
  const photoUrlRef = useRef("");
  const photoLanguageRef = useRef(language);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    const category = wikimediaCategoryFor(language);

    if (photoLanguageRef.current !== language) {
      photoLanguageRef.current = language;
      photoUrlRef.current = "";
      setPhoto(null);
      setPreviousUrl("");
    }
    setLoading(true);

    async function load() {
      try {
        const res = await fetch(buildWikimediaCategoryUrl(category), { signal: controller.signal });
        if (!res.ok) throw new Error(`Wikimedia Commons responded ${res.status}`);
        const json: unknown = await res.json();
        const photos = extractCommonsPhotos(json);
        if (!photos.length || requestId !== requestIdRef.current) return;

        // Shuffle, then preload candidates until one loads cleanly. Skip the
        // photo already on screen so "New Backdrop" always changes the image.
        const shuffled = [...photos].sort(() => Math.random() - 0.5);
        const current = photoUrlRef.current;
        let chosen: CommonsPhoto | null = null;
        for (const candidate of shuffled.slice(0, 8)) {
          if (candidate.url === current) continue;
          const ok = await preloadImage(candidate.url, controller.signal);
          if (requestId !== requestIdRef.current) return;
          if (ok) {
            chosen = candidate;
            break;
          }
        }
        if (!chosen || requestId !== requestIdRef.current) return;

        setPreviousUrl(current);
        photoUrlRef.current = chosen.url;
        setPhoto(chosen);
        setCaptionVisible(true);
      } catch {
        // Keep the current backdrop when the network or API fails.
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    }

    void load();
    return () => {
      controller.abort();
      requestIdRef.current += 1;
    };
  }, [language, refreshNonce]);

  useEffect(() => {
    const timer = setTimeout(() => setPreviousUrl(""), 1300);
    return () => clearTimeout(timer);
  }, [photo?.url]);

  return (
    <>
      {/* Image layers + scrim sit behind every page. */}
      <div className="historic-backdrop print:hidden" aria-hidden="true">
        {previousUrl ? (
          <div
            className="historic-image"
            style={{ backgroundImage: `url("${previousUrl}")` }}
          />
        ) : null}
        {photo ? (
          <div
            key={photo.url}
            className="historic-photo historic-image"
            style={{ backgroundImage: `url("${photo.url}")` }}
          />
        ) : null}
        {/* Keep the photo sharp; opaque content surfaces protect text contrast. */}
        <div className="historic-scrim" />
      </div>

      {/* Caption badge + "New Backdrop" control in the top corner. */}
      <div className="historic-tools pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-end px-3 print:hidden">
        <div className="pointer-events-auto flex max-w-[min(23rem,calc(100vw-1.5rem))] flex-col items-end gap-2">
          {photo && captionVisible && showCaptionCard ? (
            <div className="historic-caption flex max-w-[260px] items-start gap-2 rounded-2xl px-3 py-2 text-xs opacity-80 shadow-lg transition-opacity hover:opacity-100">
              <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold" title={photo.title}>
                  {photo.title}
                </p>
                <p className="text-[0.64rem] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  {photo.year ? `${photo.year} · ` : ""}Historic backdrop
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCaptionVisible(false)}
                aria-label="Dismiss historic backdrop caption"
                className="rounded-full p-1 transition"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setRefreshNonce((value) => value + 1)}
            aria-label="New backdrop"
            aria-busy={loading}
            title="New backdrop"
            className="historic-control inline-flex h-10 w-10 items-center justify-center rounded-full shadow-lg transition"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>
    </>
  );
}
