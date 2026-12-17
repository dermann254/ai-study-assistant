"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { ExamMockClient } from "@/components/ExamMockClient";
import { useLanguageContext } from "@/lib/language-context";

type Level = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

const LEVELS: Level[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

// Map exam body names to mock-exam board slugs supported by /api/exam/mock
const BOARD_SLUGS: Record<string, string> = {
  "Goethe-Institut": "goethe",
  "ÖSD": "osd",
  "TELC": "telc",
  "DELF / DALF": "delf",
  "DELE": "dele",
  "CILS": "cils",
};

export function ExamClient() {
  const { resolveLanguage, examBodies: ctxExamBodies } = useLanguageContext();
  const [active, setActive] = useState<string | null>(null);
  const [level, setLevel] = useState<Level>("B1");
  const [mockBoard, setMockBoard] = useState<string | null>(null);
  const langName = resolveLanguage().name;

  const examBodies = ctxExamBodies || [];

  if (mockBoard) {
    return (
      <ExamMockClient
        board={mockBoard}
        level={level}
        language={resolveLanguage()}
        onBack={() => setMockBoard(null)}
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
      <aside className="lg:col-span-4">
        <div className="card border-t-[10px] p-4 sm:p-5">
          <p className="eyebrow">Exam prep · {langName}</p>
          <h2 className="mt-3 font-display text-xl uppercase leading-none tracking-tight sm:text-2xl">Choose your exam</h2>
          <div className="mt-3">
            <label className="text-xs font-semibold text-ink-soft">Level</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as Level)}
              className="mt-1 w-full rounded-full border-[1.5px] border-ink bg-surface px-3 py-1.5 text-sm min-h-[44px]"
            >
              {LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {examBodies.map((body) => (
              <button
                key={body.name}
                type="button"
                onClick={() => setActive(body.name)}
                aria-pressed={active === body.name}
                className={`rounded-2xl border-[1.5px] border-ink p-3 text-left transition-colors ${
                  active === body.name ? "bg-sun shadow-hard-sm" : "bg-surface hover:bg-canvas"
                }`}
              >
                <span className="block text-sm font-bold">{body.name}</span>
                <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{body.description}</span>
              </button>
            ))}
            {examBodies.length === 0 ? (
              <p className="text-xs text-ink-soft">No exam bodies listed for this language.</p>
            ) : null}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-ink-soft">
            All exams follow CEFR levels A1 to C2. Pick the one your visa, job or school asks for.
          </p>
        </div>
      </aside>

      <section className="lg:col-span-8">
        {examBodies.map((body) => {
          if (active !== body.name) return null;
          const boardSlug = BOARD_SLUGS[body.name] ?? "cefr";
          return (
            <div key={body.name} className="card border-t-[10px] p-5 sm:p-7">
              <h2 className="font-display text-2xl uppercase leading-[0.95] tracking-tight sm:text-3xl">{body.name}</h2>
              <p className="mt-2 text-sm text-ink-soft">{body.description}</p>
              <dl className="mt-5 space-y-2.5 text-sm leading-relaxed">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                  <dt className="mini-label w-32 shrink-0 pt-1">Levels</dt>
                  <dd className="text-ink">A1, A2, B1, B2, C1, C2</dd>
                </div>
                <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                  <dt className="mini-label w-32 shrink-0 pt-1">Structure</dt>
                  <dd className="text-ink">Reading, Listening, Writing, Speaking (CEFR-based)</dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                <a
                  href={body.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn min-h-[44px] btn-secondary btn-sm"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Open {body.name}
                </a>
                <button
                    type="button"
                    className="btn min-h-[44px] btn-primary btn-sm"
                    onClick={() => setMockBoard(boardSlug)}
                  >
                    <Play className="h-4 w-4" />
                    Start Mock Exam ({level})
                  </button>
                  </div>
            </div>
          );
        })}
        {active === null ? (
          <div className="card border-t-[10px] p-5 sm:p-7">
            <h2 className="font-display text-2xl uppercase leading-[0.95] tracking-tight sm:text-3xl">Select an exam</h2>
            <p className="mt-2 text-sm text-ink-soft">
              Pick an exam body from the list on the left to see details and start a mock exam.
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}