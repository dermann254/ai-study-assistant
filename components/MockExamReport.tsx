"use client";

import { useEffect, useRef, useState } from "react";
import { Award, BookOpen, Check, FileText, Headphones, Mic, RotateCcw, Square, Volume2, X } from "lucide-react";
import { speakText, stopPlayback } from "@/lib/speech-client";
import { useLanguageContext } from "@/lib/language-context";
import {
  computeFinalScores,
  countWords,
  type MockExamAnswers,
  type ObjectiveItemReview,
  type ObjectiveScore,
} from "@/lib/mock-exam-scoring";
import type { CefrEvaluation, MockExamPaper } from "@/types/mock-exam";

interface MockExamReportProps {
  paper: MockExamPaper;
  answers: MockExamAnswers;
  reading: ObjectiveScore;
  listening: ObjectiveScore;
  writing: CefrEvaluation;
  speaking: CefrEvaluation;
  evaluationSource: "ai" | "mixed" | "heuristic";
  sectionLabels: { reading: string; listening: string; writing: string; speaking: string };
  onRetry: () => void;
  onNewExam: () => void;
}

const SECTION_MAX = 25;

function ScoreCard({
  title,
  english,
  score,
  icon,
}: {
  title: string;
  english: string;
  score: number;
  icon: React.ReactNode;
}) {
  const pct = Math.round((score / SECTION_MAX) * 100);
  return (
    <div className="rounded-[0.25rem] border-2 border-ink bg-surface p-4 text-ink">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">
          {icon}
          {title}
        </span>
        <span className="font-display text-xl leading-none text-ink">
          {score}<span className="text-xs text-ink-soft">/{SECTION_MAX}</span>
        </span>
      </div>
      <p className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.1em] text-ink-soft">{english}</p>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full border border-ink bg-canvas">
        <div className={`h-full ${score >= 15 ? "bg-mint" : score >= 10 ? "bg-[var(--brand-primary)]" : "bg-coral"}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-right text-[0.65rem] font-bold text-ink-soft">{pct}%</p>
    </div>
  );
}

function ObjectiveReview({ title, items }: { title: string; items: ObjectiveItemReview[] }) {
  return (
    <div className="mt-4">
      <h3 className="font-display text-lg uppercase tracking-tight text-ink">{title}</h3>
      <div className="mt-3 space-y-2.5">
        {items.map((item, index) => (
          <div
            key={item.id}
            className={`rounded-[0.25rem] border-2 p-3 text-ink sm:p-4 ${
              item.correct ? "border-mint-deep/50 bg-mint/10" : "border-coral bg-coral/5"
            }`}
          >
            <div className="flex items-start gap-2">
              <span
                className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                  item.correct ? "border-mint-deep bg-mint text-ink" : "border-coral-deep bg-coral text-surface"
                }`}
                aria-label={item.correct ? "Correct" : "Incorrect"}
              >
                {item.correct ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink">
                  {index + 1}. {item.prompt}
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  Your answer:{" "}
                  <span className={`font-bold ${item.correct ? "text-mint-deep" : "text-coral-deep"}`}>
                    {item.selectedIndex !== null ? item.options[item.selectedIndex] ?? "—" : "No answer"}
                  </span>
                </p>
                {!item.correct ? (
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Correct answer: <span className="font-bold text-mint-deep">{item.options[item.correctIndex]}</span>
                  </p>
                ) : null}
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.explanation}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CriteriaBlock({ evaluation }: { evaluation: CefrEvaluation }) {
  return (
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {evaluation.criteria.map((criterion) => (
        <div key={criterion.name} className="rounded-[0.25rem] border-2 border-ink bg-surface p-3 text-ink">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.06em] text-ink-soft">{criterion.name}</p>
            <span className="text-sm font-bold text-ink">{criterion.score.toFixed(1)} / 5</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full border border-ink bg-canvas">
            <div className="h-full bg-[var(--brand-primary)]" style={{ width: `${(criterion.score / 5) * 100}%` }} />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-soft">{criterion.comment}</p>
        </div>
      ))}
    </div>
  );
}

function CorrectionsBlock({ corrections }: { corrections: CefrEvaluation["corrections"] }) {
  if (corrections.length === 0) {
    return <p className="mt-3 text-xs text-ink-soft">No inline corrections from the offline checker. Compare your text with the model answer.</p>;
  }
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft">Inline corrections</p>
      {corrections.map((correction, index) => (
        <div key={index} className="rounded-[0.25rem] border-2 border-ink bg-canvas p-3 text-sm text-ink">
          <p>
            <span className="font-bold text-coral-deep line-through">{correction.original}</span>
            <span className="mx-2 text-ink-soft" aria-hidden="true">→</span>
            <span className="font-bold text-mint-deep">{correction.corrected}</span>
          </p>
          <p className="mt-1 text-xs text-ink-soft">{correction.explanation}</p>
        </div>
      ))}
    </div>
  );
}

export function MockExamReport({
  paper,
  answers,
  reading,
  listening,
  writing,
  speaking,
  evaluationSource,
  sectionLabels,
  onRetry,
  onNewExam,
}: MockExamReportProps) {
  const language = useLanguageContext();
  const scores = computeFinalScores(reading.percent, listening.percent, writing, speaking);
  const writingWords = countWords(answers.writingText);
  const speakingWords = countWords(answers.speakingTranscript);
  const [playingSpeakingModel, setPlayingSpeakingModel] = useState(false);
  const [speakingModelNotice, setSpeakingModelNotice] = useState<string | null>(null);
  const speakingPlayTokenRef = useRef(0);

  useEffect(() => {
    return () => {
      speakingPlayTokenRef.current += 1;
      stopPlayback();
    };
  }, []);

  async function toggleSpeakingModel() {
    if (!speaking.modelAnswer) return;
    if (playingSpeakingModel) {
      speakingPlayTokenRef.current += 1;
      stopPlayback();
      setPlayingSpeakingModel(false);
      return;
    }
    setSpeakingModelNotice(null);
    const token = ++speakingPlayTokenRef.current;
    setPlayingSpeakingModel(true);
    const result = await speakText({
      text: speaking.modelAnswer,
      language: language.resolveLanguage(),
      gender: language.voiceGender,
      onEnd: () => {
        if (speakingPlayTokenRef.current === token) setPlayingSpeakingModel(false);
      },
    });
    if (speakingPlayTokenRef.current === token && result === "none") {
      setPlayingSpeakingModel(false);
      setSpeakingModelNotice("Audio is not available in this browser. Read the model answer below.");
    }
  }

  return (
    <div className="space-y-8">
      <section className="hero-dark relative overflow-hidden rounded-[0.5rem] border-2 border-ink p-5 text-surface shadow-hard sm:p-8 lg:p-10">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-[0.2rem] border border-[var(--brand-border)]/70 px-2.5 py-1 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              Examiner Report · {paper.examBoard} {paper.level}
            </p>
            <h2 className="mt-4 font-display text-3xl uppercase leading-[0.95] tracking-tight sm:text-4xl">
              {paper.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-surface/80">
              Each skill is worth 25 points. The pass mark is 60 out of 100.
              {evaluationSource !== "ai" ? " Writing and Speaking use an offline word-count and structure estimate because the AI examiner is not available." : " Writing and Speaking were scored by the AI examiner against CEFR criteria."}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-center gap-3">
            <div className="flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 border-[var(--brand-border)] bg-ink text-surface">
              <span className="font-display text-5xl leading-none text-[var(--brand-primary)]">{scores.total}</span>
              <span className="mt-1 text-[0.65rem] font-bold uppercase tracking-[0.14em] text-surface/80">out of 100</span>
            </div>
            <span
              className={`rounded-[0.25rem] border-2 border-ink px-4 py-1.5 font-display text-sm uppercase tracking-[0.1em] ${
                scores.passed ? "bg-mint text-ink" : "bg-coral text-surface"
              }`}
            >
              {scores.passed ? "PASSED" : "FAILED"}
            </span>
          </div>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ScoreCard title={sectionLabels.reading} english="Reading" score={scores.reading} icon={<BookOpen className="h-4 w-4" aria-hidden="true" />} />
          <ScoreCard title={sectionLabels.listening} english="Listening" score={scores.listening} icon={<Headphones className="h-4 w-4" aria-hidden="true" />} />
          <ScoreCard title={sectionLabels.writing} english="Writing" score={scores.writing} icon={<FileText className="h-4 w-4" aria-hidden="true" />} />
          <ScoreCard title={sectionLabels.speaking} english="Speaking" score={scores.speaking} icon={<Mic className="h-4 w-4" aria-hidden="true" />} />
        </div>
      </section>

      <section className="card p-5 sm:p-6">
        <p className="eyebrow">Objective review</p>
        <h2 className="mt-2 font-display text-2xl uppercase tracking-tight text-ink">Reading &amp; Listening answers</h2>
        <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-[0.08em]">
          <span className="rounded-[0.2rem] border-2 border-ink bg-mint/20 px-2.5 py-1 text-ink">
            Reading: {reading.correct}/{reading.total} correct
          </span>
          <span className="rounded-[0.2rem] border-2 border-ink bg-mint/20 px-2.5 py-1 text-ink">
            Listening: {listening.correct}/{listening.total} correct
          </span>
        </div>
        <ObjectiveReview title={sectionLabels.reading} items={reading.items} />
        <ObjectiveReview title={sectionLabels.listening} items={listening.items} />
      </section>

      <section className="card p-5 sm:p-6">
        <p className="eyebrow">AI evaluation · {sectionLabels.writing}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl uppercase tracking-tight text-ink">Writing feedback</h2>
          <span className="rounded-[0.2rem] border-2 border-ink bg-canvas px-2.5 py-1 text-xs font-bold text-ink">
            {writingWords} words · target {paper.sections.writing.minWords}–{paper.sections.writing.maxWords}
          </span>
        </div>
        <div className="mt-4 rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-ink-soft">Task</p>
          <p className="mt-1 text-sm text-ink">{paper.sections.writing.scenario}</p>
          <p className="mt-3 text-[0.68rem] font-bold uppercase tracking-[0.08em] text-ink-soft">Your answer</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">
            {answers.writingText.trim() || "No answer was written."}
          </p>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">{writing.summary}</p>
        <CriteriaBlock evaluation={writing} />
        <CorrectionsBlock corrections={writing.corrections} />
        <div className="mt-5 rounded-[0.25rem] border-2 border-ink bg-ink p-4 text-surface">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--brand-primary)]">Model answer · {paper.level}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-surface/90">{writing.modelAnswer || paper.sections.writing.sampleModelAnswer}</p>
        </div>
      </section>

      <section className="card p-5 sm:p-6">
        <p className="eyebrow">AI evaluation · {sectionLabels.speaking}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl uppercase tracking-tight text-ink">Speaking feedback</h2>
          <span className="rounded-[0.2rem] border-2 border-ink bg-canvas px-2.5 py-1 text-xs font-bold text-ink">
            {speakingWords} transcript words
          </span>
        </div>
        <div className="mt-4 rounded-[0.25rem] border-2 border-ink bg-canvas p-4">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-ink-soft">Your transcript</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">
            {answers.speakingTranscript.trim() || "No transcript was recorded."}
          </p>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">{speaking.summary}</p>
        <CriteriaBlock evaluation={speaking} />
        <CorrectionsBlock corrections={speaking.corrections} />
        <div className="mt-5 rounded-[0.25rem] border-2 border-ink bg-ink p-4 text-surface">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--brand-primary)]">Model answer · {paper.level}</p>
            <button
              type="button"
              onClick={() => void toggleSpeakingModel()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[0.25rem] border-2 border-surface/60 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.06em] text-surface hover:border-[var(--brand-border)] hover:text-[var(--brand-primary)]"
            >
              {playingSpeakingModel ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {playingSpeakingModel ? "Stop model answer" : "Play model answer"}
            </button>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-surface/90">{speaking.modelAnswer}</p>
          {speakingModelNotice ? (
            <p className="mt-2 rounded-[0.25rem] border-2 border-[var(--brand-border)]/70 px-3 py-2 text-xs font-medium text-[var(--brand-primary)]" role="status">
              {speakingModelNotice}
            </p>
          ) : null}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onRetry} className="btn btn-primary min-h-[44px]">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Retry this exam
        </button>
        <button type="button" onClick={onNewExam} className="btn btn-secondary min-h-[44px]">
          Choose another exam
        </button>
      </div>
    </div>
  );
}
