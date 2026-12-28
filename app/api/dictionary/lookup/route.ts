import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { dictionaryRequestSchema, dictionaryEntrySchema, dictionaryGenderConsistent } from "@/lib/dictionary-validation";
import { chatCompletion } from "@/lib/nvidia";
import { getVoiceEntryOrOther } from "@/src/config/voices";

export const runtime = "nodejs";
export const maxDuration = 45;

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded !== "") return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp !== "") return realIp;
  return "unknown";
}

interface DictionaryLookupRequest {
  query: string;
  targetLanguage: string;
  nativeLanguage: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`dictionary:${ip}`, 20, 60 * 1000);
  if (!rl.allowed) {
    return apiError(429, "rate_limited", "Too many requests. Try again later.", true);
  }
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  const validation = dictionaryRequestSchema.safeParse(body.data);
  if (!validation.success) return apiError(400, "invalid_request", "Enter a word or phrase (up to 200 characters) and a target language.");
  const data = validation.data;
  if (!isAiConfigured()) return apiError(503, "ai_not_configured", "The dictionary service is not configured right now.");

  const entry = getVoiceEntryOrOther(data.targetLanguage);
  const langName = entry.name;
  const nativeLang = data.nativeLanguage || "English";

  const systemPrompt = `You are a multilingual learner's dictionary. Given a word or phrase in either the target language (${langName}) or the user's native language (${nativeLang}), return a structured dictionary entry. Return ONLY valid JSON with these keys:

{
  "headword": "the word in the target language",
  "reading": "phonetic/reading (IPA for European langs, furigana+romaji for Japanese, tashkeel diacritics for Arabic)",
  "partOfSpeech": "noun/verb/adjective/etc with gender if applicable",
  "cefrLevel": "A1-C2 or N5-N1 for Japanese",
  "grammarBadge": "grammar metadata: article+plural for nouns, conjugations for verbs, root for Arabic, verb group for Japanese",
  "definitions": ["clear meaning in ${nativeLang}"],
  "collocations": ["2-3 natural word combinations in target language"],
  "examples": [
    {"target": "example sentence in target language", "translation": "translation in ${nativeLang}"}
  ],
  "confusableNote": "optional warning if easily confused with another word, or empty string"
}

Be accurate and helpful. Include 2 example sentences. For Japanese include furigana and romaji in reading. For Arabic include tashkeel diacritics in headword and reading.`;

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: `Look up: "${data.query}" (target language: ${langName}, user's native language: ${nativeLang})` },
  ];

  try {
    const raw = await chatCompletion(messages, 800, { temperature: 0.3 });
    const jsonStr = raw.match(/\{[\s\S]*\}/)?.[0] ?? raw;
    let parsed = dictionaryEntrySchema.safeParse(JSON.parse(jsonStr));
    if (parsed.success && !dictionaryGenderConsistent(data.targetLanguage, parsed.data)) {
      const retry = await chatCompletion([...messages, { role: "assistant", content: raw }, {
        role: "user", content: "Your noun gender and singular definite article contradict each other. Correct the entry, verifying the noun's actual gender and plural. German nominative singular: masculine der, feminine die, neuter das. Return the complete corrected JSON."
      }], 800, { temperature: 0 });
      parsed = dictionaryEntrySchema.safeParse(JSON.parse(retry.match(/\{[\s\S]*\}/)?.[0] ?? retry));
    }
    if (parsed.success && !dictionaryGenderConsistent(data.targetLanguage, parsed.data)) {
      return apiError(502, "inconsistent_entry", "The dictionary could not verify this entry. Try again.", true);
    }
    if (!parsed.success) return apiError(502, "invalid_entry", "The dictionary returned an incomplete entry. Try again.", true);
    return NextResponse.json({ success: true, entry: parsed.data });
  } catch (error) {
    console.error("[dictionary] lookup failed:", error);
    return apiError(500, "lookup_failed", "Could not look up the word. Try again.", true);
  }
}