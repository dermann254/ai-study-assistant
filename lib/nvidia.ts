import fs from "node:fs";
import path from "node:path";
import { getNvidiaConfig } from "@/lib/ai";

export interface SceneAnalysis {
  scene: string;
  characters: string[];
  scenario: string;
  vocabulary: string[];
  openingLine?: string;
  openingLineEnglish?: string;
}

export interface RoleplayCorrection {
  said: string;
  fix: string;
  why: string;
}

export interface RoleplayTurnResult {
  reply: string;
  replyEnglish: string;
  corrections: RoleplayCorrection[];
}

export interface OcrTopic {
  title: string;
  text: string;
}

export interface OcrPageResult {
  text: string;
  topics: OcrTopic[];
  scene: string;
  vocabulary: string[];
}

const BRAIN_TIMEOUT_MS = 60_000;

function config() {
  return getNvidiaConfig();
}

function mapNvidiaStatus(status: number): string {
  switch (status) {
    case 400: return "The request was malformed. Check the input and try again.";
    case 401: return "NVIDIA did not accept the API key. Check NVIDIA_API_KEY in .env.local.";
    case 403: return "NVIDIA rejected the request (access denied). Check your plan/quota.";
    case 429: return "The NVIDIA tutor service is busy right now. Try again in a moment.";
    case 500: return "The NVIDIA tutor service had an internal error. Try again later.";
    case 502: return "The NVIDIA tutor service could not be reached.";
    case 503: return "The NVIDIA tutor service is unavailable right now.";
    case 504: return "The tutor request timed out. Try again.";
    default: return `The tutor service returned error ${status}.`;
  }
}

export async function chatCompletion(
  messages: Array<{ role: string; content: unknown }>,
  maxTokens = 900,
  options: { model?: string; timeoutMs?: number; temperature?: number } = {},
): Promise<string> {
  const cfg = config();
  if (!cfg.apiKey) {
    throw new Error("The NVIDIA API key is not configured.");
  }
  let response: Response;
  try {
    response = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: options.model || cfg.model,
        messages,
        temperature: options.temperature ?? 0.7,
        top_p: 0.95,
        max_tokens: maxTokens,
        stream: false,
        reasoning_effort: "none",
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? BRAIN_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    throw new Error(timedOut ? "The tutor took too long to answer." : `Could not reach the tutor service. ${timedOut ? "(timeout)" : ""}`);
  }
  const status = response.status;
  if (!response.ok) {
    const bodyText = await response.text();
    console.error(`[nvidia] chat returned HTTP ${status}: ${bodyText.slice(0, 200)}`);
    const msg = mapNvidiaStatus(status);
    throw new Error(`${msg} (status ${status})`);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The tutor service returned an unreadable response.");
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
  if (!content.trim()) throw new Error("The tutor did not write a reply.");
  return content;
}

function extractJson(raw: string): string {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) throw new Error("The reply was not JSON.");
  return text.slice(first, last + 1);
}

/** Generic JSON-mode completion used by the Library Study Coach. */
export async function nvidiaJsonCompletion(
  messages: Array<{ role: string; content: unknown }>,
  maxTokens = 1600,
  options: { model?: string; timeoutMs?: number } = {},
): Promise<string> {
  return chatCompletion(messages, maxTokens, options);
}

export function extractJsonFromReply(raw: string): string {
  return extractJson(raw);
}

function visionModel(): string {
  const cfg = config();
  return process.env.NVIDIA_VISION_MODEL?.trim() || cfg.model;
}

/** Turn a data URL, http URL, public path or raw base64 string into a vision content URL. */
export function resolveImageUrl(value: string, mimeType = "image/jpeg"): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error("The uploaded image is empty.");
  if (/^data:image\//i.test(trimmed) || /^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) {
    try {
      const ext = path.extname(trimmed).toLowerCase().replace(".", "") || "jpeg";
      const mime =
        ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : ext === "gif" ? "image/gif" : "image/jpeg";
      const filePath = path.join(process.cwd(), "public", trimmed.replace(/^\//, ""));
      const buffer = fs.readFileSync(filePath);
      return `data:${mime};base64,${buffer.toString("base64")}`;
    } catch (err) {
      throw new Error(`Could not read local image ${trimmed}: ${err instanceof Error ? err.message : err}`);
    }
  }
  const cleaned = trimmed.replace(/\s+/g, "");
  return `data:${mimeType || "image/jpeg"};base64,${cleaned}`;
}

export async function analyzeScene(
  imageBase64OrUrl: string,
  level = "B1",
  languageName = "German",
  jokeLevel = "playful",
  mimeType = "image/jpeg",
): Promise<SceneAnalysis> {
  const resolved = resolveImageUrl(imageBase64OrUrl, mimeType);
  const imagePart = { type: "image_url", image_url: { url: resolved } };
  const humor =
    jokeLevel === "spicy"
      ? "Use lively, cheeky but friendly humor."
      : jokeLevel === "soft"
        ? "Keep humor gentle and warm."
        : "Use light, playful humor.";

  const messages = [
    {
      role: "system",
      content: `You are a ${languageName} language tutor. Look carefully at the uploaded photo. Identify the real objects, brands, signs, people and setting that are visible. Build a realistic roleplay scenario around what is actually in the photo (for example, if the photo shows a bottle of Tusker Malt beer, set the scene at a lively bar or restaurant). Return ONLY valid JSON with keys: scene (short English description of what is visible), characters (array of character names or roles), scenario (one or two English sentences describing the roleplay scenario and the learner's role, calibrated to CEFR level ${level} for ${languageName}), vocabulary (array of 5-8 useful ${languageName} words related to the scene), openingLine (the tutor's first in-character line in ${languageName}, up to 60 words, at CEFR level ${level}, referring to something visible in the photo and inviting the learner to reply), openingLineEnglish (one-sentence English gloss of openingLine). ${humor} Keep everything friendly and safe.`,
    },
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `Target language: ${languageName}. CEFR level: ${level}. Joke level: ${jokeLevel}. Describe this photo, create the roleplay scenario and write the opening line.`,
        },
        imagePart,
      ],
    },
  ];

  const raw = await chatCompletion(messages, 800, { model: visionModel() });
  let data: unknown;
  try {
    data = JSON.parse(extractJson(raw));
  } catch {
    throw new Error("The scene analysis was not readable.");
  }
  const obj = data as Record<string, unknown>;
  const openingLine = typeof obj.openingLine === "string" ? obj.openingLine.trim() : "";
  const openingLineEnglish = typeof obj.openingLineEnglish === "string" ? obj.openingLineEnglish.trim() : "";
  return {
    scene: typeof obj.scene === "string" ? obj.scene : "",
    characters: Array.isArray(obj.characters) ? (obj.characters.filter((x) => typeof x === "string") as string[]) : [],
    scenario: typeof obj.scenario === "string" ? obj.scenario : "",
    vocabulary: Array.isArray(obj.vocabulary) ? (obj.vocabulary.filter((x) => typeof x === "string") as string[]) : [],
    ...(openingLine ? { openingLine } : {}),
    ...(openingLineEnglish ? { openingLineEnglish } : {}),
  };
}

export async function roleplayTurn(params: {
  level: string;
  scenario: string;
  languageName: string;
  nativeLanguage?: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  userText: string;
  image?: string | null;
  mimeType?: string;
  jokeLevel?: string;
  kickoff?: boolean;
}): Promise<RoleplayTurnResult> {
  const { level, scenario, languageName, nativeLanguage = "English", history, userText, image, mimeType = "image/jpeg", jokeLevel = "playful", kickoff } = params;
  const humor =
    jokeLevel === "spicy"
      ? "Use lively, cheeky but friendly humor to funny phrasing mistakes without interrupting the flow."
      : jokeLevel === "soft"
        ? "Use gentle, warm humor when it fits."
        : "Use light, friendly humor to funny phrasing mistakes without interrupting the flow.";
  const messages: Array<{ role: string; content: unknown }> = [
    {
      role: "system",
      content: `You are a friendly character in a roleplay. You speak ${languageName}. Scenario: ${scenario || "a realistic everyday situation based on the photo"}. CEFR level: ${level}. The learner speaks ${languageName} and English. Understand mixed English and ${languageName} input seamlessly. Stay in character. ${humor} Look at the attached scene photo when it is present and refer to things visible in it. ${
        kickoff
          ? "This is the opening turn: start the roleplay immediately with a lively in-character opening line that mentions something visible in the photo and invites the learner to answer. Do not add corrections."
          : "Reply to the learner's message in character."
      } Reply in ${languageName} (short, up to 60 words). Also give a one-sentence English gloss in replyEnglish. Silently log up to 3 corrections in corrections array with said, fix, why. Write the why explanation in ${nativeLanguage}. Return only JSON: {reply, replyEnglish, corrections}.`,
    },
  ];
  for (const h of history.slice(-10)) {
    messages.push({ role: h.role === "assistant" ? "assistant" : "user", content: h.text });
  }

  let imageUrl: string | null = null;
  if (image && image.trim()) {
    try {
      imageUrl = resolveImageUrl(image, mimeType);
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : "Could not read the uploaded image.");
    }
  }

  const promptText = userText.trim();
  if (imageUrl) {
    messages.push({
      role: "user",
      content: [
        {
          type: "text",
          text: promptText || "Here is the scene photo. Start the roleplay now with your opening line.",
        },
        { type: "image_url", image_url: { url: imageUrl } },
      ],
    });
  } else if (promptText) {
    messages.push({ role: "user", content: promptText });
  } else if (kickoff) {
    messages.push({ role: "user", content: "Start the roleplay now with your opening line." });
  }

  const raw = await chatCompletion(messages, 700, { model: imageUrl ? visionModel() : undefined });
  let data: unknown;
  try {
    data = JSON.parse(extractJson(raw));
  } catch {
    throw new Error("The roleplay reply was not readable.");
  }
  const obj = data as Record<string, unknown>;
  const corrections = Array.isArray(obj.corrections)
    ? (obj.corrections as unknown[])
        .map((c) => {
          const o = c as Record<string, unknown>;
          return {
            said: typeof o?.said === "string" ? o.said : "",
            fix: typeof o?.fix === "string" ? o.fix : "",
            why: typeof o?.why === "string" ? o.why : "",
          };
        })
        .filter((c) => c.said && c.fix && c.why)
        .slice(0, 3)
    : [];
  const reply = typeof obj.reply === "string" ? obj.reply.trim() : "";
  if (!reply) throw new Error("The tutor did not write a reply.");
  return {
    reply,
    replyEnglish: typeof obj.replyEnglish === "string" ? obj.replyEnglish.trim() : "",
    corrections,
  };
}

export async function visionOcrPage(imageDataUrl: string, level = "B1", languageName = "German"): Promise<OcrPageResult> {
  const imagePart = { type: "image_url", image_url: { url: imageDataUrl } };
  const messages = [
    {
      role: "system",
      content:
        `You are a language tutor and OCR assistant. Transcribe all ${languageName} text on the textbook page accurately, including dialogues and exercises. Describe any illustrations or photos for speaking roleplay scenarios. Return only JSON with keys text, topics, scene, vocabulary. text: full transcribed ${languageName} text of the page. topics: array of 1-3 objects {title, text} grouping the page into topic chunks. scene: short English description of illustrations/photos. vocabulary: array of 5-8 words from the page in ${languageName}. Keep it friendly and level-appropriate.`,
    },
    {
      role: "user",
      content: [
        { type: "text", text: `CEFR level: ${level}. OCR this page and return structured topics.` },
        imagePart,
      ],
    },
  ];
  const raw = await chatCompletion(messages, 1200);
  let data: unknown;
  try {
    data = JSON.parse(extractJson(raw));
  } catch {
    // Some vision replies contain unescaped newlines or arrive as plain text.
    // Recover the transcription instead of failing the whole page.
    const cleaned = raw
      .replace(/^```(?:json)?/gim, "")
      .replace(/```$/gm, "")
      .trim();
    console.warn(`[ocr] vision reply was not valid JSON (${raw.length} chars): ${raw.slice(0, 120).replace(/\s+/g, " ")}`);
    const textStart = raw.match(/"text"\s*:\s*"/);
    let recovered = "";
    if (textStart && textStart.index !== undefined) {
      let body = raw.slice(textStart.index + textStart[0].length);
      const nextField = body.match(/"\s*,\s*"(?:topics|scene|vocabulary)"/);
      if (nextField && nextField.index !== undefined) {
        body = body.slice(0, nextField.index);
      } else {
        body = body.replace(/"\s*\}\s*$/, "");
      }
      recovered = body
        .replace(/\\n/g, "\n")
        .replace(/\\t/g, "\t")
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\")
        .trim();
    } else if (cleaned && !cleaned.startsWith("{") && !cleaned.startsWith("[")) {
      recovered = cleaned;
    }
    if (!recovered) {
      throw new Error("The OCR result was not readable.");
    }
    const recoveredTopics = recovered
      .split(/\n{2,}/)
      .map((part) => part.trim())
      .filter((part) => part.length > 20)
      .slice(0, 3)
      .map((part) => ({ title: part.split("\n")[0].slice(0, 80), text: part }));
    return {
      text: recovered,
      topics: recoveredTopics,
      scene: "",
      vocabulary: [],
    };
  }
  const obj = data as Record<string, unknown>;
  const topics = Array.isArray(obj.topics)
    ? (obj.topics as unknown[])
        .map((t) => {
          const o = t as Record<string, unknown>;
          return {
            title: typeof o?.title === "string" ? o.title : "Page",
            text: typeof o?.text === "string" ? o.text : "",
          };
        })
        .filter((t) => t.text.trim().length > 0)
    : [];
  return {
    text: typeof obj.text === "string" ? obj.text : "",
    topics,
    scene: typeof obj.scene === "string" ? obj.scene : "",
    vocabulary: Array.isArray(obj.vocabulary) ? obj.vocabulary.filter((x) => typeof x === "string") as string[] : [],
  };
}
