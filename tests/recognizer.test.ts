import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LISTEN_MAX_MS, LISTEN_RESTART_DELAY_MS, createRecognizer } from "@/lib/speech-client";

type ResultLike = { transcript: string; isFinal: boolean };

class FakeRecognition {
  static instances: FakeRecognition[] = [];
  lang = "";
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onresult: ((event: { resultIndex: number; results: ArrayLike<unknown> }) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;
  started = false;
  stopCalls = 0;
  abortCalls = 0;
  private runResults: ResultLike[] = [];

  constructor() {
    FakeRecognition.instances.push(this);
  }

  start() {
    this.started = true;
  }

  stop() {
    this.stopCalls += 1;
    this.onend?.();
  }

  abort() {
    this.abortCalls += 1;
    this.onend?.();
  }

  emit(results: ResultLike[]) {
    this.runResults.push(...results);
    const list = this.runResults.map((result) => {
      const entry = [{ transcript: result.transcript }] as unknown[] & { isFinal?: boolean };
      entry.isFinal = result.isFinal;
      return entry;
    });
    this.onresult?.({ resultIndex: 0, results: list });
  }

  fail(error: string) {
    this.onerror?.({ error });
  }

  end() {
    this.onend?.();
  }
}

type WindowWithSpeech = { window?: unknown };
const originalWindow = (globalThis as WindowWithSpeech).window;

function makeRecognizer() {
  const events = {
    interim: [] as string[],
    final: [] as string[],
    notices: [] as string[],
    ended: 0,
  };
  const recognizer = createRecognizer("de-DE", {
    onInterim: (text) => events.interim.push(text),
    onFinal: (text) => events.final.push(text),
    onNotice: (message) => events.notices.push(message),
    onEnd: () => {
      events.ended += 1;
    },
  });
  return { recognizer, events };
}

beforeEach(() => {
  FakeRecognition.instances = [];
  vi.useFakeTimers();
  Object.defineProperty(globalThis, "window", {
    value: { SpeechRecognition: FakeRecognition },
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  vi.useRealTimers();
  if (originalWindow === undefined) {
    delete (globalThis as WindowWithSpeech).window;
  } else {
    Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true, writable: true });
  }
});

describe("createRecognizer pause handling", () => {
  it("keeps listening through a pause and joins both parts", () => {
    const { recognizer, events } = makeRecognizer();
    expect(recognizer).not.toBeNull();
    recognizer!.start();
    const first = FakeRecognition.instances[0];
    expect(first.started).toBe(true);
    expect(first.continuous).toBe(true);
    expect(first.lang).toBe("de-DE");

    first.emit([{ transcript: "Gestern ich habe", isFinal: true }]);
    first.emit([{ transcript: "ein Buch", isFinal: false }]);
    // Chrome ends the run after a pause.
    first.fail("no-speech");
    first.end();

    expect(events.final).toEqual([]);
    expect(events.notices).toEqual([]);
    expect(events.ended).toBe(0);

    vi.advanceTimersByTime(LISTEN_RESTART_DELAY_MS + 1);
    expect(FakeRecognition.instances).toHaveLength(2);
    const second = FakeRecognition.instances[1];
    expect(second.started).toBe(true);
    expect(second.continuous).toBe(true);

    second.emit([{ transcript: "gelesen.", isFinal: false }]);
    recognizer!.stop();

    expect(events.final).toEqual(["Gestern ich habe ein Buch gelesen."]);
    expect(events.notices).toEqual([]);
    expect(events.ended).toBe(1);
    expect(second.stopCalls).toBe(1);
  });

  it("sends a normal final result when the learner stops", () => {
    const { recognizer, events } = makeRecognizer();
    recognizer!.start();
    const first = FakeRecognition.instances[0];
    first.emit([{ transcript: "Ich bin ins Kino gegangen.", isFinal: true }]);
    recognizer!.stop();
    expect(events.final).toEqual(["Ich bin ins Kino gegangen."]);
    expect(events.ended).toBe(1);
  });

  it("treats a stop before any words as no speech", () => {
    const { recognizer, events } = makeRecognizer();
    recognizer!.start();
    vi.advanceTimersByTime(600);
    recognizer!.stop();
    expect(events.final).toEqual([]);
    expect(events.notices).toEqual(["I did not hear words. Try again, or type instead."]);
    expect(events.ended).toBe(1);
  });

  it("does not restart after a fatal error", () => {
    const { recognizer, events } = makeRecognizer();
    recognizer!.start();
    const first = FakeRecognition.instances[0];
    first.fail("network");
    first.end();
    vi.advanceTimersByTime(LISTEN_RESTART_DELAY_MS * 5);
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(events.notices).toEqual(["This browser's voice service is unreachable (it may be blocked by a firewall or VPN). Type instead, or try Edge or Safari."]);
    expect(events.final).toEqual([]);
    expect(events.ended).toBe(1);
  });

  it("discards partial speech on abort without a notice", () => {
    const { recognizer, events } = makeRecognizer();
    recognizer!.start();
    const first = FakeRecognition.instances[0];
    first.emit([{ transcript: "halb", isFinal: false }]);
    recognizer!.abort();
    expect(events.final).toEqual([]);
    expect(events.notices).toEqual([]);
    expect(events.ended).toBe(1);
    expect(first.abortCalls).toBe(1);
    vi.advanceTimersByTime(LISTEN_MAX_MS + 100);
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it("finishes at the time limit with the words heard so far", () => {
    const { recognizer, events } = makeRecognizer();
    recognizer!.start();
    const first = FakeRecognition.instances[0];
    first.emit([{ transcript: "Ich habe eine Frage an dich.", isFinal: true }]);
    vi.advanceTimersByTime(LISTEN_MAX_MS + 10);
    expect(events.final).toEqual(["Ich habe eine Frage an dich."]);
    expect(events.ended).toBe(1);
  });
});
