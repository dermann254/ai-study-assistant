/**
 * Central voice registry for every Target language in the dropdown
 * (37 presets + the custom "Other language..." option).
 *
 * Magpie TTS Multilingual supports 12 locales. For each supported locale we map
 * a distinct native Female and Male NVIDIA Magpie voice ID. Every other
 * language marks `magpieSupported: false` and falls back to the browser's
 * `window.speechSynthesis` using the language's BCP-47 `browserLocale`.
 */

export type VoiceGender = "female" | "male";

export interface VoiceLanguageEntry {
  /** Language code used by the app ("de", ..., "other"). */
  code: string;
  /** English display name. */
  name: string;
  /** Native display name. */
  nativeName: string;
  /** BCP-47 locale used for speech recognition and display. */
  locale: string;
  /** Locale used for the browser speechSynthesis fallback. */
  browserLocale: string;
  /** Native preview greeting played by the voice controls. */
  preview: string;
  /** True when NVIDIA Magpie TTS Multilingual supports this language. */
  magpieSupported: boolean;
  /** Locale sent to NVIDIA Magpie, or null when unsupported. */
  magpieLocale: string | null;
  /** Native-sounding Female Magpie voice ID, or null when unsupported. */
  femaleVoiceId: string | null;
  /** Native-sounding Male Magpie voice ID, or null when unsupported. */
  maleVoiceId: string | null;
  /** Female Microsoft Edge Neural voice ID (interviewer/host). */
  edgeFemaleVoiceId?: string | null;
  /** Male Microsoft Edge Neural voice ID (interviewee/guest). */
  edgeMaleVoiceId?: string | null;
}

export const MAGPIE_SUPPORTED_LOCALES = [
  "de-DE",
  "en-US",
  "es-US",
  "fr-FR",
  "it-IT",
  "pt-BR",
  "zh-CN",
  "vi-VN",
  "hi-IN",
  "ja-JP",
  "ko-KR",
  "ar-XA",
] as const;
export const EDGE_TTS_SUPPORTED_LOCALES = new Set([
  "de-DE", "fr-FR", "es-ES", "it-IT", "pt-BR", "ja-JP", "ar-XA",
] as const);


export const OTHER_VOICE_CODE = "other";

const entries: VoiceLanguageEntry[] = [
  {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    locale: "de-DE",
    browserLocale: "de-DE",
    preview: "Hallo! Ich bin bereit, lass uns üben.",
    magpieSupported: true,
    magpieLocale: "de-DE",
    femaleVoiceId: "Magpie-Multilingual.DE-DE.Mia",
    edgeFemaleVoiceId: "de-DE-KatjaNeural",
    edgeMaleVoiceId: "de-DE-ConradNeural",
    maleVoiceId: "Magpie-Multilingual.DE-DE.Leo",
  },
  {
    code: "en",
    name: "English",
    nativeName: "English",
    locale: "en-US",
    browserLocale: "en-US",
    preview: "Hi! I'm ready whenever you are. Let's practice.",
    magpieSupported: true,
    magpieLocale: "en-US",
    femaleVoiceId: "Magpie-Multilingual.EN-US.Aria",
    maleVoiceId: "Magpie-Multilingual.EN-US.Leo",
  },
  {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    locale: "es-ES",
    browserLocale: "es-ES",
    preview: "¡Hola! Estoy listo para practicar contigo.",
    magpieSupported: true,
    magpieLocale: "es-US",
    femaleVoiceId: "Magpie-Multilingual.ES-US.Isabela",
    edgeFemaleVoiceId: "es-ES-ElviraNeural",
    edgeMaleVoiceId: "es-ES-AlvaroNeural",
    maleVoiceId: "Magpie-Multilingual.ES-US.Diego",
  },
  {
    code: "fr",
    name: "French",
    nativeName: "Français",
    locale: "fr-FR",
    browserLocale: "fr-FR",
    preview: "Bonjour ! Je suis prêt, commençons à pratiquer.",
    magpieSupported: true,
    magpieLocale: "fr-FR",
    femaleVoiceId: "Magpie-Multilingual.FR-FR.Louise",
    edgeFemaleVoiceId: "fr-FR-DeniseNeural",
    edgeMaleVoiceId: "fr-FR-HenriNeural",
    maleVoiceId: "Magpie-Multilingual.FR-FR.Pascal",
  },
  {
    code: "it",
    name: "Italian",
    nativeName: "Italiano",
    locale: "it-IT",
    browserLocale: "it-IT",
    preview: "Ciao! Sono pronto, iniziamo a fare pratica.",
    magpieSupported: true,
    magpieLocale: "it-IT",
    femaleVoiceId: "Magpie-Multilingual.IT-IT.Sofia",
    edgeFemaleVoiceId: "it-IT-ElsaNeural",
    edgeMaleVoiceId: "it-IT-DiegoNeural",
    maleVoiceId: "Magpie-Multilingual.IT-IT.Diego",
  },
  {
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    locale: "pt-BR",
    browserLocale: "pt-BR",
    preview: "Olá! Estou pronto, vamos praticar juntos.",
    magpieSupported: true,
    magpieLocale: "pt-BR",
    femaleVoiceId: "Magpie-Multilingual.PT-BR.Louise",
    edgeFemaleVoiceId: "pt-BR-FranciscaNeural",
    edgeMaleVoiceId: "pt-BR-AntonioNeural",
    maleVoiceId: "Magpie-Multilingual.PT-BR.Diego",
  },
  {
    code: "nl",
    name: "Dutch",
    nativeName: "Nederlands",
    locale: "nl-NL",
    browserLocale: "nl-NL",
    preview: "Hallo! Ik ben er klaar voor, laten we oefenen.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "sv",
    name: "Swedish",
    nativeName: "Svenska",
    locale: "sv-SE",
    browserLocale: "sv-SE",
    preview: "Hej! Jag är redo, nu kör vi igång och övar.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "no",
    name: "Norwegian",
    nativeName: "Norsk",
    locale: "nb-NO",
    browserLocale: "nb-NO",
    preview: "Hei! Jeg er klar, la oss øve sammen.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "da",
    name: "Danish",
    nativeName: "Dansk",
    locale: "da-DK",
    browserLocale: "da-DK",
    preview: "Hej! Jeg er klar, lad os øve sammen.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "fi",
    name: "Finnish",
    nativeName: "Suomi",
    locale: "fi-FI",
    browserLocale: "fi-FI",
    preview: "Hei! Olen valmis, aloitetaan harjoittelu.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "pl",
    name: "Polish",
    nativeName: "Polski",
    locale: "pl-PL",
    browserLocale: "pl-PL",
    preview: "Cześć! Jestem gotowy, poćwiczmy razem.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "cs",
    name: "Czech",
    nativeName: "Čeština",
    locale: "cs-CZ",
    browserLocale: "cs-CZ",
    preview: "Ahoj! Jsem připraven, pojďme trénovat.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "sk",
    name: "Slovak",
    nativeName: "Slovenčina",
    locale: "sk-SK",
    browserLocale: "sk-SK",
    preview: "Ahoj! Som pripravený, poďme precvičovať.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "hu",
    name: "Hungarian",
    nativeName: "Magyar",
    locale: "hu-HU",
    browserLocale: "hu-HU",
    preview: "Szia! Készen állok, gyakoroljunk együtt.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "ro",
    name: "Romanian",
    nativeName: "Română",
    locale: "ro-RO",
    browserLocale: "ro-RO",
    preview: "Salut! Sunt gata, hai să exersăm împreună.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "bg",
    name: "Bulgarian",
    nativeName: "Български",
    locale: "bg-BG",
    browserLocale: "bg-BG",
    preview: "Здравей! Готов съм, нека поупражняваме.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "el",
    name: "Greek",
    nativeName: "Ελληνικά",
    locale: "el-GR",
    browserLocale: "el-GR",
    preview: "Γεια σου! Είμαι έτοιμος, πάμε να εξασκηθούμε.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "tr",
    name: "Turkish",
    nativeName: "Türkçe",
    locale: "tr-TR",
    browserLocale: "tr-TR",
    preview: "Merhaba! Hazırım, hadi birlikte pratik yapalım.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "ru",
    name: "Russian",
    nativeName: "Русский",
    locale: "ru-RU",
    browserLocale: "ru-RU",
    preview: "Привет! Я готов, давай попрактикуемся.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "uk",
    name: "Ukrainian",
    nativeName: "Українська",
    locale: "uk-UA",
    browserLocale: "uk-UA",
    preview: "Привіт! Я готовий, давай попрактикуємося.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "hr",
    name: "Croatian",
    nativeName: "Hrvatski",
    locale: "hr-HR",
    browserLocale: "hr-HR",
    preview: "Bok! Spreman sam, idemo vježbati zajedno.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "sr",
    name: "Serbian",
    nativeName: "Српски",
    locale: "sr-RS",
    browserLocale: "sr-RS",
    preview: "Здраво! Спреман сам, хајде да вежбамо.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    locale: "ar-SA",
    browserLocale: "ar-SA",
    preview: "مرحباً! أنا مستعد، هيا نتدرب معاً.",
    magpieSupported: true,
    magpieLocale: "ar-XA",
    femaleVoiceId: "Magpie-Multilingual.AR-XA.Sofia",
    edgeFemaleVoiceId: "ar-SA-ZariyahNeural",
    edgeMaleVoiceId: "ar-SA-HamedNeural",
    maleVoiceId: "Magpie-Multilingual.AR-XA.Ray",
  },
  {
    code: "he",
    name: "Hebrew",
    nativeName: "עברית",
    locale: "he-IL",
    browserLocale: "he-IL",
    preview: "שלום! אני מוכן, בוא נתרגל יחד.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "fa",
    name: "Persian",
    nativeName: "فارسی",
    locale: "fa-IR",
    browserLocale: "fa-IR",
    preview: "سلام! من آماده‌ام، بیایید با هم تمرین کنیم.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    locale: "hi-IN",
    browserLocale: "hi-IN",
    preview: "नमस्ते! मैं तैयार हूँ, चलिए अभ्यास करते हैं।",
    magpieSupported: true,
    magpieLocale: "hi-IN",
    femaleVoiceId: "Magpie-Multilingual.HI-IN.Aria",
    maleVoiceId: "Magpie-Multilingual.HI-IN.Leo",
  },
  {
    code: "ur",
    name: "Urdu",
    nativeName: "اردو",
    locale: "ur-PK",
    browserLocale: "ur-PK",
    preview: "السلام علیکم! میں تیار ہوں، آئیں مشق کریں۔",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "zh",
    name: "Chinese (Mandarin)",
    nativeName: "中文",
    locale: "zh-CN",
    browserLocale: "zh-CN",
    preview: "你好！我准备好了，我们开始练习吧。",
    magpieSupported: true,
    magpieLocale: "zh-CN",
    femaleVoiceId: "Magpie-Multilingual.ZH-CN.HouZhen",
    maleVoiceId: "Magpie-Multilingual.ZH-CN.Long",
  },
  {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    locale: "ja-JP",
    browserLocale: "ja-JP",
    preview: "こんにちは！準備はできています。一緒に練習しましょう。",
    magpieSupported: true,
    magpieLocale: "ja-JP",
    femaleVoiceId: "Magpie-Multilingual.JA-JP.HouZhen",
    edgeFemaleVoiceId: "ja-JP-NanamiNeural",
    edgeMaleVoiceId: "ja-JP-KeitaNeural",
    maleVoiceId: "Magpie-Multilingual.JA-JP.Ray",
  },
  {
    code: "ko",
    name: "Korean",
    nativeName: "한국어",
    locale: "ko-KR",
    browserLocale: "ko-KR",
    preview: "안녕하세요! 준비됐어요. 같이 연습해 봐요.",
    magpieSupported: true,
    magpieLocale: "ko-KR",
    femaleVoiceId: "Magpie-Multilingual.KO-KR.Aria",
    maleVoiceId: "Magpie-Multilingual.KO-KR.Pascal",
  },
  {
    code: "vi",
    name: "Vietnamese",
    nativeName: "Tiếng Việt",
    locale: "vi-VN",
    browserLocale: "vi-VN",
    preview: "Xin chào! Tôi đã sẵn sàng, hãy cùng luyện tập nhé.",
    magpieSupported: true,
    magpieLocale: "vi-VN",
    femaleVoiceId: "Magpie-Multilingual.VI-VN.Sofia",
    maleVoiceId: "Magpie-Multilingual.VI-VN.Long",
  },
  {
    code: "th",
    name: "Thai",
    nativeName: "ไทย",
    locale: "th-TH",
    browserLocale: "th-TH",
    preview: "สวัสดี! ฉันพร้อมแล้ว มาฝึกซ้อมด้วยกันเถอะ",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "id",
    name: "Indonesian",
    nativeName: "Bahasa Indonesia",
    locale: "id-ID",
    browserLocale: "id-ID",
    preview: "Halo! Saya siap, mari kita berlatih bersama.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "ms",
    name: "Malay",
    nativeName: "Bahasa Melayu",
    locale: "ms-MY",
    browserLocale: "ms-MY",
    preview: "Hai! Saya sudah bersedia, mari kita berlatih.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "sw",
    name: "Swahili",
    nativeName: "Kiswahili",
    locale: "sw-KE",
    browserLocale: "sw-KE",
    preview: "Habari! Niko tayari, tuanze kufanya mazoezi.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: "tl",
    name: "Tagalog",
    nativeName: "Tagalog",
    locale: "tl-PH",
    browserLocale: "tl-PH",
    preview: "Kumusta! Handa na ako, magsanay na tayo.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
  {
    code: OTHER_VOICE_CODE,
    name: "Other language",
    nativeName: "Other language",
    locale: "en-US",
    browserLocale: "en-US",
    preview: "Hello! I'm ready to practice with you.",
    magpieSupported: false,
    magpieLocale: null,
    femaleVoiceId: null,
    maleVoiceId: null,
  },
];

export const VOICE_REGISTRY: readonly VoiceLanguageEntry[] = entries;

const REGISTRY_BY_CODE: Record<string, VoiceLanguageEntry> = Object.fromEntries(
  entries.map((entry) => [entry.code, entry]),
);

/** Resolve a registry entry. Accepts "other" and "auto" for the custom language. */
export function getVoiceEntry(code: string | null | undefined): VoiceLanguageEntry | undefined {
  if (!code) return undefined;
  const normalized = code.toLowerCase();
  if (normalized === "auto") return REGISTRY_BY_CODE[OTHER_VOICE_CODE];
  return REGISTRY_BY_CODE[normalized];
}

/** Registry entry for a language code, falling back to the English "Other" entry. */
export function getVoiceEntryOrOther(code: string | null | undefined): VoiceLanguageEntry {
  return getVoiceEntry(code) ?? REGISTRY_BY_CODE[OTHER_VOICE_CODE];
}

/** Find a registry entry by its English or native language name (case-insensitive). */
export function findVoiceEntryByLanguageName(name: string | null | undefined): VoiceLanguageEntry | undefined {
  if (!name) return undefined;
  const wanted = name.trim().toLowerCase();
  if (!wanted) return undefined;
  return entries.find(
    (entry) => entry.name.toLowerCase() === wanted || entry.nativeName.toLowerCase() === wanted,
  );
}

/** True when NVIDIA Magpie TTS Multilingual supports this language code. */
export function isMagpieSupported(code: string | null | undefined): boolean {
  return getVoiceEntry(code)?.magpieSupported === true;
}

/** Magpie locale for a language code, or null when unsupported. */
export function getMagpieLocale(code: string | null | undefined): string | null {
  return getVoiceEntry(code)?.magpieLocale ?? null;
}

/** Distinct native Female/Male Magpie voice ID for a language code and gender. */
export function getMagpieVoiceId(code: string | null | undefined, gender: VoiceGender): string | null {
  const entry = getVoiceEntry(code);
  if (!entry || !entry.magpieSupported) return null;
  return gender === "female" ? entry.femaleVoiceId : entry.maleVoiceId;
}

/** Browser speechSynthesis locale for a language code. */
export function getBrowserLocale(code: string | null | undefined): string {
  return getVoiceEntry(code)?.browserLocale ?? "en-US";
}

/** Native preview greeting for a language code. */
export function getPreviewGreeting(code: string | null | undefined): string {
  return getVoiceEntryOrOther(code).preview;
}

export interface SkillLabelSet {
  speak: string;
  listen: string;
  read: string;
  write: string;
}

/** English fallback labels, also used for the custom "Other language..." option. */
export const FALLBACK_SKILL_LABELS: SkillLabelSet = {
  speak: "SPEAKING",
  listen: "LISTENING",
  read: "READING",
  write: "WRITING",
};

/** Native skill labels for every language in the Target language dropdown. */
export const SKILL_LABELS: Record<string, SkillLabelSet> = {
  de: { speak: "SPRECHEN", listen: "HÖREN", read: "LESEN", write: "SCHREIBEN" },
  en: { speak: "SPEAKING", listen: "LISTENING", read: "READING", write: "WRITING" },
  es: { speak: "HABLAR", listen: "ESCUCHAR", read: "LEER", write: "ESCRIBIR" },
  fr: { speak: "PARLER", listen: "ÉCOUTER", read: "LIRE", write: "ÉCRIRE" },
  it: { speak: "PARLARE", listen: "ASCOLTARE", read: "LEGGERE", write: "SCRIVERE" },
  pt: { speak: "FALAR", listen: "OUVIR", read: "LER", write: "ESCREVER" },
  nl: { speak: "SPREKEN", listen: "LUISTEREN", read: "LEZEN", write: "SCHRIJVEN" },
  sv: { speak: "TALA", listen: "LYSSNA", read: "LÄSA", write: "SKRIVA" },
  no: { speak: "SNAKKE", listen: "LYTTE", read: "LESE", write: "SKRIVE" },
  da: { speak: "TALE", listen: "LYTTE", read: "LÆSE", write: "SKRIVE" },
  fi: { speak: "PUHUA", listen: "KUUNNELLA", read: "LUKEA", write: "KIRJOITTAA" },
  pl: { speak: "MÓWIĆ", listen: "SŁUCHAĆ", read: "CZYTAĆ", write: "PISAĆ" },
  cs: { speak: "MLUVIT", listen: "POSLOUCHAT", read: "ČÍST", write: "PSÁT" },
  sk: { speak: "HOVORIŤ", listen: "POČÚVAŤ", read: "ČÍTAŤ", write: "PÍSAŤ" },
  hu: { speak: "BESZÉLÉS", listen: "HALLGATÁS", read: "OLVASÁS", write: "ÍRÁS" },
  ro: { speak: "VORBIRE", listen: "ASCULTARE", read: "CITIRE", write: "SCRIERE" },
  bg: { speak: "ГОВОРЕНЕ", listen: "СЛУШАНЕ", read: "ЧЕТЕНЕ", write: "ПИСАНЕ" },
  el: { speak: "ΟΜΙΛΙΑ", listen: "ΑΚΡΟΑΣΗ", read: "ΑΝΑΓΝΩΣΗ", write: "ΓΡΑΦΗ" },
  tr: { speak: "KONUŞMA", listen: "DİNLEME", read: "OKUMA", write: "YAZMA" },
  ru: { speak: "ГОВОРЕНИЕ", listen: "СЛУШАНИЕ", read: "ЧТЕНИЕ", write: "ПИСЬМО" },
  uk: { speak: "ГОВОРІННЯ", listen: "СЛУХАННЯ", read: "ЧИТАННЯ", write: "ПИСЬМО" },
  hr: { speak: "GOVORENJE", listen: "SLUŠANJE", read: "ČITANJE", write: "PISANJE" },
  sr: { speak: "ГОВОРЕЊЕ", listen: "СЛУШАЊЕ", read: "ЧИТАЊЕ", write: "ПИСАЊЕ" },
  ar: { speak: "التحدث", listen: "الاستماع", read: "القراءة", write: "الكتابة" },
  he: { speak: "דיבור", listen: "האזנה", read: "קריאה", write: "כתיבה" },
  fa: { speak: "صحبت", listen: "شنیدن", read: "خواندن", write: "نوشتن" },
  hi: { speak: "बोलना", listen: "सुनना", read: "पढ़ना", write: "लिखना" },
  ur: { speak: "بولنا", listen: "سننا", read: "پڑھنا", write: "لکھنا" },
  zh: { speak: "口语", listen: "听力", read: "阅读", write: "写作" },
  ja: { speak: "話す", listen: "聞く", read: "読む", write: "書く" },
  ko: { speak: "말하기", listen: "듣기", read: "읽기", write: "쓰기" },
  vi: { speak: "NÓI", listen: "NGHE", read: "ĐỌC", write: "VIẾT" },
  th: { speak: "การพูด", listen: "การฟัง", read: "การอ่าน", write: "การเขียน" },
  id: { speak: "BERBICARA", listen: "MENDENGARKAN", read: "MEMBACA", write: "MENULIS" },
  ms: { speak: "BERTUTUR", listen: "MENDENGAR", read: "MEMBACA", write: "MENULIS" },
  sw: { speak: "KUONGEA", listen: "KUSIKILIZA", read: "KUSOMA", write: "KUANDIKA" },
  tl: { speak: "PAGSASALITA", listen: "PAKIKINIG", read: "PAGBASA", write: "PAGSUSULAT" },
  other: FALLBACK_SKILL_LABELS,
};


/** Check if a language supports Edge Neural TTS. */
export function supportsEdgeTTS(code: string): boolean {
  const normalized = code.toLowerCase().split("-")[0];
  const entry = entries.find((e) => e.code === normalized);
  return entry?.edgeFemaleVoiceId !== null && entry?.edgeFemaleVoiceId !== undefined;
}


/** Native skill labels for a language code, with English fallback. */
export function getSkillLabels(code: string | null | undefined): SkillLabelSet {
  if (!code) return FALLBACK_SKILL_LABELS;
  const normalized = code.toLowerCase();
  if (normalized === "auto") return FALLBACK_SKILL_LABELS;
  return SKILL_LABELS[normalized] ?? FALLBACK_SKILL_LABELS;
}
