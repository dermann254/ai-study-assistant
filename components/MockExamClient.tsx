"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  FileText,
  Headphones,
  LoaderCircle,
  Mic,
  Play,
  Square,
  Volume2,
} from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { VoiceToggle } from "@/components/VoiceToggle";
import { speakText, stopPlayback, unlockAudio } from "@/lib/speech-client";
import {
  countWords,
  heuristicEvaluation,
  scoreListening,
  scoreReading,
  type MockExamAnswers,
  type ObjectiveScore,
} from "@/lib/mock-exam-scoring";
import { MockExamReport } from "@/components/MockExamReport";
import { SpeakingExamRoom } from "@/components/SpeakingExamRoom";
import {
  parseMockExamPaper,
  type CefrEvaluation,
  type MockExamLevel,
  type MockExamPaper,
} from "@/types/mock-exam";

type Phase = "setup" | "exam" | "scoring" | "report";

const LEVEL_OPTIONS: MockExamLevel[] = ["A1", "A2", "B1", "B2"];

function fmtTime(total: number): string {
  const safe = Math.max(0, total);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function offlineSpeakingModel(languageCode: string, topic: string): string {
  if (languageCode === "fr") {
    return `Je vais vous parler du thème « ${topic} ». Tout d'abord, je voudrais partager mon expérience personnelle. Ensuite, je présenterai les avantages, par exemple le temps gagné et les nouvelles possibilités. En revanche, il ne faut pas oublier certains risques. Pour conclure, je dirais que ce sujet va continuer à évoluer, et j'aimerais connaître votre avis.`;
  }
  if (languageCode === "es") {
    return `Me gustaría hablar sobre el tema «${topic}». En primer lugar, quiero contar mi experiencia personal. Después, presentaré las ventajas, como el tiempo que se ahorra y las nuevas posibilidades. Sin embargo, no debemos olvidar algunos riesgos. Para terminar, diría que este tema seguirá cambiando y me gustaría conocer su opinión.`;
  }
  return `Ich möchte über das Thema „${topic}“ sprechen. Zuerst berichte ich von meinen eigenen Erfahrungen. Danach nenne ich die Vorteile, zum Beispiel die Zeitersparnis und die neuen Möglichkeiten. Allerdings darf man auch die Risiken nicht vergessen. Abschließend würde ich sagen, dass sich dieses Thema weiter verändern wird, und ich bin gespannt auf Ihre Meinung.`;
}

const BULLET_STOP = new Set([
  "der", "die", "das", "und", "oder", "aber", "mit", "für", "auf", "ein", "eine", "einen", "einem", "einer", "nicht", "dass", "dich", "dein", "deine", "deinen", "deiner", "sich", "auch", "noch", "dann", "wenn", "wie", "was", "wer", "den", "dem", "des", "ist", "sind",
  "les", "des", "une", "avec", "pour", "dans", "que", "qui", "pas", "vous", "nous", "ils", "elles", "est", "sont", "sur", "par", "ton", "tes", "mon", "mes", "son", "ses", "leur", "leurs", "mais",
  "los", "las", "una", "unos", "unas", "con", "para", "por", "que", "como", "del", "sus", "tus", "mis", "pero", "más", "sobre", "entre",
  "your", "that", "this", "with", "from", "about", "into", "have", "must", "then", "they", "them",
]);

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function bulletCovered(bullet: string, text: string): boolean {
  if (!text.trim()) return false;
  const tokens = normalize(bullet)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 4 && !BULLET_STOP.has(word));
  if (tokens.length === 0) return false;
  const haystack = normalize(text);
  const hits = tokens.filter((token) => haystack.includes(token.slice(0, Math.min(6, token.length))));
  return hits.length >= Math.min(2, tokens.length);
}

function isCefrEvaluation(value: unknown): value is CefrEvaluation {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    Array.isArray(record.criteria) &&
    record.criteria.length === 4 &&
    Array.isArray(record.corrections) &&
    typeof record.modelAnswer === "string" &&
    record.modelAnswer.trim().length > 0 &&
    typeof record.summary === "string" &&
    record.summary.trim().length > 0
  );
}

function OptionButton({
  letter,
  text,
  selected,
  onClick,
}: {
  letter: string;
  text: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`flex min-h-[48px] w-full items-start gap-3 rounded-[0.25rem] border-2 px-3 py-2.5 text-left text-sm transition-colors ${
        selected ? "border-ink bg-[var(--brand-primary)] font-bold text-[var(--brand-primary-text)] shadow-hard-sm" : "border-ink/25 bg-surface text-ink hover:border-ink"
      }`}
    >
      <span
        className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-[0.7rem] font-bold ${
          selected ? "border-ink bg-ink text-[var(--brand-primary)]" : "border-ink/40 text-ink-soft"
        }`}
        aria-hidden="true"
      >
        {letter}
      </span>
      <span className="leading-snug">{text}</span>
    </button>
  );
}

function QuestionCard({
  index,
  question,
  options,
  selected,
  onSelect,
}: {
  index: number;
  question: string;
  options: string[];
  selected: number | undefined;
  onSelect: (optionIndex: number) => void;
}) {
  return (
    <div className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
      <p className="text-sm font-bold leading-snug text-ink">
        <span className="mr-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink bg-ink text-[0.7rem] font-bold text-[var(--brand-primary)]">
          {index + 1}
        </span>
        {question}
      </p>
      <div className="mt-3 grid gap-2">
        {options.map((option, optionIndex) => (
          <OptionButton
            key={optionIndex}
            letter={String.fromCharCode(65 + optionIndex)}
            text={option}
            selected={selected === optionIndex}
            onClick={() => onSelect(optionIndex)}
          />
        ))}
      </div>
    </div>
  );
}

export function MockExamClient() {
  const language = useLanguageContext();
  const config = language.targetConfig;
  const boards = config.exams;
  const skills = config.skills;
  const sectionLabels = {
    reading: skills.read.localized,
    listening: skills.listen.localized,
    writing: skills.write.localized,
    speaking: skills.speak.localized,
  };

  const [phase, setPhase] = useState<Phase>("setup");
  const [board, setBoard] = useState(boards[0]?.value ?? "goethe");
  const [level, setLevel] = useState<MockExamLevel>("B1");
  const [paper, setPaper] = useState<MockExamPaper | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [section, setSection] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  const [readingMc, setReadingMc] = useState<Record<string, number>>({});
  const [gapAnswers, setGapAnswers] = useState<Record<number, number>>({});
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, number>>({});
  const [writingText, setWritingText] = useState("");
  const [speakingTranscript, setSpeakingTranscript] = useState("");
  const [manualBullets, setManualBullets] = useState<boolean[]>([]);

  const [playsLeft, setPlaysLeft] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [cachedAudioUrl, setCachedAudioUrl] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);

  const [readingResult, setReadingResult] = useState<ObjectiveScore | null>(null);
  const [listeningResult, setListeningResult] = useState<ObjectiveScore | null>(null);
  const [evaluation, setEvaluation] = useState<{ writing: CefrEvaluation; speaking: CefrEvaluation; source: "ai" | "mixed" | "heuristic" } | null>(null);

  const submitGuardRef = useRef(false);
  const queryAppliedRef = useRef(false);

  // Reset board and paper when the active target language changes.
  useEffect(() => {
    const first = language.targetConfig.exams[0];
    setBoard(first?.value ?? "goethe");
    setLevel(first?.levels.includes("B1") ? "B1" : ((first?.levels[0] as MockExamLevel) ?? "B1"));
    setPaper(null);
    setPhase("setup");
    setError("");
    setTimerRunning(false);
    stopPlayback();
  }, [language.languageCode, language.targetConfig]);

  // Accept ?board=...&level=... links from the exam overview page.
  useEffect(() => {
    if (queryAppliedRef.current) return;
    queryAppliedRef.current = true;
    try {
      const params = new URLSearchParams(window.location.search);
      const requestedBoard = params.get("board");
      const requestedLevel = (params.get("level") ?? "").toUpperCase();
      if (requestedBoard && language.targetConfig.exams.some((item) => item.value === requestedBoard)) {
        setBoard(requestedBoard);
      }
      if (LEVEL_OPTIONS.includes(requestedLevel as MockExamLevel)) {
        setLevel(requestedLevel as MockExamLevel);
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  const activeBoard = boards.find((item) => item.value === board) ?? boards[0];
  const allowedLevels = (activeBoard?.levels ?? LEVEL_OPTIONS).filter((item): item is MockExamLevel =>
    (LEVEL_OPTIONS as string[]).includes(item),
  );
  const effectiveLevels = allowedLevels.length > 0 ? allowedLevels : LEVEL_OPTIONS;

  function selectBoard(value: string) {
    setBoard(value);
    setPaper(null);
    setError("");
    const next = boards.find((item) => item.value === value);
    if (next && !next.levels.includes(level)) {
      setLevel((next.levels.find((item) => item === "B1") ?? next.levels[0] ?? "B1") as MockExamLevel);
    }
  }

  async function generateExam() {
    setLoading(true);
    setError("");
    setPaper(null);
    try {
      const res = await fetch("/api/exam/mock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ board, level, language: language.resolveLanguage() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not generate the exam.");
      const check = parseMockExamPaper(json);
      if (!check.ok) {
        throw new Error("The exam generator returned an incomplete paper. Try again or pick another board.");
      }
      setPaper(check.paper);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not generate the exam.");
    } finally {
      setLoading(false);
    }
  }

  function sectionTimeSeconds(index: number): number {
    if (!paper) return 0;
    return Math.floor((paper.durationMinutes * 60) / 4);
  }

  function startExam() {
    if (!paper) return;
    stopPlayback();
    submitGuardRef.current = false;
    setReadingMc({});
    setGapAnswers({});
    setListeningAnswers({});
    setWritingText("");
    setSpeakingTranscript("");
    setManualBullets(paper.sections.writing.bulletPoints.map(() => false));
    setSection(0);
    setTimeLeft(sectionTimeSeconds(0));
    setPlaysLeft(paper.sections.listening.maxPlays);
    setAudioPlaying(false);
    setCachedAudioUrl(null);
    setShowTranscript(false);
    setReadingResult(null);
    setListeningResult(null);
    setEvaluation(null);
    setTimerRunning(true);
    setPhase("exam");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    if (phase !== "exam" || !timerRunning) return;
    const id = window.setInterval(() => setTimeLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [phase, timerRunning]);

  useEffect(() => {
    if (phase === "exam" && timerRunning && timeLeft <= 0) {
      void submitExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timerRunning, timeLeft]);

  async function submitExam() {
    if (!paper || submitGuardRef.current) return;
    submitGuardRef.current = true;
    setTimerRunning(false);
    stopPlayback();
    setAudioPlaying(false);
    setPhase("scoring");
    window.scrollTo({ top: 0, behavior: "smooth" });

    const answers: MockExamAnswers = {
      readingMc,
      gapAnswers,
      listening: listeningAnswers,
      writingText,
      speakingTranscript,
    };
    const readScore = scoreReading(paper, answers);
    const listenScore = scoreListening(paper, answers);
    setReadingResult(readScore);
    setListeningResult(listenScore);

    const writing = paper.sections.writing;
    const fallbackWriting = heuristicEvaluation(writingText, {
      section: "writing",
      languageCode: paper.languageCode,
      level: paper.level,
      minWords: writing.minWords,
      maxWords: writing.maxWords,
      bulletPoints: writing.bulletPoints,
      modelAnswer: writing.sampleModelAnswer,
    });
    const topic = paper.sections.speaking.part2.topic;
    const fallbackSpeaking = heuristicEvaluation(speakingTranscript, {
      section: "speaking",
      languageCode: paper.languageCode,
      level: paper.level,
      minWords: 60,
      maxWords: 220,
      modelAnswer: offlineSpeakingModel(paper.languageCode, topic),
    });

    let finalWriting = fallbackWriting;
    let finalSpeaking = fallbackSpeaking;
    let source: "ai" | "mixed" | "heuristic" = "heuristic";
    try {
      const res = await fetch("/api/exam/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level: paper.level,
          languageName: config.name,
          languageCode: paper.languageCode,
          writing: {
            scenario: writing.scenario,
            bulletPoints: writing.bulletPoints,
            text: writingText,
            minWords: writing.minWords,
            maxWords: writing.maxWords,
            modelAnswer: writing.sampleModelAnswer,
          },
          speaking: {
            part1: paper.sections.speaking.part1,
            part2: paper.sections.speaking.part2,
            topic,
            transcript: speakingTranscript,
          },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (isCefrEvaluation(json?.writing)) finalWriting = json.writing;
        if (isCefrEvaluation(json?.speaking)) finalSpeaking = json.speaking;
        if (json?.source === "ai" || json?.source === "mixed") source = json.source;
        else if (isCefrEvaluation(json?.writing) && isCefrEvaluation(json?.speaking) && source === "heuristic") source = json.source === "ai" ? "ai" : "heuristic";
      }
    } catch {
      // Keep the offline estimate when the evaluation request fails.
    }

    setEvaluation({ writing: finalWriting, speaking: finalSpeaking, source });
    setPhase("report");
    submitGuardRef.current = false;
    // Record this mock exam as today's study activity so the streak calendar shows it.
    void fetch("/api/activity", { method: "POST" });
  }

  function changeSection(next: number) {
    if (!paper) return;
    const bounded = Math.max(0, Math.min(3, next));
    if (bounded !== 1) {
      stopPlayback();
      setAudioPlaying(false);
    }
    setSection(bounded);
    setTimeLeft(sectionTimeSeconds(bounded));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function playListening() {
    if (!paper || playsLeft <= 0 || audioPlaying) return;
    unlockAudio();
    setAudioPlaying(true);
    setPlaysLeft((value) => Math.max(0, value - 1));

    // Check if we have cached audio from a previous play
    if (cachedAudioUrl) {
      const audioEl = new Audio(cachedAudioUrl);
      audioEl.onended = () => setAudioPlaying(false);
      audioEl.onerror = () => setAudioPlaying(false);
      audioEl.play().catch(() => setAudioPlaying(false));
      return;
    }

    // Build dialogue turns from the paper if available
    const dialogue = paper.sections.listening.dialogue;
    let textForTts = paper.sections.listening.transcript; // fallback to full transcript

    if (Array.isArray(dialogue) && dialogue.length >= 2) {
      // Multi-speaker: use /api/tts with dialogue turns
      try {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: "",
            language: paper.languageCode,
            gender: "female", // host voice
            dialogue: dialogue.map((t) => ({
              speaker: t.speaker,
              role: t.role, // "host" or "guest"
              text: t.text,
              locale: (t as { locale?: string }).locale || paper.languageCode,
            })),
          }),
        });
        if (response.ok) {
          const data = await response.json();
          if (!data.fallback && typeof data.audio === "string" && data.audio) {
            // Play the multi-speaker MP3 audio
            const audioUrl = `data:audio/mpeg;base64,${data.audio}`;
            setCachedAudioUrl(audioUrl); // cache for instant replay
            const audioEl = new Audio(audioUrl);
            audioEl.onended = () => setAudioPlaying(false);
            audioEl.onerror = () => setAudioPlaying(false);
            audioEl.play().catch(() => setAudioPlaying(false));
            return;
          }
        }
      } catch (err) {
        console.error("[mock-exam] Dialogue TTS fetch failed:", err);
      }
      // Fall back to single transcript if dialogue synthesis fails
      textForTts = paper.sections.listening.transcript;
    }

    // Single-speaker: use existing speakText helper
    const used = await speakText({
      text: textForTts,
      language: language.resolveLanguage(),
      gender: language.voiceGender,
      onEnd: () => setAudioPlaying(false),
    });
    if (used === "none") setAudioPlaying(false);
  }

  function stopListeningAudio() {
    stopPlayback();
    setAudioPlaying(false);
  }

  function newExam() {
    stopPlayback();
    setPhase("setup");
    setPaper(null);
    setTimerRunning(false);
    setAudioPlaying(false);
    setCachedAudioUrl(null);
    submitGuardRef.current = false;
  }

  const stepLabels = [
    { n: 1, label: sectionLabels.reading, icon: BookOpen },
    { n: 2, label: sectionLabels.listening, icon: Headphones },
    { n: 3, label: sectionLabels.writing, icon: FileText },
    { n: 4, label: sectionLabels.speaking, icon: Mic },
  ];

  /* ------------------------------ SETUP ------------------------------ */

  if (phase === "setup") {
    return (
      <>
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
          <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-12">
            <div className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
              <span className="h-1.5 w-1.5 bg-[var(--brand-primary)]" aria-hidden="true" />
              Mock Exam Simulator · {config.flag} {config.name}
            </div>
            <h1 className="mt-4 max-w-3xl font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-5xl">
              A full exam. <span className="text-[var(--brand-primary)]">Reading, listening, writing, speaking.</span>
            </h1>
            <div className="mt-4">
              <VoiceToggle />
            </div>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-surface/80">
              Pick your board and level. The generator writes a complete paper with a real reading passage, a listening
              recording, a writing task and a speaking room. Finish all four sections to get an Examiner Report out of 100.
            </p>
          </section>

          <section className="mt-10 card p-5 sm:p-6" aria-labelledby="exam-setup-heading">
            <p className="eyebrow">Step 1 · Choose your paper</p>
            <h2 id="exam-setup-heading" className="mt-2 font-display text-2xl uppercase tracking-tight text-ink">
              {config.name} {level} · {activeBoard?.label ?? board}
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Exam board</p>
                <select
                  value={board}
                  onChange={(event) => selectBoard(event.target.value)}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-3 py-2.5 text-sm font-bold text-ink"
                >
                  {boards.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">CEFR level</p>
                <select
                  value={level}
                  onChange={(event) => {
                    setLevel(event.target.value as MockExamLevel);
                    setPaper(null);
                    setError("");
                  }}
                  className="mt-1 min-h-[46px] w-full rounded-[0.25rem] border-2 border-surface/50 bg-transparent px-3 py-2.5 text-sm font-bold text-ink"
                >
                  {effectiveLevels.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => void generateExam()}
                  disabled={loading}
                  className="btn btn-primary min-h-[46px] w-full disabled:opacity-60"
                >
                  {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {loading ? "Building your exam…" : paper ? "Generate a new exam" : "Generate exam"}
                </button>
              </div>
            </div>
            {error ? (
              <p className="mt-4 rounded-[0.25rem] border-2 border-coral bg-coral/10 px-3.5 py-2.5 text-sm font-medium text-coral-deep" role="alert">
                {error}
              </p>
            ) : null}
          </section>

          {paper ? (
            <section className="mt-8 card border-t-[10px] p-5 sm:p-6" aria-label="Exam preview">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">{paper.examBoard} · {paper.level} · {paper.languageCode.toUpperCase()}</p>
                  <h2 className="mt-3 font-display text-2xl uppercase leading-none tracking-tight text-ink sm:text-3xl">
                    {paper.title}
                  </h2>
                  <p className="mt-2 text-sm text-ink-soft">
                    {paper.durationMinutes} minutes · 4 sections · pass mark 60 / 100
                  </p>
                </div>
                <button type="button" onClick={startExam} className="btn btn-primary min-h-[48px]">
                  Start exam <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <li className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4 text-ink">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">1 · {sectionLabels.reading}</p>
                  <p className="mt-1 font-bold">{paper.sections.reading.passageTitle}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {paper.sections.reading.questions.length} questions · {paper.sections.reading.gapFill.blanks.length} gaps
                  </p>
                </li>
                <li className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4 text-ink">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">2 · {sectionLabels.listening}</p>
                  <p className="mt-1 font-bold">{paper.sections.listening.audioTitle}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {paper.sections.listening.questions.length} questions · {paper.sections.listening.maxPlays} plays
                  </p>
                </li>
                <li className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4 text-ink">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">3 · {sectionLabels.writing}</p>
                  <p className="mt-1 font-bold">{paper.sections.writing.taskTitle}</p>
                  <p className="mt-1 text-xs text-ink-soft">
                    {paper.sections.writing.minWords}–{paper.sections.writing.maxWords} words · {paper.sections.writing.bulletPoints.length} bullet points
                  </p>
                </li>
                <li className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4 text-ink">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-ink-soft">4 · {sectionLabels.speaking}</p>
                  <p className="mt-1 font-bold">{paper.sections.speaking.part2.topic}</p>
                  <p className="mt-1 text-xs text-ink-soft">2 parts · recording · AI examiner</p>
                </li>
              </ol>
            </section>
          ) : (
            <section className="mt-8 rounded-[0.5rem] border-2 border-dashed border-ink/40 bg-surface/60 p-6 text-sm leading-relaxed text-ink-soft">
              Choose a board and level, then select <strong className="text-ink">Generate exam</strong>. The paper is validated
              before it is shown, so it always contains a full passage, questions, audio transcript, writing task and speaking prompts.
            </section>
          )}
        </main>
      </>
    );
  }

  if (!paper) {
    return null;
  }

  /* ------------------------------ SCORING ------------------------------ */

  if (phase === "scoring") {
    return (
      <>
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-10 sm:px-6 lg:px-10">
          <section className="card mx-auto max-w-2xl p-8 text-center">
            <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-ink" aria-hidden="true" />
            <h1 className="mt-4 font-display text-2xl uppercase tracking-tight text-ink">Scoring your exam…</h1>
            <p className="mt-2 text-sm text-ink-soft">
              Marking reading and listening, then checking writing and speaking against the CEFR criteria.
            </p>
          </section>
        </main>
      </>
    );
  }

  /* ------------------------------ REPORT ------------------------------ */

  if (phase === "report" && evaluation && readingResult && listeningResult) {
    return (
      <>
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
          <MockExamReport
            paper={paper}
            answers={{ readingMc, gapAnswers, listening: listeningAnswers, writingText, speakingTranscript }}
            reading={readingResult}
            listening={listeningResult}
            writing={evaluation.writing}
            speaking={evaluation.speaking}
            evaluationSource={evaluation.source}
            sectionLabels={sectionLabels}
            onRetry={startExam}
            onNewExam={newExam}
          />
        </main>
      </>
    );
  }

  /* ------------------------------- EXAM ------------------------------- */

  const words = countWords(writingText);
  const writing = paper.sections.writing;
  const reading = paper.sections.reading;
  const listening = paper.sections.listening;
  const inRange = words >= writing.minWords && words <= writing.maxWords;
  const timerLow = timeLeft <= 300;
  const bulletStates = writing.bulletPoints.map((bullet, index) => Boolean(manualBullets[index]) || bulletCovered(bullet, writingText));

  return (
    <>
      <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6 sm:pt-10 lg:px-10">
        {/* Exam header: title, stepper, countdown, finish */}
        <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-4 text-surface shadow-hard sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[var(--brand-primary)]">
                {paper.examBoard} · {paper.level} · {config.name}
              </p>
              <h1 className="mt-2.5 font-display text-xl uppercase leading-none tracking-tight sm:text-2xl">
                {paper.title}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className={`flex items-center gap-2 rounded-[0.3rem] border-2 px-3 py-2 font-display text-xl leading-none tabular-nums ${
                  timerLow ? "border-ink bg-coral text-surface" : "border-ink bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                }`}
                role="timer"
                aria-label={`Time remaining ${fmtTime(timeLeft)}`}
              >
                <Clock className="h-5 w-5" aria-hidden="true" />
                {fmtTime(timeLeft)}
              </div>
              <button type="button" onClick={() => void submitExam()} className="btn btn-primary min-h-[44px]">
                Finish &amp; Score Exam
              </button>
            </div>
          </div>

          <nav aria-label="Exam sections" className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {stepLabels.map((step, index) => {
              const Icon = step.icon;
              const active = section === index;
              return (
                <button
                  key={step.n}
                  type="button"
                  onClick={() => changeSection(index)}
                  aria-current={active ? "step" : undefined}
                  className={`flex min-h-[46px] items-center gap-2 rounded-[0.25rem] border-2 px-3 py-2 text-left text-xs font-bold uppercase tracking-[0.06em] transition-colors ${
                    active
                      ? "border-[var(--brand-border)] bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                      : "border-surface/30 text-surface/80 hover:border-[var(--brand-border)] hover:text-[var(--brand-primary)]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{step.n}. {step.label}</span>
                </button>
              );
            })}
          </nav>
        </section>

        <div className="mt-8">
          {/* 1 · READING */}
          {section === 0 ? (
            <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
              <article className="card p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
                <p className="eyebrow">1 · {sectionLabels.reading} · passage</p>
                <h2 className="mt-3 font-display text-2xl uppercase leading-none tracking-tight text-ink">{reading.passageTitle}</h2>
                <p className="mt-4 whitespace-pre-line text-[0.95rem] leading-7 text-ink">{reading.passageText}</p>
                <div className="mt-6 border-t-2 border-ink pt-5">
                  <p className="eyebrow">Gap fill · {reading.gapFill.title}</p>
                  <p className="mt-3 text-[0.95rem] leading-8 text-ink">
                    {reading.gapFill.textWithBlanks.split(/(\[\d+\])/g).map((part, index) => {
                      const match = part.match(/^\[(\d+)\]$/);
                      if (match) {
                        return (
                          <span
                            key={index}
                            className="mx-0.5 inline-flex items-center rounded-[0.2rem] border-2 border-ink bg-[var(--brand-primary)] px-1.5 py-0.5 align-middle text-xs font-bold text-[var(--brand-primary-text)]"
                            aria-label={`Blank ${match[1]}`}
                          >
                            [{match[1]}]
                          </span>
                        );
                      }
                      return <span key={index}>{part}</span>;
                    })}
                  </p>
                  <p className="mt-3 text-xs text-ink-soft">
                    Pick one option for each numbered blank in the right-hand panel.
                  </p>
                </div>
              </article>

              <div className="space-y-5">
                <section className="card p-5 sm:p-6" aria-label="Reading comprehension questions">
                  <p className="eyebrow">Part A · Comprehension</p>
                  <h2 className="mt-2 font-display text-xl uppercase tracking-tight text-ink">
                    {reading.questions.length} questions on the passage
                  </h2>
                  <div className="mt-4 space-y-4">
                    {reading.questions.map((question, index) => (
                      <QuestionCard
                        key={question.id}
                        index={index}
                        question={question.question}
                        options={question.options}
                        selected={readingMc[question.id]}
                        onSelect={(optionIndex) => setReadingMc((prev) => ({ ...prev, [question.id]: optionIndex }))}
                      />
                    ))}
                  </div>
                </section>

                <section className="card p-5 sm:p-6" aria-label="Gap fill options">
                  <p className="eyebrow">Part B · {reading.gapFill.title}</p>
                  <h2 className="mt-2 font-display text-xl uppercase tracking-tight text-ink">Choose the right word for each gap</h2>
                  <div className="mt-4 space-y-4">
                    {reading.gapFill.blanks.map((blank) => {
                      const selected = gapAnswers[blank.blankNumber];
                      return (
                        <div key={blank.blankNumber} className="rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
                          <p className="text-sm font-bold text-ink">
                            Blank [{blank.blankNumber}]
                          </p>
                          <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                            {blank.options.map((option, optionIndex) => {
                              const active = selected === optionIndex;
                              return (
                                <button
                                  key={optionIndex}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => setGapAnswers((prev) => ({ ...prev, [blank.blankNumber]: optionIndex }))}
                                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[0.25rem] border-2 px-3 py-2 text-sm transition-colors ${
                                    active
                                      ? "border-ink bg-[var(--brand-primary)] font-bold text-[var(--brand-primary-text)] shadow-hard-sm"
                                      : "border-ink/25 bg-surface text-ink hover:border-ink"
                                  }`}
                                >
                                  <span className="text-[0.65rem] font-bold text-ink-soft">{String.fromCharCode(65 + optionIndex)}</span>
                                  {option}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          ) : null}

          {/* 2 · LISTENING */}
          {section === 1 ? (
            <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
              <div className="space-y-5 lg:col-span-5">
                <section className="card p-5 sm:p-6" aria-label="Listening audio player">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="eyebrow">2 · {sectionLabels.listening}</p>
                    <span
                      className={`rounded-[0.2rem] border-2 px-2.5 py-1 text-xs font-bold uppercase tracking-[0.06em] ${
                        playsLeft === 0 ? "border-coral bg-coral/10 text-coral-deep" : "border-ink bg-[var(--brand-primary)] text-[var(--brand-primary-text)]"
                      }`}
                    >
                      Plays remaining: {playsLeft} of {listening.maxPlays}
                    {(listening.dialogue?.length ?? 0) >= 2 && (
                      <span className="text-xs font-bold uppercase tracking-[0.06em] text-ink-soft ml-2">Multi‑speaker</span>
                    )}
                    </span>
                  </div>
                  <h2 className="mt-3 font-display text-2xl uppercase leading-none tracking-tight text-ink">{listening.audioTitle}</h2>
                  <p className="mt-2 text-sm text-ink-soft">
                    Listen to the recording. You can play it {listening.maxPlays} times, like in the real exam.
                  </p>
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void playListening()}
                      disabled={playsLeft <= 0 || audioPlaying}
                      className="btn btn-primary min-h-[46px] disabled:opacity-50"
                    >
                      {audioPlaying ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                      {audioPlaying ? "Playing…" : playsLeft <= 0 ? "No plays left" : "Play audio"}
                    </button>
                    <button
                      type="button"
                      onClick={stopListeningAudio}
                      disabled={!audioPlaying}
                      className="btn btn-secondary min-h-[46px] disabled:opacity-50"
                    >
                      <Square className="h-4 w-4" aria-hidden="true" /> Stop
                    </button>
                  </div>
                  {audioPlaying ? (
                    <div className="mt-4 flex items-center gap-3 rounded-[0.25rem] border-2 border-ink bg-canvas p-3" role="status">
                      <Volume2 className="h-5 w-5 shrink-0 animate-pulse text-ink" aria-hidden="true" />
                      <div className="flex h-4 flex-1 items-end gap-1" aria-hidden="true">
                        {[35, 70, 45, 90, 60, 80, 40, 75, 55, 95, 50, 65].map((height, index) => (
                          <span key={index} className="w-1.5 flex-1 animate-pulse rounded-sm bg-ink" style={{ height: `${height}%`, animationDelay: `${index * 90}ms` }} />
                        ))}
                      </div>
                      <span className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Audio playing</span>
                    </div>
                  ) : null}
                  {playsLeft === 0 && !audioPlaying ? (
                    <div className="mt-4">
                      <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Transcript (available after your last play)</p>
                      <p className="mt-2 max-h-56 overflow-y-auto whitespace-pre-line rounded-[0.25rem] border-2 border-ink bg-surface p-3 text-sm leading-relaxed text-ink">
                        {listening.transcript}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowTranscript((value) => !value)}
                        className="mt-2 text-xs font-bold uppercase tracking-[0.06em] text-ink-soft underline hover:text-ink"
                      >
                        {showTranscript ? "Hide transcript" : "Transcript shown above"}
                      </button>
                    </div>
                  ) : null}
                </section>

                <div className="rounded-[0.25rem] border-2 border-ink bg-ink p-4 text-surface">
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--brand-primary)]">Exam tip</p>
                  <p className="mt-2 text-sm leading-relaxed text-surface/80">
                    Read the questions first. On the first play, listen for the main idea. On the second play, check numbers,
                    times and names.
                  </p>
                </div>
              </div>

              <section className="card p-5 sm:p-6 lg:col-span-7" aria-label="Listening questions">
                <p className="eyebrow">Questions</p>
                                  <h2 className="mt-2 font-display text-xl uppercase tracking-tight text-ink">
                    Choose the correct answer for each question
                  </h2>
                <div className="mt-4 space-y-4">
                  {listening.questions.map((question, index) => (
                    <QuestionCard
                      key={question.id}
                      index={index}
                      question={question.question}
                      options={question.options}
                      selected={listeningAnswers[question.id]}
                      onSelect={(optionIndex) => setListeningAnswers((prev) => ({ ...prev, [question.id]: optionIndex }))}
                    />
                  ))}
                </div>
                <p className="mt-4 text-xs text-ink-soft">
                  Answered {Object.keys(listeningAnswers).length} of {listening.questions.length}.
                </p>
              </section>
            </div>
          ) : null}

          {/* 3 · WRITING */}
          {section === 2 ? (
            <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
              <div className="space-y-5 lg:col-span-5">
                <section className="card p-5 sm:p-6">
                  <p className="eyebrow">3 · {sectionLabels.writing}</p>
                  <h2 className="mt-3 font-display text-2xl uppercase leading-none tracking-tight text-ink">{writing.taskTitle}</h2>
                  <p className="mt-3 text-[0.95rem] leading-relaxed text-ink">{writing.scenario}</p>
                  <p className="mt-3 text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">
                    Target length: {writing.minWords}–{writing.maxWords} words
                  </p>
                </section>

                <section className="card p-5 sm:p-6" aria-label="Mandatory bullet points">
                  <p className="eyebrow">Mandatory bullet points</p>
                  <p className="mt-2 text-sm text-ink-soft">Tick each point when your text covers it. The checklist also detects key words automatically.</p>
                  <ul className="mt-3 space-y-2">
                    {writing.bulletPoints.map((bullet, index) => {
                      const covered = bulletStates[index];
                      return (
                        <li key={bullet}>
                          <button
                            type="button"
                            aria-pressed={covered}
                            onClick={() =>
                              setManualBullets((prev) => {
                                const next = writing.bulletPoints.map((_, i) => Boolean(prev[i]));
                                next[index] = !next[index];
                                return next;
                              })
                            }
                            className={`flex min-h-[44px] w-full items-start gap-2.5 rounded-[0.25rem] border-2 px-3 py-2 text-left text-sm transition-colors ${
                              covered ? "border-mint-deep bg-mint/20 text-ink" : "border-ink/30 bg-surface text-ink hover:border-ink"
                            }`}
                          >
                            <span
                              className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[0.15rem] border-2 ${
                                covered ? "border-mint-deep bg-mint text-ink" : "border-ink/40 text-transparent"
                              }`}
                              aria-hidden="true"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </span>
                            <span className="leading-snug">{bullet}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>

              <section className="card p-5 sm:p-6 lg:col-span-7" aria-label="Writing editor">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="eyebrow">Your text</p>
                  <span
                    className={`rounded-[0.2rem] border-2 px-2.5 py-1 text-xs font-bold tabular-nums ${
                      inRange ? "border-mint-deep bg-mint text-ink" : words > writing.maxWords ? "border-coral bg-coral/15 text-coral-deep" : "border-ink bg-canvas text-ink"
                    }`}
                    role="status"
                    aria-live="polite"
                  >
                    {words} / {writing.minWords}–{writing.maxWords} words
                  </span>
                </div>
                <label htmlFor="writing-answer" className="sr-only">Writing answer</label>
                <textarea
                  id="writing-answer"
                  value={writingText}
                  onChange={(event) => setWritingText(event.target.value)}
                  rows={14}
                  placeholder={`Write your text in ${config.name} here…`}
                  className="mt-4 w-full rounded-[0.25rem] border-2 border-ink bg-surface px-4 py-3 text-[0.95rem] leading-7 text-ink focus:outline-none focus:ring-4 focus:ring-sun"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
                  <span>
                    {words === 0
                      ? "Start writing. Cover every bullet point in full sentences."
                      : words < writing.minWords
                        ? `Write at least ${writing.minWords - words} more word${writing.minWords - words === 1 ? "" : "s"}.`
                        : words > writing.maxWords
                          ? `You are ${words - writing.maxWords} word${words - writing.maxWords === 1 ? "" : "s"} over the limit.`
                          : "Good length. Check that every bullet point is covered."}
                  </span>
                  <span className="font-bold uppercase tracking-[0.08em]">
                    {bulletStates.filter(Boolean).length}/{writing.bulletPoints.length} points covered
                  </span>
                </div>
                {words > 0 && writingText.trim().split(/\n\s*\n/).length === 1 ? (
                  <p className="mt-2 text-xs text-ink-soft">Tip: add paragraphs (an empty line) for greeting, main part and closing.</p>
                ) : null}
              </section>
            </div>
          ) : null}

          {/* 4 · SPEAKING */}
          {section === 3 ? (
            <section aria-label="Speaking exam room">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="eyebrow">4 · {sectionLabels.speaking}</p>
                  <h2 className="mt-2 font-display text-2xl uppercase tracking-tight text-ink">Speaking exam room</h2>
                </div>
                <Link href="/sprechen" className="btn btn-secondary btn-sm min-h-[40px]">
                  Open speaking practice
                </Link>
              </div>
              <SpeakingExamRoom
                speaking={paper.sections.speaking}
                languageCode={paper.languageCode}
                languageName={config.name}
                level={paper.level}
                transcript={speakingTranscript}
                onTranscriptChange={setSpeakingTranscript}
              />
            </section>
          ) : null}
        </div>

        {/* Section navigation */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => changeSection(section - 1)}
            disabled={section === 0}
            className="btn btn-secondary min-h-[46px] disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Previous section
          </button>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" onClick={() => void submitExam()} className="btn btn-secondary min-h-[46px]">
              Finish &amp; Score Exam
            </button>
            {section < 3 ? (
              <button type="button" onClick={() => changeSection(section + 1)} className="btn btn-primary min-h-[46px]">
                Next section <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </main>
    </>
  );
}
