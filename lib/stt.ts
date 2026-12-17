import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

export type SttProvider = "groq" | "openai" | "custom" | "nvidia";

export type SttConfig =
  | {
      provider: "groq" | "openai" | "custom";
      endpoint: string;
      apiKey: string;
      model: string;
    }
  | {
      provider: "nvidia";
      server: string;
      functionId: string;
      apiKey: string;
      model: string;
    };

export class SttError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "SttError";
    this.status = status;
  }
}

export const DEFAULT_NVIDIA_STT_SERVER = "grpc.nvcf.nvidia.com:443";
export const DEFAULT_NVIDIA_STT_FUNCTION_ID = "b702f636-f60c-4a3d-a6f4-f3568c13bd7d";
export const DEFAULT_NVIDIA_STT_MODEL = "whisper-large-v3-multi-asr-offline-asr-bls-ensemble";

function trimmedEnv(name: string): string {
  return process.env[name]?.trim() ?? "";
}

export function getSttConfig(): SttConfig | null {
  const groqKey = trimmedEnv("GROQ_API_KEY");
  if (groqKey) {
    const base = (trimmedEnv("GROQ_STT_BASE_URL") || "https://api.groq.com/openai/v1").replace(/\/+$/, "");
    return {
      provider: "groq",
      endpoint: `${base}/audio/transcriptions`,
      apiKey: groqKey,
      model: trimmedEnv("GROQ_STT_MODEL") || "whisper-large-v3-turbo",
    };
  }

  const openaiKey = trimmedEnv("OPENAI_API_KEY");
  if (openaiKey) {
    const base = (trimmedEnv("OPENAI_STT_BASE_URL") || "https://api.openai.com/v1").replace(/\/+$/, "");
    return {
      provider: "openai",
      endpoint: `${base}/audio/transcriptions`,
      apiKey: openaiKey,
      model: trimmedEnv("OPENAI_STT_MODEL") || "whisper-1",
    };
  }

  const customUrl = trimmedEnv("STT_API_URL");
  if (customUrl) {
    const endpoint = customUrl.endsWith("/audio/transcriptions")
      ? customUrl
      : `${customUrl.replace(/\/+$/, "")}/audio/transcriptions`;
    return {
      provider: "custom",
      endpoint,
      apiKey: trimmedEnv("STT_API_KEY"),
      model: trimmedEnv("STT_MODEL") || "whisper-1",
    };
  }

  const nvidiaKey = trimmedEnv("NVIDIA_API_KEY");
  if (nvidiaKey) {
    return {
      provider: "nvidia",
      server: trimmedEnv("NVIDIA_STT_GRPC_SERVER") || DEFAULT_NVIDIA_STT_SERVER,
      functionId: trimmedEnv("NVIDIA_STT_FUNCTION_ID") || DEFAULT_NVIDIA_STT_FUNCTION_ID,
      apiKey: nvidiaKey,
      model: trimmedEnv("NVIDIA_STT_MODEL") || DEFAULT_NVIDIA_STT_MODEL,
    };
  }

  return null;
}

const RIVA_LANGUAGE_CODES: Record<string, string> = {
  de: "de-DE",
  en: "en-US",
  sw: "sw-KE",
  es: "es-ES",
  fr: "fr-FR",
  it: "it-IT",
  pt: "pt-BR",
  nl: "nl-NL",
  sv: "sv-SE",
  no: "nb-NO",
  da: "da-DK",
  fi: "fi-FI",
  pl: "pl-PL",
  cs: "cs-CZ",
  sk: "sk-SK",
  hu: "hu-HU",
  ro: "ro-RO",
  bg: "bg-BG",
  el: "el-GR",
  tr: "tr-TR",
  ru: "ru-RU",
  uk: "uk-UA",
  hr: "hr-HR",
  sr: "sr-RS",
  ar: "ar-SA",
  he: "he-IL",
  fa: "fa-IR",
  hi: "hi-IN",
  bn: "bn-BD",
  ur: "ur-PK",
  zh: "zh-CN",
  ja: "ja-JP",
  ko: "ko-KR",
  th: "th-TH",
  vi: "vi-VN",
  id: "id-ID",
  ms: "ms-MY",
  tl: "tl-PH",
};

/** Keep language hints to a safe BCP-47 / ISO-639 code. */
export function normalizeLanguageCode(value: string): string {
  const cleaned = value.trim().toLowerCase().replace(/_/g, "-");
  if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/.test(cleaned)) return "en";
  return cleaned;
}

export function rivaLanguageCode(language: string): string {
  const normalized = normalizeLanguageCode(language);
  const base = normalized.split("-")[0];
  return RIVA_LANGUAGE_CODES[base] ?? normalized.toUpperCase();
}

export function openAiLanguageCode(language: string): string {
  return normalizeLanguageCode(language).split("-")[0];
}

interface RivaRecognitionAlternative {
  transcript?: string;
}

interface RivaRecognitionResult {
  alternatives?: RivaRecognitionAlternative[];
}

interface RivaRecognizeResponse {
  results?: RivaRecognitionResult[];
}

interface RivaRecognizeRequest {
  config: {
    language_code: string;
    max_alternatives: number;
    model: string;
  };
  audio: Buffer;
}

interface RivaClient {
  Recognize(
    request: RivaRecognizeRequest,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: (error: grpc.ServiceError | null, response: RivaRecognizeResponse) => void,
  ): void;
  close(): void;
}

type RivaClientCtor = new (address: string, credentials: grpc.ChannelCredentials) => RivaClient;

let cachedRivaCtor: RivaClientCtor | null = null;

function getRivaCtor(): RivaClientCtor {
  if (cachedRivaCtor) return cachedRivaCtor;
  const protoRoot = path.join(process.cwd(), "lib", "proto");
  const protoFile = path.join(protoRoot, "riva", "proto", "riva_asr.proto");
  const definition = protoLoader.loadSync(protoFile, {
    includeDirs: [protoRoot],
    keepCase: true,
    longs: String,
    enums: Number,
    defaults: true,
    oneofs: true,
  });
  const loaded = grpc.loadPackageDefinition(definition) as unknown as {
    nvidia?: { riva?: { asr?: { RivaSpeechRecognition?: RivaClientCtor } } };
  };
  const ctor = loaded.nvidia?.riva?.asr?.RivaSpeechRecognition;
  if (!ctor) throw new SttError("Speech transcription is not available.", 503);
  cachedRivaCtor = ctor;
  return ctor;
}

function extractRivaText(response: RivaRecognizeResponse): string {
  if (!Array.isArray(response?.results)) return "";
  return response.results
    .map((result) => result?.alternatives?.[0]?.transcript ?? "")
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function transcribeWithNvidia(
  config: Extract<SttConfig, { provider: "nvidia" }>,
  audio: Buffer,
  language: string,
): Promise<string> {
  const Ctor = getRivaCtor();
  const client = new Ctor(config.server, grpc.credentials.createSsl());
  const metadata = new grpc.Metadata();
  metadata.set("function-id", config.functionId);
  metadata.set("authorization", `Bearer ${config.apiKey}`);
  const timeoutMs = 30_000;

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const finish = (error: SttError | null, text?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        client.close();
      } catch {
        // Client already closed.
      }
      if (error) reject(error);
      else resolve(text ?? "");
    };
    const timer = setTimeout(() => {
      finish(new SttError("Voice transcription took too long. Try again or type.", 504));
    }, timeoutMs);

    try {
      client.Recognize(
        {
          config: {
            language_code: rivaLanguageCode(language),
            max_alternatives: 1,
            model: config.model,
          },
          audio,
        },
        metadata,
        { deadline: new Date(Date.now() + timeoutMs) },
        (error, response) => {
          if (error) {
            console.error("[stt] NVIDIA Riva request failed:", error.code, error.details);
            finish(new SttError("Could not transcribe that recording. Try again or type.", 502));
            return;
          }
          finish(null, extractRivaText(response));
        },
      );
    } catch (error) {
      console.error("[stt] NVIDIA Riva request could not start:", error);
      finish(new SttError("Could not start transcription. Try again or type.", 502));
    }
  });
}

async function transcribeWithOpenAiCompatible(
  config: Extract<SttConfig, { provider: "groq" | "openai" | "custom" }>,
  audio: Buffer,
  mimeType: string,
  language: string,
): Promise<string> {
  const form = new FormData();
  const extension = mimeType.includes("wav")
    ? "wav"
    : mimeType.includes("ogg")
      ? "ogg"
      : mimeType.includes("mp4") || mimeType.includes("m4a")
        ? "m4a"
        : mimeType.includes("mpeg")
          ? "mp3"
          : "webm";
  form.append("file", new Blob([new Uint8Array(audio)], { type: mimeType || "audio/wav" }), `speech.${extension}`);
  form.append("model", config.model);
  form.append("language", openAiLanguageCode(language));
  form.append("response_format", "json");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const headers: Record<string, string> = {};
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
    const response = await fetch(config.endpoint, {
      method: "POST",
      headers,
      body: form,
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(`[stt] ${config.provider} transcription failed:`, response.status, detail.slice(0, 300));
      throw new SttError("Could not transcribe that recording. Try again or type.", response.status === 429 ? 429 : 502);
    }
    const data = (await response.json()) as { text?: unknown };
    return typeof data.text === "string" ? data.text.replace(/\s+/g, " ").trim() : "";
  } catch (error) {
    if (error instanceof SttError) throw error;
    console.error(`[stt] ${config.provider} transcription request failed:`, error);
    if (error instanceof Error && error.name === "AbortError") {
      throw new SttError("Voice transcription took too long. Try again or type.", 504);
    }
    throw new SttError("Could not reach the transcription service. Try again or type.", 502);
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribeAudio(input: {
  audio: Buffer;
  mimeType?: string;
  language?: string;
}): Promise<string> {
  const config = getSttConfig();
  if (!config) throw new SttError("Server transcription is not configured.", 503);
  if (input.audio.length === 0) throw new SttError("No audio was recorded.", 400);

  const language = normalizeLanguageCode(input.language ?? "en");
  const mimeType = input.mimeType?.trim() || "audio/wav";

  if (config.provider === "nvidia") {
    return transcribeWithNvidia(config, input.audio, language);
  }
  return transcribeWithOpenAiCompatible(config, input.audio, mimeType, language);
}
