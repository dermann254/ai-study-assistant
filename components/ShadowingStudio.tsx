"use client";

import { useRef, useState } from "react";
import { Mic, Play, Square } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { speakText, isRecognitionSupported, createRecognizer, type Recognizer } from "@/lib/speech-client";

interface Props {
  text: string;
  language?: { code: string; name: string; locale: string | null };
}

function normalizeWords(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function ShadowingStudio({ text, language }: Props) {
  const ctx = useLanguageContext();
  const lang = language ?? ctx.resolveLanguage();
  const [speed, setSpeed] = useState<1 | 0.75>(1);
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognizerRef = useRef<Recognizer | null>(null);
  const browserTranscriptRef = useRef("");

  const supportsBrowserSR = isRecognitionSupported();

  async function play() {
    await speakText({ text, language: lang, gender: ctx.voiceGender, rate: speed });
  }

  function startRecording() {
    setError(null);
    setTranscript("");
    browserTranscriptRef.current = "";

    if (!supportsBrowserSR) {
      setError("Voice input is not available in this browser. Type instead.");
      return;
    }

    const recognizer = createRecognizer(lang.locale ?? lang.code, {
      onInterim: (t) => {
        browserTranscriptRef.current = t;
      },
      onFinal: (t) => {
        browserTranscriptRef.current = t;
      },
      onNotice: (message) => {
        setError(message);
      },
      onEnd: () => {
        recognizerRef.current = null;
        setRecording(false);
        setTranscript(browserTranscriptRef.current.trim());
      },
    });
    if (!recognizer) {
      setError("Voice input is not available in this browser. Type instead.");
      return;
    }
    recognizerRef.current = recognizer;
    setRecording(true);
    recognizer.start();
  }

  function stopRecording() {
    recognizerRef.current?.stop();
  }

  const expectedWords = normalizeWords(text);
  const spokenWords = normalizeWords(transcript);
  const spokenSet = new Set(spokenWords);

  return (
    <div className="mt-3 rounded-xl border-2 border-white/10 bg-zinc-900/45 backdrop-blur-md border border-white/10 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-xs font-bold uppercase">Shadowing</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSpeed(1)} aria-pressed={speed === 1}>1.0x</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSpeed(0.75)} aria-pressed={speed === 0.75}>0.75x</button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={play}>
          <Play className="h-3.5 w-3.5" /> Play
        </button>
        {!recording ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={startRecording}>
            <Mic className="h-3.5 w-3.5" /> Record
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={stopRecording}>
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
        )}
      </div>
      {error ? <p className="mt-2 text-xs text-red-400">{error}</p> : null}
      {transcript ? (
        <div className="mt-3">
          <p className="text-xs font-bold">Target</p>
          <p className="mt-1 text-sm leading-relaxed">
            {expectedWords.map((word, i) => (
              <span key={i} className={spokenSet.has(word) ? "text-emerald-400 font-bold" : "text-red-400"}>
                {word}{" "}
              </span>
            ))}
          </p>
          <p className="mt-2 text-xs font-bold">You said</p>
          <p className="mt-1 text-sm leading-relaxed text-white/60">{transcript}</p>
        </div>
      ) : null}
    </div>
  );
}
