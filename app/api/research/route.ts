import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { getNvidiaConfig } from "@/lib/ai";
import { hasGermanLeak } from "@/lib/german-leak-guard";

import { alignWritingRange, defaultWritingTarget, writingTarget } from "@/lib/writing-practice";

export const runtime = "nodejs";
export const maxDuration = 60;

interface ResearchExercise {
  question: string;
  questionEn: string;
  answer: string;
  type?: "mcq" | "tf";
  options?: { label: string; text: string }[];
  proof?: string;
}

interface ResearchResult {
  title: string;
  text: string;
  translation: string;
  exercises: ResearchExercise[];
  vocabulary: string[];
  rubric?: string;
}

const CEFR_NOTES: Record<string, string> = {
  A1: "Use very simple sentences, present tense, everyday vocabulary, short texts.",
  A2: "Use simple connected sentences, Perfekt tense, familiar topics.",
  B1: "Use subordinate clauses, Perfekt/Präteritum, idiomatic expressions, realistic situations.",
  B2: "Use complex sentences, passive voice, Konjunktiv II, nuanced opinions.",
  C1: "Use sophisticated vocabulary, complex grammar, abstract topics, exam-level style.",
  C2: "Use near-native precision, idioms, stylistic variation.",
};

async function tavilySearch(query: string): Promise<string> {
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) return "";
  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: key, query, max_results: 4, search_depth: "basic", include_answer: false }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return "";
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    return results
      .map((r: { title?: string; content?: string; url?: string }) => `Source: ${r.title ?? ""} (${r.url ?? ""})\n${(r.content ?? "").slice(0, 600)}`)
      .join("\n\n")
      .slice(0, 2500);
  } catch {
    return "";
  }
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  if (!isAiConfigured()) {
    return apiError(503, "ai_not_configured", "Add NVIDIA_API_KEY to .env.local, then restart the app.");
  }

  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const data = body.data as { level?: string; topic?: string; kind?: string; taskType?: string; sourceText?: string; language?: { code?: string; name?: string; locale?: string | null } };
  const level = (data.level ?? "B1").toString();
  const topic = (data.topic ?? "everyday life").toString();
  const kind = (data.kind ?? "reading").toString();
  const taskType = (data.taskType ?? "All").toString();
  const sourceText = (data.sourceText ?? "").toString().slice(0, 1800);
  const langName = data.language?.name ?? "";
  const langCode = data.language?.code ?? "";
  if (!langCode || !langName) return apiError(400, "missing_language", "language.code and language.name are required.");

  const cfg = getNvidiaConfig();

  const cefr = CEFR_NOTES[level] ?? CEFR_NOTES.B1;

  let researchContext = "";
  if (process.env.TAVILY_API_KEY?.trim()) {
    const q = kind === "reading" || kind === "listening"
      ? `${langName} ${kind} text ${topic} ${level}`
      : `${langName} ${kind} exam task ${topic} ${level}`;
    researchContext = await tavilySearch(q);
  }

  const kindInstructions: Record<string, string> = {
    listening: "Create a realistic audio script (radio news, voicemail, station announcement, or textbook dialogue) that a learner listens to. Generate exactly 5 comprehension questions: Questions 1-3 are multiple-choice with 3 options (A, B, C); Questions 4-5 are True/False (Richtig/Falsch for German) statements testing specific details from the audio. Each question must include a 'proof' field with the exact quote from the transcript that proves the answer.",
    reading: "Create an authentic reading passage (news article, blog, letter, or textbook excerpt) with 4 comprehension questions with short answers.",
    writing: taskType === "Formal Email"
      ? "Create an authentic formal email exam task (e.g. complaint, inquiry, or request). Include addressee, subject, and required points. Put the full task in 'text' and grading criteria in 'rubric'. exercises must be an empty array."
      : taskType === "Informal Chat"
        ? "Create an authentic informal chat/message exam task (e.g. replying to a friend, planning, or sharing news). Include context and required points. Put the full task in 'text' and grading criteria in 'rubric'. exercises must be an empty array."
        : taskType === "Opinion Post"
          ? "Create an authentic opinion post/forum reply exam task. Include a statement to respond to and required arguments. Put the full task in 'text' and grading criteria in 'rubric'. exercises must be an empty array."
          : "Create an authentic exam writing task (formal email, forum reply, complaint, or opinion essay). Put the full task in 'text' and grading criteria in 'rubric'. exercises must be an empty array.",
    speaking: "Create an authentic exam speaking task (presentation, planning together, or describing a picture). Put the full task in 'text'. exercises must be an empty array.",
    exercise: "Create a practice exercise set. Put instructions in 'text' and 4 items in exercises.",
    dialogue: "Create a realistic dialogue. Put it in 'text' and 3 follow-up questions in exercises.",
  };

  const wordTarget = defaultWritingTarget(level);
  const writingContract = kind === "writing"
    ? `Require ${wordTarget.min}–${wordTarget.max} words (inclusive). State this exact numeric range in the task text and its English translation. Use the same range in the grading rubric; do not substitute another exam word limit.`
    : "";

  const prompt = `You are an expert ${langName} language teacher and exam writer.

Generate an authentic ${langName} ${kind} exercise for CEFR level ${level} about "${topic}".
CEFR calibration: ${cefr}
${kindInstructions[kind] ?? kindInstructions.reading}
${writingContract}

Use real-world situations (news, contracts, doctor visits, job interviews, train announcements, bureaucratic letters), not generic filler.
NEVER use generic stories. Use authentic materials from real ${langName} sources or the provided textbook excerpt.
Write ALL comprehension questions in ${langName}, matching the selected CEFR level. For multiple-choice, write options in ${langName}.
Match genuine exam standards for ${level}: appropriate grammar, vocabulary, distractors, task types.
${sourceText ? `Base the exercise on this authentic textbook excerpt (adapt to ${level}, do not copy verbatim if too hard):\n${sourceText}\n` : ""}

${researchContext ? `Use these real sources as inspiration (do not copy verbatim, adapt to ${level}):\n${researchContext}\n` : ""}

Return only JSON with keys:
- title (string)
- text (string, the ${langName} content or task)
- translation (string, English translation of text)
- exercises (array of objects; for listening kind: {question, questionEn, type ("mcq" or "tf"), options (array of {label, text} for mcq; empty for tf), answer ("A"/"B"/"C" for mcq, "Richtig"/"Falsch" for tf in German or localized equivalent), proof (exact quote from transcript)}; question and answer in ${langName}; questionEn is the English translation of the question; empty array if none)
- vocabulary (array of 4-6 strings "${langName} word - English meaning")
- rubric (string, only for writing/speaking tasks; otherwise empty string)

Keep it challenging and level-appropriate.`;

  const cfg2 = cfg;
  let response: Response;
  try {
    response = await fetch(`${cfg2.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg2.apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: cfg2.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        top_p: 0.95,
        max_tokens: 1200,
        stream: false,
        reasoning_effort: "none",
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(45_000),
      cache: "no-store",
    });
  } catch {
    return apiError(502, "research_failed", "Could not reach the tutor service.", true);
  }
  if (!response.ok) {
    return apiError(502, "research_failed", "The tutor service returned an error.", true);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return apiError(502, "research_failed", "Unreadable response.", true);
  }
  const choices = (payload as { choices?: unknown })?.choices;
  const first = Array.isArray(choices) ? (choices[0] as Record<string, unknown> | undefined) : undefined;
  const message = first?.message as { content?: unknown } | undefined;
  let content = "";
  if (typeof message?.content === "string") content = message.content;
  else if (Array.isArray(message?.content)) {
    content = message.content.map((p) => (p && typeof p === "object" && typeof (p as { text?: unknown }).text === "string" ? (p as { text: string }).text : "")).join("");
  }
  let dataOut: ResearchResult | null = null;
  try {
    const fence = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) content = fence[1];
    const firstBrace = content.indexOf("{");
    const lastBrace = content.lastIndexOf("}");
    const parsed = JSON.parse(content.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    const exercisesRaw = Array.isArray(parsed.exercises) ? parsed.exercises : [];
    const exercises: ResearchExercise[] = exercisesRaw.map((e): ResearchExercise => {
      if (typeof e === "string") return { question: e, questionEn: "", answer: "", type: "mcq" };
      const o = e as Record<string, unknown>;
      const type: "mcq" | "tf" = o.type === "tf" ? "tf" : "mcq";
      const options = Array.isArray(o.options)
        ? o.options.map((opt: unknown) => {
            const oo = opt as Record<string, unknown>;
            return { label: String(oo.label ?? ""), text: String(oo.text ?? oo.option ?? "") };
          })
        : type === "mcq"
          ? [
              { label: "A", text: String(o.optionA ?? o.a ?? "") },
              { label: "B", text: String(o.optionB ?? o.b ?? "") },
              { label: "C", text: String(o.optionC ?? o.c ?? "") },
            ].filter((x) => x.text.trim())
          : [];
      return {
        question: typeof o.question === "string" ? o.question : (typeof o.q === "string" ? o.q : ""),
        questionEn: typeof o.questionEn === "string" ? o.questionEn : (typeof o.question_en === "string" ? o.question_en : (typeof o.questionEnglish === "string" ? o.questionEnglish : "")),
        answer: typeof o.answer === "string" ? o.answer : (typeof o.a === "string" ? o.a : ""),
        type,
        options,
        proof: typeof o.proof === "string" ? o.proof : (typeof o.quote === "string" ? o.quote : ""),
      };
    }).filter((e) => e.question.trim().length > 0);
    dataOut = {
      title: typeof parsed.title === "string" ? parsed.title : "Exercise",
      text: typeof parsed.text === "string" ? parsed.text : "",
      translation: typeof parsed.translation === "string" ? parsed.translation : "",
      exercises,
      vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary.filter((x) => typeof x === "string") as string[] : [],
      rubric: typeof parsed.rubric === "string" ? parsed.rubric : "",
    };
  } catch {
    return apiError(502, "research_failed", "The research reply was not readable.", true);
  }
    // Anti-leak guard: non-German responses must not contain German words
    if (langCode !== "de" && dataOut && hasGermanLeak(dataOut as unknown as Record<string, unknown>)) {
      const retryPrompt = prompt + "\n\nCRITICAL: Write ALL content ONLY in " + langName + ". Do NOT use any German words, German names, German cities, or German cultural references.";
      try {
        const cfg2 = getNvidiaConfig();
        const retryRes = await fetch(`${cfg2.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfg2.apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            model: cfg2.model,
            messages: [{ role: "user", content: retryPrompt }],
            temperature: 0.7,
            top_p: 0.95,
            max_tokens: 1200,
            stream: false,
            reasoning_effort: "none",
            response_format: { type: "json_object" },
          }),
          signal: AbortSignal.timeout(45_000),
          cache: "no-store",
        });
        if (retryRes.ok) {
          const retryPayload = await retryRes.json();
          const retryChoices = (retryPayload as { choices?: unknown })?.choices;
          const retryFirst = Array.isArray(retryChoices) ? (retryChoices[0] as Record<string, unknown> | undefined) : undefined;
          const retryMessage = retryFirst?.message as { content?: unknown } | undefined;
          let retryContent = "";
          if (typeof retryMessage?.content === "string") retryContent = retryMessage.content;
          else if (Array.isArray(retryMessage?.content)) {
            retryContent = retryMessage.content.map((p) => (p && typeof p === "object" && typeof (p as { text?: unknown }).text === "string" ? (p as { text: string }).text : "")).join("");
          }
          const fence = retryContent.match(/```(?:json)?\s*([\s\S]*?)```/i);
          if (fence) retryContent = fence[1];
          const firstBrace = retryContent.indexOf("{");
          const lastBrace = retryContent.lastIndexOf("}");
          if (firstBrace >= 0 && lastBrace > firstBrace) {
            const retryParsed = JSON.parse(retryContent.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
            if (!hasGermanLeak(retryParsed)) {
              dataOut = retryParsed as unknown as ResearchResult;
            }
          }
        }
      } catch {
        // Keep original dataOut if retry fails
      }
    }
    if (kind === "writing" && dataOut) {
      // Generated task wording is authoritative, including older/model-selected ranges.
      const target = writingTarget(dataOut.text, wordTarget);
      dataOut.translation = alignWritingRange(dataOut.translation ?? "", target);
      dataOut.rubric = `${alignWritingRange(dataOut.rubric ?? "", target)} Word-count criterion: ${target.min}–${target.max} words (inclusive); use this range when assessing length.`.trim();
    }
    return NextResponse.json(dataOut);
}
