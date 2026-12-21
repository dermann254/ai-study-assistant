import type { Language, LanguageRef, Level, Settings, Tease } from "@/lib/types";
import { LEVELS, TEASE_LEVELS } from "@/lib/types";
import { getPreviewGreeting, getSkillLabels as getRegistrySkillLabels } from "@/src/config/voices";

export const LANGUAGES: Language[] = [
  { code: "de", name: "German", nativeName: "Deutsch", locale: "de-DE", magpieLocale: "de-DE", theme: { primary: "#FACC15", primaryText: "#111111", secondary: "#DC2626", accentSoft: "#FEF9C3", borderAccent: "#EAB308" }, heroSample: { wrongPhrase: "Ich habe nach Kino gegangen.", correctPhrase: "Gestern bin ich ins Kino gegangen." } },
  { code: "en", name: "English", nativeName: "English", locale: "en-US", magpieLocale: "en-US" },
  { code: "es", name: "Spanish", nativeName: "Español", locale: "es-ES", magpieLocale: "es-US", theme: { primary: "#F59E0B", primaryText: "#111111", secondary: "#DC2626", accentSoft: "#FEF3C7", borderAccent: "#D97706" }, heroSample: { wrongPhrase: "Ayer yo ir al cine.", correctPhrase: "Ayer fui al cine y me gustó mucho." } },
  { code: "fr", name: "French", nativeName: "Français", locale: "fr-FR", magpieLocale: "fr-FR", theme: { primary: "#2563EB", primaryText: "#FFFFFF", secondary: "#EF4444", accentSoft: "#DBEAFE", borderAccent: "#3B82F6" }, heroSample: { wrongPhrase: "Hier j'ai allé au cinéma.", correctPhrase: "Hier, je suis allé au cinéma." } },
  { code: "it", name: "Italian", nativeName: "Italiano", locale: "it-IT", magpieLocale: "it-IT", theme: { primary: "#16A34A", primaryText: "#FFFFFF", secondary: "#DC2626", accentSoft: "#DCFCE7", borderAccent: "#22C55E" }, heroSample: { wrongPhrase: "Ieri ho andato al cinema.", correctPhrase: "Ieri sono andato al cinema." } },
  { code: "pt", name: "Portuguese", nativeName: "Português", locale: "pt-BR", magpieLocale: "pt-BR", theme: { primary: "#15803D", primaryText: "#FFFFFF", secondary: "#DC2626", accentSoft: "#DCFCE7", borderAccent: "#16A34A" }, heroSample: { wrongPhrase: "Ontem eu ir ao cinema.", correctPhrase: "Ontem eu fui ao cinema." } },
  { code: "nl", name: "Dutch", nativeName: "Nederlands", locale: "nl-NL", magpieLocale: null },
  { code: "sv", name: "Swedish", nativeName: "Svenska", locale: "sv-SE", magpieLocale: null },
  { code: "no", name: "Norwegian", nativeName: "Norsk", locale: "nb-NO", magpieLocale: null },
  { code: "da", name: "Danish", nativeName: "Dansk", locale: "da-DK", magpieLocale: null },
  { code: "fi", name: "Finnish", nativeName: "Suomi", locale: "fi-FI", magpieLocale: null },
  { code: "pl", name: "Polish", nativeName: "Polski", locale: "pl-PL", magpieLocale: null },
  { code: "cs", name: "Czech", nativeName: "Čeština", locale: "cs-CZ", magpieLocale: null },
  { code: "sk", name: "Slovak", nativeName: "Slovenčina", locale: "sk-SK", magpieLocale: null },
  { code: "hu", name: "Hungarian", nativeName: "Magyar", locale: "hu-HU", magpieLocale: null },
  { code: "ro", name: "Romanian", nativeName: "Română", locale: "ro-RO", magpieLocale: null },
  { code: "bg", name: "Bulgarian", nativeName: "Български", locale: "bg-BG", magpieLocale: null },
  { code: "el", name: "Greek", nativeName: "Ελληνικά", locale: "el-GR", magpieLocale: null },
  { code: "tr", name: "Turkish", nativeName: "Türkçe", locale: "tr-TR", magpieLocale: null },
  { code: "ru", name: "Russian", nativeName: "Русский", locale: "ru-RU", magpieLocale: null },
  { code: "uk", name: "Ukrainian", nativeName: "Українська", locale: "uk-UA", magpieLocale: null },
  { code: "hr", name: "Croatian", nativeName: "Hrvatski", locale: "hr-HR", magpieLocale: null },
  { code: "ar", name: "Arabic", nativeName: "العربية", locale: "ar-SA", magpieLocale: "ar-XA", theme: { primary: "#059669", primaryText: "#FFFFFF", secondary: "#DC2626", accentSoft: "#D1FAE5", borderAccent: "#10B981" }, heroSample: { wrongPhrase: "أمس أنا ذهب إلى السينما", correctPhrase: "ذهبتُ إلى السينما أمس.", dir: "rtl" } },
  { code: "he", name: "Hebrew", nativeName: "עברית", locale: "he-IL", magpieLocale: null },
  { code: "fa", name: "Persian", nativeName: "فارسی", locale: "fa-IR", magpieLocale: null },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", locale: "hi-IN", magpieLocale: "hi-IN" },
  { code: "ur", name: "Urdu", nativeName: "اردو", locale: "ur-PK", magpieLocale: null },
  { code: "zh", name: "Chinese (Mandarin)", nativeName: "中文", locale: "zh-CN", magpieLocale: "zh-CN" },
  { code: "ja", name: "Japanese", nativeName: "日本語", locale: "ja-JP", magpieLocale: "ja-JP", theme: { primary: "#E11D48", primaryText: "#FFFFFF", secondary: "#1E293B", accentSoft: "#FFE4E6", borderAccent: "#F43F5E" }, heroSample: { wrongPhrase: "昨日映画館に行く。", correctPhrase: "昨日、映画館に行きました。" } },
  { code: "ko", name: "Korean", nativeName: "한국어", locale: "ko-KR", magpieLocale: "ko-KR" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", locale: "vi-VN", magpieLocale: "vi-VN" },
  { code: "th", name: "Thai", nativeName: "ไทย", locale: "th-TH", magpieLocale: null },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", locale: "id-ID", magpieLocale: null },
  { code: "ms", name: "Malay", nativeName: "Bahasa Melayu", locale: "ms-MY", magpieLocale: null },
  { code: "sw", name: "Swahili", nativeName: "Kiswahili", locale: "sw-KE", magpieLocale: null },
  { code: "tl", name: "Tagalog", nativeName: "Tagalog", locale: "fil-PH", magpieLocale: null },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", locale: "bn-BD", magpieLocale: null },
];

export const MAGPIE_LOCALES = [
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

export const OTHER_LANGUAGE_CODE = "other";

/** Preview sentence in the target language; falls back to English for Other language. */
export function getPreviewSentence(languageCode: string): string {
  return getPreviewGreeting(languageCode);
}

export const DEFAULT_SETTINGS: Settings = {
  languageCode: "de",
  customLanguage: "",
  customLocale: "",
  level: "A2",
  tease: "playful",
};

export const LEVEL_LABELS: Record<Level, string> = {
  A1: "A1 · First words",
  A2: "A2 · Everyday basics",
  B1: "B1 · Everyday flow",
  B2: "B2 · Clear opinions",
  C1: "C1 · Fluent and precise",
  C2: "C2 · Near-native",
};

export const TEASE_LABELS: Record<Tease, { name: string; hint: string }> = {
  soft: { name: "Soft", hint: "Gentle nudge" },
  playful: { name: "Playful", hint: "Light roast" },
  spicy: { name: "Spicy", hint: "Sharper, still kind" },
};

export function getLanguage(code: string): Language | undefined {
  return LANGUAGES.find((language) => language.code === code);
}

const LOCALE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

export function isLocaleLike(value: string | null | undefined): value is string {
  return typeof value === "string" && LOCALE_PATTERN.test(value.trim());
}

export function languageFromCode(code: string | null | undefined): Language | null {
  if (!code) return null;
  return getLanguage(code) ?? null;
}

/** Resolve saved settings (including the "Other" language) into the reference sent to the server. */
export function resolveLanguage(settings: Pick<Settings, "languageCode" | "customLanguage" | "customLocale">): LanguageRef {
  if (settings.languageCode !== OTHER_LANGUAGE_CODE) {
    const preset = getLanguage(settings.languageCode) ?? LANGUAGES[0];
    return { code: preset.code, name: preset.name, locale: preset.locale };
  }
  const name = settings.customLanguage.trim() || "German";
  const rawLocale = settings.customLocale.trim();
  return {
    code: "other",
    name,
    locale: isLocaleLike(rawLocale) ? rawLocale : null,
  };
}

/** Map a resolved language reference back to its Magpie locale, or null when Magpie cannot speak it. */
export function magpieLocaleFor(language: Pick<LanguageRef, "code" | "name" | "locale">): string | null {
  const preset = language.code !== OTHER_LANGUAGE_CODE ? getLanguage(language.code) : undefined;
  if (preset) return preset.magpieLocale;
  return null;
}

/** Build a language reference for a code (used for German material sessions and review cards). */
export function languageRefFromCode(code: string): LanguageRef {
  if (code === OTHER_LANGUAGE_CODE) {
    return { code: "other", name: "Other", locale: null };
  }
  const preset = getLanguage(code) ?? LANGUAGES[0];
  return { code: preset.code, name: preset.name, locale: preset.locale };
}

export function isLevel(value: unknown): value is Level {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value);
}

export function isTease(value: unknown): value is Tease {
  return typeof value === "string" && (TEASE_LEVELS as readonly string[]).includes(value);
}

export interface SkillLabels {
  speak: string;
  listen: string;
  read: string;
  write: string;
}

export function getSkillLabels(code: string): SkillLabels {
  return getRegistrySkillLabels(code);
}

export interface ExamBody {
  name: string;
  url: string;
  secondaryUrl?: string;
  description: string;
}

const EXAM_BODIES: Record<string, ExamBody[]> = {
  de: [
    { name: "Goethe-Institut", url: "https://www.goethe.de/en/spr/prf.html", secondaryUrl: "https://www.goethe.de/ins/ke/en/spr/prf.html", description: "Goethe-Zertifikat" },
    { name: "ÖSD", url: "https://osd.at/en/", description: "Österreichisches Sprachdiplom" },
    { name: "TELC", url: "https://www.telc.net/en/language-examinations/certificate-exams/german/", description: "The European Language Certificates" },
  ],
  fr: [
    { name: "DELF / DALF", url: "https://www.france-education-international.fr/delf-dalf", description: "Diplôme d'Études en Langue Française" },
    { name: "TCF", url: "https://www.france-education-international.fr/tcf", description: "Test de Connaissance du Français" },
    { name: "TEF", url: "https://www.lefrancaisdesaffaires.fr/tef/", description: "Test d'Évaluation du Français" },
  ],
  es: [
    { name: "DELE", url: "https://www.institutocervantes.es/dele", description: "Diploma de Español como Lengua Extranjera" },
    { name: "SIELE", url: "https://siele.org/", description: "Servicio Internacional de Evaluación de la Lengua Española" },
  ],
  it: [
    { name: "CILS", url: "https://cils.unistrasi.it/", description: "Certificazione di Italiano come Lingua Straniera" },
    { name: "CELI", url: "https://www.cvcl.it/celi", description: "Certificato di Conoscenza della Lingua Italiana" },
    { name: "PLIDA", url: "https://www.plida.it/", description: "Progetto Lingua Italiana Dante Alighieri" },
  ],
  pt: [
    { name: "CAPLE", url: "https://www.caple.letras.ulisboa.pt/", description: "Certificação de Português Língua Estrangeira" },
    { name: "CELPE-Bras", url: "https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/celpe-bras", description: "Certificado de Proficiência em Língua Portuguesa para Estrangeiros" },
  ],
  ja: [
    { name: "JLPT", url: "https://www.jlpt.jp/e/", description: "Japanese Language Proficiency Test (N5-N1)" },
    { name: "JFT-Basic", url: "https://www.jpf.go.jp/jft-basic/e/", description: "Japan Foundation Test for Basic Japanese" },
  ],
  ar: [
    { name: "ALPT", url: "https://www.alpt.org/", description: "Arabic Language Proficiency Test" },
    { name: "CIMA", url: "https://www.cima-arabic.org/", description: "Certification for Arabic Language Proficiency" },
  ],
  zh: [
    { name: "HSK", url: "https://www.chinesetest.cn/", description: "Hanyu Shuiping Kaoshi (HSK 1-6)" },
  ],
  ko: [
    { name: "TOPIK", url: "https://www.topik.go.kr/", description: "Test of Proficiency in Korean" },
  ],
  sw: [
    { name: "Official CEFR Certification", url: "https://www.coe.int/en/web/common-european-framework-reference-languages", description: "CEFR-aligned Swahili certification mock" },
  ],
  en: [
    { name: "IELTS", url: "https://www.ielts.org/", description: "International English Language Testing System" },
    { name: "TOEFL", url: "https://www.ets.org/toefl.html", description: "Test of English as a Foreign Language" },
    { name: "Cambridge English", url: "https://www.cambridgeenglish.org/exams-and-tests/", description: "Cambridge English Qualifications" },
  ],
};

export function getExamBodies(code: string): ExamBody[] {
  if (EXAM_BODIES[code]) return EXAM_BODIES[code];
  return [{ name: "Official CEFR Certification", url: "https://www.coe.int/en/web/common-european-framework-reference-languages", description: "CEFR-aligned certification mock" }];
}

/* ------------------------------------------------------------------ */
/* Target language registry (multi-language platform config)           */
/* ------------------------------------------------------------------ */

export interface ExamBoardConfig {
  value: string;
  label: string;
  levels: string[];
}

export interface TargetSkillLabel {
  localized: string;
  english: string;
}

export interface TargetCountry {
  code: string;
  name: string;
  flag: string;
  languages: string[];
}

interface LanguageTheme {
  primary: string;
  primaryText: string;
  secondary: string;
  accentSoft: string;
  borderAccent: string;
}

export interface TargetLanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  locale: string;
  direction: "ltr" | "rtl";
  script: "latin" | "japanese" | "arabic";
  currency: string;
  /** Short exam board names shown in pickers and overviews. */
  examList: string[];
  /** Destination country names linked to this language. */
  countryList: string[];
  /** Regional label used by Life & Career Tools. */
  regionLabel: string;
  exams: ExamBoardConfig[];
  skills: {
    speak: TargetSkillLabel;
    listen: TargetSkillLabel;
    read: TargetSkillLabel;
    write: TargetSkillLabel;
  };
  targetCountries: TargetCountry[];
  grammarHighlights: string[];
  theme: LanguageTheme;
}

const CEFR_LEVELS = ["A1", "A2", "B1", "B2"];

const COUNTRY_FLAGS: Record<string, string> = {
  de: "🇩🇪", at: "🇦🇹", ch: "🇨🇭", fr: "🇫🇷", ca: "🇨🇦", be: "🇧🇪",
  es: "🇪🇸", mx: "🇲🇽", co: "🇨🇴", ar: "🇦🇷", cl: "🇨🇱", pe: "🇵🇪",
  it: "🇮🇹", pt: "🇵🇹", br: "🇧🇷", nl: "🇳🇱", gb: "🇬🇧", us: "🇺🇸",
  jp: "🇯🇵", ae: "🇦🇪", sa: "🇸🇦", eg: "🇪🇬",
};

export const TARGET_LANGUAGES: Record<string, TargetLanguageConfig> = {
  de: {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    flag: "🇩🇪",
    locale: "de-DE",
    direction: "ltr",
    script: "latin",
    currency: "EUR (€)",
    examList: ["Goethe", "telc", "ÖSD"],
    countryList: ["Germany", "Austria", "Switzerland"],
    regionLabel: "Germany & DACH",
    exams: [
      { value: "goethe", label: "Goethe-Zertifikat", levels: CEFR_LEVELS },
      { value: "telc", label: "telc", levels: CEFR_LEVELS },
      { value: "osd", label: "ÖSD", levels: CEFR_LEVELS },
    ],
    skills: {
      speak: { localized: "Sprechen", english: "Speaking" },
      listen: { localized: "Hören", english: "Listening" },
      read: { localized: "Lesen", english: "Reading" },
      write: { localized: "Schreiben", english: "Writing" },
    },
    targetCountries: [
      { code: "de", name: "Germany", flag: "🇩🇪", languages: ["German"] },
      { code: "at", name: "Austria", flag: "🇦🇹", languages: ["German"] },
      { code: "ch", name: "Switzerland", flag: "🇨🇭", languages: ["German", "French", "Italian"] },
    ],
    grammarHighlights: [
      "Articles & gender (der / die / das)",
      "Four cases (Nominative, Accusative, Dative, Genitive)",
      "Two-way prepositions",
      "Verb position & connectors (weil, obwohl, deshalb)",
    ],
    theme: { primary: "#FACC15", primaryText: "#111111", secondary: "#DC2626", accentSoft: "#FEF9C3", borderAccent: "#EAB308" },
  },
  fr: {
    code: "fr",
    name: "French",
    nativeName: "Français",
    flag: "🇫🇷",
    locale: "fr-FR",
    direction: "ltr",
    script: "latin",
    currency: "EUR (€) / CAD ($)",
    examList: ["DELF", "DALF", "TCF"],
    countryList: ["France", "Canada (Quebec)", "Belgium"],
    regionLabel: "France & Canada",
    exams: [
      { value: "delf", label: "DELF", levels: CEFR_LEVELS },
      { value: "dalf", label: "DALF", levels: ["C1", "C2"] },
      { value: "tcf", label: "TCF", levels: CEFR_LEVELS },
    ],
    skills: {
      speak: { localized: "Expression orale", english: "Speaking" },
      listen: { localized: "Compréhension orale", english: "Listening" },
      read: { localized: "Compréhension écrite", english: "Reading" },
      write: { localized: "Expression écrite", english: "Writing" },
    },
    targetCountries: [
      { code: "fr", name: "France", flag: "🇫🇷", languages: ["French"] },
      { code: "ca", name: "Canada (Quebec)", flag: "🇨🇦", languages: ["French", "English"] },
      { code: "be", name: "Belgium", flag: "🇧🇪", languages: ["French", "Dutch", "German"] },
    ],
    grammarHighlights: [
      "Genders & articles (le / la / les, un / une)",
      "Partitive article (du / de la / des)",
      "Past participles & passé composé agreement",
      "Subjunctive (que je sois, que tu aies)",
    ],
    theme: { primary: "#2563EB", primaryText: "#FFFFFF", secondary: "#EF4444", accentSoft: "#DBEAFE", borderAccent: "#3B82F6" },
  },
  es: {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    flag: "🇪🇸",
    locale: "es-ES",
    direction: "ltr",
    script: "latin",
    currency: "EUR (€) / USD ($)",
    examList: ["DELE", "SIELE"],
    countryList: ["Spain", "Mexico", "Argentina"],
    regionLabel: "Spain & Latin America",
    exams: [
      { value: "dele", label: "DELE", levels: CEFR_LEVELS },
      { value: "siele", label: "SIELE", levels: CEFR_LEVELS },
    ],
    skills: {
      speak: { localized: "Expresión oral", english: "Speaking" },
      listen: { localized: "Comprensión auditiva", english: "Listening" },
      read: { localized: "Comprensión de lectura", english: "Reading" },
      write: { localized: "Expresión escrita", english: "Writing" },
    },
    targetCountries: [
      { code: "es", name: "Spain", flag: "🇪🇸", languages: ["Spanish"] },
      { code: "mx", name: "Mexico", flag: "🇲🇽", languages: ["Spanish"] },
      { code: "ar", name: "Argentina", flag: "🇦🇷", languages: ["Spanish"] },
    ],
    grammarHighlights: [
      "Ser vs estar",
      "Genders & articles (el / la / los / las)",
      "Subjunctive (que hable, que tenga)",
      "Preterite vs imperfect",
    ],
    theme: { primary: "#F59E0B", primaryText: "#111111", secondary: "#DC2626", accentSoft: "#FEF3C7", borderAccent: "#D97706" },
  },
  it: {
    code: "it",
    name: "Italian",
    nativeName: "Italiano",
    flag: "🇮🇹",
    locale: "it-IT",
    direction: "ltr",
    script: "latin",
    currency: "EUR (€)",
    examList: ["CILS", "CELI", "PLIDA"],
    countryList: ["Italy"],
    regionLabel: "Italy",
    exams: [
      { value: "cils", label: "CILS", levels: CEFR_LEVELS },
      { value: "celi", label: "CELI", levels: CEFR_LEVELS },
      { value: "plida", label: "PLIDA", levels: CEFR_LEVELS },
    ],
    skills: {
      speak: { localized: "Parlato", english: "Speaking" },
      listen: { localized: "Ascolto", english: "Listening" },
      read: { localized: "Lettura", english: "Reading" },
      write: { localized: "Scrittura", english: "Writing" },
    },
    targetCountries: [{ code: "it", name: "Italy", flag: "🇮🇹", languages: ["Italian"] }],
    grammarHighlights: [
      "Definite & indefinite articles (il, lo, la, l', gli, le)",
      "Preposizioni articolate (del, allo, nel)",
      "Passato prossimo with essere / avere",
      "Congiuntivo triggers",
    ],
    theme: { primary: "#16A34A", primaryText: "#FFFFFF", secondary: "#DC2626", accentSoft: "#DCFCE7", borderAccent: "#22C55E" },
  },
  pt: {
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    flag: "🇵🇹",
    locale: "pt-PT",
    direction: "ltr",
    script: "latin",
    currency: "EUR (€) / BRL (R$)",
    examList: ["CAPLE", "CELPE-Bras"],
    countryList: ["Portugal", "Brazil"],
    regionLabel: "Portugal & Brazil",
    exams: [
      { value: "caple", label: "CAPLE", levels: CEFR_LEVELS },
      { value: "celpebras", label: "CELPE-Bras", levels: CEFR_LEVELS },
    ],
    skills: {
      speak: { localized: "Fala", english: "Speaking" },
      listen: { localized: "Escuta", english: "Listening" },
      read: { localized: "Leitura", english: "Reading" },
      write: { localized: "Escrita", english: "Writing" },
    },
    targetCountries: [
      { code: "pt", name: "Portugal", flag: "🇵🇹", languages: ["Portuguese"] },
      { code: "br", name: "Brazil", flag: "🇧🇷", languages: ["Portuguese"] },
    ],
    grammarHighlights: [
      "Ser vs estar",
      "Contractions (do, no, pelo, à)",
      "Pretérito perfeito vs imperfeito",
      "Personal infinitive & subjunctive",
    ],
    theme: { primary: "#15803D", primaryText: "#FFFFFF", secondary: "#DC2626", accentSoft: "#DCFCE7", borderAccent: "#16A34A" },
  },
  ja: {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    flag: "🇯🇵",
    locale: "ja-JP",
    direction: "ltr",
    script: "japanese",
    currency: "JPY (¥)",
    examList: ["JLPT (N5–N1)", "JFT-Basic"],
    countryList: ["Japan"],
    regionLabel: "Japan",
    exams: [
      { value: "jlpt", label: "JLPT (N5–N1)", levels: CEFR_LEVELS },
      { value: "jftbasic", label: "JFT-Basic", levels: CEFR_LEVELS },
    ],
    skills: {
      speak: { localized: "スピーキング", english: "Speaking" },
      listen: { localized: "リスニング", english: "Listening" },
      read: { localized: "リーディング", english: "Reading" },
      write: { localized: "ライティング", english: "Writing" },
    },
    targetCountries: [{ code: "jp", name: "Japan", flag: "🇯🇵", languages: ["Japanese"] }],
    grammarHighlights: [
      "Core particles (は, が, を, に, で, へ, と)",
      "Verb groups (Godan, Ichidan) & te-form",
      "Adjectives (い-adj vs な-adj)",
      "Keigo honorific levels",
    ],
    theme: { primary: "#E11D48", primaryText: "#FFFFFF", secondary: "#1E293B", accentSoft: "#FFE4E6", borderAccent: "#F43F5E" },
  },
  ar: {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    flag: "🇸🇦",
    locale: "ar-SA",
    direction: "rtl",
    script: "arabic",
    currency: "AED / SAR",
    examList: ["ALPT", "CIMA"],
    countryList: ["UAE", "Saudi Arabia", "Egypt"],
    regionLabel: "UAE & MENA",
    exams: [
      { value: "alpt", label: "ALPT", levels: CEFR_LEVELS },
      { value: "cima", label: "CIMA", levels: CEFR_LEVELS },
    ],
    skills: {
      speak: { localized: "التحدث", english: "Speaking" },
      listen: { localized: "الاستماع", english: "Listening" },
      read: { localized: "القراءة", english: "Reading" },
      write: { localized: "الكتابة", english: "Writing" },
    },
    targetCountries: [
      { code: "ae", name: "UAE", flag: "🇦🇪", languages: ["Arabic", "English"] },
      { code: "sa", name: "Saudi Arabia", flag: "🇸🇦", languages: ["Arabic"] },
      { code: "eg", name: "Egypt", flag: "🇪🇬", languages: ["Arabic"] },
    ],
    grammarHighlights: [
      "Arabic alphabet & connecting forms",
      "Sun & moon letters",
      "Past vs present verb patterns",
      "Broken plurals & possessive suffixes",
    ],
    theme: { primary: "#059669", primaryText: "#FFFFFF", secondary: "#DC2626", accentSoft: "#D1FAE5", borderAccent: "#10B981" },
  },
};

/** Ordered list for the primary language switcher (the seven supported target languages). */
export const PRIMARY_LANGUAGES = ["de", "fr", "es", "it", "pt", "ja", "ar"];

export function getTargetLanguageConfig(code: string | null | undefined): TargetLanguageConfig {
  const normalized = (code ?? "de").toLowerCase();
  if (TARGET_LANGUAGES[normalized]) return TARGET_LANGUAGES[normalized];
  const preset = getLanguage(normalized);
  const skillLabels = getSkillLabels(normalized);
  const bodies = getExamBodies(normalized);
  return {
    code: preset?.code ?? normalized,
    name: preset?.name ?? "Other language",
    nativeName: preset?.nativeName ?? "Other language",
    flag: COUNTRY_FLAGS[normalized] ?? "🌐",
    locale: preset?.locale ?? "en-US",
    direction: "ltr",
    script: "latin",
    currency: "USD ($)",
    examList: bodies.map((body) => body.name),
    countryList: [],
    regionLabel: preset?.name ?? "Global",
    exams: bodies.map((body, i) => ({
      value: normalized === "en" ? body.name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 16) : `board${i + 1}`,
      label: body.name,
      levels: CEFR_LEVELS,
    })),
    skills: {
      speak: { localized: skillLabels.speak, english: "Speaking" },
      listen: { localized: skillLabels.listen, english: "Listening" },
      read: { localized: skillLabels.read, english: "Reading" },
      write: { localized: skillLabels.write, english: "Writing" },
    },
    targetCountries: [],
    grammarHighlights: ["Core grammar", "High-frequency vocabulary", "Exam connectors"],
    theme: { primary: "#FACC15", primaryText: "#111111", secondary: "#DC2626", accentSoft: "#FEF9C3", borderAccent: "#EAB308" },
  };
}

export function getLanguageFlag(code: string | null | undefined): string {
  const normalized = (code ?? "de").toLowerCase();
  if (TARGET_LANGUAGES[normalized]) return TARGET_LANGUAGES[normalized].flag;
  return COUNTRY_FLAGS[normalized] ?? "🌐";
}
