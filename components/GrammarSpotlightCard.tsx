"use client";

import type { LessonStage } from "@/lib/lesson";

interface GrammarSpotlightCardProps {
  grammar: LessonStage["grammar"];
  isRtl: boolean;
}

export function GrammarSpotlightCard({ grammar, isRtl }: GrammarSpotlightCardProps) {
  if (!grammar.length) return null;
  return (
    <section className="card p-5 sm:p-6 rise-in-3" dir={isRtl ? "rtl" : "ltr"}>
      <span className="inline-flex items-center rounded-full bg-[var(--accent)]/20 px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-[var(--accent-text)] mb-3">
        Grammar Focus
      </span>
      <div className="space-y-2.5 mt-1">
        {grammar.map((point, i) => (
          <p
            key={i}
            className="text-sm leading-relaxed text-[var(--text-secondary)] break-words [overflow-wrap:anywhere]"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: highlightStructures(point) }}
          />
        ))}
      </div>
    </section>
  );
}

/** Wrap target-language structures (quoted phrases, connectors) in yellow highlight. */
function highlightStructures(text: string): string {
  // Highlight anything wrapped in double quotes or guillemets
  return text
    .replace(/"([^"]+)"/g, '<span class="text-[var(--accent-primary)] font-semibold">$1</span>')
    .replace(/«([^»]+)»/g, '<span class="text-[var(--accent-primary)] font-semibold">$1</span>')
    .replace(/„([^"]+)"/g, '<span class="text-[var(--accent-primary)] font-semibold">$1</span>');
}
