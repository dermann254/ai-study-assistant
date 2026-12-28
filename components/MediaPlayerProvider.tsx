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
import {
  ListMusic,
  LoaderCircle,
  Pause,
  Play,
  Podcast,
  Radio,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { MediaItem } from "@/lib/media";
import { EqualizerIcon } from "@/components/EqualizerIcon";
import {
  advanceQueueIndex,
  hasNextInQueue,
  hasPreviousInQueue,
  resolvePlayQueue,
  rewindQueueIndex,
  upcomingInQueue,
} from "@/lib/player-queue";

interface MediaPlayerContextValue {
  current: MediaItem | null;
  playing: boolean;
  loading: boolean;
  error: string | null;
  volume: number;
  currentTime: number;
  duration: number;
  queue: MediaItem[];
  queueIndex: number;
  hasNext: boolean;
  hasPrevious: boolean;
  play: (item: MediaItem, queue?: MediaItem[]) => void;
  playAt: (index: number) => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  toggle: () => void;
  stop: () => void;
  setVolume: (volume: number) => void;
}

const MediaPlayerContext = createContext<MediaPlayerContextValue | undefined>(undefined);
const VOLUME_KEY = "sayitagain:media-volume";

export function useMediaPlayer(): MediaPlayerContextValue {
  const ctx = useContext(MediaPlayerContext);
  if (!ctx) throw new Error("useMediaPlayer must be used within MediaPlayerProvider");
  return ctx;
}

function readStoredVolume(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw === null) return null;
    const value = Number(raw);
    if (Number.isFinite(value) && value >= 0 && value <= 1) return value;
  } catch {
    // ignore
  }
  return null;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

/**
 * Owns the single <audio> element for the whole app. Because it is mounted in
 * the root layout, playback continues while the user navigates between pages.
 */
export function MediaPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentRef = useRef<MediaItem | null>(null);
  const queueRef = useRef<MediaItem[]>([]);
  const queueIndexRef = useRef<number>(-1);
  const playTokenRef = useRef(0);
  const playAtRef = useRef<(index: number) => void>(() => {});

  const [current, setCurrent] = useState<MediaItem | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [volume, setVolumeState] = useState(0.8);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [queue, setQueue] = useState<MediaItem[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [queueOpen, setQueueOpen] = useState(false);

  // Wire audio element events once.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onWaiting = () => setLoading(true);
    const onPlaying = () => {
      setLoading(false);
      setPlaying(true);
      setError(null);
    };
    const onCanPlay = () => setLoading(false);
    const onTimeUpdate = () => {
      if (Number.isFinite(audio.currentTime)) setCurrentTime(audio.currentTime);
    };
    const onDurationChange = () => {
      setDuration(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0);
    };
    const onEnded = () => {
      const nextIndex = advanceQueueIndex(queueRef.current.length, queueIndexRef.current);
      if (nextIndex !== null) {
        playAtRef.current(nextIndex);
      } else {
        setPlaying(false);
        setLoading(false);
      }
    };
    const onError = () => {
      setLoading(false);
      setPlaying(false);
      if (currentRef.current) {
        setError(
          currentRef.current.isLive
            ? "This stream could not be played. Try another station."
            : "This episode could not be played. Try another show.",
        );
      }
    };

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("loadedmetadata", onDurationChange);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    // Apply the stored/default volume before the first play.
    audio.volume = readStoredVolume() ?? 0.8;
    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("loadedmetadata", onDurationChange);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  }, []);

  // Restore the saved volume after mount, or apply the default if none is saved.
  useEffect(() => {
    const initial = readStoredVolume() ?? 0.8;
    setVolumeState(initial);
    if (audioRef.current) audioRef.current.volume = initial;
  }, []);

  // Add bottom padding while the docked player is visible.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.classList.toggle("has-mini-player", Boolean(current));
    return () => {
      document.body.classList.remove("has-mini-player");
    };
  }, [current]);

  const startPlayback = useCallback((audio: HTMLAudioElement, token: number) => {
    try {
      const result = audio.play();
      if (result && typeof result.catch === "function") {
        void result.catch((err: unknown) => {
          if (token !== playTokenRef.current) return;
          if (err instanceof DOMException && err.name === "AbortError") return;
          setLoading(false);
          setPlaying(false);
          setError("Playback was blocked or the stream is offline. Try again.");
        });
      }
    } catch {
      setLoading(false);
      setPlaying(false);
      setError("Playback was blocked or the stream is offline. Try again.");
    }
  }, []);

  const startItem = useCallback(
    (item: MediaItem) => {
      const audio = audioRef.current;
      if (!audio) return;
      const token = ++playTokenRef.current;
      currentRef.current = item;
      setCurrent(item);
      setError(null);
      setLoading(true);
      setPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      audio.pause();
      audio.src = item.url;
      audio.load();
      startPlayback(audio, token);
    },
    [startPlayback],
  );

  const play = useCallback(
    (item: MediaItem, nextQueue?: MediaItem[]) => {
      const audio = audioRef.current;
      if (!audio) return;

      const wasInQueue = queueRef.current.some((entry) => entry.id === item.id);
      const resolved = resolvePlayQueue(item, nextQueue, queueRef.current);
      if (nextQueue || !wasInQueue) {
        queueRef.current = resolved.queue;
        setQueue(resolved.queue);
      }
      queueIndexRef.current = resolved.queueIndex;
      setQueueIndex(resolved.queueIndex);

      // Clicking the active item toggles playback.
      if (currentRef.current?.id === item.id) {
        if (audio.paused) {
          const token = ++playTokenRef.current;
          setError(null);
          setLoading(true);
          startPlayback(audio, token);
        } else {
          audio.pause();
        }
        return;
      }

      startItem(item);
    },
    [startItem, startPlayback],
  );

  const playAt = useCallback(
    (index: number) => {
      const item = queueRef.current[index];
      if (!item) return;
      queueIndexRef.current = index;
      setQueueIndex(index);
      if (currentRef.current?.id === item.id) {
        const audio = audioRef.current;
        if (audio && audio.paused) {
          const token = ++playTokenRef.current;
          setError(null);
          setLoading(true);
          startPlayback(audio, token);
        }
        return;
      }
      startItem(item);
    },
    [startItem, startPlayback],
  );

  useEffect(() => {
    playAtRef.current = playAt;
  }, [playAt]);

  const next = useCallback(() => {
    const nextIndex = advanceQueueIndex(queueRef.current.length, queueIndexRef.current);
    if (nextIndex === null) return;
    queueIndexRef.current = nextIndex;
    setQueueIndex(nextIndex);
    const item = queueRef.current[nextIndex];
    if (item) startItem(item);
  }, [startItem]);

  const previous = useCallback(() => {
    const prevIndex = rewindQueueIndex(queueIndexRef.current);
    if (prevIndex === null) return;
    queueIndexRef.current = prevIndex;
    setQueueIndex(prevIndex);
    const item = queueRef.current[prevIndex];
    if (item) startItem(item);
  }, [startItem]);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentRef.current) return;
    if (audio.paused) {
      const token = ++playTokenRef.current;
      setError(null);
      setLoading(true);
      startPlayback(audio, token);
    } else {
      audio.pause();
    }
  }, [startPlayback]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio || !currentRef.current || currentRef.current.isLive) return;
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const target = Math.min(audio.duration, Math.max(0, seconds));
      audio.currentTime = target;
      setCurrentTime(target);
    },
    [],
  );

  const stop = useCallback(() => {
    const audio = audioRef.current;
    playTokenRef.current += 1;
    currentRef.current = null;
    queueRef.current = [];
    queueIndexRef.current = -1;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setCurrent(null);
    setPlaying(false);
    setLoading(false);
    setError(null);
    setCurrentTime(0);
    setDuration(0);
    setQueue([]);
    setQueueIndex(-1);
    setQueueOpen(false);
  }, []);

  const setVolume = useCallback((value: number) => {
    const nextVolume = Math.min(1, Math.max(0, value));
    setVolumeState(nextVolume);
    if (audioRef.current) audioRef.current.volume = nextVolume;
    try {
      localStorage.setItem(VOLUME_KEY, String(nextVolume));
    } catch {
      // ignore
    }
  }, []);

  const hasNext = hasNextInQueue(queue.length, queueIndex);
  const hasPrevious = hasPreviousInQueue(queueIndex);

  const value = useMemo<MediaPlayerContextValue>(
    () => ({
      current,
      playing,
      loading,
      error,
      volume,
      currentTime,
      duration,
      queue,
      queueIndex,
      hasNext,
      hasPrevious,
      play,
      playAt,
      next,
      previous,
      seek,
      toggle,
      stop,
      setVolume,
    }),
    [
      current,
      playing,
      loading,
      error,
      volume,
      currentTime,
      duration,
      queue,
      queueIndex,
      hasNext,
      hasPrevious,
      play,
      playAt,
      next,
      previous,
      seek,
      toggle,
      stop,
      setVolume,
    ],
  );

  const muted = volume === 0;
  const upcomingCount = upcomingInQueue(queue.length, queueIndex);
  const showSeek = Boolean(current) && !current?.isLive && duration > 0 && Number.isFinite(duration);

  return (
    <MediaPlayerContext.Provider value={value}>
      {children}
      <audio ref={audioRef} preload="none" className="hidden" />
      {current ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-3 print:hidden">
          <div className="mx-auto flex max-w-4xl flex-col gap-2">
            {queueOpen ? (
              <div className="pointer-events-auto ml-auto w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-black/85 text-white shadow-2xl backdrop-blur-xl">
                <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2">
                  <p className="text-[0.64rem] font-bold uppercase tracking-[0.14em] text-white/70">
                    Queue · {upcomingCount} up next
                  </p>
                  <button
                    type="button"
                    onClick={() => setQueueOpen(false)}
                    aria-label="Close queue"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <ul className="max-h-64 overflow-y-auto p-1.5" aria-label="Playback queue">
                  {queue.map((item, index) => {
                    const isCurrent = index === queueIndex;
                    return (
                      <li key={`${item.id}-${index}`}>
                        <button
                          type="button"
                          onClick={() => playAt(index)}
                          aria-current={isCurrent ? "true" : undefined}
                          className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                            isCurrent ? "bg-white/15" : "hover:bg-white/10"
                          }`}
                        >
                          <span className="w-5 shrink-0 text-center text-[0.6rem] font-bold text-white/45">
                            {index + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold">{item.title}</span>
                            <span className="block truncate text-[0.66rem] text-white/55">{item.subtitle}</span>
                          </span>
                          {isCurrent ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--brand-primary)] px-1.5 py-0.5 text-[0.54rem] font-bold uppercase tracking-[0.08em] text-[var(--brand-primary-text)]">
                              Now
                            </span>
                          ) : index === queueIndex + 1 ? (
                            <span className="shrink-0 text-[0.54rem] font-bold uppercase tracking-[0.08em] text-white/45">
                              Next
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <div className="pointer-events-auto rounded-2xl border border-white/15 bg-black/75 px-2.5 py-2.5 text-white shadow-2xl backdrop-blur-xl sm:px-4">
              <div className="flex items-center gap-1.5 sm:gap-3">
                {current.artwork ? (
                  <img
                    src={current.artwork}
                    alt=""
                    className="hidden h-11 w-11 shrink-0 rounded-xl object-cover sm:block"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 sm:grid">
                    {current.isLive ? (
                      <Radio className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Podcast className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                )}

                <button
                  type="button"
                  onClick={previous}
                  disabled={!hasPrevious}
                  aria-label="Previous"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <SkipBack className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={toggle}
                  aria-label={playing ? "Pause" : "Play"}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-zinc-950 transition-transform hover:scale-105 active:scale-95"
                >
                  {loading ? (
                    <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : playing ? (
                    <Pause className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Play className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={next}
                  disabled={!hasNext}
                  aria-label="Next"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <SkipForward className="h-4 w-4" aria-hidden="true" />
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {current.isLive ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-500/90 px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.1em]">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" />
                        Live
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-white/15 px-1.5 py-0.5 text-[0.58rem] font-bold uppercase tracking-[0.1em]">
                        Podcast
                      </span>
                    )}
                    <p className="truncate text-sm font-bold">{current.title}</p>
                    {playing ? <EqualizerIcon isPlaying={playing} className="shrink-0 text-[var(--accent-text)]" /> : null}
                  </div>
                  <p className={`truncate text-xs ${error ? "text-rose-300" : "text-white/60"}`}>
                    {error ?? current.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setQueueOpen((open) => !open)}
                  aria-label={queueOpen ? "Hide queue" : "Show queue"}
                  aria-expanded={queueOpen}
                  className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                    queueOpen ? "bg-white/15 text-white" : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <ListMusic className="h-4 w-4" aria-hidden="true" />
                  {upcomingCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--brand-primary)] px-1 text-[0.55rem] font-bold text-[var(--brand-primary-text)]">
                      {upcomingCount}
                    </span>
                  ) : null}
                </button>

                <div className="hidden items-center gap-1.5 sm:flex">
                  <button
                    type="button"
                    onClick={() => setVolume(muted ? 0.8 : 0)}
                    aria-label={muted ? "Unmute" : "Mute"}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={volume}
                    onChange={(event) => setVolume(Number(event.target.value))}
                    aria-label="Volume"
                    className="w-20 accent-white lg:w-24"
                  />
                </div>

                <button
                  type="button"
                  onClick={stop}
                  aria-label="Stop playback"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {showSeek ? (
                <div className="mt-1.5 flex items-center gap-2 px-0.5 sm:pl-14">
                  <span className="w-9 shrink-0 text-right text-[0.6rem] font-bold tabular-nums text-white/55">
                    {formatClock(currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    step={1}
                    value={Math.min(currentTime, duration)}
                    onChange={(event) => seek(Number(event.target.value))}
                    aria-label="Seek"
                    className="h-4 min-w-0 flex-1 cursor-pointer accent-white"
                  />
                  <span className="w-9 shrink-0 text-[0.6rem] font-bold tabular-nums text-white/55">
                    {formatClock(duration)}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </MediaPlayerContext.Provider>
  );
}
