import { z } from "zod";
import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai";
import { chatCompletion, extractJsonFromReply } from "@/lib/nvidia";
import { apiError, originAllowed, readJson } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

const COUNTRY_INSTRUCTIONS: Record<string, string> = {
  de: `German Lebenslauf (Lebenslauf) HR style:
- Translate all section headers to German: PROFIL, BERUFSERFAHRUNG, AUSBILDUNG, KENNTNISSE, SPRACHEN, BERUFSBRÜCHE
- Use formal German HR phrasing (action-oriented verbs, no casual language)
- Turn "Coding" into "Softwareentwicklung", "Debugging" into "Fehleranalyse und -behebung"
- Translate language levels to German CEFR standards: Muttersprache (C2), Verhandlungssicher (C2), Gute Kenntnisse (B1/B2), Grundkenntnisse (A1/A2)
- Use "Ort, Datum · Unterschrift" footer format
- Professional, precise, no fluff`,

  fr: `French CV (CV) HR style:
- Translate all section headers to French: PROFIL, EXPÉRIENCE PROFESSIONNELLE, FORMATION, COMPÉTENCES, LANGUES
- Use native French CV terminology
- Translate language levels to French CEFR: Langue maternelle (C2), Courant (C1/C2), Intermédiaire (B1/B2), Notions (A1/A2)
- Formal, concise, professional`,

  es: `Spanish CV (CV) HR style:
- Translate all section headers to Spanish: PERFIL, EXPERIENCIA PROFESIONAL, FORMACIÓN, COMPETENCIAS, IDIOMAS
- Use native Spanish HR phrasing
- Translate language levels to Spanish CEFR: Lengua materna (C2), Fluido (C1/C2), Intermedio (B1/B2), Básico (A1/A2)
- Professional, clear, structured`,

  it: `Italian CV (CV) HR style:
- Translate all section headers to Italian: PROFILO, ESPERIENZA PROFESSIONALE, FORMAZIONE, COMPETENZE, LINGUE
- Use native Italian HR phrasing
- Translate language levels to Italian CEFR: Madrelingua (C2), Fluente (C1/C2), Intermedio (B1/B2), Base (A1/A2)
- Professional, elegant, clear`,

  pt: `Portuguese CV (CV) HR style:
- Translate all section headers to Portuguese: PERFIL, EXPERIÊNCIA PROFISSIONAL, FORMAÇÃO, COMPETÊNCIAS, IDIOMAS
- Use native Portuguese HR phrasing
- Translate language levels to Portuguese CEFR: Língua materna (C2), Fluente (C1/C2), Intermediário (B1/B2), Básico (A1/A2)
- Professional, clear, structured`,

  jp: `Japanese CV (Rirekisho / Shokumu-keirekisho) HR style:
- Translate all section headers to Japanese: 職務要約 (Professional Summary), 職務経歴 (Work History), 学歴 (Education), スキル (Skills), 語学力 (Languages)
- Use polite business Japanese (Keigo) with proper formal phrasing
- Use Shokumu-keirekisho style: chronological, detailed, professional
- Translate language levels to Japanese CEFR: 母国語 (C2), ビジネスレベル (C1/C2), 日常会話レベル (B1/B2), 基礎レベル (A1/A2)
- Formal, respectful, structured`,

  ae: `UAE / International CV (ATS-ready) HR style:
- Use executive ATS-ready phrasing (supporting RTL Arabic or polished international English)
- Translate section headers to Arabic if target is Arabic, otherwise use polished English
- Translate language levels to Arabic CEFR: لغة أم (C2), طليق (C1/C2), متوسط (B1/B2), أساسي (A1/A2)
- Professional, ATS-optimized, clear`,
};

const translatedCvSchema = z.object({
  summary: z.string().max(10000), experience: z.string().max(10000), education: z.string().max(10000),
  skills: z.string().max(10000), languages: z.string().max(10000), gapNote: z.string().max(10000),
  headers: z.object({ profile: z.string(), experience: z.string(), education: z.string(), skills: z.string(), languages: z.string(), gaps: z.string() }),
});

export async function POST(request: Request) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    const body = await readJson(request);
    if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");

    if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) {
      return apiError(400, "invalid_request", "Expected a JSON object.");
    }
    const data = body.data as {
      cvData?: Record<string, unknown>;
      countryCode?: string;
      targetLanguage?: string;
    };

    if (!data.cvData || typeof data.cvData !== "object" || Array.isArray(data.cvData) ||
        !Object.values(data.cvData).some((value) => typeof value === "string" && value.trim())) {
      return apiError(400, "empty_cv", "Fill in the CV form before translating.");
    }
    if (JSON.stringify(data.cvData).length > 20000 ||
        (data.countryCode !== undefined && typeof data.countryCode !== "string")) {
      return apiError(400, "invalid_request", "Invalid CV data or country code.");
    }

    if (!isAiConfigured()) return apiError(503, "ai_unavailable", "The AI service is not configured right now.");

    const cvData = data.cvData ?? {};
    const countryCode = (data.countryCode ?? "").toLowerCase().slice(0, 2);
    const targetLanguage = typeof data.targetLanguage === "string" ? data.targetLanguage.slice(0, 40) : "the local market";

    const conventionCode = ({ at: "de", ch: "de", be: "fr", ca: "fr", mx: "es", ar: "es", br: "pt" } as Record<string, string>)[countryCode] ?? countryCode;
    const countryInstructions =
      countryCode && COUNTRY_INSTRUCTIONS[countryCode]
        ? COUNTRY_INSTRUCTIONS[countryCode]
        : "Translate and polish every section of the CV into natural, recruiter-grade native phrasing for the selected target language.";

    const system = `You are an expert CV translator and executive recruiter for ${targetLanguage} job applications. 

${countryInstructions}

Your task: Translate and polish every section of the CV below into natural, recruiter-grade native phrasing for the selected country standard. 

Return ONLY valid JSON with this exact shape:
{
  "summary": string (translated/polished professional summary),
  "experience": string (translated/polished work experience),
  "education": string (translated/polished education),
  "skills": string (translated/polished skills, comma-separated),
  "languages": string (translated/polished languages with CEFR levels),
  "gapNote": string (translated/polished career breaks note),
  "headers": {
    "profile": string (localized section header),
    "experience": string (localized section header),
    "education": string (localized section header),
    "skills": string (localized section header),
    "languages": string (localized section header),
    "gaps": string (localized section header)
  }
}

Rules:
- Detect whatever language the user wrote in and translate to the target language
- Use natural, recruiter-grade phrasing (not literal translation)
- Turn casual phrases into professional HR terminology
- Translate CEFR language levels to local equivalents
- Never invent experience or skills
- Keep the same structure and content, only improve phrasing and language
- Return ONLY the JSON object, no markdown, no extra text`;

    const user = `CV DATA (in whatever language the user wrote):\n${JSON.stringify(cvData, null, 2)}\n\nTARGET COUNTRY: ${countryCode.toUpperCase()}\nTARGET LANGUAGE: ${targetLanguage}`;

    const raw = await chatCompletion(
      [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      1500,
      { timeoutMs: 45_000 },
    );

    let result: Record<string, unknown> = {};
    try {
      result = JSON.parse(extractJsonFromReply(raw)) as Record<string, unknown>;
    } catch {
      return apiError(502, "invalid_translation", "The AI translation returned invalid JSON. Try again.");
    }

    const validated = translatedCvSchema.safeParse(result);
    if (!validated.success) return apiError(502, "invalid_translation", "The AI translation returned an incomplete CV. Try again.");
    return NextResponse.json({ translated: validated.data, source: "ai" });
  } catch (error) {
    console.error("[tools/cv-translate] failed:", error);
    return apiError(502, "cv_translate_failed", "The AI translation failed. Try again.", true);
  }
}
