"use client";

import { useState } from "react";
import type { SourceSummary } from "@/lib/types";

type CoverSource = Pick<SourceSummary, "id" | "title" | "cover" | "section" | "level" | "sublevel" | "pageCount">;

function toneFor(section?: string): string {
  switch (section) {
    case "A1":
      return "bg-[var(--accent)] text-[var(--brand-primary-text)]";
    case "A2":
      return " text-white";
    case "B1":
      return "bg-[var(--brand-secondary)] text-[var(--brand-secondary-text)]";
    case "B2":
      return "bg-[var(--accent)] text-[var(--brand-primary-text)]";
    case "C1-C2":
      return "bg-white/5 backdrop-blur-lg text-[var(--accent-text)]";
    default:
      return "bg-white/5 text-white";
  }
}

export function BookCover({
  source,
  className = "",
  compact = false,
}: {
  source: CoverSource;
  className?: string;
  compact?: boolean;
}) {
  const [mode, setMode] = useState<"loading" | "loaded" | "error">("loading");
  const src = source.cover || `/study-covers/${source.id}.png`;
  const levelLabel = source.sublevel || source.level || "Study";

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-[0.25rem] border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 shadow-hard-sm ${className}`}
    >
      {mode !== "loaded" ? (
        <div className={`absolute inset-0 flex flex-col justify-between gap-1 p-1.5 ${toneFor(source.section)}`}>
          <span className="self-start rounded-[0.15rem] border border-white/10 bg-white/5 px-1 py-0.5 text-[0.5rem] font-bold uppercase tracking-wider text-white">
            {levelLabel}
          </span>
          <span
            className={`font-display uppercase leading-[1.05] ${
              compact ? "line-clamp-3 text-[0.52rem]" : "line-clamp-4 text-[0.62rem]"
            }`}
          >
            {source.title}
          </span>
          <span className="flex items-center justify-between gap-1 text-[0.48rem] font-bold uppercase tracking-wider opacity-85">
            <span>PDF</span>
            <span>{source.pageCount} pp</span>
          </span>
        </div>
      ) : null}
      {mode !== "error" ? (
        <img
          src={src}
          alt={`Cover of ${source.title}`}
          loading="lazy"
          onLoad={() => setMode("loaded")}
          onError={() => setMode("error")}
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            mode === "loaded" ? "opacity-100" : "opacity-0"
          }`}
        />
      ) : null}
    </div>
  );
}
