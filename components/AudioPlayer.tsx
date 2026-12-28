"use client";

import { LoaderCircle, Play, Pause } from "lucide-react";

interface AudioPlayerProps {
  audioUrl: string | null;
  audioLoading: boolean;
  playing: boolean;
  currentTime: number;
  duration: number;
  speed: number;
  examMode: boolean;
  playCount: number;
  onTogglePlay: () => void;
  onSeek: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSpeedChange: (speed: number) => void;
  onExamModeChange: (examMode: boolean) => void;
  formatTime: (s: number) => string;
}

export function AudioPlayer({
  audioUrl,
  audioLoading,
  playing,
  currentTime,
  duration,
  speed,
  examMode,
  playCount,
  onTogglePlay,
  onSeek,
  onSpeedChange,
  onExamModeChange,
  formatTime,
}: AudioPlayerProps) {
  return (
    <div className="rounded-xl border-[1.5px] border-white/10 bg-white/5 backdrop-blur-lg p-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="btn min-h-[44px] btn-primary btn-sm"
          onClick={onTogglePlay}
          disabled={audioLoading || (examMode && playCount >= 2 && !!audioUrl && !playing)}
        >
          {audioLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {audioLoading ? "Loading…" : playing ? "Pause" : "Play audio"}
        </button>

        {/* Progress bar */}
        <div className="flex-1">
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={currentTime}
            onChange={onSeek}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-white-soft">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Speed pills */}
        <div className="flex gap-1">
          <button
            type="button"
            className={`rounded-full border-[1.5px] border-white/10 px-2 py-1 text-xs font-semibold min-h-[32px] ${speed === 0.8 ? "bg-white/5 backdrop-blur-lg text-white" : "bg-white/5"}`}
            onClick={() => onSpeedChange(0.8)}
          >
            0.8x
          </button>
          <button
            type="button"
            className={`rounded-full border-[1.5px] border-white/10 px-2 py-1 text-xs font-semibold min-h-[32px] ${speed === 1.0 ? "bg-white/5 backdrop-blur-lg text-white" : "bg-white/5"}`}
            onClick={() => onSpeedChange(1.0)}
          >
            1.0x
          </button>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className={`rounded-full border-[1.5px] border-white/10 px-3 py-1 text-xs font-semibold min-h-[32px] ${examMode ? "bg-white/5 backdrop-blur-lg text-white" : "bg-white/5"}`}
          onClick={() => onExamModeChange(true)}
        >
          Exam Mode (Max 2 Plays)
        </button>
        <button
          type="button"
          className={`rounded-full border-[1.5px] border-white/10 px-3 py-1 text-xs font-semibold min-h-[32px] ${!examMode ? "bg-white/5 backdrop-blur-lg text-white" : "bg-white/5"}`}
          onClick={() => onExamModeChange(false)}
        >
          Practice Mode (Unlimited)
        </button>
      </div>
      {examMode ? (
        <p className="mt-1 text-xs text-white-soft">Plays used: {playCount}/2</p>
      ) : null}
    </div>
  );
}