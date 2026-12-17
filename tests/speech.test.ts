import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearSpeechCaches,
  clipForSpeech,
  makeSpeechResponse,
  parseVoiceList,
  pickVoice,
  ttsPlan,
} from "@/lib/speech";

const SAMPLE_VOICES = {
  "en-US,de-DE": {
    voices: [
      "Magpie-Multilingual.EN-US.Aria",
      "Magpie-Multilingual.EN-US.Aria.Neutral",
      "Magpie-Multilingual.DE-DE.Leo.Neutral",
      "Magpie-Multilingual.DE-DE.Leo",
      "Magpie-Multilingual.DE-DE.Aria",
    ],
  },
};

const originalKey = process.env.NVIDIA_API_KEY;
const originalBase = process.env.NVIDIA_TTS_BASE_URL;
const originalVoice = process.env.NVIDIA_TTS_VOICE;

beforeEach(() => {
  delete process.env.NVIDIA_API_KEY;
  delete process.env.NVIDIA_TTS_BASE_URL;
  delete process.env.NVIDIA_TTS_VOICE;
  clearSpeechCaches();
});

afterEach(() => {
  if (originalKey === undefined) delete process.env.NVIDIA_API_KEY;
  else process.env.NVIDIA_API_KEY = originalKey;
  if (originalBase === undefined) delete process.env.NVIDIA_TTS_BASE_URL;
  else process.env.NVIDIA_TTS_BASE_URL = originalBase;
  if (originalVoice === undefined) delete process.env.NVIDIA_TTS_VOICE;
  else process.env.NVIDIA_TTS_VOICE = originalVoice;
});

describe("ttsPlan", () => {
  it("uses Magpie for its 12 locales and the browser for everything else", () => {
    expect(ttsPlan({ code: "de", name: "German", locale: "de-DE" })).toBe("magpie");
    expect(ttsPlan({ code: "es", name: "Spanish", locale: "es-ES" })).toBe("magpie");
    expect(ttsPlan({ code: "ar", name: "Arabic", locale: "ar-SA" })).toBe("magpie");
    expect(ttsPlan({ code: "nl", name: "Dutch", locale: "nl-NL" })).toBe("browser");
    expect(ttsPlan({ code: "other", name: "Klingon", locale: "tlh" })).toBe("browser");
    expect(ttsPlan({ code: "other", name: "German", locale: "de-DE" })).toBe("browser");
  });
});

describe("parseVoiceList and pickVoice", () => {
  it("flattens the comma-separated locale response into per-locale voices", () => {
    const voices = parseVoiceList(SAMPLE_VOICES);
    expect(voices["DE-DE"]).toEqual([
      "Magpie-Multilingual.DE-DE.Leo.Neutral",
      "Magpie-Multilingual.DE-DE.Leo",
      "Magpie-Multilingual.DE-DE.Aria",
    ]);
    expect(voices["EN-US"]).toHaveLength(2);
    expect(parseVoiceList(null)).toEqual({});
    expect(parseVoiceList({ bad: {} })).toEqual({});
  });

  it("prefers a base voice over an emotional style voice", () => {
    const voices = parseVoiceList(SAMPLE_VOICES);
    expect(pickVoice(voices, "de-DE")).toBe("Magpie-Multilingual.DE-DE.Leo");
    expect(pickVoice(voices, "de-de")).toBe("Magpie-Multilingual.DE-DE.Leo");
  });

  it("uses an override only when it exists for the locale", () => {
    const voices = parseVoiceList(SAMPLE_VOICES);
    expect(pickVoice(voices, "de-DE", "Magpie-Multilingual.DE-DE.Leo.Neutral")).toBe("Magpie-Multilingual.DE-DE.Leo.Neutral");
    expect(pickVoice(voices, "de-DE", "Magpie-Multilingual.DE-DE.Unknown")).toBe("Magpie-Multilingual.DE-DE.Leo");
    expect(pickVoice(voices, "de-DE", "Magpie-Multilingual.EN-US.Aria")).toBe("Magpie-Multilingual.DE-DE.Leo");
  });

  it("returns null for an unknown locale or empty list", () => {
    expect(pickVoice(parseVoiceList(SAMPLE_VOICES), "fr-FR")).toBeNull();
    expect(pickVoice({}, "de-DE")).toBeNull();
  });
});

describe("clipForSpeech", () => {
  it("keeps normal text and shortens very long text at a word boundary", () => {
    expect(clipForSpeech("  Hallo   Welt  ")).toBe("Hallo Welt");
    const long = clipForSpeech("Wort ".repeat(800));
    expect(long.length).toBeLessThanOrEqual(1901);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("makeSpeechResponse without a key", () => {
  it("asks the browser to speak Magpie locales and marks the fallback", async () => {
    const response = await makeSpeechResponse("Hallo!", { code: "de", name: "German", locale: "de-DE" });
    expect(response).toEqual({ audio: null, tts: "browser", ttsVoice: null, ttsFallback: "magpie_unavailable" });
  });

  it("uses the browser without a fallback marker for languages Magpie does not cover", async () => {
    const dutch = await makeSpeechResponse("Hallo!", { code: "nl", name: "Dutch", locale: "nl-NL" });
    expect(dutch).toEqual({ audio: null, tts: "browser", ttsVoice: null, ttsFallback: null });
    const custom = await makeSpeechResponse("nuqneH", { code: "other", name: "Klingon", locale: "tlh" });
    expect(custom).toEqual({ audio: null, tts: "browser", ttsVoice: null, ttsFallback: null });
  });
});
