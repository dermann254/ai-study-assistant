import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Mock Audio constructor that returns our fake audio element
function mockAudio() {
  return {
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    onended: null as (() => void) | null,
    onerror: null as (() => void) | null,
    src: "",
    volume: 1,
    playbackRate: 1,
    currentTime: 0,
    preservesPitch: true,
    webkitPreservesPitch: true,
    preload: "auto",
  };
}

let windowRef: any;

beforeEach(() => {
  vi.resetModules();
  const synth = {
    voices: [] as { name: string; lang: string }[],
    getVoices: function () {
      return [...synth.voices];
    },
    cancel: vi.fn(),
    speak: vi.fn(),
  };
  windowRef = {
    Audio: mockAudio,
    speechSynthesis: synth,
    SpeechSynthesisUtterance: function (text: string) {
      return { text, voice: null, lang: "", rate: 1, pitch: 1, onend: null, onerror: null };
    },
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: any) => clearTimeout(id),
  };
  // @ts-ignore
  globalThis.window = windowRef;
  // speakInBrowser calls SpeechSynthesisUtterance as a global, like a browser does.
  (globalThis as any).SpeechSynthesisUtterance = windowRef.SpeechSynthesisUtterance;
  // FileReader turns the audio blob into a data URL in speakText.
  (globalThis as any).FileReader = function (this: any) {
    this.readAsDataURL = () => {
      this.result = "data:audio/mpeg;base64,ZmFrZQ==";
      this.onloadend?.();
    };
  };
  // @ts-ignore
  globalThis.Audio = mockAudio;
  Object.defineProperty(globalThis, "navigator", {
    value: { onLine: true },
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  // @ts-ignore
  delete globalThis.window;
  delete (globalThis as any).SpeechSynthesisUtterance;
  delete (globalThis as any).FileReader;
  // @ts-ignore
  delete globalThis.Audio;
});

describe("splitForBrowserSpeech", () => {
  it("returns empty array for empty text", async () => {
    const { splitForBrowserSpeech } = await import("@/lib/speech-client");
    expect(splitForBrowserSpeech("")).toEqual([]);
    expect(splitForBrowserSpeech("   ")).toEqual([]);
  });

  it("returns single chunk for short text", async () => {
    const { splitForBrowserSpeech } = await import("@/lib/speech-client");
    expect(splitForBrowserSpeech("Hello world")).toEqual(["Hello world"]);
  });

  it("trims whitespace", async () => {
    const { splitForBrowserSpeech } = await import("@/lib/speech-client");
    expect(splitForBrowserSpeech("  Hallo   Welt  ")).toEqual(["Hallo Welt"]);
  });

  it("splits long text at sentence boundaries", async () => {
    const { splitForBrowserSpeech } = await import("@/lib/speech-client");
    const text = "First sentence. Second sentence. Third sentence.";
    const chunks = splitForBrowserSpeech(text, 30);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]).toContain("First");
  });
});

describe("pickDeviceVoice", () => {
  it("returns null for empty voice list", async () => {
    const { pickDeviceVoice } = await import("@/lib/speech-client");
    expect(pickDeviceVoice([], "de-DE")).toBeNull();
  });

  it("prefers voices matching the language", async () => {
    const { pickDeviceVoice } = await import("@/lib/speech-client");
    const voices = [
      { name: "English Voice", lang: "en-US" } as any,
      { name: "German Voice", lang: "de-DE" } as any,
    ];
    const result = pickDeviceVoice(voices, "de-DE");
    expect(result?.lang).toBe("de-DE");
  });

  it("prefers natural/neural voices", async () => {
    const { pickDeviceVoice } = await import("@/lib/speech-client");
    const voices = [
      { name: "German Basic", lang: "de-DE" } as any,
      { name: "German Neural", lang: "de-DE" } as any,
    ];
    const result = pickDeviceVoice(voices, "de-DE");
    expect(result?.name).toBe("German Neural");
  });
});

describe("speakInBrowser", () => {
  it("returns 'unavailable' when speechSynthesis is not available", async () => {
    // @ts-ignore
    delete (globalThis.window as any).speechSynthesis;
    const { speakInBrowser } = await import("@/lib/speech-client");
    const result = await speakInBrowser("Hello", "en-US");
    expect(result).toBe("unavailable");
  });

  it("returns 'unavailable' when no voices available", async () => {
    // Mock setTimeout to fire immediately so the test doesn't wait 1200ms
    (globalThis.window as any).setTimeout = (fn: () => void) => {
      fn();
      return 0;
    };
    const { speakInBrowser } = await import("@/lib/speech-client");
    const result = await speakInBrowser("Hello", "en-US");
    expect(result).toBe("unavailable");
  });

  it("returns 'started' when a voice is found", async () => {
    (globalThis.window as any).speechSynthesis.voices = [{ name: "Google English", lang: "en-US" }];
    const { speakInBrowser } = await import("@/lib/speech-client");
    const result = await speakInBrowser("Hello", "en-US");
    expect(result).toBe("started");
  });

  it("returns 'unavailable' when the utterance cannot be created", async () => {
    (globalThis.window as any).speechSynthesis.voices = [{ name: "Google English", lang: "en-US" }];
    (globalThis.window as any).SpeechSynthesisUtterance = function () {
      throw new Error("no utterance");
    };
    (globalThis as any).SpeechSynthesisUtterance = (globalThis.window as any).SpeechSynthesisUtterance;
    const { speakInBrowser } = await import("@/lib/speech-client");
    const result = await speakInBrowser("Hello", "en-US");
    expect(result).toBe("unavailable");
  });

  it("returns 'unavailable' when speak throws", async () => {
    (globalThis.window as any).speechSynthesis.voices = [{ name: "Google English", lang: "en-US" }];
    (globalThis.window as any).speechSynthesis.speak = vi.fn(() => {
      throw new Error("blocked");
    });
    const { speakInBrowser } = await import("@/lib/speech-client");
    const result = await speakInBrowser("Hello", "en-US");
    expect(result).toBe("unavailable");
  });

  it("returns 'unavailable' for empty text", async () => {
    const { speakInBrowser } = await import("@/lib/speech-client");
    const result = await speakInBrowser("", "en-US");
    expect(result).toBe("unavailable");
  });

  it("calls onEnd when the device voice never fires onend", async () => {
    vi.useFakeTimers();
    try {
      (globalThis.window as any).speechSynthesis.voices = [{ name: "Google English", lang: "en-US" }];
      const { speakInBrowser } = await import("@/lib/speech-client");
      const onEnd = vi.fn();
      const result = await speakInBrowser("Hello", "en-US", { onEnd });
      expect(result).toBe("started");
      expect(onEnd).not.toHaveBeenCalled();
      vi.advanceTimersByTime(10_000);
      expect(onEnd).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("speakText", () => {
  it("returns 'none' for empty text", async () => {
    const { speakText } = await import("@/lib/speech-client");
    const result = await speakText({ text: "", language: "de", gender: "female" });
    expect(result).toBe("none");
  });

  it("returns 'magpie' when /api/tts returns audio bytes", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "audio/mpeg" },
      blob: async () => new Blob([new Uint8Array(600)], { type: "audio/mpeg" }),
    });

    const { speakText } = await import("@/lib/speech-client");
    const result = await speakText({
      text: "Hallo!",
      language: { code: "de", name: "German", locale: "de-DE" },
      gender: "female",
    });
    expect(result).toBe("magpie");
  });

  it("returns 'browser' when offline and /api/tts fails", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("Network error"));
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      writable: true,
      configurable: true,
    });

    (globalThis.window as any).speechSynthesis.voices = [{ name: "Google German", lang: "de-DE" }];

    const { speakText } = await import("@/lib/speech-client");
    const result = await speakText({
      text: "Hallo!",
      language: { code: "de", name: "German", locale: "de-DE" },
      gender: "female",
    });
    expect(result).toBe("browser");
  });

  it("returns 'browser' when online and /api/tts returns useBrowserFallback:true", async () => {
    (globalThis.window as any).speechSynthesis.voices = [{ name: "Google German", lang: "de-DE" }];
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => "application/json" },
      json: () => Promise.resolve({ useBrowserFallback: true }),
    });

    const { speakText } = await import("@/lib/speech-client");
    const result = await speakText({
      text: "Hallo!",
      language: { code: "de", name: "German", locale: "de-DE" },
      gender: "female",
    });
    expect(result).toBe("browser");
  });
});

describe("playWav", () => {
  it("returns true when audio plays successfully", async () => {
    const { playWav } = await import("@/lib/speech-client");
    const result = await playWav("data:audio/wav;base64,fake");
    expect(result).toBe(true);
  });
});

describe("production audio regressions", () => {
 it("passes a complete audio data URL to Audio.src", async () => {
  const audio = mockAudio();
  (globalThis as any).Audio = function () { return audio; };
  global.fetch = vi.fn().mockResolvedValue({ ok: true, headers: { get: () => "audio/mpeg" }, blob: async () => new Blob(["audio"]) });
  const { speakText } = await import("@/lib/speech-client");
  expect(await speakText({ text: "Hallo", language: "de" })).toBe("magpie");
  expect(audio.src).toBe("data:audio/mpeg;base64,ZmFrZQ==");
 });
 it("does not restart speech after stop while a server request is pending", async () => {
  let resolve!: (value: unknown) => void;
  global.fetch = vi.fn(() => new Promise(r => { resolve = r; })) as any;
  const audio = mockAudio();
  (globalThis as any).Audio = function () { return audio; };
  const { speakText, stopPlayback } = await import("@/lib/speech-client");
  const pending = speakText({ text: "Hallo", language: "de" });
  stopPlayback();
  resolve({ ok: true, headers: { get: () => "audio/mpeg" }, blob: async () => new Blob(["audio"]) });
  expect(await pending).toBe("none");
  expect(audio.play).not.toHaveBeenCalled();
 });
 it("uses device fallback after online HTTP failure", async () => {
  windowRef.speechSynthesis.voices = [{ name: "German", lang: "de-DE" }];
  global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 });
  const { speakText, stopPlayback } = await import("@/lib/speech-client");
  expect(await speakText({ text: "Hallo", language: "de" })).toBe("browser");
  stopPlayback();
 });
});
