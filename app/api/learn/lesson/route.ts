import { NextResponse } from "next/server";
import { apiError, originAllowed, readJson } from "@/lib/http";
import { isAiConfigured } from "@/lib/ai";
import { nvidiaJsonCompletion } from "@/lib/nvidia";
import { hasGermanLeak } from "@/lib/german-leak-guard";

export const runtime = "nodejs";
export const maxDuration = 180;

interface LessonBody {
  language?: { code?: string; name?: string; locale?: string | null };
  level?: string;
  topic?: string;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const body = await readJson(request);
  if (!body.ok) return apiError(400, "invalid_json", "The request was not valid JSON.");
  if (!body.data || typeof body.data !== "object" || Array.isArray(body.data)) return apiError(400, "invalid_request", "The request must be a JSON object.");
  const data = body.data as LessonBody;
  const level = String(data?.level ?? "A1");
  const languageName = String(data?.language?.name ?? "German");
  const languageCode = String(data?.language?.code ?? "de");
  const topic = String(data?.topic ?? "Everyday conversation");

  // Fallback phrases in the target language so users get a useful lesson even when AI fails.
  const fallbackPhrases: Record<string, { target: string; english: string; context: string; romaji?: string }[]> = {
    de: [
      { target: "Guten Morgen! Wie geht es Ihnen?", english: "Good morning! How are you?", context: "Formal greeting" },
      { target: "Ich heiße... und komme aus...", english: "My name is... and I come from...", context: "Introducing yourself" },
      { target: "Können Sie das bitte wiederholen?", english: "Could you please repeat that?", context: "Asking for repetition" },
      { target: "Ich verstehe nicht ganz.", english: "I don't quite understand.", context: "Expressing confusion" },
      { target: "Wie viel kostet das?", english: "How much does that cost?", context: "Shopping" },
      { target: "Wo ist die nächste Haltestelle?", english: "Where is the next stop?", context: "Asking for directions" },
      { target: "Ich hätte gerne einen Kaffee.", english: "I would like a coffee.", context: "Ordering" },
      { target: "Kann ich Ihnen helfen?", english: "Can I help you?", context: "Offering help" },
    ],
    fr: [
      { target: "Bonjour ! Comment allez-vous ?", english: "Good morning! How are you?", context: "Formal greeting" },
      { target: "Je m'appelle... et je viens de...", english: "My name is... and I come from...", context: "Introducing yourself" },
      { target: "Pouvez-vous répéter, s'il vous plaît ?", english: "Could you repeat, please?", context: "Asking for repetition" },
      { target: "Je ne comprends pas tout à fait.", english: "I don't quite understand.", context: "Expressing confusion" },
      { target: "Combien ça coûte ?", english: "How much does that cost?", context: "Shopping" },
      { target: "Où est le prochain arrêt ?", english: "Where is the next stop?", context: "Asking for directions" },
      { target: "Je voudrais un café, s'il vous plaît.", english: "I would like a coffee, please.", context: "Ordering" },
      { target: "Puis-je vous aider ?", english: "Can I help you?", context: "Offering help" },
    ],
    es: [
      { target: "¡Buenos días! ¿Cómo está usted?", english: "Good morning! How are you?", context: "Formal greeting" },
      { target: "Me llamo... y soy de...", english: "My name is... and I am from...", context: "Introducing yourself" },
      { target: "¿Podría repetir, por favor?", english: "Could you repeat, please?", context: "Asking for repetition" },
      { target: "No entiendo del todo.", english: "I don't quite understand.", context: "Expressing confusion" },
      { target: "¿Cuánto cuesta?", english: "How much does that cost?", context: "Shopping" },
      { target: "¿Dónde está la próxima parada?", english: "Where is the next stop?", context: "Asking for directions" },
      { target: "Me gustaría un café, por favor.", english: "I would like a coffee, please.", context: "Ordering" },
      { target: "¿Le puedo ayudar?", english: "Can I help you?", context: "Offering help" },
    ],
    it: [
      { target: "Buongiorno! Come sta?", english: "Good morning! How are you?", context: "Formal greeting" },
      { target: "Mi chiamo... e vengo da...", english: "My name is... and I come from...", context: "Introducing yourself" },
      { target: "Può ripetere, per favore?", english: "Could you repeat, please?", context: "Asking for repetition" },
      { target: "Non capisco del tutto.", english: "I don't quite understand.", context: "Expressing confusion" },
      { target: "Quanto costa?", english: "How much does that cost?", context: "Shopping" },
      { target: "Dov'è la prossima fermata?", english: "Where is the next stop?", context: "Asking for directions" },
      { target: "Vorrei un caffè, per favore.", english: "I would like a coffee, please.", context: "Ordering" },
      { target: "Posso aiutarla?", english: "Can I help you?", context: "Offering help" },
    ],
    pt: [
      { target: "Bom dia! Como está?", english: "Good morning! How are you?", context: "Formal greeting" },
      { target: "Meu nome é... e venho de...", english: "My name is... and I come from...", context: "Introducing yourself" },
      { target: "Poderia repetir, por favor?", english: "Could you repeat, please?", context: "Asking for repetition" },
      { target: "Não entendo muito bem.", english: "I don't quite understand.", context: "Expressing confusion" },
      { target: "Quanto custa?", english: "How much does that cost?", context: "Shopping" },
      { target: "Onde fica a próxima parada?", english: "Where is the next stop?", context: "Asking for directions" },
      { target: "Gostaria de um café, por favor.", english: "I would like a coffee, please.", context: "Ordering" },
      { target: "Posso ajudar?", english: "Can I help you?", context: "Offering help" },
    ],
    ja: [
      { target: "おはようございます。お元気ですか？", english: "Good morning! How are you?", context: "Formal greeting", romaji: "Ohayou gozaimasu. Ogenki desu ka?" },
      { target: "私の名前は...です。...から来ました。", english: "My name is... and I come from...", context: "Introducing yourself", romaji: "Watashi no namae wa... desu. ... kara kimashita." },
      { target: "もう一度お願いします。", english: "Could you repeat, please?", context: "Asking for repetition", romaji: "Mou ichido onegaishimasu." },
      { target: "あまり分かりません。", english: "I don't quite understand.", context: "Expressing confusion", romaji: "Amari wakarimasen." },
      { target: "いくらですか？", english: "How much does that cost?", context: "Shopping", romaji: "Ikura desu ka?" },
      { target: "次の停留所はどこですか？", english: "Where is the next stop?", context: "Asking for directions", romaji: "Tsugi no teiryuujo wa doko desu ka?" },
      { target: "コーヒーをお願いします。", english: "I would like a coffee, please.", context: "Ordering", romaji: "Koohii o onegaishimasu." },
      { target: "お手伝いしましょうか？", english: "Can I help you?", context: "Offering help", romaji: "Otetsudai shimashou ka?" },
    ],
    ar: [
      { target: "صباح الخير! كيف حالك؟", english: "Good morning! How are you?", context: "Formal greeting", romaji: "Sabah al-khayr! Kayfa haluka?" },
      { target: "اسمي... وأنا من...", english: "My name is... and I come from...", context: "Introducing yourself", romaji: "Ismi... wa ana min..." },
      { target: "هل يمكنك الإعادة من فضلك؟", english: "Could you repeat, please?", context: "Asking for repetition", romaji: "Hal yumkinuka al-i'ada min fadlik?" },
      { target: "لا أفهم تماماً.", english: "I don't quite understand.", context: "Expressing confusion", romaji: "La afham tamaman." },
      { target: "كم يكلف هذا؟", english: "How much does that cost?", context: "Shopping", romaji: "Kam yukallif hadha?" },
      { target: "أين المحطة التالية؟", english: "Where is the next stop?", context: "Asking for directions", romaji: "Ayna al-mahatta al-taliya?" },
      { target: "أود قهوة، من فضلك.", english: "I would like a coffee, please.", context: "Ordering", romaji: "Awaddu qahwa, min fadlik." },
      { target: "هل يمكنني مساعدتك؟", english: "Can I help you?", context: "Offering help", romaji: "Hal yumkinuni musa'adatuka?" },
    ],
  };

  const phrases = fallbackPhrases[languageCode] ?? fallbackPhrases.de;

  const fallback = {
    title: `${topic} — ${level}`,
    language: languageName,
    level,
    stages: [
      {
        id: "teach",
        title: "Teach & Explain",
        content: `Learn 8-12 high-frequency phrases for ${topic} in ${languageName}.`,
        phrases,
        grammar: (() => {
          if (level.startsWith("A")) {
            return [`Formal address: the phrases use polite verb forms (e.g., "${phrases[0]?.target ?? ""}"). Questions invert subject and verb.`];
          }
          if (level.startsWith("B")) {
            return [`Subordinate clauses: connect reasons with conjunctions (e.g., "${phrases[2]?.target ?? ""}" → "...weil...", "...dass..."). Notice formal vs casual address.`];
          }
          return [`Register shifts: contrast formal and casual verb forms (e.g., "${phrases[0]?.target ?? ""}" vs casual). Subjunctive and conditional structures apply.`];
        })(),
      },
      {
        id: "register",
        title: "Register & Culture",
        content: "Compare formal and casual versions of the phrases.",
        formal: { target: phrases[0]?.target ?? "", english: phrases[0]?.english ?? "" },
        casual: { target: phrases[1]?.target ?? "", english: phrases[1]?.english ?? "" },
        note: "Use formal forms in exams and with strangers.",
      },
      {
        id: "drill",
        title: "Active Production",
        content: "Transform and complete sentences using the new grammar.",
        drills: [
          { prompt: `Say hello to a friend in ${languageName}.`, hint: "", sampleAnswer: phrases[0]?.target ?? "" },
          { prompt: `Ask how someone is in ${languageName}.`, hint: "", sampleAnswer: phrases[1]?.target ?? "" },
        ],
      },
      {
        id: "checkpoint",
        title: "Mastery Checkpoint",
        content: "Complete a short scenario using the phrases.",
        scenario: `You meet a classmate. Greet them and ask how they are in ${languageName}.`,
        expected: phrases[0]?.target ?? "",
      },
    ],
  };

  if (!isAiConfigured()) return NextResponse.json(fallback);

  const antiGerman = languageCode !== "de"
    ? `CRITICAL: Write ALL content ONLY in ${languageName}. Do NOT use any German words, German names, German cities, or German cultural references. Every word must be in ${languageName}.`
    : "";

  const cefrRules = `
CEFR DIFFICULTY CALIBRATION — STRICTLY ENFORCE FOR LEVEL ${level}:
- A1 / A2: Survival phrases, present/past tense, simple high-frequency vocabulary. Short sentences.
- B1 (Intermediate): MUST use connected multi-clause sentences, subordinate conjunctions (weil, obwohl, damit, wenn, dass for German; equivalents for other languages), relative clauses, reflexive verbs, and realistic everyday/workplace situations. NEVER basic greetings like "Hello!" or "How are you?".
- B2 / C1 / C2: Idiomatic expressions, subjunctive/conditional nuance (Konjunktiv II or equivalent), passive voice, register shifts, and complex argumentation.

REQUIREMENTS:
1. Return 8 to 10 rich Key Expressions strictly in ${languageName}, each with: target (the phrase), english (natural English translation), context (brief usage note), and romaji (pronunciation in Latin script for ja and ar only, empty string otherwise).
2. Register Comparison: Generate authentic contrasting pairs in ${languageName} (e.g., for B1 German: formal workplace/email phrasing vs. casual spoken phrasing with colloquial particles like mal, halt, eigentlich). Include a brief context note for each register.
3. Grammar Spotlight: Extract a concrete, level-appropriate grammar rule directly from the generated phrases. Include 2-3 bolded ${languageName} example sentences and a brief structural breakdown. Never generic one-liners.
4. Active Production & Mastery Checkpoint: All writing prompts and roleplay scenarios in Stages 03 and 04 must require ${level}-level sentence construction (giving reasons, expressing opinions, handling workplace or social complications), not one-word answers.
`;

  async function tryParseJson(raw: string): Promise<any> {
    let text = raw.trim();
    // Remove code fences if present
    const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) text = fence[1].trim();
    // Try full text first
    try {
      return JSON.parse(text);
    } catch {}
    // Try slicing from first { to last }
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    if (first !== -1 && last !== -1 && last > first) {
      try {
        return JSON.parse(text.slice(first, last + 1));
      } catch {}
    }
    return null;
  }

  async function callAIWithRetry(messages: Array<{ role: string; content: unknown }>): Promise<any> {
    const raw = await nvidiaJsonCompletion(messages, 4000, { timeoutMs: 90000 });
    const parsed = await tryParseJson(raw);
    if (parsed) return parsed;
    return null;
  }

  try {
    const json = await callAIWithRetry([
      {
        role: "system",
        content:
          "You are a language curriculum designer. Return only JSON with keys title, language, level, stages. stages is an array of 4 objects: {id,title,content,phrases?,grammar?,formal?,casual?,note?,drills?,scenario?,expected?}. Each phrase object: {target,english,context,romaji?}. Include romaji (pronunciation in Latin script) for Japanese phrases only, empty string otherwise. Tailor to the language and CEFR level. Include 8 to 10 rich Key Expressions in stage 1. " +
          cefrRules +
          antiGerman,
      },
      {
        role: "user",
        content: `Language: ${languageName} (${languageCode}). Level: ${level}. Topic: ${topic}. Build a 4-stage guided lesson.`,
      },
    ]);

    if (!json) throw new Error("AI did not return valid JSON after retries.");

    // Anti-leak guard: non-German responses must not contain German words
    if (languageCode !== "de" && hasGermanLeak(json)) {
      const json2 = await callAIWithRetry([
        {
          role: "system",
          content:
            "You are a language curriculum designer. Return only JSON with keys title, language, level, stages. CRITICAL: Write ALL content ONLY in " +
            languageName +
            ". Do NOT use any German words, German names, German cities, or German cultural references. " +
            cefrRules +
            antiGerman,
        },
        {
          role: "user",
          content: `Language: ${languageName} (${languageCode}). Level: ${level}. Topic: ${topic}. Build a 4-stage guided lesson.`,
        },
      ]);
      if (json2 && !hasGermanLeak(json2)) {
        return NextResponse.json(json2);
      }
    }

    return NextResponse.json(json);
  } catch (err) {
    console.error("[learn/lesson]", err instanceof Error ? err.message : err);
    return NextResponse.json(fallback);
  }
}
