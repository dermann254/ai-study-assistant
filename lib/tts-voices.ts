/**
 * Native Edge Neural TTS voices for Japanese ("ja"), split by voice style.
 *
 * `standard` uses the calm, polite Neural voices at neutral prosody.
 * `anime` uses the same reliable Neural voices (Nanami / Keita) with raised
 * pitch and a slightly faster rate, so it sounds brighter and livelier.
 * The Aoi / Naoki anime voices are not offered by the Edge read-aloud endpoint
 * (they close the stream), so the anime style starts with Nanami / Keita and
 * keeps a neutral-prosody retry as a fallback.
 *
 * Each entry returns the voice name plus the prosody (`pitch`, `rate`) to pass
 * to msedge-tts `toStream(text, { pitch, rate })`.
 */

/** Edge TTS voice mapping: locale -> { female voice ID, male voice ID } */
export const EDGE_VOICE_MAP: Record<string, { female: string; male: string }> = {
  "de-DE": { female: "de-DE-KatjaNeural", male: "de-DE-ConradNeural" },
  "fr-FR": { female: "fr-FR-DeniseNeural", male: "fr-FR-HenriNeural" },
  "es-ES": { female: "es-ES-ElviraNeural", male: "es-ES-AlvaroNeural" },
  "it-IT": { female: "it-IT-ElsaNeural", male: "it-IT-DiegoNeural" },
  "pt-BR": { female: "pt-BR-FranciscaNeural", male: "pt-BR-AntonioNeural" },
  "ja-JP": { female: "ja-JP-NanamiNeural", male: "ja-JP-KeitaNeural" },
  "ar-XA": { female: "ar-SA-ZariyahNeural", male: "ar-SA-HamedNeural" },
};

export type JaVoiceStyle = "standard" | "anime";
export type JaVoiceGender = "female" | "male";

export interface JaVoicePreset {
  voice: string;
  /** Prosody pitch, e.g. "+0Hz", "+9%", "+5%". */
  pitch: string;
  /** Prosody rate, e.g. "+0%", "+5%". */
  rate: string;
  /** Fallback voice when the primary Edge voice is unavailable. */
  fallbackVoice: string;
  /** Prosody for the fallback voice. */
  fallbackPitch: string;
  fallbackRate: string;
}

export const NATIVE_VOICES: Record<
  JaVoiceStyle,
  Record<JaVoiceGender, JaVoicePreset>
> = {
  standard: {
    female: {
      voice: "ja-JP-NanamiNeural",
      pitch: "+0Hz",
      rate: "+0%",
      fallbackVoice: "ja-JP-NanamiNeural",
      fallbackPitch: "+0Hz",
      fallbackRate: "+0%",
    },
    male: {
      voice: "ja-JP-KeitaNeural",
      pitch: "+0Hz",
      rate: "+0%",
      fallbackVoice: "ja-JP-KeitaNeural",
      fallbackPitch: "+0Hz",
      fallbackRate: "+0%",
    },
  },
  anime: {
    female: {
      voice: "ja-JP-NanamiNeural",
      pitch: "+9%",
      rate: "+5%",
      fallbackVoice: "ja-JP-NanamiNeural",
      fallbackPitch: "+0Hz",
      fallbackRate: "+0%",
    },
    male: {
      voice: "ja-JP-KeitaNeural",
      pitch: "+5%",
      rate: "+5%",
      fallbackVoice: "ja-JP-KeitaNeural",
      fallbackPitch: "+0Hz",
      fallbackRate: "+0%",
    },
  },
} as const;

/**
 * Resolve the Edge TTS voice + prosody for Japanese given style and gender.
 * Falls back gracefully if the primary voice name is missing from the map.
 */
export function getJaVoicePreset(
  style: JaVoiceStyle,
  gender: JaVoiceGender,
): JaVoicePreset {
  const styleMap = NATIVE_VOICES[style];
  const preset = styleMap[gender];
  return preset ?? styleMap[gender];
}
