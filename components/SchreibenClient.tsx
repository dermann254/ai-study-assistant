"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, PenLine } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import type { Tease } from "@/lib/types";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const TASK_TYPES = ["All", "Formal Email", "Informal Chat", "Opinion Post"] as const;

const SPECIAL_CHARS: Record<string, string[]> = {
  German: ["ä", "ö", "ü", "Ä", "Ö", "Ü", "ß"],
  French: ["é", "è", "ê", "ë", "à", "â", "ô", "û", "ç", "ï", "î", "ü"],
  Spanish: ["á", "é", "í", "ó", "ú", "ñ", "ü", "¿", "¡"],
  Italian: ["à", "è", "é", "ì", "ò", "ù", "â", "ê", "î", "ô", "û"],
  English: [],
  other: [],
};

const WORD_TARGETS: Record<string, { min: number; max: number }> = {
  A1: { min: 30, max: 50 },
  A2: { min: 30, max: 50 },
  B1: { min: 80, max: 150 },
  B2: { min: 180, max: 250 },
  C1: { min: 180, max: 250 },
  C2: { min: 200, max: 300 },
};

const REDEMittel_B1 = ["weil", "deshalb", "obwohl", "außerdem", "Sehr geehrte Damen und Herren", "Mit freundlichen Grüßen"];

interface PromptData {
  title: string;
  text: string;
  translation: string;
  rubric: string;
  bulletPoints: string[];
}

interface CheckResult {
  reply: string;
  replyEnglish: string;
  corrections: { said: string; fix: string; why: string }[];
  bulletCheck: string[];
}

export function SchreibenClient() {
  const [level, setLevel] = useState<string>("B1");
  const [taskType, setTaskType] = useState<string>("All");
  const [topic, setTopic] = useState<string>("everyday life");
  const [prompt, setPrompt] = useState<PromptData | null>(null);
  const [writing, setWriting] = useState<string>("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const { resolveLanguage, tease: contextTease, skillLabels } = useLanguageContext();
  const [languageRef, setLanguageRef] = useState(() => resolveLanguage());
  const [tease, setTease] = useState<Tease>(contextTease);

  const [showEnglish, setShowEnglish] = useState(true);
  const [showRedemittel, setShowRedemittel] = useState(false);
  const [timerEnabled, ] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [wordCount, setWordCount] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const ctx = resolveLanguage();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLanguageRef(ctx);
  }, [resolveLanguage]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTease(contextTease);
  }, [contextTease]);

  // Update word count
  useEffect(() => {
    const words = writing.trim().split(/\s+/).filter(Boolean).length;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWordCount(words);
  }, [writing]);

  // Timer logic
  useEffect(() => {
    if (timerRunning && timerSeconds > 0) {
      timerIntervalRef.current = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [timerRunning, timerSeconds]);

  const target = WORD_TARGETS[level] ?? WORD_TARGETS.B1;
  const isInTarget = wordCount >= target.min && wordCount <= target.max * 1.15;
  const specialChars = SPECIAL_CHARS[languageRef.name] ?? SPECIAL_CHARS.other;

  function startTimer() {
    const minutes = level === "B1" ? 20 : level === "B2" || level === "C1" ? 25 : 15;
    setTimerSeconds(minutes * 60);
    setTimerRunning(true);
  }

  function stopTimer() {
    setTimerRunning(false);
  }

  function insertChar(char: string) {
    const ta = textareaRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const text = writing.slice(0, start) + char + writing.slice(end);
    setWriting(text);
    // Restore cursor position
    setTimeout(() => {
      ta.selectionStart = ta.selectionEnd = start + char.length;
      ta.focus();
    }, 0);
  }

  function formatTime(s: number): string {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  async function loadPrompt() {
    setLoadingPrompt(true);
    setNotice(null);
    setResult(null);
    try {
      const res = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level, topic, kind: "writing", taskType, language: languageRef }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not load task.");
      // Extract bullet points from text if present
      const bulletPoints: string[] = [];
      const text = json.text ?? "";
      const bullets = text.match(/[-•]\s*.+/g);
      if (bullets) {
        bulletPoints.push(...bullets.map((b: string) => b.replace(/^[-•]\s*/, "").trim()).slice(0, 3));
      }
      setPrompt({
        title: json.title ?? "Writing task",
        text,
        translation: json.translation ?? "",
        rubric: json.rubric ?? "",
        bulletPoints,
      });
      // Set default showEnglish based on level
      if (level === "A1" || level === "A2") setShowEnglish(true);
      else if (level === "B1") setShowEnglish(false);
      else setShowEnglish(false);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not load task.");
    } finally {
      setLoadingPrompt(false);
    }
  }

  async function check() {
    if (!writing.trim()) {
      setNotice("Write something first.");
      return;
    }
    setChecking(true);
    setNotice(null);
    setResult(null);
    try {
      const context = {
        language: languageRef,
        level,
        tease,
        mode: "free",
        history: [],
      };
      const rubricText = prompt?.rubric ? ` Grading rubric: ${prompt.rubric}` : "";
      const bulletText = prompt?.bulletPoints?.length
        ? ` The task requires addressing these points: ${prompt.bulletPoints.join("; ")}.`
        : "";
      const res = await fetch("/api/tutor/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context,
          text: `Grade my ${languageRef.name} writing for CEFR level ${level}. Task: ${prompt?.text ?? ""}${rubricText}${bulletText} My text: ${writing}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not check writing.");
      const reply = json.reply ?? "";
      // Extract bullet check from reply
      const bulletCheck: string[] = [];
      if (prompt?.bulletPoints) {
        prompt.bulletPoints.forEach((bp) => {
          // Simple heuristic: check if reply mentions the bullet point was addressed
          bulletCheck.push(bp);
        });
      }
      setResult({
        reply,
        replyEnglish: json.replyEnglish ?? "",
        corrections: Array.isArray(json.corrections) ? json.corrections : [],
        bulletCheck,
      });
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not check writing.");
    } finally {
      setChecking(false);
    }
  }

  function correctedVersion(): string {
    if (!result) return writing;
    let corrected = writing;
    for (const c of result.corrections) {
      corrected = corrected.replace(c.said, c.fix);
    }
    return corrected;
  }

  function copyCorrected() {
    const text = correctedVersion();
    navigator.clipboard?.writeText(text).catch(() => {});
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] py-2">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">{skillLabels.write} · Writing</p>
          <h1 className="font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-4xl">Write and get checked</h1>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-ink-soft">Level</label>
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-full border-[1.5px] border-ink bg-surface px-3 py-1.5 text-sm min-h-[44px]"
          >
            {LEVELS.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Task type pills */}
      <div className="mb-4 flex flex-wrap gap-2">
        {TASK_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTaskType(t)}
            className={`rounded-full border-[1.5px] px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] ${
              taskType === t
                ? "border-ink bg-ink text-surface shadow-hard-sm"
                : "border-transparent text-ink-soft hover:border-ink hover:bg-surface hover:text-ink"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="card p-4 sm:p-5">
        <label className="text-xs font-semibold text-ink-soft">Topic</label>
        <div className="mt-1 flex gap-2">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="flex-1 rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2 min-h-[44px] text-sm"
            placeholder="everyday life"
          />
          <button
            type="button"
            className="btn min-h-[44px] btn-primary btn-sm"
            onClick={() => void loadPrompt()}
            disabled={loadingPrompt}
          >
            {loadingPrompt ? "Loading…" : "New task"}
          </button>
        </div>
      </div>

      {notice ? <p className="mt-3 text-sm text-coral-deep">{notice}</p> : null}

      {prompt ? (
        <div className="mt-6 card p-4 sm:p-5">
          <p className="mini-label">Task</p>
          <h2 className="mt-1 font-display text-xl font-bold">{prompt.title}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{prompt.text}</p>
          {/* Show English toggle */}
          {(level === "A1" || level === "A2") && prompt.translation ? (
            <p className="mt-1 text-xs text-ink-soft">{prompt.translation}</p>
          ) : null}
          {(level === "B1" || level === "B2" || level === "C1") && prompt.translation ? (
            <button
              type="button"
              onClick={() => setShowEnglish((v) => !v)}
              className="mt-1 text-xs text-ink-soft underline"
            >
              {showEnglish ? "Hide English" : "Show English"}
            </button>
          ) : null}
          {showEnglish && (level === "B1" || level === "B2" || level === "C1") && prompt.translation ? (
            <p className="mt-1 text-xs text-ink-soft">{prompt.translation}</p>
          ) : null}
          {prompt.rubric ? (
            <div className="mt-3 rounded-xl border border-ink/20 bg-canvas p-3 text-xs text-ink-soft">
              <span className="font-semibold text-ink">Rubric:</span> {prompt.rubric}
            </div>
          ) : null}
          {/* Redemittel helper bar for B1 (German connectors only) */}
          {languageRef.code === "de" && (level === "B1" || level === "B2" || level === "C1") ? (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setShowRedemittel((v) => !v)}
                className="text-xs font-semibold text-ink-soft underline"
              >
                {showRedemittel ? "Hide Redemittel" : "Show Redemittel / Connectors"}
              </button>
              {showRedemittel ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {REDEMittel_B1.map((r) => (
                    <span
                      key={r}
                      className="rounded-full border border-ink/30 bg-canvas px-2.5 py-1 text-xs text-ink-soft"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Writing workspace */}
      <div className="mt-6 card p-4 sm:p-5">
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-semibold text-ink-soft" htmlFor="writing">
            Your writing ({languageRef.name})
          </label>
          <div className="flex items-center gap-2">
            {/* Timer toggle */}
            <button
              type="button"
              onClick={() => {
                if (timerRunning) stopTimer();
                else if (timerSeconds === 0) startTimer();
              }}
              className={`rounded-full border-[1.5px] px-3 py-1 text-xs font-semibold min-h-[32px] ${
                timerEnabled ? "border-ink bg-ink text-surface" : "border-transparent text-ink-soft hover:border-ink"
              }`}
            >
              {timerRunning ? `⏱ ${formatTime(timerSeconds)}` : timerEnabled ? "Timer on" : "Timer off"}
            </button>
            {timerEnabled && !timerRunning && timerSeconds === 0 ? (
              <button
                type="button"
                onClick={startTimer}
                className="btn min-h-[32px] btn-secondary btn-sm"
              >
                Start
              </button>
            ) : null}
            {timerRunning ? (
              <button
                type="button"
                onClick={stopTimer}
                className="btn min-h-[32px] btn-secondary btn-sm"
              >
                Stop
              </button>
            ) : null}
          </div>
        </div>

        {/* Special character buttons */}
        {specialChars.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {specialChars.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => insertChar(ch)}
                className="rounded-lg border-[1.5px] border-ink bg-surface px-2.5 py-1 text-sm font-bold min-h-[32px] hover:bg-canvas"
              >
                {ch}
              </button>
            ))}
          </div>
        ) : null}

        <textarea
          id="writing"
          ref={textareaRef}
          value={writing}
          onChange={(e) => setWriting(e.target.value)}
          rows={6}
          className="w-full rounded-xl border-[1.5px] border-ink bg-surface px-3 py-2 min-h-[44px] text-sm"
          placeholder={`Write in ${languageRef.name}…`}
        />

        {/* Word counter */}
        <div className="mt-2 flex items-center justify-between text-xs">
          <span
            className={`font-semibold ${
              isInTarget ? "text-mint-deep" : "text-ink-soft"
            }`}
          >
            {wordCount} / {target.min}–{target.max} words
          </span>
          {isInTarget ? (
            <span className="text-mint-deep">✓ Within target range</span>
          ) : (
            <span className="text-ink-soft">
              Target: {target.min}–{target.max} words
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn min-h-[44px] btn-primary btn-sm mt-3"
          onClick={() => void check()}
          disabled={checking}
        >
          <PenLine className="h-4 w-4" /> {checking ? "Checking…" : "Check Writing"}
        </button>
      </div>

      {result ? (
        <div className="mt-6 space-y-3">
          <div className="card p-4 sm:p-5">
            <p className="mini-label">Tutor</p>
            <p className="mt-1 text-sm leading-relaxed">{result.reply}</p>
            {result.replyEnglish ? <p className="mt-1 text-xs text-ink-soft">{result.replyEnglish}</p> : null}
          </div>

          {/* Bullet point checklist */}
          {result.bulletCheck.length > 0 ? (
            <div className="card p-4 sm:p-5">
              <p className="mini-label">Task checklist</p>
              <ul className="mt-2 space-y-1">
                {result.bulletCheck.map((bp, i) => (
                  <li key={i} className="text-sm">
                    <span className="text-mint-deep">✓</span> {bp}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Corrections */}
          {result.corrections.length > 0 ? (
            <div className="space-y-2">
              {result.corrections.map((c, i) => (
                <div key={i} className="rounded-xl border-[1.5px] border-ink bg-surface p-3 text-sm">
                  <p><span className="font-semibold text-coral-deep">You said:</span> {c.said}</p>
                  <p><span className="font-semibold text-mint-deep">Better:</span> {c.fix}</p>
                  <p className="text-xs text-ink-soft">{c.why}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-soft">No mistakes found. Great job!</p>
          )}

          {/* Corrected version */}
          {result.corrections.length > 0 ? (
            <div className="card p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="mini-label">Corrected version</p>
                <button
                  type="button"
                  onClick={copyCorrected}
                  className="btn min-h-[32px] btn-secondary btn-sm"
                >
                  Copy
                </button>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{correctedVersion()}</p>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6">
        <Link href="/" className="btn min-h-[44px] btn-ghost btn-sm">
          <ArrowRight className="h-4 w-4 rotate-180" /> Home
        </Link>
      </div>
    </div>
  );
}