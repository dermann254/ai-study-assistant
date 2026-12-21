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

  it("returns 'unavailable' for empty text", async () => {
    const { speakInBrowser } = await import("@/lib/speech-client");
    const result = await speakInBrowser("", "en-US");
    expect(result).toBe("unavailable");
  });
});

describe("speakText", () => {
  it("returns 'none' for empty text", async () => {
    const { speakText } = await import("@/lib/speech-client");
    const result = await speakText({ text: "", language: "de", gender: "female" });
    expect(result).toBe("none");
  });

  it("returns 'magpie' when /api/tts returns audio", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          fallback: false,
          audio: btoa("fake mp3"),
          locale: "de-DE",
        }),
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

  it("returns 'none' when online and /api/tts returns fallback:true", async () => {
    // Mock setTimeout to fire immediately so speakInBrowser doesn't wait 1200ms
    (globalThis.window as any).setTimeout = (fn: () => void) => {
      fn();
      return 0;
    };
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          fallback: true,
          locale: "de-DE",
        }),
    });

    const { speakText } = await import("@/lib/speech-client");
    const result = await speakText({
      text: "Hallo!",
      language: { code: "de", name: "German", locale: "de-DE" },
      gender: "female",
    });
    expect(result).toBe("none");
  });
});

describe("playWav", () => {
  it("returns true when audio plays successfully", async () => {
    const { playWav } = await import("@/lib/speech-client");
    const result = await playWav("data:audio/wav;base64,fake");
    expect(result).toBe(true);
  });
});
