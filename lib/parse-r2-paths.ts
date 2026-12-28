/** Map folder prefixes to language codes when the path explicitly contains a code */
const FOLDER_LANG_MAP: Record<string, string> = {
  "pdfs/de": "de",
  "pdfs/fr": "fr",
  "pdfs/es": "es",
  "pdfs/it": "it",
  "pdfs/pt": "pt",
  "pdfs/ja": "ja",
  "pdfs/ar": "ar",
};

/** Map known coursebook filename prefixes to language codes */
const FILENAME_LANG_MAP: Record<string, string> = {
  lehrwerk: "de",
  menschen: "de",
  thema: "de",
  deutsch: "de",
  fit: "de",
  edito: "fr",
  "alter ego": "fr",
  "aide-memoire": "fr",
  aula: "es",
  prisma: "es",
  genki: "ja",
  irodori: "ja",
  minna: "ja",
  arabic: "ar",
};

const VALID_LANG_CODES = ["de", "fr", "es", "it", "pt", "ja", "ar"];

export interface ParsedBookPath {
  languageCode: string;
  level: string;
  title: string;
  folder: string;
  fileName: string;
}

export interface ParsedAudioPath {
  languageCode: string;
  slug: string;
  bookName: string;
}

/** Extract language code from R2 folder path (e.g., pdfs/de/) */
function getLangFromFolder(prefix: string): string | null {
  const lower = (prefix || "").toLowerCase();
  for (const [folder, code] of Object.entries(FOLDER_LANG_MAP)) {
    if (lower.includes(folder)) return code;
  }
  return null;
}

/** Extract language code from filename using known coursebook prefixes */
function getLangFromFilename(fileName: string): string | null {
  const lower = (fileName || "").toLowerCase();
  for (const [prefix, code] of Object.entries(FILENAME_LANG_MAP)) {
    if (lower.includes(prefix)) return code;
  }
  return null;
}

/** Clean filename to human-readable title */
function cleanTitle(fileName: string): string {
  let title = fileName
    .replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\s*/i, "")
    .replace(/^(Treffpunkt|Lagune|Netzwerk|Genki|Minna|Aula|Prisma|Édito|Alter Ego)\s*/i, "")
    .replace(/\.pdf$/i, "")
    .replace(/[-_]/g, " ")
    .trim();
  if (title) title = title.charAt(0).toUpperCase() + title.slice(1);
  return title;
}

/** Infer level from folder path or fall back to filename regex */
function inferLevelFromPath(folder: string, lower: string): string {
  const lowerFolder = folder.toLowerCase();
  if (
    lowerFolder.includes("a1") ||
    lowerFolder.includes("a2") ||
    lowerFolder.includes("b1") ||
    lowerFolder.includes("b2") ||
    lowerFolder.includes("c1") ||
    lowerFolder.includes("c2")
  ) {
    const match = lowerFolder.match(/\b(a1|a2|b1|b2|c1|c2)\b/i);
    if (match) return match[1].toUpperCase();
  }
  const match = lower.match(/\b(a1|a2|b1|b2|c1|c2|n[1-5])\b/i);
  if (match) {
    const raw = match[1].toUpperCase();
    const validLevels: string[] = [
      "A1", "A2", "B1", "B2", "C1", "C2", "N5", "N4", "N3", "N2", "N1",
    ];
    if (validLevels.includes(raw)) return raw;
  }
  return "A1";
}

/**
 * Parse an R2 PDF key into language, level, title, and folder.
 * Returns null if the key does not end with .pdf.
 */
export function parseBookPath(pdfKey: string): ParsedBookPath | null {
  if (!pdfKey || !pdfKey.toLowerCase().endsWith(".pdf")) return null;

  // Extract the directory portion (all segments before the filename)
  const lastSlash = pdfKey.lastIndexOf("/");
  const folder = lastSlash > 0 ? pdfKey.substring(0, lastSlash) : "";

  let languageCode = getLangFromFolder(folder);
  const fileName = pdfKey.split("/").pop() || "";

  if (!languageCode) {
    languageCode = getLangFromFilename(fileName) ?? "";
  }
  if (!VALID_LANG_CODES.includes(languageCode)) languageCode = "";

  const lower = pdfKey.toLowerCase();
  const level = inferLevelFromPath(folder, lower);
  const title = cleanTitle(fileName);

  return { languageCode, level, title, folder, fileName };
}

/**
 * Parse an R2 audio key into language, slug, and book name.
 * Returns null if the key does not match the audio/<slug>/... pattern.
 */
export function parseAudioPath(audioKey: string): ParsedAudioPath | null {
  if (!audioKey) return null;

  const audioPathMatch = audioKey.match(/^audio\/([^/]+)\//);
  if (!audioPathMatch) return null;

  const slug = audioPathMatch[1];
  const langFromFolder = getLangFromFolder(slug);

  let languageCode = langFromFolder;
  if (!languageCode) {
    const slugLower = slug.toLowerCase();
    if (
      slugLower.includes("lagune") ||
      slugLower.includes("arbeitsbuch") ||
      slugLower.includes("kursbuch")
    )
      languageCode = "de";
    else if (slugLower.includes("francais") || slugLower.includes("french")) languageCode = "fr";
    else if (slugLower.includes("espanol") || slugLower.includes("spanish")) languageCode = "es";
    else if (slugLower.includes("italiano")) languageCode = "it";
    else if (slugLower.includes("portugues") || slugLower.includes("portuguese")) languageCode = "pt";
    else if (slugLower.includes("nihongo") || slugLower.includes("japanese")) languageCode = "ja";
    else if (slugLower.includes("arabic")) languageCode = "ar";
    else languageCode = "";
  }

  if (!VALID_LANG_CODES.includes(languageCode)) languageCode = "";

  const bookName = slug.replace(/\s*audios?\s*$/i, "").trim();

  return { languageCode, slug, bookName };
}