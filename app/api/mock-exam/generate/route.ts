export const runtime = "nodejs";
export const maxDuration = 120;

import { NextResponse } from "next/server";
import { extractJsonFromReply, nvidiaJsonCompletion } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getFallbackMockExam, DURATION, normalizeMockLevel, resolveExamBoard } from "@/lib/mock-exam-fallback";
import { hasGermanLeakInContent, antiGermanPrompt } from "@/lib/german-leak-guard";
import { hasWrongScriptInContent, antiWrongScriptPrompt } from "@/lib/wrong-script-guard";
import { parseMockExamPaper, type MockExamPaper } from "@/types/mock-exam";
import { getNvidiaConfig } from "@/lib/ai";

const NIM_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";
const NIM_TIMEOUT_MS = 35_000;

const THEMES = [
  "Public Transit & Rail Travel",
  "Remote Work & Co-Working",
  "Community Volunteering",
  "Apartment Hunting & Housing",
  "University & Campus Life",
  "Local Markets & Sustainable Food",
  "Healthcare & Pharmacy Visits",
  "Cultural Festivals & Tourism",
  "Banking & Consumer Rights",
  "Climate & Recycling",
  "Sports & Fitness Clubs",
  "Technology & Digital Life",
  "Job Interviews & Career",
  "Neighborhood Events",
  "Museum & Arts",
];

const CITIES: Record<string, string[]> = {
  de: ["Berlin", "Vienna", "Zurich"],
  fr: ["Paris", "Lyon", "Montreal"],
  es: ["Madrid", "Mexico City", "Buenos Aires"],
  it: ["Rome", "Milan", "Florence"],
  pt: ["Lisbon", "São Paulo", "Rio de Janeiro"],
  ja: ["Tokyo", "Osaka", "Kyoto"],
  ar: ["Dubai", "Cairo", "Riyadh"],
};

const EXAM_BOARDS: Record<string, string> = {
  de: "Goethe/telc/ÖSD",
  fr: "DELF/DALF/TCF",
  es: "DELE/SIELE",
  it: "CILS/CELI/PLIDA",
  pt: "CAPLE/CELPE-Bras",
  ja: "JLPT/JFT-Basic",
  ar: "ALPT/CIMA",
};

interface Body {
  languageCode?: string;
  languageName?: string;
  examBoard?: string;
  level?: string;
  excludedTopics?: string[];
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickDistinct<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

function repairJson(s: string): string {
  let t = s.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) t = fence[1].trim();
  const first = t.indexOf("{");
  const last = t.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) throw new Error("The reply was not JSON.");
  t = t.slice(first, last + 1);
  t = t.replace(/,\s*([}\]])/g, "$1");
  return t;
}

async function nimCall(system: string, user: string): Promise<Record<string, unknown>> {
  const cfg = getNvidiaConfig();
  if (!cfg.apiKey) throw new Error("NVIDIA API key not configured.");
  const doRequest = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), NIM_TIMEOUT_MS);
    try {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          model: NIM_MODEL,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          temperature: 0.7,
          top_p: 0.95,
          max_tokens: 3200,
          stream: false,
          reasoning_effort: "none",
          response_format: { type: "json_object" },
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`NIM ${res.status}: ${body.slice(0, 200)}`);
      }
      const payload = await res.json();
      const choices = payload?.choices;
      const first = Array.isArray(choices) ? choices[0] : undefined;
      const msg = first?.message;
      let content = "";
      if (typeof msg?.content === "string") content = msg.content;
      else if (Array.isArray(msg?.content)) {
        content = msg.content.map((p: any) => (typeof p?.text === "string" ? p.text : "")).join("");
      }
      if (!content.trim()) throw new Error("Empty NIM reply.");
      return JSON.parse(repairJson(content)) as Record<string, unknown>;
    } finally {
      clearTimeout(timer);
    }
  };

  return await doRequest();
}

// --- transform helpers (mirroring existing route) ---
function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim())).filter(Boolean) : [];
}

function ensureExplanation(value: unknown, options: string[], correctIndex: number): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  const correct = correctIndex >= 0 && correctIndex < options.length ? options[correctIndex] : "";
  return correct ? `The correct answer is "${correct}".` : "Go back to the text to find the correct answer.";
}

function parseCorrectIndex(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^[0-9]+$/.test(trimmed)) return Number(trimmed);
    if (/^[A-Da-d]$/.test(trimmed)) return trimmed.toUpperCase().charCodeAt(0) - 65;
  }
  return -1;
}

function normalizeAiQuestions(value: unknown, prefix: string): unknown[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: unknown[] = [];
  value.forEach((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return;
    const q = item as Record<string, unknown>;
    let id = typeof q.id === "string" && q.id.trim() ? q.id.trim() : `${prefix}${index + 1}`;
    if (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);
    const options = asStringArray(q.options ?? q.choices ?? q.answers);
    const rawCorrect = q.correctIndex ?? q.correct_index ?? q.correct;
    const correctIndex = parseCorrectIndex(rawCorrect);
    const question = typeof q.question === "string" ? q.question : typeof q.text === "string" ? q.text : "";
    result.push({
      id,
      question,
      options,
      correctIndex,
      explanation: ensureExplanation(q.explanation, options, correctIndex),
    });
  });
  return result;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
  const data = body.data as Body;
  const languageCode = (data.languageCode || "").toString().toLowerCase();
  const languageName = data.languageName || "";
  if (!languageCode || !languageName) return apiError(400, "missing_language", "languageCode and languageName are required.");
  const examBoard = data.examBoard || "";
  const level = (data.level || "B1").toString();
  const excludedTopics = Array.isArray(data.excludedTopics) ? data.excludedTopics : [];

  if (!["de", "fr", "es", "it", "pt", "ja", "ar"].includes(languageCode)) {
    return NextResponse.json({ ok: false, error: "Unsupported language code." }, { status: 400 });
  }
  if (!languageName) {
    return NextResponse.json({ ok: false, error: "languageName is required." }, { status: 400 });
  }

  const seedId = crypto.randomUUID();
  const themes = pickDistinct(THEMES, 3);
  const city = pickRandom(CITIES[languageCode] || ["Berlin"]);
  const boardLabel = examBoard || EXAM_BOARDS[languageCode] || "";

  const excludedBlock = excludedTopics.length
    ? `CRITICAL — DO NOT REUSE: The following topics were already used. You MUST generate COMPLETELY DIFFERENT content with different titles, different characters, different settings, different scenarios: ${excludedTopics.join("; ")}.`
    : "";

  const antiGerman = antiGermanPrompt(languageCode, languageName);
  const antiWrongScript = antiWrongScriptPrompt(languageCode, languageName);
  const baseSystem = `Target Language: ${languageName} (${languageCode}). Variation Seed: ${seedId}. Generate 100% original content natively in ${languageName}. ${antiGerman} ${antiWrongScript} ${excludedBlock}
Adapt to the official format of ${boardLabel} exam at level ${level}. Use culturally authentic names from the ${languageName} region. Setting city: ${city}. Themes: ${themes.join(", ")}.`;

  const nativeLanguage = "English";

  const board = resolveExamBoard(languageCode, examBoard);
  const normalizedLevel = normalizeMockLevel(level);
  const id = `mock-${languageCode}-${board.value}-${normalizedLevel}`;
  const title = `${board.label} ${normalizedLevel} Mock Exam`;
  const fallback = getFallbackMockExam(languageCode, board.value, normalizedLevel);
  const durationMinutes = fallback?.durationMinutes ?? DURATION[normalizedLevel];

  const localFallbackResponse = () => {
    if (!fallback) {
      return apiError(400, "unsupported_language", `No local exam content available for ${languageCode} at level ${normalizedLevel}. Try AI generation again.`);
    }
    const fb = parseMockExamPaper(fallback);
    if (fb.ok) {
      return NextResponse.json(fb.paper, { headers: { "X-Mock-Exam-Source": "local" } });
    }
    console.error("[mock-exam/generate] fallback exam failed validation:", fb.errors);
    return apiError(500, "exam_failed", "Could not build a valid mock exam.", true);
  };

  if (!getNvidiaConfig().apiKey) {
    console.warn("[mock-exam/generate] AI not configured, using local exam paper");
    return localFallbackResponse();
  }

  const userA = `Generate JSON for the READING + GRAMMAR section:
{
  "passageTitle": "string (in ${languageName})",
  "passageText": "string 180-260 words in ${languageName}",
  "questions": [{"id":"r1","question":"...","options":["a","b","c","d"],"correctIndex":0,"explanation":"..."}, ... 5 items],
  "gapTitle": "string",
  "gapText": "string with [1]..[5] blanks",
  "blanks": [{"blankNumber":1,"options":["a","b","c"],"correctIndex":0,"explanation":"..."}, ... 5 items]
}
The JSON MUST include these exact top-level keys: passageTitle, passageText, questions (5 items), gapTitle, gapText, blanks (5 items). Every question and every blank MUST include a short, non-empty explanation in English. All arrays MUST be non-empty. Return only valid JSON.`;

  const userB = `Generate JSON for the LISTENING section:
{
  "audioTitle": "string",
  "transcript": "string multi-speaker dialogue (host + guest) in ${languageName}, culturally authentic names, 90-170 words",
  "dialogue": [{"speaker":"...","role":"host","text":"..."},{"speaker":"...","role":"guest","text":"..."}],
  "questions": [{"id":"l1","question":"...","options":["a","b","c","d"],"correctIndex":0,"explanation":"..."}, ... 5 items]
}
Every question MUST include a short, non-empty explanation in English. The JSON MUST include these exact top-level keys: audioTitle, transcript, dialogue, questions (5 items). The transcript, dialogue and questions arrays MUST all be non-empty. Return only valid JSON.`;

  const userC = `Generate JSON for the WRITING + SPEAKING section:
{
  "writing": {"taskTitle":"non-empty string","scenario":"non-empty string","bulletPoints":["...4 items..."],"minWords":80,"maxWords":100,"sampleModelAnswer":"non-empty string in ${languageName}"},
  "speaking": {"part1":{"title":"non-empty string","scenario":"non-empty string","discussionPoints":["...3 items..."],"prepSeconds":60,"speakSeconds":180},"part2":{"title":"non-empty string","topic":"non-empty string","slidesOrPrompts":["...3 items..."],"prepSeconds":60,"speakSeconds":180},"usefulPhrases":["...5 items in ${languageName}"]}
}
Return exactly these top-level keys: writing and speaking. Every field must be non-empty and written in ${languageName}. For Japanese use character counts for minWords/maxWords. Return only valid JSON.`;

  try {
    const startedAt = Date.now();
    let [a, b, c] = await Promise.all([
      nimCall(baseSystem, userA),
      nimCall(baseSystem, userB),
      nimCall(baseSystem, userC),
    ]);

    // anti-leak and wrong-script validation for non-German
    let leakDetected = false;
    let wrongScriptDetected = false;
    if (languageCode !== "de") {
      leakDetected = hasGermanLeakInContent(a) || hasGermanLeakInContent(b) || hasGermanLeakInContent(c);
    }
    wrongScriptDetected = hasWrongScriptInContent(a, languageCode) || hasWrongScriptInContent(b, languageCode) || hasWrongScriptInContent(c, languageCode);
    if (leakDetected || wrongScriptDetected) {
      console.warn(`[mock-exam/generate] German leak or wrong script detected for ${languageCode}, retrying once`);
      const [a2, b2, c2] = await Promise.all([
        nimCall(baseSystem, userA),
        nimCall(baseSystem, userB),
        nimCall(baseSystem, userC),
      ]);
      const retryLeak = languageCode !== "de" && (hasGermanLeakInContent(a2) || hasGermanLeakInContent(b2) || hasGermanLeakInContent(c2));
      const retryWrongScript = hasWrongScriptInContent(a2, languageCode) || hasWrongScriptInContent(b2, languageCode) || hasWrongScriptInContent(c2, languageCode);
      if (!retryLeak && !retryWrongScript) {
        Object.assign(a, a2);
        Object.assign(b, b2);
        Object.assign(c, c2);
        leakDetected = false;
        wrongScriptDetected = false;
      }
    }

    // Build raw paper structure
    const buildRawPaper = (a: Record<string, unknown>, b: Record<string, unknown>, c: Record<string, unknown>) => {
    const mapBlanks = (items: unknown) =>
      Array.isArray(items)
        ? items
            .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item))
            .map((blank, index) => {
              const options = asStringArray(blank.options ?? blank.choices ?? blank.answers);
              const rawCorrect = blank.correctIndex ?? blank.correct_index ?? blank.correct;
              const correctIndex = parseCorrectIndex(rawCorrect);
              const rawNumber = blank.blankNumber ?? blank.blank_number ?? blank.number;
              return {
                blankNumber: Number.isFinite(Number(rawNumber)) && Number(rawNumber) > 0 ? Number(rawNumber) : index + 1,
                options,
                correctIndex,
                explanation: ensureExplanation(blank.explanation, options, correctIndex),
              };
            })
        : [];
    const readingRaw = a;
    const gapRaw = asRecord(readingRaw.gapFill ?? readingRaw.gap_fill ?? readingRaw.gapfill ?? readingRaw.grammar ?? {});
    const gapBlanks = Array.isArray(gapRaw.blanks) ? mapBlanks(gapRaw.blanks) : mapBlanks(readingRaw.blanks);

    const rawGapText = gapRaw.textWithBlanks ?? gapRaw.text_with_blanks ?? gapRaw.text ?? readingRaw.gapText ?? readingRaw.gap_text;
    const gapText = typeof rawGapText === "string" ? rawGapText : "";
    const rawGapTitle = gapRaw.title ?? gapRaw.gapTitle ?? gapRaw.gap_title ?? readingRaw.gapTitle ?? readingRaw.gap_title;
    const gapTitle = typeof rawGapTitle === "string" ? rawGapTitle : "";

    const bSections = asRecord(b.sections);
    const listeningRaw = asRecord(b.listening ?? bSections.listening ?? b.audio ?? b);
    const cSections = asRecord(c.sections);
    const writingSection = asRecord(c.writing ?? cSections.writing ?? c.writing_task ?? c);
    const speakingSection = asRecord(c.speaking ?? cSections.speaking ?? {});
    const dialogueTurns = Array.isArray(listeningRaw.dialogue) ? listeningRaw.dialogue : Array.isArray(listeningRaw.dialog) ? listeningRaw.dialog : [];
    const transcriptRaw = typeof listeningRaw.transcript === "string" && listeningRaw.transcript.trim()
      ? listeningRaw.transcript
      : typeof listeningRaw.text === "string" && listeningRaw.text.trim()
      ? listeningRaw.text
      : dialogueTurns
          .map((d: unknown) => {
            const turn = d as Record<string, unknown>;
            return typeof turn?.text === "string" ? turn.text : "";
          })
          .filter(Boolean)
          .join(" ");
    const listeningTitleRaw = listeningRaw.audioTitle ?? listeningRaw.audio_title ?? listeningRaw.title ?? "Listening";

    const part1Raw = asRecord(speakingSection.part1);
    const part2Raw = asRecord(speakingSection.part2);

    const prepDefault = normalizedLevel === "A1" ? 45 : normalizedLevel === "B2" ? 90 : 60;
    const speakDefault = normalizedLevel === "A1" ? 90 : normalizedLevel === "A2" ? 120 : normalizedLevel === "B2" ? 240 : 180;
    const safeSeconds = (value: unknown, min: number, fallback: number, max: number) => {
      const n = Number(value);
      if (!Number.isFinite(n) || n < min) return fallback;
      return Math.min(max, Math.round(n));
    };

    const part2Topic = typeof part2Raw.topic === "string" && part2Raw.topic.trim() ? part2Raw.topic.trim() : typeof part2Raw.title === "string" && part2Raw.title.trim() ? part2Raw.title.trim() : "Speaking topic";
    const part2Prompts = asStringArray(part2Raw.slidesOrPrompts ?? part2Raw.slides_or_prompts ?? part2Raw.slides ?? part2Raw.prompts);

    const rawPaper = {
      id,
      languageCode,
      examBoard: board.label,
      level: normalizedLevel,
      title,
      durationMinutes,
      sections: {
        reading: {
          passageTitle: typeof readingRaw.passageTitle === "string" ? readingRaw.passageTitle : "",
          passageText: typeof readingRaw.passageText === "string" ? readingRaw.passageText : "",
          questions: normalizeAiQuestions(readingRaw.questions, "r"),
          gapFill: {
            title: gapTitle,
            textWithBlanks: gapText,
            blanks: gapBlanks,
          },
        },
        listening: {
          audioTitle: typeof listeningTitleRaw === "string" ? listeningTitleRaw : "Listening",
          transcript: transcriptRaw,
          maxPlays: 2,
          questions: normalizeAiQuestions(listeningRaw.questions ?? listeningRaw.items, "l"),
          dialogue: dialogueTurns.length
            ? dialogueTurns.map((d: unknown) => {
                const turn = d as Record<string, unknown>;
                return {
                  speaker: typeof turn.speaker === "string" ? turn.speaker : "Speaker",
                  role: turn.role === "host" || turn.role === "guest" ? turn.role : "guest",
                  text: typeof turn.text === "string" ? turn.text : "",
                };
              }).filter((t: { text: string }) => t.text.trim().length > 0)
            : undefined,
        },
        writing: {
          taskTitle: typeof writingSection.taskTitle === "string" ? writingSection.taskTitle : "",
          scenario: typeof writingSection.scenario === "string" ? writingSection.scenario : "",
          bulletPoints: asStringArray(writingSection.bulletPoints ?? writingSection.bullet_points ?? writingSection.points),
          minWords: Number.isFinite(Number(writingSection.minWords)) ? Number(writingSection.minWords) : 80,
          maxWords: Number.isFinite(Number(writingSection.maxWords)) ? Number(writingSection.maxWords) : 100,
          sampleModelAnswer: typeof writingSection.sampleModelAnswer === "string" ? writingSection.sampleModelAnswer : "",
        },
        speaking: {
          part1: {
            title: typeof part1Raw.title === "string" ? part1Raw.title : "",
            scenario: typeof part1Raw.scenario === "string" ? part1Raw.scenario : "",
            discussionPoints: asStringArray(part1Raw.discussionPoints ?? part1Raw.discussion_points ?? part1Raw.points),
            prepSeconds: safeSeconds(part1Raw.prepSeconds, 10, prepDefault, 120),
            speakSeconds: safeSeconds(part1Raw.speakSeconds, 20, speakDefault, 300),
          },
          part2: {
            title: typeof part2Raw.title === "string" ? part2Raw.title.trim() : "",
            topic: part2Topic,
            slidesOrPrompts: part2Prompts,
            prepSeconds: safeSeconds(part2Raw.prepSeconds, 10, prepDefault, 120),
            speakSeconds: safeSeconds(part2Raw.speakSeconds, 20, speakDefault, 300),
          },
          usefulPhrases: asStringArray(speakingSection.usefulPhrases ?? speakingSection.useful_phrases ?? speakingSection.phrases),
        },
      },
    };
    return rawPaper;
    };

    if (leakDetected || wrongScriptDetected) {
      // use local fallback when anti-leak or wrong-script validation fails
      return localFallbackResponse();
    }
    let check = parseMockExamPaper(buildRawPaper(a, b, c));

    // Retry only the sections that failed validation, up to twice, while time remains.
    for (let attempt = 0; attempt < 1 && !check.ok && Date.now() - startedAt < 100_000; attempt++) {
      // Need at least 35s for a single nimCall + buffer. Skip if less time remains.
      if (Date.now() - startedAt > 90_000) break;
      const joined = check.errors.join(" | ");
      const needA = joined.includes("sections.reading");
      const needB = joined.includes("sections.listening");
      const needC = joined.includes("sections.writing") || joined.includes("sections.speaking");
      if (!(needA || needB || needC)) break;
      console.warn(`[mock-exam/generate] AI paper failed validation for ${languageCode}, retry ${attempt + 1}:`, joined);
      const [a2, b2, c2] = await Promise.all([
        needA ? nimCall(baseSystem, userA) : Promise.resolve(a),
        needB ? nimCall(baseSystem, userB) : Promise.resolve(b),
        needC ? nimCall(baseSystem, userC) : Promise.resolve(c),
      ]);
      const aLeak = languageCode !== "de" && hasGermanLeakInContent(a2);
      const aWrong = hasWrongScriptInContent(a2, languageCode);
      const bLeak = languageCode !== "de" && hasGermanLeakInContent(b2);
      const bWrong = hasWrongScriptInContent(b2, languageCode);
      const cLeak = languageCode !== "de" && hasGermanLeakInContent(c2);
      const cWrong = hasWrongScriptInContent(c2, languageCode);
      if (needA && !aLeak && !aWrong) a = a2;
      if (needB && !bLeak && !bWrong) b = b2;
      if (needC && !cLeak && !cWrong) c = c2;
      check = parseMockExamPaper(buildRawPaper(a, b, c));
    }

    if (check.ok) {
      return NextResponse.json(check.paper, { headers: { "X-Mock-Exam-Source": "ai" } });
    }

    // Last resort: keep the AI sections that passed and fill only the broken sections from the local paper.
    if (fallback) {
      const fb = parseMockExamPaper(fallback);
      if (fb.ok) {
        const joined = check.errors.join(" | ");
        const raw = buildRawPaper(a, b, c) as { sections: Record<string, unknown> };
        const fbSections = fb.paper.sections as unknown as Record<string, unknown>;
        if (joined.includes("sections.reading")) raw.sections.reading = fbSections.reading;
        if (joined.includes("sections.listening")) raw.sections.listening = fbSections.listening;
        if (joined.includes("sections.writing")) raw.sections.writing = fbSections.writing;
        if (joined.includes("sections.speaking")) raw.sections.speaking = fbSections.speaking;
        const merged = parseMockExamPaper(raw);
        if (merged.ok) {
          console.warn(`[mock-exam/generate] used local sections for ${languageCode}:`, joined);
          return NextResponse.json(merged.paper, { headers: { "X-Mock-Exam-Source": "mixed" } });
        }
      }
    }

    // fallback
    console.warn("[mock-exam/generate] AI paper failed validation, using local exam paper:", check.errors.join(" | "));
    return localFallbackResponse();
  } catch (e) {
    console.warn("[mock-exam/generate] AI generation failed, using local exam paper:", e instanceof Error ? e.message : e);
    return localFallbackResponse();
  }
}
