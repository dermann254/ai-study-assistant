import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class FakeAudio {
  static instances: FakeAudio[] = [];
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  oncanplaythrough: (() => void) | null = null;
  src: string;
  pause = vi.fn(() => {
    // Simulate a browser firing error after src teardown if listeners were not detached.
    this.onerror?.();
  });
  removeAttribute = vi.fn();
  play = vi.fn().mockResolvedValue(undefined);

  constructor(src: string) {
    this.src = src;
    FakeAudio.instances.push(this);
  }
}

let speechSpeak: ReturnType<typeof vi.fn>;
let speechCancel: ReturnType<typeof vi.fn>;
let fetchMock: ReturnType<typeof vi.fn>;

function audioResponse() {
  return {
    ok: true,
    headers: { get: () => "audio/mpeg" },
    blob: async () => new Blob(["x"], { type: "audio/mpeg" }),
  };
}

async function flush() {
  for (let i = 0; i < 12; i++) await Promise.resolve();
}

beforeEach(() => {
  vi.resetModules();
  FakeAudio.instances = [];
  speechSpeak = vi.fn();
  speechCancel = vi.fn();
  fetchMock = vi.fn().mockResolvedValue(audioResponse());

  const windowRef = {
    speechSynthesis: {
      getVoices: () => [{ name: "Test", lang: "de-DE" }],
      cancel: speechCancel,
      speak: speechSpeak,
    },
    SpeechSynthesisUtterance: function (text: string) {
      return { text, voice: null, lang: "", rate: 1, pitch: 1, onend: null, onerror: null };
    },
  };
  // @ts-expect-error test globals are Node-only
  globalThis.window = windowRef;
  // @ts-expect-error test globals are Node-only
  globalThis.Audio = FakeAudio;
  // @ts-expect-error test globals are Node-only
  globalThis.SpeechSynthesisUtterance = windowRef.SpeechSynthesisUtterance;
  // @ts-expect-error test globals are Node-only
  globalThis.fetch = fetchMock;
  globalThis.URL.createObjectURL = vi.fn(() => "blob:test-audio");
  globalThis.URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("playNativeSpeech singleton audio lock", () => {
  it("blocks duplicate triggers for the same language, voice, and text within 300ms", async () => {
    vi.useFakeTimers();
    const { playNativeSpeech } = await import("@/lib/speak");

    const first = playNativeSpeech({ text: "Hallo", languageCode: "de", voiceGender: "female" });
    const second = playNativeSpeech({ text: "Hallo", languageCode: "de", voiceGender: "female" });
    await flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(FakeAudio.instances).toHaveLength(1);

    FakeAudio.instances[0].onended?.();
    await Promise.all([first, second]);
    vi.useRealTimers();
  });

  it("detaches old audio handlers before teardown and blocks stale fetch playback", async () => {
    let resolveFirstFetch!: (value: unknown) => void;
    fetchMock
      .mockImplementationOnce(
        () => new Promise((resolve) => { resolveFirstFetch = resolve; }),
      )
      .mockResolvedValueOnce(audioResponse());
    const { playNativeSpeech } = await import("@/lib/speak");

    const first = playNativeSpeech({ text: "Bonjour", languageCode: "fr", voiceGender: "female" });
    await flush();

    const second = playNativeSpeech({ text: "Bonjour", languageCode: "fr", voiceGender: "male" });
    await flush();
    expect(FakeAudio.instances).toHaveLength(1);
    const playedAudio = FakeAudio.instances[0];

    // First request resolves late. Its token is stale, so it must not create audio.
    resolveFirstFetch(audioResponse());
    await flush();
    expect(FakeAudio.instances).toHaveLength(1);
    expect(speechSpeak).not.toHaveBeenCalled();

    // Starting a third request tears down the active audio without firing its onerror fallback.
    const third = playNativeSpeech({ text: "Hola", languageCode: "es", voiceGender: "female" });
    await flush();
    expect(playedAudio.pause).toHaveBeenCalled();
    expect(playedAudio.removeAttribute).toHaveBeenCalledWith("src");
    expect(speechSpeak).not.toHaveBeenCalled();

    FakeAudio.instances.forEach((audio) => audio.onended?.());
    await Promise.all([first, second, third]);
  });
});
