import type { ChatMessage } from "@/lib/prompt";
import { buildTutorJsonSchema } from "@/lib/prompt";

export const DEFAULT_NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
export const DEFAULT_NVIDIA_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
export const BRAIN_TIMEOUT_MS = 45_000;
export const BRAIN_MAX_TOKENS = 800;

export interface NvidiaConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function getNvidiaConfig(): NvidiaConfig {
  return {
    apiKey: process.env.NVIDIA_API_KEY?.trim() ?? "",
    baseUrl: (process.env.NVIDIA_BASE_URL?.trim() || DEFAULT_NVIDIA_BASE_URL).replace(/\/+$/, ""),
    model: process.env.NVIDIA_MODEL?.trim() || DEFAULT_NVIDIA_MODEL,
  };
}

export function isAiConfigured(): boolean {
  return Boolean(getNvidiaConfig().apiKey);
}

export class ProviderError extends Error {
  status: number;
  retryable: boolean;

  constructor(message: string, options: { status?: number; retryable?: boolean } = {}) {
    super(message);
    this.name = "ProviderError";
    this.status = options.status ?? 502;
    this.retryable = options.retryable ?? false;
  }
}

export interface ChatOptions {
  /** Adds `reviewCorrect` to the JSON schema. Never true for opening turns. */
  review: boolean;
  reasoningEffort?: "none" | "low" | "high";
  maxTokens?: number;
  timeoutMs?: number;
}

export interface ChatResult {
  content: string;
  finishReason: string | null;
}

export type ChatCompletionFn = (messages: ChatMessage[], options: ChatOptions) => Promise<ChatResult>;

/** One request to NVIDIA's OpenAI-compatible Chat Completions endpoint. */
export async function createChatCompletion(messages: ChatMessage[], options: ChatOptions): Promise<ChatResult> {
  const config = getNvidiaConfig();
  if (!config.apiKey) {
    throw new ProviderError("The NVIDIA API key is not configured.", { status: 503, retryable: false });
  }

  const body = {
    model: config.model,
    messages,
    temperature: 1,
    top_p: 0.95,
    max_tokens: options.maxTokens ?? BRAIN_MAX_TOKENS,
    stream: false,
    reasoning_effort: options.reasoningEffort ?? "none",
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "tutor_turn",
        strict: true,
        schema: buildTutorJsonSchema(options.review),
      },
    },
  };

  let response: Response;
  try {
    response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs ?? BRAIN_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    console.error(`[nvidia] chat request failed (${timedOut ? "timeout" : "network"})`);
    throw new ProviderError(timedOut ? "The tutor took too long to answer." : "Could not reach the tutor service.", {
      status: timedOut ? 504 : 502,
      retryable: true,
    });
  }

  if (!response.ok) {
    console.error(`[nvidia] chat returned HTTP ${response.status}`);
    const status = response.status;
    if (status === 401 || status === 403) {
      throw new ProviderError("NVIDIA did not accept the API key. Check NVIDIA_API_KEY in .env.local.", {
        status,
        retryable: false,
      });
    }
    if (status === 429) {
      throw new ProviderError("The NVIDIA tutor service is busy right now.", { status, retryable: true });
    }
    throw new ProviderError("The tutor service returned an error.", { status, retryable: status >= 500 || status === 408 });
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    console.error("[nvidia] chat returned a non-JSON response");
    throw new ProviderError("The tutor service returned an unreadable response.", { status: 502, retryable: true });
  }

  const choices = (payload as { choices?: unknown })?.choices;
  const first = Array.isArray(choices) ? (choices[0] as Record<string, unknown> | undefined) : undefined;
  const message = first?.message as { content?: unknown } | undefined;
  let content = "";
  if (typeof message?.content === "string") {
    content = message.content;
  } else if (Array.isArray(message?.content)) {
    content = message.content
      .map((part) => (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string" ? (part as { text: string }).text : ""))
      .join("");
  }
  const finishReason = typeof first?.finish_reason === "string" ? first.finish_reason : null;

  if (!content.trim()) {
    console.error(`[nvidia] chat returned empty content (finish_reason=${finishReason ?? "null"})`);
    throw new ProviderError("The tutor did not write a reply.", { status: 502, retryable: true });
  }
  if (finishReason === "length") {
    throw new ProviderError("The tutor's reply was cut off.", { status: 502, retryable: true });
  }
  return { content, finishReason };
}
