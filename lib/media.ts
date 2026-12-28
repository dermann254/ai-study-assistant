/**
 * Shared configuration and pure helpers for the Historic Background and the
 * Live Radio & Podcast hub.
 */

export const MEDIA_LANGUAGE_CODES = ["de", "fr", "es", "it", "pt", "ja", "ar"] as const;
export type MediaLanguage = (typeof MEDIA_LANGUAGE_CODES)[number];

export function isMediaLanguage(value: unknown): value is MediaLanguage {
  return typeof value === "string" && (MEDIA_LANGUAGE_CODES as readonly string[]).includes(value);
}

export function normalizeMediaLanguage(value: string | null | undefined): MediaLanguage {
  const code = (value ?? "").toLowerCase();
  return isMediaLanguage(code) ? code : "de";
}

/* -------------------------------------------------------------------------- */
/* Wikimedia Commons historic photographs                                     */
/* -------------------------------------------------------------------------- */

/**
 * A rich historical photograph category on Wikimedia Commons for each
 * supported target language. Every category was checked to contain direct
 * `.jpg` / `.png` files (not only sub-categories).
 */
export const WIKIMEDIA_CATEGORIES: Record<MediaLanguage, string> = {
  de: "Category:Historical_images_of_Germany",
  fr: "Category:Historical_images_of_France",
  es: "Category:Historical_images_of_Spain",
  it: "Category:Historical_images_of_Italy",
  pt: "Category:Historical_images_of_Portugal",
  ja: "Category:19th-century_photographs_of_Japan",
  ar: "Category:Historical_images_of_Egypt",
};

export function wikimediaCategoryFor(language: string | null | undefined): string {
  return WIKIMEDIA_CATEGORIES[normalizeMediaLanguage(language)];
}

/** Build the Commons API URL used by the background component. */
export function buildWikimediaCategoryUrl(category: string): string {
  const params = new URLSearchParams({
    action: "query",
    generator: "categorymembers",
    gcmtitle: category,
    gcmtype: "file",
    gcmlimit: "50",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "1920",
    format: "json",
    origin: "*",
  });
  return `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
}

export interface CommonsPhoto {
  url: string;
  title: string;
  year: string;
  descriptionUrl: string;
}

/** Remove HTML tags and decode the most common XML/HTML entities. */
export function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : "";
    })
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract usable `.jpg` / `.png` photographs with their historical title and
 * year from a Commons `generator=categorymembers` response.
 */
export function extractCommonsPhotos(data: unknown): CommonsPhoto[] {
  const pages = (data as { query?: { pages?: Record<string, unknown> } } | null)?.query?.pages;
  if (!pages || typeof pages !== "object") return [];

  const photos: CommonsPhoto[] = [];
  for (const rawPage of Object.values(pages)) {
    const page = rawPage as {
      title?: unknown;
      imageinfo?: Array<{
        url?: unknown;
        thumburl?: unknown;
        descriptionurl?: unknown;
        extmetadata?: Record<string, { value?: unknown }>;
      }>;
    };
    const info = page?.imageinfo?.[0];
    if (!info) continue;

    const title = typeof page.title === "string" ? page.title : "";
    const url = String(info.thumburl || info.url || "");
    if (!/^https?:\/\//i.test(url)) continue;
    if (!/\.(jpe?g|png)$/i.test(title) && !/\.(jpe?g|png)(\?|$)/i.test(url)) continue;

    const meta = info.extmetadata ?? {};
    const metaTitle = typeof meta.ObjectName?.value === "string" ? decodeXmlEntities(meta.ObjectName.value) : "";
    const fallbackTitle = title
      .replace(/^File:/i, "")
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[_-]+/g, " ")
      .trim();
    const dateRaw = String(meta.DateTimeOriginal?.value ?? "");
    const yearMatch = dateRaw.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/);

    photos.push({
      url,
      title: (metaTitle || fallbackTitle || "Historic photograph").slice(0, 140),
      year: yearMatch ? yearMatch[1] : "",
      descriptionUrl: String(info.descriptionurl || ""),
    });
  }
  return photos;
}

/* -------------------------------------------------------------------------- */
/* Categories and CEFR level bands                                            */
/* -------------------------------------------------------------------------- */

export type MediaCategoryId = "news" | "culture" | "music" | "learners";

export interface MediaCategory {
  id: MediaCategoryId;
  label: string;
  radioTags: string[];
}

export const MEDIA_CATEGORIES: MediaCategory[] = [
  {
    id: "news",
    label: "News & Talk",
    radioTags: ["news", "talk", "information", "aktuell", "nachrichten", "info", "public radio", "public service"],
  },
  {
    id: "culture",
    label: "Culture",
    radioTags: ["culture", "cultural", "kultur", "arts", "art", "history", "society", "literature", "theater", "theatre", "variety"],
  },
  {
    id: "music",
    label: "Music",
    radioTags: ["music", "musik", "pop", "rock", "jazz", "classical", "hits", "dance", "electronic", "folk", "blues"],
  },
  {
    id: "learners",
    label: "Learner Podcasts",
    radioTags: ["education", "educational", "language", "languages", "learning", "learn", "school", "university", "study", "teaching"],
  },
];

export function isMediaCategoryId(value: unknown): value is MediaCategoryId {
  return typeof value === "string" && MEDIA_CATEGORIES.some((category) => category.id === value);
}

export function getMediaCategory(id: string | null | undefined): MediaCategory {
  return MEDIA_CATEGORIES.find((category) => category.id === id) ?? MEDIA_CATEGORIES[0];
}

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1";
export type CefrBandId = "all" | "a" | "b" | "c";

export interface CefrBand {
  id: CefrBandId;
  label: string;
  levels: CefrLevel[];
}

export const CEFR_LEVEL_BANDS: CefrBand[] = [
  { id: "all", label: "All levels", levels: [] },
  { id: "a", label: "A1–A2", levels: ["A1", "A2"] },
  { id: "b", label: "B1–B2", levels: ["B1", "B2"] },
  { id: "c", label: "C1+", levels: ["C1"] },
];

export const CEFR_LEVEL_LABELS: Record<CefrLevel, string> = {
  A1: "A1 · First words",
  A2: "A2 · Everyday basics",
  B1: "B1 · Everyday flow",
  B2: "B2 · Clear opinions",
  C1: "C1 · Fluent and precise",
};

/* -------------------------------------------------------------------------- */
/* Live radio & podcasts                                                      */
/* -------------------------------------------------------------------------- */

export interface RadioStation {
  id: string;
  name: string;
  url: string;
  homepage: string;
  favicon: string;
  tags: string;
  country: string;
  language: MediaLanguage;
  bitrate: number;
  codec: string;
  clickcount: number;
  description: string;
  categories: MediaCategoryId[];
  level: CefrLevel;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  show: string;
  audioUrl: string;
  artwork: string;
  feedUrl: string;
  genre: string;
  releaseDate: string;
  description: string;
  durationSeconds: number;
  language: MediaLanguage;
  categories: MediaCategoryId[];
  level: CefrLevel;
}

/** Radio Browser `bylanguage` names and iTunes storefront country codes. */
export const RADIO_LANGUAGE_NAMES: Record<MediaLanguage, string> = {
  de: "german",
  fr: "french",
  es: "spanish",
  it: "italian",
  pt: "portuguese",
  ja: "japanese",
  ar: "arabic",
};

export const ITUNES_COUNTRY_CODES: Record<MediaLanguage, string> = {
  de: "de",
  fr: "fr",
  es: "es",
  it: "it",
  pt: "pt",
  ja: "jp",
  ar: "sa",
};

/** Whole-word match for Latin keywords; substring match for Arabic/Japanese. */
function matchesKeyword(haystack: string, keyword: string): boolean {
  const needle = keyword.toLowerCase().trim();
  if (!needle) return false;
  if (!/^[\x00-\x7F]+$/.test(needle)) return haystack.includes(needle);
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(haystack);
}

/** Keyword heuristic fallback for a station with no usable genre tags. */
export function stationMatchesCategory(station: Pick<RadioStation, "tags" | "name">, categoryId: MediaCategoryId): boolean {
  const category = getMediaCategory(categoryId);
  const haystack = `${station.tags ?? ""} ${station.name ?? ""}`.toLowerCase();
  return category.radioTags.some((tag) => matchesKeyword(haystack, tag));
}

/** All category ids that a radio station matches. */
export function stationCategories(station: Pick<RadioStation, "tags" | "name">): MediaCategoryId[] {
  const tags = (station.tags ?? "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
  // Radio Browser tags are the station's own genre data. Keyword heuristics
  // only run when none of the tags map to one of our categories.
  const fromTags = categoriesFromGenres(tags);
  if (fromTags.length > 0) return fromTags;
  return MEDIA_CATEGORIES.filter((category) => stationMatchesCategory(station, category.id)).map((category) => category.id);
}

/* -------------------------------------------------------------------------- */
/* Genre and category mapping                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Known genre and category names as iTunes and RSS feeds publish them, in
 * every supported language, plus common Radio Browser tags. These are real
 * labels from the feeds, not words guessed from descriptions.
 */
const GENRE_CATEGORY_ALIASES: Record<MediaCategoryId, string[]> = {
  news: [
    "news", "daily news", "news commentary", "news and politics", "world news", "local news", "business news", "tech news",
    "entertainment news", "sports news", "politics", "political", "government", "current affairs", "public affairs", "talk",
    "talk radio", "information", "info", "news talk",
    "nachrichten", "nachrichten des tages", "politik", "aktuelles", "aktuell", "informationen",
    "actualites", "actualite", "actus du jour", "politique", "gouvernement",
    "noticias", "noticias diarias", "politica", "gobierno", "informacion", "actualidad",
    "notizie", "notizie del giorno", "governo", "informazione", "attualita",
    "informacao",
    "ニュース", "今日のニュース", "ビジネスニュース", "政治", "時事",
    "أخبار", "أخبار اليوم", "سياسة",
  ],
  culture: [
    "culture", "cultural", "society and culture", "society", "arts", "art", "performing arts", "visual arts", "history", "books",
    "literature", "comedy", "fiction", "true crime", "documentary", "personal journals", "philosophy", "places and travel",
    "relationships", "fashion and beauty", "food", "design", "tv and film", "film", "cinema", "theatre", "theater", "kids and family",
    "leisure", "hobbies", "religion and spirituality", "science", "variety", "heritage",
    "kultur", "gesellschaft und kultur", "gesellschaft", "kunst", "geschichte", "bucher", "literatur", "wahre kriminalfalle",
    "unterhaltung", "kinder und familie", "familie",
    "culture et societe", "societe", "histoire", "livres", "litterature", "comedie", "beaute", "mode", "gastronomie", "voyage",
    "voyages", "sciences", "religion", "spiritualite",
    "cultura", "cultura y sociedad", "sociedad", "arte", "artes", "historia", "libros", "literatura", "cine", "teatro", "comedia",
    "viajes", "ciencia", "ciencias", "espiritualidad",
    "cultura e societa", "societa", "storia", "libri", "letteratura", "commedia", "narrativa", "gastronomia", "viaggi",
    "scienza", "scienze", "religione", "spiritualita", "famiglia",
    "sociedade e cultura", "sociedade", "livros", "viagens", "religiao", "espiritualidade", "familia",
    "アート", "カルチャー", "文化", "歴史", "文学", "芸術", "コメディ", "映画", "テレビ", "趣味", "レジャー", "ファッション", "美容", "科学", "宗教", "家族",
    "ثقافة", "أدب", "فنون", "تاريخ", "مجتمع", "كوميديا", "سينما", "علوم", "دين",
  ],
  music: [
    "music", "music commentary", "music history", "music interviews", "classical", "classical music", "jazz", "rock", "pop", "blues",
    "folk", "dance", "electronic", "edm", "house", "techno", "trance", "ambient", "chillout", "lounge", "oldies", "hits", "top 40",
    "charts", "hip hop", "rap", "rnb", "r and b", "soul", "funk", "metal", "indie", "alternative", "country", "reggae", "reggaeton",
    "latin", "salsa", "disco", "schlager", "volksmusik", "opera", "orchestra", "choir", "gospel", "k pop", "j pop", "playlist",
    "songs", "album", "adult contemporary", "christmas", "christmas music", "weihnachten", "weihnachtslieder", "weihnachtsmusik",
    "holiday music", "easy listening", "relax", "smooth jazz", "chill", "instrumental", "60s", "70s", "80s", "90s",
    "1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s",
    "musik", "musikgeschichte", "musique", "musique classique", "musica", "musica classica", "musica portuguesa", "musica brasileira",
    "musica latina",
    "音楽", "音楽解説", "ミュージック", "موسيقى", "أغاني", "موسيقا",
  ],
  learners: [
    "education", "educational", "language learning", "language courses", "language", "languages", "courses", "course", "how to",
    "teaching", "training", "school", "university", "self improvement", "study", "learn", "learning",
    "bildung", "sprachen lernen", "sprachen", "lernen", "kurs", "kurse", "schule", "studium",
    "apprentissage des langues", "langues", "apprendre", "cours", "formation", "ecole", "universite",
    "educacion", "aprendizaje de idiomas", "idiomas", "aprender", "cursos", "curso", "escuela", "universidad",
    "istruzione", "educazione", "impara le lingue", "lingue", "imparare", "corsi", "corso", "scuola", "universita",
    "educacao", "ensino", "aprendizagem de idiomas", "linguas", "aprender", "cursos", "curso", "escola", "universidade",
    "教育", "言語学習", "語学", "学習", "学ぶ", "コース", "学校", "自己啓発",
    "تعليم", "تعلم", "لغات", "دورات", "مدرسة", "جامعة",
  ],
};

/** Generic container labels that do not describe a genre. */
const GENERIC_GENRE_NAMES = new Set(["podcast", "podcasts", "podcasting", "ポッドキャスト", "بودكاست"]);

/** First match wins for a single genre name, so "Music History" is Music only. */
const GENRE_CATEGORY_PRIORITY: MediaCategoryId[] = ["music", "learners", "news", "culture"];

function normalizeGenreName(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function phraseInTokens(tokens: string[], phrase: string): boolean {
  const words = phrase.split(" ");
  if (words.length > tokens.length) return false;
  for (let start = 0; start <= tokens.length - words.length; start += 1) {
    let matches = true;
    for (let offset = 0; offset < words.length; offset += 1) {
      if (tokens[start + offset] !== words[offset]) {
        matches = false;
        break;
      }
    }
    if (matches) return true;
  }
  return false;
}

const COMPILED_GENRE_ALIASES: Record<MediaCategoryId, string[]> = {
  news: [],
  culture: [],
  music: [],
  learners: [],
};
for (const category of MEDIA_CATEGORIES) {
  COMPILED_GENRE_ALIASES[category.id] = Array.from(
    new Set((GENRE_CATEGORY_ALIASES[category.id] ?? []).map(normalizeGenreName).filter(Boolean)),
  );
}

/**
 * Map real genre or category names (iTunes genres, RSS categories, station
 * tags) to our four media categories. Unrecognized names return no category.
 */
export function categoriesFromGenres(genres: string[]): MediaCategoryId[] {
  const entries = (genres ?? [])
    .map((genre) => normalizeGenreName(typeof genre === "string" ? genre : ""))
    .filter((entry) => entry.length > 0 && !GENERIC_GENRE_NAMES.has(entry));
  if (entries.length === 0) return [];

  const found = new Set<MediaCategoryId>();
  for (const entry of entries) {
    const tokens = entry.split(" ");
    for (const categoryId of GENRE_CATEGORY_PRIORITY) {
      const aliases = COMPILED_GENRE_ALIASES[categoryId];
      const matched = aliases.some((alias) => {
        // Scripts without word spaces (Japanese, Arabic) use substring matching.
        if (/[^\x00-\x7F]/.test(alias)) return entry.includes(alias);
        return phraseInTokens(tokens, alias);
      });
      if (matched) {
        found.add(categoryId);
        break;
      }
    }
  }
  return MEDIA_CATEGORIES.filter((category) => found.has(category.id)).map((category) => category.id);
}

/** Keywords used to classify podcast text in every supported language. */
const PODCAST_CATEGORY_KEYWORDS: Record<MediaCategoryId, string[]> = {
  news: [
    "news", "noticias", "notícias", "notizie", "nachrichten", "actualité", "actualités", "أخبار", "ニュース",
    "talk", "current affairs", "politic", "politik", "política", "politica", "world", "briefing", "daily news",
  ],
  culture: [
    "culture", "cultura", "kultur", "カルチャー", "ثقافة", "art", "arte", "arts", "history", "historia",
    "histoire", "storia", "história", "literature", "literatura", "society", "sociedad", "società",
    "sociedade", "books", "film", "cinema", "theatre", "theater", "heritage", "تراث",
  ],
  music: [
    "music", "musik", "musique", "música", "musica", "音楽", "موسيقى", "song", "songs", "album", "band",
    "concert", "jazz", "rock", "pop", "classical", "playlist", "hits", "rap", "hip hop", "orchestra",
    "piano", "أغاني",
  ],
  learners: [
    "learn", "learning", "language", "languages", "lernen", "apprendre", "aprender", "imparare", "日本語",
    "تعلم", "العربية", "grammar", "grammatik", "grammaire", "gramática", "grammatica", "vocabulary",
    "vocabulaire", "vocabulario", "vocabolario", "beginner", "beginners", "lesson", "lessons", "pod101",
    "slow", "easy", "course", "curso", "cours", "kurs", "sprache",
  ],
};

/**
 * Category ids for a piece of podcast text. `extra` lets the feed that found
 * the show contribute its category even when the title has no keyword.
 */
export function categoriesForText(text: string, extra: MediaCategoryId[] = []): MediaCategoryId[] {
  const haystack = (text ?? "").toLowerCase();
  const found: MediaCategoryId[] = [];
  for (const category of MEDIA_CATEGORIES) {
    const keywords = [...PODCAST_CATEGORY_KEYWORDS[category.id], ...category.radioTags];
    if (keywords.some((keyword) => matchesKeyword(haystack, keyword))) found.push(category.id);
  }
  for (const id of extra) {
    if (!found.includes(id)) found.push(id);
  }
  return found;
}

/**
 * Categories for a podcast episode or show. Real genre/category names from
 * iTunes and the RSS feed win. Keyword matching only runs when those names
 * are missing or map to none of our categories.
 */
export function classifyPodcastCategories(input: {
  genres?: string[];
  fallbackText?: string;
  fallbackCategories?: MediaCategoryId[];
}): MediaCategoryId[] {
  const fromGenres = categoriesFromGenres(input.genres ?? []);
  if (fromGenres.length > 0) return fromGenres;
  return categoriesForText(input.fallbackText ?? "", input.fallbackCategories ?? []);
}

/**
 * Rough CEFR estimate. Explicit level markers and difficulty words win; when
 * none are present, the category gives a sensible default.
 */
export function inferCefrLevel(input: {
  title?: string;
  description?: string;
  genre?: string;
  categories?: MediaCategoryId[];
  kind?: "radio" | "podcast";
}): CefrLevel {
  const text = `${input.title ?? ""} ${input.description ?? ""} ${input.genre ?? ""}`.toLowerCase();
  if (/\b(?:a1|absolute beginner|first words|for kids|preschool)\b/.test(text)) return "A1";
  if (/\b(?:a2|beginner|beginners|elementary|basic|basics|easy|slow|phrases|everyday)\b/.test(text)) return "A2";
  if (/\b(?:c1|c2|advanced|fluent|near-native|philosophy|economics)\b/.test(text)) return "C1";
  if (/\b(?:b2|upper[- ]intermediate|business|documentary|science)\b/.test(text)) return "B2";
  if (/\b(?:b1|intermediate)\b/.test(text)) return "B1";

  const categories = input.categories ?? [];
  if (categories.includes("learners")) return "A2";
  if (categories.includes("music")) return "A2";
  if (categories.includes("news")) return "B1";
  if (categories.includes("culture")) return "B2";
  return "B1";
}

/**
 * iTunes search terms written in the target language, so each storefront
 * returns podcasts in that language for every category.
 */
export const PODCAST_SEARCH_TERMS: Record<MediaCategoryId, Record<MediaLanguage, string>> = {
  news: {
    de: "Nachrichten",
    fr: "actualités",
    es: "noticias",
    it: "notizie",
    pt: "notícias",
    ja: "ニュース",
    ar: "أخبار",
  },
  culture: {
    de: "Kultur",
    fr: "culture",
    es: "cultura",
    it: "cultura italiana",
    pt: "artes e cultura",
    ja: "カルチャー",
    ar: "ثقافة",
  },
  music: {
    de: "Musik",
    fr: "musique",
    es: "música",
    it: "musica italiana",
    pt: "música portuguesa",
    ja: "音楽",
    ar: "موسيقى عربية",
  },
  learners: {
    de: "Deutsch lernen",
    fr: "apprendre le français",
    es: "aprender español",
    it: "imparare l'italiano",
    pt: "aprender português brasileiro",
    ja: "日本語を学ぶ",
    ar: "تعلم العربية",
  },
};

/** The localized iTunes search term for a category and language. */
export function podcastSearchTerm(categoryId: MediaCategoryId, language: MediaLanguage): string {
  return PODCAST_SEARCH_TERMS[categoryId][language];
}

export interface ParsedRssEpisode {
  guid: string;
  title: string;
  audioUrl: string;
  releaseDate: string;
  description: string;
  durationSeconds: number;
  feedCategories: string[];
}

export function parseDurationSeconds(raw: string): number {
  const value = raw.trim();
  if (!value) return 0;
  if (/^\d+(?:\.\d+)?$/.test(value)) return Math.round(Number(value));
  const parts = value.split(":").map((part) => Number(part));
  if (parts.some((part) => !Number.isFinite(part))) return 0;
  if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1]);
  return 0;
}

function firstTagContent(xml: string, tagPattern: string): string {
  const match = xml.match(new RegExp(`<(?:${tagPattern})\\b[^>]*>([\\s\\S]*?)<\\/(?:${tagPattern})>`, "i"));
  return match ? decodeXmlEntities(match[1]) : "";
}

/**
 * Real genre/category names published on the feed's channel. Item-level
 * categories are often guest names or episode tags, so they are not used.
 */
function parseFeedCategories(xml: string): string[] {
  const firstItem = xml.search(/<item\b/i);
  const channel = firstItem > 0 ? xml.slice(0, firstItem) : xml;
  const names: string[] = [];
  const add = (raw: string) => {
    for (const part of decodeXmlEntities(raw).split(/\s*[:>]\s*/)) {
      const name = part.trim();
      if (!name) continue;
      if (!names.some((existing) => existing.toLowerCase() === name.toLowerCase())) names.push(name);
    }
  };
  for (const match of channel.matchAll(/<itunes:category\b[^>]*\btext\s*=\s*["']([^"']+)["'][^>]*>/gi)) add(match[1]);
  for (const match of channel.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/gi)) add(match[1]);
  return names.slice(0, 16);
}

function parseRssItem(item: string): Omit<ParsedRssEpisode, "feedCategories"> | null {
  const tag = item.match(/<enclosure\b[^>]*>/i)?.[0] ?? item.match(/<media:content\b[^>]*>/i)?.[0];
  if (!tag) return null;
  const urlMatch = tag.match(/\burl\s*=\s*["']([^"']+)["']/i);
  if (!urlMatch) return null;
  const audioUrl = decodeXmlEntities(urlMatch[1]);
  if (!/^https?:\/\//i.test(audioUrl)) return null;
  const type = tag.match(/\btype\s*=\s*["']([^"']+)["']/i)?.[1] ?? "";
  const isAudio = /audio/i.test(type) || /\.(mp3|m4a|aac|ogg)(\?|#|$)/i.test(audioUrl);
  if (!isAudio) return null;

  const titleMatch = item.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const dateMatch = item.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);
  const description =
    firstTagContent(item, "itunes:summary|description|content:encoded|media:description").slice(0, 320);
  const duration = parseDurationSeconds(firstTagContent(item, "itunes:duration"));

  return {
    guid: firstTagContent(item, "guid").slice(0, 300),
    title: decodeXmlEntities(titleMatch?.[1] ?? "").slice(0, 200),
    audioUrl,
    releaseDate: decodeXmlEntities(dateMatch?.[1] ?? "").slice(0, 80),
    description,
    durationSeconds: duration,
  };
}

/**
 * Find every podcast episode in an RSS feed that has a playable audio
 * enclosure (MP3 preferred, other audio types accepted as fallback), in feed
 * order (usually newest first). Duplicate audio URLs are skipped. Every
 * episode carries the channel's real category names.
 */
export function parseRssEpisodes(xml: string): ParsedRssEpisode[] {
  if (!xml) return [];
  const feedCategories = parseFeedCategories(xml);
  const items = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  const episodes: ParsedRssEpisode[] = [];
  const seenAudio = new Set<string>();
  for (const item of items) {
    const parsed = parseRssItem(item);
    if (!parsed) continue;
    if (seenAudio.has(parsed.audioUrl)) continue;
    seenAudio.add(parsed.audioUrl);
    episodes.push({ ...parsed, feedCategories });
  }
  return episodes;
}

/** Find the first playable podcast episode in an RSS feed. */
export function parseRssEpisode(xml: string): ParsedRssEpisode | null {
  return parseRssEpisodes(xml)[0] ?? null;
}

/** Short stable id fragment for long episode guids or audio URLs. */
export function hashMediaId(value: string): string {
  let hash = 5381;
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

/** Format an RSS publish date for episode rows. */
export function formatEpisodeDate(value: string): string {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 24);
  return parsed.toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" });
}

/** A playable item shared by the Listen page and the persistent mini-player. */
export interface MediaItem {
  id: string;
  kind: "radio" | "podcast";
  title: string;
  subtitle: string;
  url: string;
  artwork?: string;
  isLive: boolean;
  language: MediaLanguage;
  description: string;
  genre: string;
  categoryIds: MediaCategoryId[];
  level: CefrLevel;
  listeners: number;
  durationSeconds: number;
  releaseDate: string;
  feedUrl: string;
}

/** A podcast show with all of its playable episodes. */
export interface PodcastShow {
  key: string;
  title: string;
  artwork: string;
  genre: string;
  language: MediaLanguage;
  categoryIds: MediaCategoryId[];
  level: CefrLevel;
  episodes: MediaItem[];
}

function releaseTimestamp(value: string): number {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/** Group flat podcast episode items into shows, newest episode first. */
export function groupPodcastShows(episodes: MediaItem[]): PodcastShow[] {
  const byKey = new Map<string, PodcastShow>();
  for (const episode of episodes) {
    if (episode.kind !== "podcast") continue;
    const key = episode.feedUrl || episode.subtitle || episode.id;
    let show = byKey.get(key);
    if (!show) {
      show = {
        key,
        title: episode.subtitle || "Podcast",
        artwork: episode.artwork ?? "",
        genre: episode.genre,
        language: episode.language,
        categoryIds: [],
        level: episode.level,
        episodes: [],
      };
      byKey.set(key, show);
    }
    if (!show.artwork && episode.artwork) show.artwork = episode.artwork;
    if (!show.genre && episode.genre) show.genre = episode.genre;
    for (const id of episode.categoryIds) {
      if (!show.categoryIds.includes(id)) show.categoryIds.push(id);
    }
    show.episodes.push(episode);
  }

  const shows = Array.from(byKey.values());
  for (const show of shows) {
    show.episodes.sort((a, b) => releaseTimestamp(b.releaseDate) - releaseTimestamp(a.releaseDate));
    if (show.episodes[0]) show.level = show.episodes[0].level;
  }
  return shows;
}

/** Filter shows by language, category, CEFR level band and free-text search. */
export function filterPodcastShows(shows: PodcastShow[], options: MediaFilterOptions = {}): PodcastShow[] {
  const query = options.query ?? "";
  const category = options.category ?? "all";
  const band = CEFR_LEVEL_BANDS.find((item) => item.id === (options.levelBand ?? "all")) ?? CEFR_LEVEL_BANDS[0];
  const needle = normalizeSearchText(query.trim());
  return shows.filter((show) => {
    if (options.language && show.language !== options.language) return false;
    if (category !== "all" && !show.categoryIds.includes(category)) return false;
    if (band.levels.length && !show.episodes.some((episode) => band.levels.includes(episode.level))) return false;
    if (!needle) return true;
    const showHaystack = normalizeSearchText(
      [
        show.title,
        show.genre,
        show.level,
        CEFR_LEVEL_LABELS[show.level] ?? "",
        ...show.categoryIds.map((id) => getMediaCategory(id).label),
      ].join(" "),
    );
    if (showHaystack.includes(needle)) return true;
    return show.episodes.some((episode) => matchesMediaQuery(episode, query));
  });
}

/* -------------------------------------------------------------------------- */
/* Client-side search and filters                                             */
/* -------------------------------------------------------------------------- */

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Match a search query against title, description, category, genre and level. */
export function matchesMediaQuery(item: MediaItem, query: string): boolean {
  const needle = normalizeSearchText(query.trim());
  if (!needle) return true;
  const haystack = normalizeSearchText(
    [
      item.title,
      item.subtitle,
      item.description,
      item.genre,
      item.level,
      CEFR_LEVEL_LABELS[item.level] ?? "",
      ...item.categoryIds.map((id) => getMediaCategory(id).label),
    ].join(" "),
  );
  return haystack.includes(needle);
}

export interface MediaFilterOptions {
  language?: MediaLanguage | null;
  query?: string;
  category?: MediaCategoryId | "all";
  levelBand?: CefrBandId;
}

/** Filter items by language, category, CEFR level band and free-text search. */
export function filterMediaItems(items: MediaItem[], options: MediaFilterOptions = {}): MediaItem[] {
  const query = options.query ?? "";
  const category = options.category ?? "all";
  const band = CEFR_LEVEL_BANDS.find((item) => item.id === (options.levelBand ?? "all")) ?? CEFR_LEVEL_BANDS[0];
  return items.filter((item) => {
    if (options.language && item.language !== options.language) return false;
    if (category !== "all" && !item.categoryIds.includes(category)) return false;
    if (band.levels.length && !band.levels.includes(item.level)) return false;
    return matchesMediaQuery(item, query);
  });
}
