"use client";

import { useRef, useState } from "react";
import { Mic, Play, Square } from "lucide-react";
import { useLanguageContext } from "@/lib/language-context";
import { speakText } from "@/lib/speech-client";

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
  const [transcribing, setTranscribing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function play() {
    await speakText({ text, language: lang, gender: ctx.voiceGender, rate: speed });
  }

  async function startRecording() {
    setError(null);
    setTranscript("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "shadow.webm");
          form.append("language", lang.code);
          const res = await fetch("/api/stt", { method: "POST", body: form });
          const json = await res.json();
          if (!res.ok) throw new Error(json?.error ?? "Transcription failed.");
          setTranscript(String(json.text ?? ""));
        } catch (e) {
          setError(e instanceof Error ? e.message : "Transcription failed.");
        } finally {
          setTranscribing(false);
        }
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Microphone permission was denied.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  const expectedWords = normalizeWords(text);
  const spokenWords = normalizeWords(transcript);
  const spokenSet = new Set(spokenWords);

  return (
    <div className="mt-3 rounded-xl border-2 border-ink bg-canvas p-3">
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
      {transcribing ? <p className="mt-2 text-xs text-ink-soft">Transcribing…</p> : null}
      {error ? <p className="mt-2 text-xs text-coral-deep">{error}</p> : null}
      {transcript ? (
        <div className="mt-3">
          <p className="text-xs font-bold">Target</p>
          <p className="mt-1 text-sm leading-relaxed">
            {expectedWords.map((word, i) => (
              <span key={i} className={spokenSet.has(word) ? "text-mint-deep font-bold" : "text-coral-deep"}>
                {word}{" "}
              </span>
            ))}
          </p>
          <p className="mt-2 text-xs font-bold">You said</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">{transcript}</p>
        </div>
      ) : null}
    </div>
  );
}
