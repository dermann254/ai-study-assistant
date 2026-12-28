"use client";

import { useState } from "react";
import { useLanguageContext } from "@/lib/language-context";
import { playNativeSpeech } from "@/lib/speak";
import { Volume2, CheckCircle2, XCircle, RotateCcw, Zap, ArrowUpDown, MoveHorizontal, Globe, MapPin, BookOpen, User, Clock, Compass } from "lucide-react";
import type { VisualGrammarCard } from "@/lib/visual-grammar-pack";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Standing: ArrowUpDown,
  Lying: MoveHorizontal,
  Globe: Globe,
  MapPin: MapPin,
  BookOpen: BookOpen,
  User: User,
  Clock: Clock,
  Compass: Compass,
};

function GrammarIcon({ icon }: { icon: string }) {
  const IconComponent = ICON_MAP[icon];
  if (IconComponent) {
    return (
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10">
        <IconComponent className="h-4 w-4 text-zinc-300" />
      </span>
    );
  }
  return <span className="text-xl" aria-hidden="true">{icon}</span>;
}

export function VisualPairCard({ card }: { card: VisualGrammarCard }) {
  const { voiceGender, jaVoiceStyle, resolveLanguage } = useLanguageContext();
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [drillMode, setDrillMode] = useState(false);
  const [drillAnswer, setDrillAnswer] = useState<string | null>(null);
  const [drillCorrect, setDrillCorrect] = useState<boolean | null>(null);
  const [xp, setXp] = useState(0);

  const isArabic = card.languageCode === "ar";
  const isJapanese = card.languageCode === "ja";

  async function handleSpeak(text: string, key: string) {
    if (speakingKey === key) return;
    setSpeakingKey(key);
    try {
      const lang = resolveLanguage();
      await playNativeSpeech({ text, languageCode: lang.code, voiceGender, jaVoiceStyle });
    } catch {
      // ignore
    } finally {
      setSpeakingKey(null);
    }
  }

  function startDrill() {
    setDrillMode(true);
    setDrillAnswer(null);
    setDrillCorrect(null);
  }

  function answerDrill(choice: "left" | "right") {
    if (drillAnswer) return;
    setDrillAnswer(choice);
    const correct = choice === card.drillAnswer;
    setDrillCorrect(correct);
    if (correct) setXp((prev) => prev + 10);
  }

  function resetDrill() {
    setDrillAnswer(null);
    setDrillCorrect(null);
  }

  function renderColumn(column: typeof card.leftColumn, side: "left" | "right") {
    const isLeft = side === "left";
    const columnClasses = isLeft
      ? "bg-emerald-950/55 backdrop-blur-xl border border-emerald-400/30"
      : "bg-amber-950/55 backdrop-blur-xl border border-amber-400/30";
    const headerColor = isLeft ? "text-emerald-300" : "text-[var(--accent-primary)]";
    const badgeBorder = isLeft ? "border-emerald-400/30" : "border-amber-400/30";

    return (
      <div className={`flex-1 rounded-[0.25rem] border-2 p-4 ${columnClasses}`}>
        <div className="mb-3 flex items-center gap-2">
          <span className={`rounded-[0.2rem] border-2 px-2 py-0.5 text-xs font-bold uppercase tracking-[0.08em] ${badgeBorder} bg-zinc-950/50 ${headerColor}`}>
            {column.badge}
          </span>
        </div>
        <p className={`mb-3 text-xs font-bold uppercase tracking-[0.08em] ${headerColor}`}>{column.ruleHint}</p>
        <div className="space-y-2">
          {column.items.map((item, i) => {
            const key = `${card.id}-${side}-${i}`;
            const speaking = speakingKey === key;
            const articleColor =
              item.article === "der" ? "text-blue-400" :
              item.article === "die" ? "text-red-400" :
              item.article === "das" ? "text-green-400" : "text-zinc-300";
            return (
              <div
                key={i}
                className="rounded-[0.25rem] border border-white/10 bg-zinc-950/50 py-2.5 px-3.5"
              >
                <div className="flex items-start gap-2">
                  <GrammarIcon icon={item.icon} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {item.article ? (
                        <span className={`text-sm font-bold ${articleColor}`}>{item.article}</span>
                      ) : null}
                      <span className="font-bold text-white">{item.term}</span>
                    </div>
                    <p className="text-xs text-zinc-300">{item.translation}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSpeak(item.exampleSentence, key)}
                    aria-label={speaking ? `Stop: ${item.exampleSentence}` : `Play: ${item.exampleSentence}`}
                    className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-white/10 transition-colors ${speaking ? "bg-zinc-950/50 text-[var(--accent-primary)]" : "bg-zinc-950/50 text-white hover:bg-[var(--accent-primary)] hover:text-zinc-950"}`}
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <p
                  dir={isArabic ? "rtl" : undefined}
                  lang={isArabic ? "ar" : isJapanese ? "ja" : card.languageCode}
                  className={`mt-1.5 text-xs leading-relaxed text-white ${isArabic ? "font-arabic text-sm" : ""}`}
                >
                  {item.exampleSentence}
                </p>
                <p className="mt-0.5 text-xs text-zinc-300">{item.exampleTranslation}</p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[0.5rem] border-2 border-white/15 bg-zinc-900/45 backdrop-blur-xl p-4 shadow-hard sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xl uppercase leading-none tracking-tight text-white">{card.title}</h3>
          <p className="mt-1 text-xs text-zinc-300">{card.subtitle}</p>
        </div>
        <span className="rounded-[0.2rem] border border-white/15 bg-zinc-950/50 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.08em] text-zinc-300">
          {card.level}
        </span>
      </div>

      <div className={`flex flex-col gap-3 ${isArabic ? "md:flex-row-reverse" : "md:flex-row"}`}>
        {renderColumn(card.leftColumn, "left")}
        {renderColumn(card.rightColumn, "right")}
      </div>

      {/* 8-Item Quick Drill */}
      <div className="mt-4 rounded-b-[0.5rem] border-t border-white/10 bg-zinc-950/50 p-4">
        {!drillMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-[0.08em] text-white">8-Item Quick Drill</span>
            </div>
            <button
              type="button"
              onClick={startDrill}
              className="btn btn-primary min-h-[36px] text-xs"
            >
              Start Drill
            </button>
          </div>
        ) : (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[0.08em] text-white">Quick Drill</span>
              <span className="text-xs font-bold text-zinc-300">XP: {xp}</span>
            </div>
            <p
              dir={isArabic ? "rtl" : undefined}
              className={`mb-3 text-base font-bold text-white ${isArabic ? "font-arabic text-xl" : ""}`}
            >
              {card.drillPrompt}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => answerDrill("left")}
                disabled={!!drillAnswer}
                className={`min-h-[44px] rounded-[0.25rem] border-2 px-3 py-2 text-sm font-bold transition-colors ${
                  drillAnswer === "left"
                    ? drillCorrect
                      ? "border-green-500 bg-green-500/30 text-white"
                      : "border-[#DC2626] bg-[#DC2626]/10 text-white"
                    : "border-white/15 bg-zinc-950/50 text-white hover:border-white/30"
                }`}
              >
                {card.drillLeft}
                {drillAnswer === "left" && drillCorrect && <CheckCircle2 className="ml-2 inline h-4 w-4 text-emerald-400" />}
                {drillAnswer === "left" && !drillCorrect && <XCircle className="ml-2 inline h-4 w-4 text-white" />}
              </button>
              <button
                type="button"
                onClick={() => answerDrill("right")}
                disabled={!!drillAnswer}
                className={`min-h-[44px] rounded-[0.25rem] border-2 px-3 py-2 text-sm font-bold transition-colors ${
                  drillAnswer === "right"
                    ? drillCorrect
                      ? "border-green-500 bg-green-500/30 text-white"
                      : "border-[#DC2626] bg-[#DC2626]/10 text-white"
                    : "border-white/15 bg-zinc-950/50 text-white hover:border-white/30"
                }`}
              >
                {card.drillRight}
                {drillAnswer === "right" && drillCorrect && <CheckCircle2 className="ml-2 inline h-4 w-4 text-emerald-400" />}
                {drillAnswer === "right" && !drillCorrect && <XCircle className="ml-2 inline h-4 w-4 text-white" />}
              </button>
            </div>
            {drillAnswer && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <p className={`text-xs font-bold ${drillCorrect ? "text-emerald-400" : "text-white"}`}>
                  {drillCorrect ? "Correct! +10 XP" : `Wrong! The answer is ${card.drillAnswer === "left" ? card.drillLeft : card.drillRight}`}
                </p>
                <button
                  type="button"
                  onClick={resetDrill}
                  className="inline-flex items-center gap-1 text-xs font-bold text-zinc-300 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" /> Try again
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
