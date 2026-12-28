import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let speakMock: ReturnType<typeof vi.fn>;
let createdAudio: { src: string; play: ReturnType<typeof vi.fn> } | null;

function MockAudio() {
  const audio = {
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
    src: "",
    volume: 1,
    playbackRate: 1,
    currentTime: 0,
    preservesPitch: true,
    webkitPreservesPitch: true,
    preload: "",
    onended: null as (() => void) | null,
    onerror: null as (() => void) | null,
  };
  createdAudio = audio;
  return audio;
}

beforeEach(() => {
  vi.resetModules();
  createdAudio = null;
  speakMock = vi.fn();
  const synth = {
    getVoices: () => [{ name: "Google English", lang: "en-US" }],
    cancel: vi.fn(),
    speak: speakMock,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  const Utterance = function (text: string) {
    return { text, voice: null, lang: "", rate: 1, pitch: 1, onend: null, onerror: null };
  };
  interface FakeWindow {
    speechSynthesis: {
      getVoices: () => { name: string; lang: string }[];
      cancel: ReturnType<typeof vi.fn>;
      speak: ReturnType<typeof vi.fn>;
      addEventListener: ReturnType<typeof vi.fn>;
      removeEventListener: ReturnType<typeof vi.fn>;
    };
    SpeechSynthesisUtterance: typeof Utterance;
    setTimeout: (fn: () => void) => ReturnType<typeof setTimeout>;
    clearTimeout: (id: ReturnType<typeof setTimeout>) => void;
  }

  const win: FakeWindow = {
    speechSynthesis: synth,
    SpeechSynthesisUtterance: Utterance,
    setTimeout: (fn: () => void) => setTimeout(fn, 0),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  };

  Object.defineProperty(globalThis, "window", {
    value: win,
    writable: true,
    configurable: true,
  });
  // speakInBrowser calls SpeechSynthesisUtterance as a global, like a browser does.
  Object.defineProperty(globalThis, "SpeechSynthesisUtterance", {
    value: Utterance,
    writable: true,
    configurable: true,
  });
  // playWav builds the audio element through the global Audio constructor.
  Object.defineProperty(globalThis, "Audio", {
    value: MockAudio,
    writable: true,
    configurable: true,
  });
  // FileReader turns the audio blob into a data URL inside readAudioDataUrl.
  Object.defineProperty(globalThis, "FileReader", {
    value: function FileReader(this: {
      result: unknown;
      readAsDataURL: () => void;
      onloadend?: () => void;
    }) {
      this.readAsDataURL = () => {
        this.result = "data:audio/mpeg;base64,ZmFrZQ==";
        this.onloadend?.();
      };
    },
    writable: true,
    configurable: true,
  });
  Object.defineProperty(globalThis, "navigator", {
    value: { onLine: true },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  // @ts-expect-error globalThis has no window in Node
  delete globalThis.window;
  // @ts-expect-error globalThis has no SpeechSynthesisUtterance in Node
  delete globalThis.SpeechSynthesisUtterance;
  // @ts-expect-error globalThis has no Audio in Node
  delete globalThis.Audio;
  // @ts-expect-error globalThis has no FileReader in Node
  delete globalThis.FileReader;
  // @ts-expect-error globalThis fetch is read-only
  delete globalThis.fetch;
});

const language = { code: "de", name: "German", locale: "de-DE" };

describe("playTutorSpeech (replayMessage audio handling)", () => {
  it("falls back to speechSynthesis when the audio blob is invalid", async () => {
    const json = vi.fn();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      blob: async () => ({ size: 100, type: "audio/mpeg" }),
      json,
    });
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const outcome = await playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      onEnd: vi.fn(),
      isCancelled: () => false,
    });
    expect(outcome).toBe("browser");
    expect(speakMock).toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
  });

  it("plays valid /api/tts audio and caches its data URL", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      blob: async () => ({ size: 1200, type: "audio/mpeg" }),
    });
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const onAudioUrl = vi.fn();
    const onEnd = vi.fn();
    const outcome = await playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      onAudioUrl,
      onEnd,
      isCancelled: () => false,
    });
    expect(outcome).toBe("server");
    expect(onAudioUrl).toHaveBeenCalledWith("data:audio/mpeg;base64,ZmFrZQ==");
    expect(createdAudio?.src).toBe("data:audio/mpeg;base64,ZmFrZQ==");
    expect(createdAudio?.play).toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
    expect(speakMock).not.toHaveBeenCalled();
  });

  it("calls onEnd when server audio never reports ended", async () => {
    vi.useFakeTimers();
    try {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        headers: { get: () => "audio/mpeg" },
        blob: async () => ({ size: 1200, type: "audio/mpeg" }),
      });
      const { playTutorSpeech } = await import("@/components/SessionClient");
      const onEnd = vi.fn();
      const outcome = await playTutorSpeech({
        text: "Hallo!",
        language,
        gender: "female",
        onEnd,
        isCancelled: () => false,
      });
      expect(outcome).toBe("server");
      expect(onEnd).not.toHaveBeenCalled();
      vi.advanceTimersByTime(20_000);
      expect(onEnd).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops the browser fallback when isCancelled becomes true", async () => {
    let cancelled = false;
    globalThis.fetch = vi.fn(async () => {
      cancelled = true;
      throw new Error("offline");
    }) as unknown as typeof fetch;
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      writable: true,
      configurable: true,
    });
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const onEnd = vi.fn();
    const outcome = await playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      onEnd,
      isCancelled: () => cancelled,
    });
    expect(outcome).toBeNull();
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    expect(speakMock).not.toHaveBeenCalled();
    expect(createdAudio).toBeNull();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("skips JSON parsing for non-audio responses", async () => {
    const json = vi.fn();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "application/json" },
      json,
    });
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const outcome = await playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      onEnd: vi.fn(),
      isCancelled: () => false,
    });
    expect(outcome).toBe("browser");
    expect(json).not.toHaveBeenCalled();
    expect(speakMock).toHaveBeenCalled();
  });

  it("plays a cached data URL offline without calling /api/tts", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline"));
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      writable: true,
      configurable: true,
    });
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const onAudioUrl = vi.fn();
    const outcome = await playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      audioUrl: "data:audio/mpeg;base64,AAAA",
      onAudioUrl,
      onEnd: vi.fn(),
      isCancelled: () => false,
    });
    expect(outcome).toBe("server");
    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(createdAudio?.play).toHaveBeenCalled();
    expect(createdAudio?.src).toBe("data:audio/mpeg;base64,AAAA");
    expect(onAudioUrl).not.toHaveBeenCalled();
    expect(speakMock).not.toHaveBeenCalled();
  });

  it("returns null and plays nothing when cancelled before the server audio arrives", async () => {
    let cancelled = false;
    let resolveFetch: (value: unknown) => void = () => {};
    globalThis.fetch = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    ) as unknown as typeof fetch;
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const onAudioUrl = vi.fn();
    const onEnd = vi.fn();
    const pending = playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      onAudioUrl,
      onEnd,
      isCancelled: () => cancelled,
    });
    // A newer reply or End session replaced this playback before /api/tts answered.
    cancelled = true;
    resolveFetch({ ok: true, headers: { get: () => "audio/mpeg" } });
    const outcome = await pending;
    expect(outcome).toBeNull();
    expect(createdAudio).toBeNull();
    expect(onAudioUrl).not.toHaveBeenCalled();
    expect(speakMock).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("aborts the in-flight /api/tts request when playback is replaced or stopped", async () => {
    const controller = new AbortController();
    let requestSignal: AbortSignal | undefined;
    let rejectFetch: (reason: unknown) => void = () => {};
    globalThis.fetch = vi.fn((_url: unknown, init?: RequestInit) => {
      requestSignal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        rejectFetch = reject;
      });
    }) as unknown as typeof fetch;
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const onAudioUrl = vi.fn();
    const onEnd = vi.fn();
    const pending = playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      onAudioUrl,
      onEnd,
      isCancelled: () => controller.signal.aborted,
      signal: controller.signal,
    });
    expect(requestSignal).toBeDefined();
    expect(requestSignal?.aborted).toBe(false);
    // A new reply or Stop replaces this playback token and aborts the request.
    controller.abort();
    expect(requestSignal?.aborted).toBe(true);
    rejectFetch(new DOMException("Aborted", "AbortError"));
    const outcome = await pending;
    expect(outcome).toBeNull();
    expect(createdAudio).toBeNull();
    expect(onAudioUrl).not.toHaveBeenCalled();
    expect(speakMock).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("keeps the timeout signal when no playback signal is given", async () => {
    let requestSignal: AbortSignal | undefined;
    globalThis.fetch = vi.fn((_url: unknown, init?: RequestInit) => {
      requestSignal = init?.signal ?? undefined;
      return Promise.reject(new Error("network down"));
    }) as unknown as typeof fetch;
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const outcome = await playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      onEnd: vi.fn(),
      isCancelled: () => false,
    });
    expect(requestSignal).toBeDefined();
    expect(requestSignal?.aborted).toBe(false);
    expect(outcome).toBe("browser");
  });

  it("does not start cached audio when already cancelled", async () => {
    globalThis.fetch = vi.fn();
    const { playTutorSpeech } = await import("@/components/SessionClient");
    const outcome = await playTutorSpeech({
      text: "Hallo!",
      language,
      gender: "female",
      audioUrl: "data:audio/mpeg;base64,AAAA",
      onEnd: vi.fn(),
      isCancelled: () => true,
    });
    expect(outcome).toBeNull();
    expect(createdAudio).toBeNull();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
