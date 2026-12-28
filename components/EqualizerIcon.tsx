"use client";

interface EqualizerIconProps {
  isPlaying: boolean;
  className?: string;
}

export function EqualizerIcon({ isPlaying, className = "" }: EqualizerIconProps) {
  return (
    <span
      className={`inline-flex h-4 w-4 items-end justify-between gap-[2px] ${className}`}
      aria-hidden="true"
    >
      <span
        className="w-[3px] rounded-sm bg-current"
        style={{
          height: isPlaying ? "100%" : "25%",
          animation: isPlaying ? "eqBar 0.9s ease-in-out infinite" : "none",
          animationDelay: "0s",
        }}
      />
      <span
        className="w-[3px] rounded-sm bg-current"
        style={{
          height: isPlaying ? "100%" : "25%",
          animation: isPlaying ? "eqBar 0.9s ease-in-out infinite" : "none",
          animationDelay: "0.18s",
        }}
      />
      <span
        className="w-[3px] rounded-sm bg-current"
        style={{
          height: isPlaying ? "100%" : "25%",
          animation: isPlaying ? "eqBar 0.9s ease-in-out infinite" : "none",
          animationDelay: "0.36s",
        }}
      />
    </span>
  );
}
