"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Clock,
  Compass,
  Headphones,
  Heart,
  HelpCircle,
  Languages,
  LayoutGrid,
  LoaderCircle,
  Music2,
  Newspaper,
  Play,
  Podcast,
  Radio,
  RefreshCw,
  Search,
  Shuffle,
  Users,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { useMediaPlayer } from "@/components/MediaPlayerProvider";
import { useLanguageContext } from "@/lib/language-context";
import { getLanguageFlag, LANGUAGES, PRIMARY_LANGUAGES } from "@/lib/languages";
import {
  classifyPodcastCategories,
  CEFR_LEVEL_BANDS,
  CEFR_LEVEL_LABELS,
  filterMediaItems,
  filterPodcastShows,
  formatEpisodeDate,
  getMediaCategory,
  groupPodcastShows,
  isMediaCategoryId,
  isMediaLanguage,
  matchesMediaQuery,
  MEDIA_CATEGORIES,
  stationCategories,
  type CefrBandId,
  type MediaCategoryId,
  type MediaItem,
  type MediaLanguage,
  type PodcastEpisode,
  type PodcastShow,
  type RadioStation,
} from "@/lib/media";

type TabId = "radio" | "podcasts" | "favorites";

const FAVORITES_KEY = "sayitagain:media-favorites";
const PAGE_SIZE = 6;
const EXPLORE_PAGE_SIZE = 12;
const CEFR_VALUES = ["A1", "A2", "B1", "B2", "C1"] as const;

const SUPPORTED_LANGUAGES = PRIMARY_LANGUAGES
  .map((code) => LANGUAGES.find((language) => language.code === code))
  .filter((item): item is (typeof LANGUAGES)[number] => Boolean(item));

const TABS: { id: TabId; label: string; icon: typeof Radio }[] = [
  { id: "radio", label: "Live Radio", icon: Radio },
  { id: "podcasts", label: "Podcasts", icon: Podcast },
  { id: "favorites", label: "Favorites", icon: Heart },
];

const CATEGORY_ICONS: Record<MediaCategoryId, typeof Newspaper> = {
  news: Newspaper,
  culture: Clapperboard,
  music: Music2,
  learners: Headphones,
};

function formatCount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(value));
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

function stationToItem(station: RadioStation): MediaItem {
  const genre =
    (station.tags || "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join(" · ") || "Live radio";
  const meta = [station.country, station.bitrate ? `${station.bitrate} kbps` : ""].filter(Boolean).join(" · ");
  const categoryIds = station.categories?.length ? station.categories : stationCategories(station);
  return {
    id: `radio:${station.id}`,
    kind: "radio",
    title: station.name,
    subtitle: meta || "Live radio",
    url: station.url,
    artwork: station.favicon,
    isLive: true,
    language: station.language,
    description: station.description || station.tags || "",
    genre,
    categoryIds,
    level: station.level ?? "B1",
    listeners: station.clickcount ?? 0,
    durationSeconds: 0,
    releaseDate: "",
    feedUrl: "",
  };
}

function episodeToItem(episode: PodcastEpisode): MediaItem {
  const categoryIds = episode.categories?.length
    ? episode.categories
    : classifyPodcastCategories({
        genres: [episode.genre ?? ""],
        fallbackText: `${episode.show} ${episode.title} ${episode.description ?? ""} ${episode.genre ?? ""}`,
      });
  return {
    id: `podcast:${episode.id}`,
    kind: "podcast",
    title: episode.title || episode.show,
    subtitle: episode.show,
    url: episode.audioUrl,
    artwork: episode.artwork,
    isLive: false,
    language: episode.language,
    description: episode.description ?? "",
    genre: episode.genre ?? "",
    categoryIds,
    level: episode.level ?? "B1",
    listeners: 0,
    durationSeconds: episode.durationSeconds ?? 0,
    releaseDate: episode.releaseDate ?? "",
    feedUrl: episode.feedUrl ?? "",
  };
}

function normalizeStoredFavorite(raw: unknown): MediaItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Partial<MediaItem>;
  if (typeof item.id !== "string" || typeof item.url !== "string" || typeof item.title !== "string") return null;
  const kind = item.kind === "radio" ? "radio" : "podcast";
  const categoryIds = Array.isArray(item.categoryIds) ? item.categoryIds.filter(isMediaCategoryId) : [];
  return {
    id: item.id,
    kind,
    title: item.title,
    subtitle: typeof item.subtitle === "string" ? item.subtitle : "",
    url: item.url,
    artwork: typeof item.artwork === "string" ? item.artwork : undefined,
    isLive: typeof item.isLive === "boolean" ? item.isLive : kind === "radio",
    language: isMediaLanguage(item.language) ? item.language : "de",
    description: typeof item.description === "string" ? item.description : "",
    genre: typeof item.genre === "string" ? item.genre : "",
    categoryIds,
    level: CEFR_VALUES.includes(item.level as (typeof CEFR_VALUES)[number]) ? (item.level as MediaItem["level"]) : "B1",
    listeners: typeof item.listeners === "number" ? item.listeners : 0,
    durationSeconds: typeof item.durationSeconds === "number" ? item.durationSeconds : 0,
    releaseDate: typeof item.releaseDate === "string" ? item.releaseDate : "",
    feedUrl: typeof item.feedUrl === "string" ? item.feedUrl : "",
  };
}

function readFavorites(): MediaItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeStoredFavorite).filter((item): item is MediaItem => item !== null);
  } catch {
    return [];
  }
}

function chipClass(active: boolean): string {
  return `inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.7rem] font-bold transition ${
    active
      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]"
      : "border-white/10 bg-white/5 text-[var(--text-secondary)] hover:bg-white/10"
  }`;
}

function CategoryChips({
  value,
  onChange,
}: {
  value: MediaCategoryId | "all";
  onChange: (next: MediaCategoryId | "all") => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Category">
      <button type="button" aria-pressed={value === "all"} onClick={() => onChange("all")} className={chipClass(value === "all")}>
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        All
      </button>
      {MEDIA_CATEGORIES.map((item) => {
        const Icon = CATEGORY_ICONS[item.id];
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={chipClass(active)}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function LevelChips({ value, onChange }: { value: CefrBandId; onChange: (next: CefrBandId) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="CEFR level">
      <span className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">Level</span>
      {CEFR_LEVEL_BANDS.map((band) => {
        const active = value === band.id;
        return (
          <button
            key={band.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(band.id)}
            className={`inline-flex min-h-[34px] items-center rounded-full border px-3 py-1 text-[0.68rem] font-bold transition ${
              active ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]" : "border-white/10 bg-white/5 text-[var(--text-secondary)] hover:bg-white/10"
            }`}
          >
            {band.label}
          </button>
        );
      })}
    </div>
  );
}

function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-white/5 backdrop-blur-lg py-2.5 pe-10 ps-10 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--accent)] focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute end-2.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-white/10 hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

function MediaCard({
  item,
  active,
  playing,
  loading,
  saved,
  onPlay,
  onToggleFavorite,
}: {
  item: MediaItem;
  active: boolean;
  playing: boolean;
  loading: boolean;
  saved: boolean;
  onPlay: () => void;
  onToggleFavorite: () => void;
}) {
  const categoryLabels = item.categoryIds.map((id) => getMediaCategory(id).label);
  return (
    <article
      className={`flex min-w-0 items-center gap-2 rounded-2xl border p-2.5 transition ${
        active
          ? "border-[var(--accent)]/70 bg-white/5"
          : "border-white/10 bg-white/5 backdrop-blur-lg hover:border-white/10 hover:bg-white/10"
      }`}
    >
      <button
        type="button"
        onClick={onPlay}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
        aria-label={`Play ${item.title}`}
      >
        {item.artwork ? (
          <img
            src={item.artwork}
            alt=""
            loading="lazy"
            className="h-12 w-12 shrink-0 rounded-xl border border-white/10 object-cover"
            onError={(event) => {
              event.currentTarget.style.visibility = "hidden";
            }}
          />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
            {item.isLive ? (
              <Radio className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Podcast className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{item.title}</span>
          <span className="block truncate text-xs text-[var(--text-secondary)]">
            {item.isLive ? `${item.genre}${item.subtitle ? ` · ${item.subtitle}` : ""}` : item.subtitle}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.58rem] font-bold uppercase tracking-[0.06em]">
            {item.isLive ? (
              <>
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/90 px-1.5 py-0.5 text-[0.56rem] text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" />
                  On Air
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[var(--text-secondary)]">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  {formatCount(item.listeners)} listeners
                </span>
              </>
            ) : (
              <>
                {categoryLabels.slice(0, 2).map((label) => (
                  <span key={label} className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[var(--text-secondary)]">
                    {label}
                  </span>
                ))}
                {item.durationSeconds > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatDuration(item.durationSeconds)}
                  </span>
                ) : null}
              </>
            )}
            <span
              className="rounded-full border border-[var(--accent)]/40 bg-[var(--brand-accent-soft)] px-1.5 py-0.5 text-[var(--brand-soft-text)]"
              title={CEFR_LEVEL_LABELS[item.level] ?? item.level}
            >
              {item.level}
            </span>
          </span>
        </span>
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition ${
            active ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "bg-white/10 text-[var(--text-primary)]"
          }`}
          aria-hidden="true"
        >
          {active && loading ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : active && playing ? (
            <span className="flex items-end gap-0.5">
              <span className="h-2 w-0.5 animate-pulse bg-current" />
              <span className="h-3.5 w-0.5 animate-pulse bg-current" />
              <span className="h-2.5 w-0.5 animate-pulse bg-current" />
            </span>
          ) : (
            <Play className="h-4 w-4" />
          )}
        </span>
      </button>
      <button
        type="button"
        onClick={onToggleFavorite}
        aria-label={saved ? `Remove ${item.title} from favorites` : `Save ${item.title} to favorites`}
        aria-pressed={saved}
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition ${
          saved
            ? "border-rose-300/50 bg-rose-500/20 text-rose-300"
            : "border-white/10 bg-white/5 text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]"
        }`}
      >
        <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} aria-hidden="true" />
      </button>
    </article>
  );
}

function ShowCard({
  show,
  active,
  playing,
  loading,
  onOpen,
}: {
  show: PodcastShow;
  active: boolean;
  playing: boolean;
  loading: boolean;
  onOpen: () => void;
}) {
  const categoryLabels = show.categoryIds.map((id) => getMediaCategory(id).label);
  return (
    <article className="flex min-w-0 items-center gap-2 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-lg p-2.5 transition hover:border-white/10 hover:bg-black/55 rise-in-1">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${show.title}`}
        className="flex w-full min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
      >
        {show.artwork ? (
          <img
            src={show.artwork}
            alt=""
            loading="lazy"
            className="h-12 w-12 shrink-0 rounded-xl border border-white/10 object-cover"
            onError={(event) => {
              event.currentTarget.style.visibility = "hidden";
            }}
          />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
            <Podcast className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{show.title}</span>
          <span className="block truncate text-xs text-[var(--text-secondary)]">
            {show.genre || "Podcast"} · {show.episodes.length} {show.episodes.length === 1 ? "episode" : "episodes"}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.58rem] font-bold uppercase tracking-[0.06em]">
            {categoryLabels.slice(0, 2).map((label) => (
              <span key={label} className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[var(--text-secondary)]">
                {label}
              </span>
            ))}
            <span
              className="rounded-full border border-[var(--accent)]/40 bg-[var(--brand-accent-soft)] px-1.5 py-0.5 text-[var(--brand-soft-text)]"
              title={CEFR_LEVEL_LABELS[show.level] ?? show.level}
            >
              {show.level}
            </span>
          </span>
        </span>
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition ${
            active ? "bg-[var(--accent)] text-[var(--brand-primary-text)]" : "bg-white/10 text-[var(--text-primary)]"
          }`}
          aria-hidden="true"
        >
          {active && loading ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : active && playing ? (
            <span className="flex items-end gap-0.5">
              <span className="h-2 w-0.5 animate-pulse bg-current" />
              <span className="h-3.5 w-0.5 animate-pulse bg-current" />
              <span className="h-2.5 w-0.5 animate-pulse bg-current" />
            </span>
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
        </span>
      </button>
    </article>
  );
}

function LanguageEmptyState({
  title,
  description,
  currentCode,
  onSwitch,
}: {
  title: string;
  description: string;
  currentCode: string;
  onSwitch: (code: string) => void;
}) {
  const others = SUPPORTED_LANGUAGES.filter((item) => item.code !== currentCode);
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-6 text-center">
      <p className="text-sm font-bold text-[var(--text-primary)]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-secondary)]">{description}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {others.map((item) => (
          <button
            key={item.code}
            type="button"
            onClick={() => onSwitch(item.code)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-white/5"
          >
            <span aria-hidden="true">{getLanguageFlag(item.code)}</span>
            {item.name}
          </button>
        ))}
      </div>
      <Link
        href="/community"
        className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--brand-primary-text)] transition hover:brightness-95"
      >
        Contribute a station or show
      </Link>
    </div>
  );
}

export function ListenClient() {
  const { languageCode, setLanguageCode, targetConfig } = useLanguageContext();
  const normalizedCode = languageCode.toLowerCase();
  const mediaLanguage: MediaLanguage | null = isMediaLanguage(normalizedCode) ? normalizedCode : null;
  const player = useMediaPlayer();

  const [tab, setTab] = useState<TabId>("radio");
  const [category, setCategory] = useState<MediaCategoryId | "all">("all");
  const [levelBand, setLevelBand] = useState<CefrBandId>("all");
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [exploreVisible, setExploreVisible] = useState(EXPLORE_PAGE_SIZE);
  const [infoOpen, setInfoOpen] = useState(false);
  const [detailKey, setDetailKey] = useState<string | null>(null);

  const [stations, setStations] = useState<RadioStation[]>([]);
  const [stationsLoading, setStationsLoading] = useState(true);
  const [stationsError, setStationsError] = useState<string | null>(null);
  const [radioNonce, setRadioNonce] = useState(0);

  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [episodesError, setEpisodesError] = useState<string | null>(null);
  const [podcastNonce, setPodcastNonce] = useState(0);

  const [favorites, setFavorites] = useState<MediaItem[]>([]);
  const [favoritesLoaded, setFavoritesLoaded] = useState(false);

  const exploreSentinelRef = useRef<HTMLDivElement | null>(null);

  // Load saved favorites after mount (avoids hydration mismatches).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFavorites(readFavorites());
    setFavoritesLoaded(true);
  }, []);

  useEffect(() => {
    if (!favoritesLoaded) return;
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites, favoritesLoaded]);

  // Live radio for the active language.
  useEffect(() => {
    if (!mediaLanguage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStations([]);
      setStationsLoading(false);
      setStationsError(null);
      return;
    }
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStationsLoading(true);
    setStationsError(null);
    setStations([]);

    fetch(`/api/media/radio?language=${mediaLanguage}`, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Live radio is temporarily unavailable.");
        return json as { stations?: RadioStation[]; error?: string };
      })
      .then((json) => {
        if (controller.signal.aborted) return;
        setStations(Array.isArray(json.stations) ? json.stations : []);
        if (json.error) setStationsError(json.error);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setStations([]);
        setStationsError(err instanceof Error ? err.message : "Live radio is temporarily unavailable.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setStationsLoading(false);
      });

    return () => controller.abort();
  }, [mediaLanguage, radioNonce]);

  // Podcasts for the active language. Fetch every category once so the
  // category chips filter client-side.
  useEffect(() => {
    if (tab !== "podcasts") return;
    if (!mediaLanguage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEpisodes([]);
      setEpisodesLoading(false);
      setEpisodesError(null);
      return;
    }
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEpisodesLoading(true);
    setEpisodesError(null);

    fetch(`/api/media/podcasts?language=${mediaLanguage}&category=all`, { signal: controller.signal })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Podcasts are temporarily unavailable.");
        return json as { episodes?: PodcastEpisode[]; error?: string };
      })
      .then((json) => {
        if (controller.signal.aborted) return;
        setEpisodes(Array.isArray(json.episodes) ? json.episodes : []);
        if (json.error) setEpisodesError(json.error);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setEpisodes([]);
        setEpisodesError(err instanceof Error ? err.message : "Podcasts are temporarily unavailable.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setEpisodesLoading(false);
      });

    return () => controller.abort();
  }, [tab, mediaLanguage, podcastNonce]);

  // Reset pagination when the view or filters change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisibleCount(PAGE_SIZE);
  }, [tab, category, levelBand, query, mediaLanguage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setExploreVisible(EXPLORE_PAGE_SIZE);
  }, [exploreOpen, tab, category, levelBand, query, mediaLanguage]);

  // Close the detail view when the language changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDetailKey(null);
  }, [mediaLanguage]);

  // Close the overlays on Escape and stop the page from scrolling behind them.
  useEffect(() => {
    if (!exploreOpen && !infoOpen && !detailKey) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setExploreOpen(false);
        setInfoOpen(false);
        setDetailKey(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [exploreOpen, infoOpen, detailKey]);

  useEffect(() => {
    if (!exploreOpen && !infoOpen && !detailKey) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [exploreOpen, infoOpen, detailKey]);

  const stationItems = useMemo(
    () => (mediaLanguage ? stations.filter((station) => station.language === mediaLanguage).map(stationToItem) : []),
    [stations, mediaLanguage],
  );

  const episodeItems = useMemo(
    () => (mediaLanguage ? episodes.filter((episode) => episode.language === mediaLanguage).map(episodeToItem) : []),
    [episodes, mediaLanguage],
  );

  const feedItems = useMemo(
    () => (tab === "radio" ? stationItems : tab === "podcasts" ? episodeItems : []),
    [tab, stationItems, episodeItems],
  );

  const podcastShows = useMemo(() => groupPodcastShows(episodeItems), [episodeItems]);

  const filteredFeed = useMemo(
    () =>
      filterMediaItems(feedItems, {
        language: mediaLanguage,
        query,
        category,
        levelBand,
      }),
    [feedItems, mediaLanguage, query, category, levelBand],
  );

  const filteredShows = useMemo(
    () =>
      filterPodcastShows(podcastShows, {
        language: mediaLanguage,
        query,
        category,
        levelBand,
      }),
    [podcastShows, mediaLanguage, query, category, levelBand],
  );

  const filteredFavorites = useMemo(
    () => favorites.filter((item) => matchesMediaQuery(item, query)),
    [favorites, query],
  );

  const displayedItems = tab === "favorites" ? filteredFavorites : filteredFeed;
  const visibleItems = displayedItems.slice(0, visibleCount);
  const visibleShows = filteredShows.slice(0, visibleCount);
  const hasMore =
    tab === "podcasts" ? filteredShows.length > visibleShows.length : displayedItems.length > visibleItems.length;

  const detailShow = detailKey ? podcastShows.find((show) => show.key === detailKey) ?? null : null;

  const exploreItems = exploreOpen && tab !== "podcasts" ? displayedItems.slice(0, exploreVisible) : [];
  const exploreShows = exploreOpen && tab === "podcasts" ? filteredShows.slice(0, exploreVisible) : [];
  const exploreTotal = tab === "podcasts" ? filteredShows.length : displayedItems.length;
  const exploreHasMore =
    exploreOpen &&
    (tab === "podcasts" ? exploreShows.length < filteredShows.length : exploreItems.length < displayedItems.length);

  // Episodes that Surprise Me can pick from for the current filters.
  const podcastEpisodePool = useMemo(() => {
    if (tab !== "podcasts") return [];
    const band = CEFR_LEVEL_BANDS.find((item) => item.id === levelBand) ?? CEFR_LEVEL_BANDS[0];
    return filteredShows.flatMap((show) =>
      band.levels.length ? show.episodes.filter((episode) => band.levels.includes(episode.level)) : show.episodes,
    );
  }, [tab, filteredShows, levelBand]);

  // Infinite scroll inside the Explore catalog.
  useEffect(() => {
    if (!exploreOpen || !exploreHasMore) return;
    const node = exploreSentinelRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setExploreVisible((count) => (count < exploreTotal ? Math.min(exploreTotal, count + EXPLORE_PAGE_SIZE) : count));
      },
      { rootMargin: "200px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [exploreOpen, exploreHasMore, exploreTotal]);

  const toggleFavorite = useCallback((item: MediaItem) => {
    setFavorites((previous) =>
      previous.some((favorite) => favorite.id === item.id)
        ? previous.filter((favorite) => favorite.id !== item.id)
        : [item, ...previous],
    );
  }, []);

  const isFavorite = useCallback(
    (item: MediaItem) => favorites.some((favorite) => favorite.id === item.id),
    [favorites],
  );

  const surpriseMe = useCallback(() => {
    const pool = tab === "podcasts" ? podcastEpisodePool : displayedItems;
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    player.play(pick, pool);
  }, [tab, podcastEpisodePool, displayedItems, player]);

  const openShow = useCallback((show: PodcastShow) => {
    setExploreOpen(false);
    setDetailKey(show.key);
  }, []);

  const activeLoading =
    tab === "radio" ? stationsLoading : tab === "podcasts" ? episodesLoading && episodeItems.length === 0 : false;
  const activeError = tab === "radio" ? stationsError : tab === "podcasts" ? episodesError : null;
  const feedErrorVisible = Boolean(activeError) && feedItems.length === 0;
  const surpriseDisabled =
    activeLoading || (tab === "podcasts" ? podcastEpisodePool.length === 0 : displayedItems.length === 0);

  const retry = () => {
    if (tab === "radio") setRadioNonce((value) => value + 1);
    else if (tab === "podcasts") setPodcastNonce((value) => value + 1);
  };

  const clearFilters = () => {
    setQuery("");
    setCategory("all");
    setLevelBand("all");
  };

  const filtersActive = Boolean(query.trim()) || category !== "all" || levelBand !== "all";

  const sectionTitle =
    tab === "favorites"
      ? "Your saved favorites"
      : tab === "radio"
        ? `Live ${targetConfig.name} radio`
        : `${targetConfig.name} podcasts${category !== "all" ? ` · ${getMediaCategory(category).label}` : ""}`;

  const countLabel =
    tab === "favorites"
      ? favorites.length > 0
        ? `${displayedItems.length} saved`
        : null
      : activeLoading
        ? null
        : tab === "radio"
          ? stationItems.length > 0
            ? `${filteredFeed.length} of ${stationItems.length} stations`
            : null
          : podcastShows.length > 0
            ? `${filteredShows.length} of ${podcastShows.length} podcasts`
            : null;

  const searchPlaceholder =
    tab === "favorites"
      ? "Search saved stations and episodes"
      : tab === "radio"
        ? "Search stations by name, genre or category"
        : "Search podcasts by title, episode or category";

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main
        dir={targetConfig.direction === "rtl" ? "rtl" : "ltr"}
        className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-8"
      >
        {/* Glass hero + studio controls */}
        <section className="rounded-3xl border border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-5 text-white shadow-2xl backdrop-blur-lg sm:p-7 rise-in-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-3xl uppercase leading-tight tracking-tight sm:text-4xl">
                Live Radio &amp; Podcasts
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
                Live stations and on-demand shows for{" "}
                <span className="font-bold text-[var(--text-primary)]">
                  {targetConfig.flag} {targetConfig.name}
                </span>
                . Press play for instant listening — the mini-player keeps going as you move around the app.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                <Languages className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="sr-only">Studio language</span>
                <select
                  aria-label="Studio language"
                  value={mediaLanguage ?? ""}
                  onChange={(event) => {
                    if (event.target.value) setLanguageCode(event.target.value);
                  }}
                  className="min-h-[34px] max-w-[10rem] rounded-full border border-white/10 bg-white/5 backdrop-blur-lg px-2.5 py-1 text-xs font-bold normal-case tracking-normal text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none [&>option]:text-[var(--text-primary)]"
                >
                  {!mediaLanguage ? (
                    <option value="">
                      {targetConfig.flag} {targetConfig.name}
                    </option>
                  ) : null}
                  {SUPPORTED_LANGUAGES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {getLanguageFlag(item.code)} {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                aria-label="How this feed works"
                title="How this feed works"
                className="inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border border-white/10 bg-white/10 text-[var(--text-primary)] transition hover:bg-white/5"
              >
                <HelpCircle className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={surpriseMe}
                disabled={surpriseDisabled}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/10 bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--brand-primary-text)] shadow-lg transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Shuffle className="h-4 w-4" aria-hidden="true" />
                Surprise Me
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Media type">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] transition ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--brand-primary-text)]"
                      : "border-white/10 bg-white/5 text-[var(--text-secondary)] hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                  {item.id === "favorites" && favorites.length > 0 ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[0.6rem] ${
                        active ? "bg-white/5 backdrop-blur-lg text-[var(--text-primary)]" : "bg-white/5 text-[var(--text-primary)]"
                      }`}
                    >
                      {favorites.length}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Category + level filters (feed tabs only) */}
          {tab !== "favorites" ? (
            <div className="mt-4 flex flex-col gap-3">
              <CategoryChips value={category} onChange={setCategory} />
              <LevelChips value={levelBand} onChange={setLevelBand} />
            </div>
          ) : null}
        </section>

        {/* Results */}
        <section className="mt-5 rounded-3xl border border-white/10 bg-white/5 p-4 text-[var(--text-primary)] shadow-lg backdrop-blur-lg sm:p-5 rise-in-3">
          <SearchField value={query} onChange={setQuery} placeholder={searchPlaceholder} />

          <div className="mb-3 mt-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--text-secondary)]">{sectionTitle}</h2>
            <div className="flex flex-wrap items-center gap-2">
              {countLabel ? (
                <span className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-[var(--text-secondary)]">{countLabel}</span>
              ) : null}
              {tab !== "favorites" &&
              !activeLoading &&
              !feedErrorVisible &&
              (tab === "radio" ? stationItems.length > 0 : podcastShows.length > 0) ? (
                <button
                  type="button"
                  onClick={() => setExploreOpen(true)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-white/5"
                >
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  Explore all
                </button>
              ) : null}
            </div>
          </div>

          {tab === "favorites" ? (
            favorites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-6 text-center text-sm text-[var(--text-secondary)]">
                No favorites yet. Tap the <Heart className="inline h-3.5 w-3.5" aria-hidden="true" /> on any station
                or episode to keep it here.
              </div>
            ) : displayedItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-6 text-center text-sm text-[var(--text-secondary)]">
                <p>No saved favorites match “{query}”.</p>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="mt-3 inline-flex min-h-[38px] items-center rounded-full border border-white/10 bg-white/10 px-4 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-white/5"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {visibleItems.map((item) => (
                    <MediaCard
                      key={item.id}
                      item={item}
                      active={player.current?.id === item.id}
                      playing={player.playing}
                      loading={player.loading}
                      saved={isFavorite(item)}
                      onPlay={() => player.play(item, displayedItems)}
                      onToggleFavorite={() => toggleFavorite(item)}
                    />
                  ))}
                </div>
                {hasMore ? (
                  <div className="mt-4 flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/10 bg-white/10 px-5 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)] transition hover:bg-white/5"
                    >
                      Load more
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="text-[0.64rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                      Showing {visibleItems.length} of {displayedItems.length}
                    </span>
                  </div>
                ) : null}
              </>
            )
          ) : !mediaLanguage ? (
            <LanguageEmptyState
              title={`No media for ${targetConfig.name} yet`}
              description={`We only have stations and podcasts for ${SUPPORTED_LANGUAGES.map((item) => item.name).join(", ")}. Switch to another language, or help us add a station or show.`}
              currentCode={normalizedCode}
              onSwitch={setLanguageCode}
            />
          ) : activeLoading ? (
            <div
              className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-lg p-5 text-sm text-[var(--text-secondary)]"
              role="status"
            >
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              {tab === "radio" ? "Tuning in to live stations…" : "Finding playable podcast episodes…"}
            </div>
          ) : feedErrorVisible ? (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300/30 bg-rose-500/10 p-4 text-sm text-rose-100"
              role="alert"
            >
              <span>{activeError}</span>
              <button
                type="button"
                onClick={retry}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:bg-white/5"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Try again
              </button>
            </div>
          ) : (tab === "radio" ? stationItems.length === 0 : podcastShows.length === 0) ? (
            <LanguageEmptyState
              title={`No ${tab === "radio" ? "live radio stations" : "podcasts"} for ${targetConfig.name} yet`}
              description={`Nothing in the feed matched ${targetConfig.name}. Switch to another language, or contribute a station or show for this language.`}
              currentCode={normalizedCode}
              onSwitch={setLanguageCode}
            />
          ) : (tab === "radio" ? filteredFeed.length === 0 : filteredShows.length === 0) ? (
            <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-6 text-center text-sm text-[var(--text-secondary)]">
              <p>No {tab === "radio" ? "stations" : "podcasts"} match your search or filters.</p>
              {filtersActive ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 inline-flex min-h-[38px] items-center rounded-full border border-white/10 bg-white/10 px-4 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-white/5"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : tab === "podcasts" ? (
            <>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {visibleShows.map((show) => (
                  <ShowCard
                    key={show.key}
                    show={show}
                    active={show.episodes.some((episode) => episode.id === player.current?.id)}
                    playing={player.playing}
                    loading={player.loading}
                    onOpen={() => openShow(show)}
                  />
                ))}
              </div>
              {hasMore ? (
                <div className="mt-4 flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/10 bg-white/10 px-5 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)] transition hover:bg-white/5"
                  >
                    Load more
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="text-[0.64rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                    Showing {visibleShows.length} of {filteredShows.length}
                  </span>
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {visibleItems.map((item) => (
                  <MediaCard
                    key={item.id}
                    item={item}
                    active={player.current?.id === item.id}
                    playing={player.playing}
                    loading={player.loading}
                    saved={isFavorite(item)}
                    onPlay={() => player.play(item, displayedItems)}
                    onToggleFavorite={() => toggleFavorite(item)}
                  />
                ))}
              </div>
              {hasMore ? (
                <div className="mt-4 flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/10 bg-white/10 px-5 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)] transition hover:bg-white/5"
                  >
                    Load more
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="text-[0.64rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                    Showing {visibleItems.length} of {displayedItems.length}
                  </span>
                </div>
              ) : null}
            </>
          )}
        </section>
      </main>

      {/* Explore full catalog */}
      {exploreOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-stretch justify-center bg-black/70 p-2 backdrop-blur-sm sm:items-center sm:p-6"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setExploreOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="explore-catalog-title"
            className="flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5 text-[var(--text-primary)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
              <div className="min-w-0">
                <h2 id="explore-catalog-title" className="font-display text-xl uppercase tracking-tight sm:text-2xl">
                  Explore full catalog
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {tab === "radio" ? `All live ${targetConfig.name} stations` : `${targetConfig.name} podcasts`} ·{" "}
                  {tab === "radio"
                    ? `${filteredFeed.length} stations`
                    : `${filteredShows.length} podcasts · ${filteredShows.reduce((total, show) => total + show.episodes.length, 0)} episodes`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExploreOpen(false)}
                aria-label="Close explore"
                autoFocus
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-[var(--text-primary)] transition hover:bg-white/5"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
              <div className="flex flex-col gap-3">
                <SearchField value={query} onChange={setQuery} placeholder={searchPlaceholder} />
                <CategoryChips value={category} onChange={setCategory} />
                <LevelChips value={levelBand} onChange={setLevelBand} />
              </div>

              {(tab === "podcasts" ? exploreShows.length === 0 : exploreItems.length === 0) ? (
                <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-6 text-center text-sm text-[var(--text-secondary)]">
                  <p>No {tab === "radio" ? "stations" : "podcasts"} match these filters.</p>
                  {filtersActive ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="mt-3 inline-flex min-h-[38px] items-center rounded-full border border-white/10 bg-white/10 px-4 py-1.5 text-xs font-bold text-[var(--text-primary)] transition hover:bg-white/5"
                    >
                      Clear filters
                    </button>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {tab === "podcasts"
                      ? exploreShows.map((show) => (
                          <ShowCard
                            key={show.key}
                            show={show}
                            active={show.episodes.some((episode) => episode.id === player.current?.id)}
                            playing={player.playing}
                            loading={player.loading}
                            onOpen={() => openShow(show)}
                          />
                        ))
                      : exploreItems.map((item) => (
                          <MediaCard
                            key={item.id}
                            item={item}
                            active={player.current?.id === item.id}
                            playing={player.playing}
                            loading={player.loading}
                            saved={isFavorite(item)}
                            onPlay={() => player.play(item, displayedItems)}
                            onToggleFavorite={() => toggleFavorite(item)}
                          />
                        ))}
                  </div>
                  {exploreHasMore ? (
                    <div className="mt-4 flex flex-col items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExploreVisible((count) => count + EXPLORE_PAGE_SIZE)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/10 bg-white/10 px-5 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-primary)] transition hover:bg-white/5"
                      >
                        Load more
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="text-[0.64rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                        Showing {tab === "podcasts" ? exploreShows.length : exploreItems.length} of {exploreTotal}
                      </span>
                      <div ref={exploreSentinelRef} aria-hidden="true" className="h-2 w-full" />
                    </div>
                  ) : (
                    <p className="mt-4 text-center text-[0.64rem] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                      End of catalog · {exploreTotal} {tab === "podcasts" ? "podcasts" : "items"}
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Podcast detail: all episodes for one show */}
      {detailShow ? (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setDetailKey(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="podcast-detail-title"
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-white/5 text-[var(--text-primary)] shadow-2xl sm:max-h-[85vh] sm:rounded-3xl"
          >
            <div className="flex items-start gap-3 border-b border-white/10 p-4 sm:p-5">
              {detailShow.artwork ? (
                <img
                  src={detailShow.artwork}
                  alt=""
                  className="hidden h-16 w-16 shrink-0 rounded-2xl border border-white/10 object-cover sm:block"
                  onError={(event) => {
                    event.currentTarget.style.display = "none";
                  }}
                />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Podcast · {detailShow.episodes.length} {detailShow.episodes.length === 1 ? "episode" : "episodes"}
                </p>
                <h2
                  id="podcast-detail-title"
                  className="mt-1 break-words font-display text-lg uppercase leading-tight tracking-tight sm:text-2xl"
                >
                  {detailShow.title}
                </h2>
                <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                  {detailShow.genre || "Podcast"}
                  {detailShow.categoryIds.length
                    ? ` · ${detailShow.categoryIds.map((id) => getMediaCategory(id).label).join(" · ")}`
                    : ""}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (detailShow.episodes[0]) player.play(detailShow.episodes[0], detailShow.episodes);
                    }}
                    disabled={detailShow.episodes.length === 0}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--brand-primary-text)] transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Play All
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailKey(null)}
                aria-label="Close podcast"
                autoFocus
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-[var(--text-primary)] transition hover:bg-white/5"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
              {detailShow.episodes.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-white/10 bg-white/5 backdrop-blur-lg p-6 text-center text-sm text-[var(--text-secondary)]">
                  No playable episodes found for this podcast.
                </p>
              ) : (
                <ul className="space-y-2" aria-label={`Episodes of ${detailShow.title}`}>
                  {detailShow.episodes.map((episode) => {
                    const active = player.current?.id === episode.id;
                    const saved = isFavorite(episode);
                    const durationLabel = formatDuration(episode.durationSeconds) || "Duration not listed";
                    const dateLabel = formatEpisodeDate(episode.releaseDate) || "Date not listed";
                    return (
                      <li
                        key={episode.id}
                        className={`flex min-w-0 items-center gap-2 rounded-2xl border p-2.5 transition ${
                          active ? "border-[var(--accent)]/70 bg-white/5" : "border-white/10 bg-white/5 backdrop-blur-lg"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => player.play(episode, detailShow.episodes)}
                          aria-label={`Play episode ${episode.title}`}
                          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left"
                        >
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${
                              active
                                ? "bg-[var(--accent)] text-[var(--brand-primary-text)]"
                                : "bg-white/10 text-[var(--text-primary)]"
                            }`}
                            aria-hidden="true"
                          >
                            {active && player.loading ? (
                              <LoaderCircle className="h-4 w-4 animate-spin" />
                            ) : active && player.playing ? (
                              <span className="flex items-end gap-0.5">
                                <span className="h-2 w-0.5 animate-pulse bg-current" />
                                <span className="h-3.5 w-0.5 animate-pulse bg-current" />
                                <span className="h-2.5 w-0.5 animate-pulse bg-current" />
                              </span>
                            ) : (
                              <Play className="h-4 w-4" />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold leading-snug">{episode.title}</span>
                            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.64rem] font-bold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {durationLabel}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="h-3 w-3" aria-hidden="true" />
                                {dateLabel}
                              </span>
                              <span
                                className="rounded-full border border-[var(--accent)]/40 bg-[var(--brand-accent-soft)] px-1.5 py-0.5 text-[var(--brand-soft-text)]"
                                title={CEFR_LEVEL_LABELS[episode.level] ?? episode.level}
                              >
                                {episode.level}
                              </span>
                            </span>
                          </span>
                          <span className="shrink-0 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-[var(--text-primary)]">
                            {active && player.playing ? "Playing" : "Play"}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(episode)}
                          aria-label={saved ? `Remove ${episode.title} from favorites` : `Save ${episode.title} to favorites`}
                          aria-pressed={saved}
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition ${
                            saved
                              ? "border-rose-300/50 bg-rose-500/20 text-rose-300"
                              : "border-white/10 bg-white/5 text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${saved ? "fill-current" : ""}`} aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Info / settings modal */}
      {infoOpen ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setInfoOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="studio-info-title"
            className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/5 text-[var(--text-primary)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 p-4 sm:p-5">
              <div>
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                  Studio info &amp; settings
                </p>
                <h2 id="studio-info-title" className="mt-1 font-display text-xl uppercase tracking-tight">
                  How this feed works
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Close info"
                autoFocus
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-[var(--text-primary)] transition hover:bg-white/5"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-sm text-[var(--text-secondary)] sm:p-5">
              <ul className="space-y-2.5">
                <li>
                  <strong className="text-[var(--text-primary)]">Language filter.</strong> You only see radio and podcasts that
                  match your target language. Change it with the Language menu at the top of this page or in the
                  header.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">Live Radio.</strong> Working HTTPS streams from Radio Browser. ON
                  AIR means the stream is live right now. Listener counts come from station popularity.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">Podcasts.</strong> Shows from the iTunes catalog. We read each
                  show&apos;s RSS feed to play its latest episode. Episode descriptions and categories are
                  estimates.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">CEFR levels.</strong> A1–A2 is beginner, B1–B2 is intermediate, and
                  C1+ is advanced. Levels are estimates from titles, descriptions and categories. Use the Level chips
                  to filter by difficulty.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">Search and Explore.</strong> Search checks titles, descriptions,
                  categories, genres and levels. Explore opens the full catalog with endless scroll.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">Mini-player.</strong> Keep listening while you move around the app.
                  Use the queue button for up next, skip with Previous and Next, and drag the progress bar to seek in
                  episodes.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">Saved in this browser.</strong> Favorites and volume only live on
                  this device. No login is needed.
                </li>
              </ul>
              <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-lg p-3 text-xs text-[var(--text-secondary)]">
                <p>
                  <span className="font-bold text-[var(--text-primary)]">Target language:</span> {targetConfig.flag}{" "}
                  {targetConfig.name}
                </p>
                <p className="mt-1">
                  <span className="font-bold text-[var(--text-primary)]">Favorites saved:</span> {favorites.length}
                </p>
                <p className="mt-1">
                  <span className="font-bold text-[var(--text-primary)]">Playback volume:</span> {Math.round(player.volume * 100)}%
                </p>
              </div>
            </div>
            <div className="border-t border-white/10 p-3 sm:px-5">
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                className="min-h-[42px] w-full rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--brand-primary-text)] transition hover:brightness-95"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
