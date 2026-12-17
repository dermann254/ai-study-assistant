import type { Language, LanguageRef, Level, Settings, Tease } from "@/lib/types";
import { LEVELS, TEASE_LEVELS } from "@/lib/types";
import { getPreviewGreeting, getSkillLabels as getRegistrySkillLabels } from "@/src/config/voices";

export const LANGUAGES: Language[] = [
  { code: "de", name: "German", nativeName: "Deutsch", locale: "de-DE", magpieLocale: "de-DE" },
  { code: "en", name: "English", nativeName: "English", locale: "en-US", magpieLocale: "en-US" },
  { code: "es", name: "Spanish", nativeName: "Español", locale: "es-ES", magpieLocale: "es-US" },
  { code: "fr", name: "French", nativeName: "Français", locale: "fr-FR", magpieLocale: "fr-FR" },
  { code: "it", name: "Italian", nativeName: "Italiano", locale: "it-IT", magpieLocale: "it-IT" },
  { code: "pt", name: "Portuguese", nativeName: "Português", locale: "pt-BR", magpieLocale: "pt-BR" },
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
  { code: "sr", name: "Serbian", nativeName: "Српски", locale: "sr-RS", magpieLocale: null },
  { code: "ar", name: "Arabic", nativeName: "العربية", locale: "ar-SA", magpieLocale: "ar-XA" },
  { code: "he", name: "Hebrew", nativeName: "עברית", locale: "he-IL", magpieLocale: null },
  { code: "fa", name: "Persian", nativeName: "فارسی", locale: "fa-IR", magpieLocale: null },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", locale: "hi-IN", magpieLocale: "hi-IN" },
  { code: "ur", name: "Urdu", nativeName: "اردو", locale: "ur-PK", magpieLocale: null },
  { code: "zh", name: "Chinese (Mandarin)", nativeName: "中文", locale: "zh-CN", magpieLocale: "zh-CN" },
  { code: "ja", name: "Japanese", nativeName: "日本語", locale: "ja-JP", magpieLocale: "ja-JP" },
  { code: "ko", name: "Korean", nativeName: "한국어", locale: "ko-KR", magpieLocale: "ko-KR" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", locale: "vi-VN", magpieLocale: "vi-VN" },
  { code: "th", name: "Thai", nativeName: "ไทย", locale: "th-TH", magpieLocale: null },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", locale: "id-ID", magpieLocale: null },
  { code: "ms", name: "Malay", nativeName: "Bahasa Melayu", locale: "ms-MY", magpieLocale: null },
  { code: "sw", name: "Swahili", nativeName: "Kiswahili", locale: "sw-KE", magpieLocale: null },
  { code: "tl", name: "Tagalog", nativeName: "Tagalog", locale: "fil-PH", magpieLocale: null },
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
  ja: [
    { name: "JLPT", url: "https://www.jlpt.jp/e/", description: "Japanese Language Proficiency Test (N5-N1)" },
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
