import { describe, expect, it } from "vitest";
import {
  CEFR_LEVEL_LABELS,
  ITUNES_COUNTRY_CODES,
  MEDIA_LANGUAGE_CODES,
  RADIO_LANGUAGE_NAMES,
  categoriesForText,
  categoriesFromGenres,
  classifyPodcastCategories,
  decodeXmlEntities,
  filterMediaItems,
  filterPodcastShows,
  formatEpisodeDate,
  getMediaCategory,
  groupPodcastShows,
  hashMediaId,
  inferCefrLevel,
  isMediaCategoryId,
  isMediaLanguage,
  matchesMediaQuery,
  normalizeMediaLanguage,
  parseDurationSeconds,
  parseRssEpisode,
  parseRssEpisodes,
  podcastSearchTerm,
  stationCategories,
  stationMatchesCategory,
  wikimediaCategoryFor,
  type CefrBandId,
  type MediaItem,
  type MediaLanguage,
} from "@/lib/media";

function makeItem(overrides: Partial<MediaItem> = {}): MediaItem {
  return {
    id: "item-1",
    kind: "podcast",
    title: "Die Nachrichten",
    subtitle: "Deutschlandfunk",
    url: "https://example.test/episode.mp3",
    artwork: "https://example.test/art.jpg",
    isLive: false,
    language: "de",
    description: "Daily news briefing",
    genre: "Nachrichten",
    categoryIds: ["news"],
    level: "B1",
    listeners: 0,
    durationSeconds: 300,
    releaseDate: "2026-12-28T04:00:00Z",
    feedUrl: "https://example.test/feed.xml",
    ...overrides,
  };
}

describe("media language helpers", () => {
  it("accepts only the supported language codes", () => {
    for (const code of MEDIA_LANGUAGE_CODES) expect(isMediaLanguage(code)).toBe(true);
    expect(isMediaLanguage("xx")).toBe(false);
    expect(isMediaLanguage("DE")).toBe(false);
    expect(isMediaLanguage("")).toBe(false);
    expect(isMediaLanguage(null)).toBe(false);
    expect(isMediaLanguage(undefined)).toBe(false);
  });

  it("normalizes saved language values and falls back to German", () => {
    expect(normalizeMediaLanguage("FR")).toBe("fr");
    expect(normalizeMediaLanguage("ja")).toBe("ja");
    expect(normalizeMediaLanguage("xx")).toBe("de");
    expect(normalizeMediaLanguage("")).toBe("de");
    expect(normalizeMediaLanguage(null)).toBe("de");
    expect(normalizeMediaLanguage(undefined)).toBe("de");
  });

  it("picks the localized podcast search term and feed endpoints", () => {
    expect(podcastSearchTerm("learners", "de")).toBe("Deutsch lernen");
    expect(podcastSearchTerm("news", "ja")).toBe("ニュース");
    expect(podcastSearchTerm("culture", "ar")).toBe("ثقافة");
    expect(podcastSearchTerm("music", "pt")).toBe("música portuguesa");
    expect(ITUNES_COUNTRY_CODES.ja).toBe("jp");
    expect(ITUNES_COUNTRY_CODES.ar).toBe("sa");
    expect(RADIO_LANGUAGE_NAMES.ar).toBe("arabic");
  });

  it("chooses the Wikimedia category for the language", () => {
    expect(wikimediaCategoryFor("fr")).toBe("Category:Historical_images_of_France");
    expect(wikimediaCategoryFor("unknown")).toBe("Category:Historical_images_of_Germany");
  });
});

describe("genre and keyword classification", () => {
  it.each([
    [["News"], ["news"]],
    [["Nachrichten des Tages", "Podcasts"], ["news"]],
    [["Actualités"], ["news"]],
    [["Politique"], ["news"]],
    [["Tech News"], ["news"]],
    [["Musikgeschichte"], ["music"]],
    [["Music History"], ["music"]],
    [["Storia della musica"], ["music"]],
    [["Sprachen lernen"], ["learners"]],
    [["Éducation", "Language Learning"], ["learners"]],
    [["Gesellschaft und Kultur"], ["culture"]],
    [["Society & Culture"], ["culture"]],
    [["Arts"], ["culture"]],
    [["True Crime"], ["culture"]],
    [["Arts", "Music"], ["culture", "music"]],
    [["Education", "Arts", "Music"], ["culture", "music", "learners"]],
    [["Podcasts", "Podcast", "ポッドキャスト"], []],
    [["Technology"], []],
    [[""], []],
    [["ビジネスニュース"], ["news"]],
    [["音楽解説"], ["music"]],
    [["言語学習"], ["learners"]],
    [["أخبار"], ["news"]],
    [["ثقافة"], ["culture"]],
    [["موسيقى"], ["music"]],
    [["تعليم"], ["learners"]],
  ])("maps %j to %j", (genres, expected) => {
    expect(categoriesFromGenres(genres)).toEqual(expected);
  });

  it("returns no categories for empty input", () => {
    expect(categoriesFromGenres([])).toEqual([]);
  });

  it("prefers real genres over keyword fallback and search categories", () => {
    expect(
      classifyPodcastCategories({
        genres: ["Comedy"],
        fallbackText: "Daily news briefing",
        fallbackCategories: ["news"],
      }),
    ).toEqual(["culture"]);
  });

  it("falls back to keywords and the search category when genre data is missing or unmapped", () => {
    expect(
      classifyPodcastCategories({
        genres: ["Technology"],
        fallbackText: "Daily news briefing",
        fallbackCategories: ["learners"],
      }),
    ).toEqual(["news", "learners"]);

    expect(
      classifyPodcastCategories({
        genres: ["Podcasts"],
        fallbackText: "Deutsch lernen mit Dialogen",
      }),
    ).toEqual(["learners"]);

    expect(classifyPodcastCategories({ fallbackCategories: ["music"] })).toEqual(["music"]);
    expect(classifyPodcastCategories({})).toEqual([]);
  });

  it("classifies text keywords in several languages", () => {
    expect(categoriesForText("A weekly music and culture show")).toEqual(["culture", "music"]);
    expect(categoriesForText("Un podcast populaire sur la politique")).toEqual([]);
    expect(categoriesForText("بودكاست أخبار اليوم")).toEqual(["news"]);
    expect(categoriesForText("日本語を学ぶポッドキャスト")).toEqual(["learners"]);
  });

  it("adds extra categories without duplicates", () => {
    expect(categoriesForText("Daily news briefing", ["music", "news"])).toEqual(["news", "music"]);
    expect(categoriesForText("", ["culture"])).toEqual(["culture"]);
    expect(categoriesForText("")).toEqual([]);
  });

  it("matches whole words only for Latin keyword heuristics", () => {
    expect(categoriesForText("Une émission populaire")).toEqual([]);
    expect(categoriesForText("A popular music show")).toEqual(["music"]);
    expect(stationMatchesCategory({ name: "Populaire Radio", tags: "" }, "music")).toBe(false);
    expect(stationMatchesCategory({ name: "Pop Radio", tags: "" }, "music")).toBe(true);
  });

  it("uses radio tags before falling back to name keywords", () => {
    expect(stationCategories({ name: "SWR3", tags: "news,pop,rock" })).toEqual(["news", "music"]);
    expect(stationCategories({ name: "Deutschlandfunk", tags: "culture,information,news,public service" })).toEqual([
      "news",
      "culture",
    ]);
    expect(stationCategories({ name: "Absolut Relax", tags: "relax" })).toEqual(["music"]);
    // Real tags win over words in the station name.
    expect(stationCategories({ name: "Kultur Radio", tags: "pop" })).toEqual(["music"]);
    // Heuristics run only when no tag maps.
    expect(stationCategories({ name: "News Talk Radio", tags: "" })).toEqual(["news"]);
    expect(stationCategories({ name: "Kultur Radio", tags: "orf" })).toEqual(["culture"]);
    expect(stationCategories({ name: "SWR1", tags: "" })).toEqual([]);
  });

  it("estimates CEFR levels from explicit markers before category defaults", () => {
    expect(inferCefrLevel({ title: "German for kids", kind: "podcast" })).toBe("A1");
    expect(inferCefrLevel({ title: "A1 course", kind: "podcast" })).toBe("A1");
    expect(inferCefrLevel({ title: "Easy German", kind: "podcast" })).toBe("A2");
    expect(inferCefrLevel({ title: "Intermediate Spanish", kind: "podcast" })).toBe("B1");
    expect(inferCefrLevel({ title: "Business briefing", kind: "podcast" })).toBe("B2");
    expect(inferCefrLevel({ title: "Advanced conversations", kind: "podcast" })).toBe("C1");
    expect(inferCefrLevel({ title: "Podcast", categories: ["learners"] })).toBe("A2");
    expect(inferCefrLevel({ title: "Podcast", categories: ["music"] })).toBe("A2");
    expect(inferCefrLevel({ title: "Podcast", categories: ["news"] })).toBe("B1");
    expect(inferCefrLevel({ title: "Podcast", categories: ["culture"] })).toBe("B2");
    expect(inferCefrLevel({ title: "Podcast", categories: [] })).toBe("B1");
  });

  it("validates category ids and falls back to News & Talk", () => {
    expect(isMediaCategoryId("news")).toBe(true);
    expect(isMediaCategoryId("podcasts")).toBe(false);
    expect(isMediaCategoryId(null)).toBe(false);
    expect(getMediaCategory("music").label).toBe("Music");
    expect(getMediaCategory("unknown").id).toBe("news");
  });
});

describe("genre-first tagging", () => {
  it("maps iTunes genre names in several languages", () => {
    // German iTunes genres
    expect(categoriesFromGenres(["Nachrichten"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Kultur"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["Musik"])).toEqual(["music"]);
    expect(categoriesFromGenres(["Sprachen lernen"])).toEqual(["learners"]);

    // French iTunes genres
    expect(categoriesFromGenres(["Actualités"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Culture et société"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["Musique"])).toEqual(["music"]);
    expect(categoriesFromGenres(["Éducation"])).toEqual(["learners"]);

    // Spanish iTunes genres
    expect(categoriesFromGenres(["Noticias"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Cultura"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["Música"])).toEqual(["music"]);
    expect(categoriesFromGenres(["Educación"])).toEqual(["learners"]);

    // Italian iTunes genres
    expect(categoriesFromGenres(["Notizie"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Cultura"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["Musica"])).toEqual(["music"]);
    expect(categoriesFromGenres(["Istruzione"])).toEqual(["learners"]);

    // Portuguese iTunes genres
    expect(categoriesFromGenres(["Notícias"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Cultura"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["Música"])).toEqual(["music"]);
    expect(categoriesFromGenres(["Educação"])).toEqual(["learners"]);

    // Japanese iTunes genres
    expect(categoriesFromGenres(["ニュース"])).toEqual(["news"]);
    expect(categoriesFromGenres(["カルチャー"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["音楽"])).toEqual(["music"]);
    expect(categoriesFromGenres(["教育"])).toEqual(["learners"]);

    // Arabic iTunes genres
    expect(categoriesFromGenres(["أخبار"])).toEqual(["news"]);
    expect(categoriesFromGenres(["ثقافة"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["موسيقى"])).toEqual(["music"]);
    expect(categoriesFromGenres(["تعليم"])).toEqual(["learners"]);
  });

  it("maps RSS channel category names in several languages", () => {
    // RSS categories may come with colons (e.g. "News: Politics")
    expect(categoriesFromGenres(["News: Politics"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Society & Culture"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["Music History"])).toEqual(["music"]);
    expect(categoriesFromGenres(["Language Learning"])).toEqual(["learners"]);

    // RSS categories with localized names
    expect(categoriesFromGenres(["Gesellschaft und Kultur"])).toEqual(["culture"]);
    expect(categoriesFromGenres(["Sprachen lernen"])).toEqual(["learners"]);
    expect(categoriesFromGenres(["Actualité"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Apprendre"])).toEqual(["learners"]);
  });

  it("maps multiple iTunes genres to multiple categories", () => {
    expect(categoriesFromGenres(["Arts", "Music"])).toEqual(["culture", "music"]);
    expect(categoriesFromGenres(["Education", "Arts", "Music"])).toEqual(["culture", "music", "learners"]);
    expect(categoriesFromGenres(["News", "Entertainment", "Comedy"])).toEqual(["news", "culture"]);
  });

  it("deduplicates genre aliases mapped to the same category", () => {
    expect(categoriesFromGenres(["News", "News Commentary", "World News"])).toEqual(["news"]);
    expect(categoriesFromGenres(["Music", "Pop", "Rock"])).toEqual(["music"]);
  });

  it("ignores generic container labels like Podcasts", () => {
    expect(categoriesFromGenres(["Podcasts"])).toEqual([]);
    expect(categoriesFromGenres(["Podcast"])).toEqual([]);
    expect(categoriesFromGenres(["Podcasts", "Technology"])).toEqual([]);
  });

  it("maps Radio Browser tags to categories", () => {
    // news + music tags
    expect(stationCategories({ name: "SWR3", tags: "news,pop,rock" })).toEqual(["news", "music"]);
    // culture + news tags
    expect(stationCategories({ name: "Deutschlandfunk", tags: "culture,information,news,public service" })).toEqual([
      "news",
      "culture",
    ]);
    // single music tag
    expect(stationCategories({ name: "Absolut Relax", tags: "relax" })).toEqual(["music"]);
    // education tag
    expect(stationCategories({ name: "Deutsch lernen FM", tags: "education,language" })).toEqual(["learners"]);
    // localized tags
    expect(stationCategories({ name: "Radio FR", tags: "actualites,culture" })).toEqual(["news", "culture"]);
    expect(stationCategories({ name: "Radio JP", tags: "ニュース,音楽" })).toEqual(["news", "music"]);
    expect(stationCategories({ name: "Radio AR", tags: "أخبار,موسيقى" })).toEqual(["news", "music"]);
  });

  it("real tags win over name keywords for stations", () => {
    // Name suggests culture, but tags say music
    expect(stationCategories({ name: "Kultur Radio", tags: "pop" })).toEqual(["music"]);
    // Name suggests music, but tags say news
    expect(stationCategories({ name: "Pop Radio", tags: "news" })).toEqual(["news"]);
  });

  it("falls back to name keywords when no tag maps", () => {
    expect(stationCategories({ name: "News Talk Radio", tags: "" })).toEqual(["news"]);
    expect(stationCategories({ name: "Kultur Radio", tags: "orf" })).toEqual(["culture"]);
    expect(stationCategories({ name: "Musik Radio", tags: "" })).toEqual(["music"]);
  });

  it("returns empty when no tag or name maps", () => {
    expect(stationCategories({ name: "SWR1", tags: "" })).toEqual([]);
    expect(stationCategories({ name: "Radio 1", tags: "" })).toEqual([]);
    expect(stationCategories({ name: "SWR1", tags: "unmapped,unknown" })).toEqual([]);
  });

  it("classifyPodcastCategories prefers genres over fallback text", () => {
    // Genre maps to culture, fallback text has news keywords
    expect(
      classifyPodcastCategories({
        genres: ["Comedy"],
        fallbackText: "Daily news briefing",
        fallbackCategories: ["news"],
      }),
    ).toEqual(["culture"]);

    // Genre maps to music, fallback text has learners keywords
    expect(
      classifyPodcastCategories({
        genres: ["Musique"],
        fallbackText: "Apprendre le français",
        fallbackCategories: ["learners"],
      }),
    ).toEqual(["music"]);
  });

  it("classifyPodcastCategories falls back to keywords when genres missing", () => {
    // No genres provided, uses fallback text
    expect(
      classifyPodcastCategories({
        fallbackText: "Deutsch lernen mit Dialogen",
      }),
    ).toEqual(["learners"]);

    // Genres provided but unmapped, uses fallback text + categories
    expect(
      classifyPodcastCategories({
        genres: ["Technology"],
        fallbackText: "Daily news briefing",
        fallbackCategories: ["learners"],
      }),
    ).toEqual(["news", "learners"]);

    // Only generic genre, uses fallback categories
    expect(
      classifyPodcastCategories({
        genres: ["Podcasts"],
        fallbackCategories: ["music"],
      }),
    ).toEqual(["music"]);

    // Nothing provided
    expect(classifyPodcastCategories({})).toEqual([]);
  });

  it("classifyPodcastCategories uses only genre when it maps", () => {
    // Genre maps, fallback is ignored entirely
    expect(
      classifyPodcastCategories({
        genres: ["Nachrichten"],
        fallbackText: "Culture and arts show",
        fallbackCategories: ["culture"],
      }),
    ).toEqual(["news"]);
  });
});

describe("media filtering", () => {
  const germanNews = makeItem({
    id: "de-news",
    language: "de",
    title: "Tagesschau Nachrichten",
    subtitle: "Deutschlandfunk",
    description: "Tagesaktuelles aus Deutschland",
    genre: "Nachrichten",
    categoryIds: ["news"],
    level: "B1",
  });
  const germanEasy = makeItem({
    id: "de-easy",
    language: "de",
    title: "Easy German Dialogues",
    subtitle: "Deutsch lernen mit Dan",
    description: "Slow conversations for beginners",
    genre: "Sprachen lernen",
    categoryIds: ["learners"],
    level: "A2",
  });
  const germanCultureC1 = makeItem({
    id: "de-c1",
    language: "de",
    title: "Philosophie auf Deutsch",
    subtitle: "Kulturkanal",
    description: "Fortgeschrittene Gespräche",
    genre: "Kultur",
    categoryIds: ["culture"],
    level: "C1",
  });
  const frenchCulture = makeItem({
    id: "fr-culture",
    language: "fr",
    title: "Culture Générale",
    subtitle: "Radio France",
    description: "Histoire, livres et société",
    genre: "Éducation",
    categoryIds: ["culture"],
    level: "B2",
  });
  const frenchMusic = makeItem({
    id: "fr-music",
    language: "fr",
    title: "LA BOÎTE À MUSIQUE",
    subtitle: "Musique classique",
    description: "Écoutez de la musique classique",
    genre: "Musique",
    categoryIds: ["music"],
    level: "A2",
  });
  const radioLive = makeItem({
    id: "radio-1",
    kind: "radio",
    isLive: true,
    language: "de",
    title: "Deutschlandfunk",
    subtitle: "Germany · 128 kbps",
    description: "Live radio",
    genre: "news · culture",
    categoryIds: ["news", "culture"],
    level: "B1",
  });
  const items = [germanNews, germanEasy, germanCultureC1, frenchCulture, frenchMusic, radioLive];

  it("filters items by language", () => {
    expect(filterMediaItems(items, { language: "fr" }).map((item) => item.id)).toEqual(["fr-culture", "fr-music"]);
    expect(filterMediaItems(items, { language: "de" }).map((item) => item.id)).toEqual([
      "de-news",
      "de-easy",
      "de-c1",
      "radio-1",
    ]);
    expect(filterMediaItems(items, { language: "ja" })).toEqual([]);
    expect(filterMediaItems(items, { language: null })).toHaveLength(items.length);
    expect(filterMediaItems(items)).toHaveLength(items.length);
  });

  it("filters items by category", () => {
    expect(filterMediaItems(items, { category: "news" }).map((item) => item.id)).toEqual(["de-news", "radio-1"]);
    expect(filterMediaItems(items, { category: "learners" }).map((item) => item.id)).toEqual(["de-easy"]);
    expect(filterMediaItems(items, { category: "music" }).map((item) => item.id)).toEqual(["fr-music"]);
    expect(filterMediaItems(items, { category: "all" })).toHaveLength(items.length);
  });

  it("filters items by CEFR level band", () => {
    expect(filterMediaItems(items, { levelBand: "a" }).map((item) => item.id)).toEqual(["de-easy", "fr-music"]);
    expect(filterMediaItems(items, { levelBand: "b" }).map((item) => item.id)).toEqual([
      "de-news",
      "fr-culture",
      "radio-1",
    ]);
    expect(filterMediaItems(items, { levelBand: "c" }).map((item) => item.id)).toEqual(["de-c1"]);
    expect(filterMediaItems(items, { levelBand: "all" })).toHaveLength(items.length);
  });

  it("filters items by search query and combines all filters", () => {
    expect(filterMediaItems(items, { query: "musique" }).map((item) => item.id)).toEqual(["fr-music"]);
    expect(filterMediaItems(items, { query: "education" }).map((item) => item.id)).toEqual(["fr-culture"]);
    expect(filterMediaItems(items, { query: "learner podcasts" }).map((item) => item.id)).toEqual(["de-easy"]);
    expect(filterMediaItems(items, { query: "fluent" }).map((item) => item.id)).toEqual(["de-c1"]);
    expect(filterMediaItems(items, { query: "A2" }).map((item) => item.id)).toEqual(["de-easy", "fr-music"]);
    expect(filterMediaItems(items, { query: "  " })).toHaveLength(items.length);
    expect(
      filterMediaItems(items, { language: "de", category: "news", levelBand: "b", query: "tagesschau" }).map(
        (item) => item.id,
      ),
    ).toEqual(["de-news"]);
    expect(filterMediaItems(items, { language: "de", category: "learners", levelBand: "b" })).toEqual([]);
  });

  it("matches queries against each searchable field and ignores case and accents", () => {
    expect(matchesMediaQuery(germanNews, "")).toBe(true);
    expect(matchesMediaQuery(germanNews, "   ")).toBe(true);
    expect(matchesMediaQuery(germanNews, "TAGESSSCHAU")).toBe(false);
    expect(matchesMediaQuery(germanNews, "tagesschau")).toBe(true); // title
    expect(matchesMediaQuery(germanNews, "deutschlandfunk")).toBe(true); // subtitle
    expect(matchesMediaQuery(germanNews, "tagesaktuelles")).toBe(true); // description
    expect(matchesMediaQuery(germanEasy, "sprachen lernen")).toBe(true); // genre
    expect(matchesMediaQuery(germanNews, "news & talk")).toBe(true); // category label
    expect(matchesMediaQuery(germanCultureC1, CEFR_LEVEL_LABELS.C1)).toBe(true); // level label
    expect(matchesMediaQuery(frenchCulture, "education")).toBe(true); // accents ignored
    expect(matchesMediaQuery(frenchMusic, "boite a musique")).toBe(true);
    expect(matchesMediaQuery(germanNews, "astrophysics")).toBe(false);
  });

  it("groups podcast episodes into shows, newest first, and skips radio", () => {
    const epOld = makeItem({
      id: "podcast:1:old",
      feedUrl: "https://feed.test/a.xml",
      subtitle: "Show A",
      title: "Older episode",
      releaseDate: "Tue, 27 Dec 2026 04:00:00 GMT",
      categoryIds: ["news"],
      level: "B1",
      artwork: "",
      genre: "",
    });
    const epNew = makeItem({
      id: "podcast:1:new",
      feedUrl: "https://feed.test/a.xml",
      subtitle: "Show A",
      title: "Newer episode",
      releaseDate: "Mon, 28 Dec 2026 04:00:00 GMT",
      categoryIds: ["culture", "news"],
      level: "B2",
      artwork: "https://art.test/a.jpg",
      genre: "Kultur",
    });
    const epShowB = makeItem({
      id: "podcast:2:1",
      feedUrl: "",
      subtitle: "Show B",
      title: "Only episode",
      releaseDate: "not a date",
      categoryIds: ["music"],
      level: "A2",
      genre: "Musik",
    });
    const radio = makeItem({ id: "radio:1", kind: "radio", feedUrl: "", subtitle: "Germany", title: "Radio" });

    const shows = groupPodcastShows([epOld, epNew, epShowB, radio]);
    expect(shows).toHaveLength(2);

    const showA = shows[0];
    expect(showA.key).toBe("https://feed.test/a.xml");
    expect(showA.title).toBe("Show A");
    expect(showA.artwork).toBe("https://art.test/a.jpg");
    expect(showA.genre).toBe("Kultur");
    expect(showA.categoryIds).toEqual(["news", "culture"]);
    expect(showA.episodes.map((episode) => episode.id)).toEqual(["podcast:1:new", "podcast:1:old"]);
    expect(showA.level).toBe("B2");

    const showB = shows[1];
    expect(showB.key).toBe("Show B");
    expect(showB.episodes.map((episode) => episode.id)).toEqual(["podcast:2:1"]);
    expect(showB.level).toBe("A2");
    expect(groupPodcastShows([])).toEqual([]);
  });

  describe("filterPodcastShows", () => {
    const epOld = makeItem({
      id: "podcast:a:old",
      feedUrl: "https://feed.test/a.xml",
      subtitle: "Show A",
      title: "Older episode",
      description: "Daily news briefing",
      releaseDate: "Tue, 27 Dec 2026 04:00:00 GMT",
      categoryIds: ["news"],
      level: "B1",
      language: "de",
      genre: "Nachrichten",
    });
    const epNew = makeItem({
      id: "podcast:a:new",
      feedUrl: "https://feed.test/a.xml",
      subtitle: "Show A",
      title: "Newer episode",
      description: "Daily news briefing",
      releaseDate: "Mon, 28 Dec 2026 04:00:00 GMT",
      categoryIds: ["culture", "news"],
      level: "B2",
      language: "de",
      genre: "Kultur",
    });
    const epEasy = makeItem({
      id: "podcast:a:easy",
      feedUrl: "https://feed.test/a.xml",
      subtitle: "Show A",
      title: "Easy episode",
      description: "Slow news briefing",
      releaseDate: "Sun, 26 Dec 2026 04:00:00 GMT",
      categoryIds: ["news"],
      level: "A2",
      language: "de",
      genre: "Nachrichten",
    });
    const epShowB = makeItem({
      id: "podcast:b:1",
      feedUrl: "https://feed.test/b.xml",
      subtitle: "Show B",
      title: "Episode musicale",
      description: "Musique classique",
      releaseDate: "Mon, 28 Dec 2026 08:00:00 GMT",
      categoryIds: ["music"],
      level: "A2",
      language: "fr",
      genre: "Musik",
    });
    const epShowC = makeItem({
      id: "podcast:c:1",
      feedUrl: "https://feed.test/c.xml",
      subtitle: "Deutsch lernen",
      title: "Lektion 1: Grammatik",
      description: "Grammar basics for beginners",
      releaseDate: "Mon, 28 Dec 2026 09:00:00 GMT",
      categoryIds: ["learners"],
      level: "A2",
      language: "de",
      genre: "Sprachen lernen",
    });
    const shows = groupPodcastShows([epOld, epNew, epEasy, epShowB, epShowC]);
    const ids = (options: Parameters<typeof filterPodcastShows>[1]) =>
      filterPodcastShows(shows, options).map((show) => show.title);

    it("returns all shows when no filters are set", () => {
      expect(ids(undefined)).toEqual(["Show A", "Show B", "Deutsch lernen"]);
      expect(ids({})).toEqual(["Show A", "Show B", "Deutsch lernen"]);
    });

    it("filters shows by language and category", () => {
      expect(ids({ language: "de" })).toEqual(["Show A", "Deutsch lernen"]);
      expect(ids({ language: "fr" })).toEqual(["Show B"]);
      expect(ids({ category: "news" })).toEqual(["Show A"]);
      expect(ids({ category: "culture" })).toEqual(["Show A"]);
      expect(ids({ category: "music" })).toEqual(["Show B"]);
      expect(ids({ category: "learners" })).toEqual(["Deutsch lernen"]);
    });

    it("matches a level band when any episode of the show is in that band", () => {
      // Show A has A2, B1 and B2 episodes, so both bands include it.
      expect(ids({ levelBand: "a" as CefrBandId })).toEqual(["Show A", "Show B", "Deutsch lernen"]);
      expect(ids({ levelBand: "b" })).toEqual(["Show A"]);
      expect(ids({ levelBand: "c" })).toEqual([]);
    });

    it("matches show text and episode text, case and accent insensitive", () => {
      expect(ids({ query: "show b" })).toEqual(["Show B"]);
      expect(ids({ query: "kultur" })).toEqual(["Show A"]);
      expect(ids({ query: "musik" })).toEqual(["Show B"]);
      expect(ids({ query: "lektion" })).toEqual(["Deutsch lernen"]);
      expect(ids({ query: "grammar" })).toEqual(["Deutsch lernen"]);
      expect(ids({ query: "DEUTSCH" })).toEqual(["Deutsch lernen"]);
    });

    it("combines show filters", () => {
      expect(ids({ language: "de", category: "learners", levelBand: "a", query: "grammar" })).toEqual([
        "Deutsch lernen",
      ]);
      expect(ids({ language: "fr", levelBand: "b" })).toEqual([]);
    });
  });
});

describe("RSS parsing", () => {
  const sampleXml = `
    <rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:media="http://search.yahoo.com/mrss/">
      <channel>
        <title>Test Show</title>
        <itunes:category text="Education">
          <itunes:category text="Language Learning" />
        </itunes:category>
        <itunes:category text="Society &amp; Culture" />
        <itunes:category text="Education" />
        <category>News: Politics</category>
        <item>
          <title><![CDATA[Folge 1: News & Updates]]></title>
          <guid isPermaLink="false">episode-1</guid>
          <pubDate>Mon, 28 Dec 2026 04:00:00 GMT</pubDate>
          <description><![CDATA[<p>Heute &amp; morgen</p>]]></description>
          <itunes:duration>01:02:03</itunes:duration>
          <enclosure url="https://cdn.test/ep1.mp3" type="audio/mpeg" length="12345" />
          <category>Guest Name</category>
          <itunes:category text="Item Tag" />
        </item>
        <item>
          <title>Episode two</title>
          <media:content url="https://cdn.test/ep2.m4a" />
          <itunes:duration>12:34</itunes:duration>
        </item>
        <item>
          <title>Cover art</title>
          <enclosure url="https://cdn.test/cover.jpg" type="image/jpeg" />
        </item>
        <item>
          <title>Duplicate</title>
          <enclosure url="https://cdn.test/ep1.mp3" type="audio/mpeg" />
        </item>
        <item>
          <title>Episode five</title>
          <guid>episode-5</guid>
          <pubDate>Sun, 27 Dec 2026 10:30:00 GMT</pubDate>
          <enclosure url="https://cdn.test/ep5.mp3?token=1&amp;x=2" />
          <itunes:duration>245.6</itunes:duration>
          <itunes:summary>Kurz &amp; knapp</itunes:summary>
        </item>
        <item>
          <title>FTP stream</title>
          <enclosure url="ftp://cdn.test/ep6.mp3" type="audio/mpeg" />
        </item>
      </channel>
    </rss>
  `;
  const expectedFeedCategories = ["Education", "Language Learning", "Society & Culture", "News", "Politics"];

  it("parses playable episodes in feed order and skips unusable items", () => {
    const episodes = parseRssEpisodes(sampleXml);
    expect(episodes.map((episode) => episode.title)).toEqual([
      "Folge 1: News & Updates",
      "Episode two",
      "Episode five",
    ]);
  });

  it("reads episode fields, decodes entities and formats durations", () => {
    const [first, second, third] = parseRssEpisodes(sampleXml);
    expect(first).toMatchObject({
      guid: "episode-1",
      title: "Folge 1: News & Updates",
      audioUrl: "https://cdn.test/ep1.mp3",
      releaseDate: "Mon, 28 Dec 2026 04:00:00 GMT",
      description: "Heute & morgen",
      durationSeconds: 3723,
      feedCategories: expectedFeedCategories,
    });
    expect(second).toMatchObject({
      guid: "",
      title: "Episode two",
      audioUrl: "https://cdn.test/ep2.m4a",
      releaseDate: "",
      description: "",
      durationSeconds: 754,
      feedCategories: expectedFeedCategories,
    });
    expect(third).toMatchObject({
      guid: "episode-5",
      audioUrl: "https://cdn.test/ep5.mp3?token=1&x=2",
      description: "Kurz & knapp",
      durationSeconds: 246,
    });
  });

  it("attaches only channel categories, never item-level categories", () => {
    const itemOnlyCategories = `
      <rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
        <channel>
          <title>No channel tags</title>
          <item>
            <title>One</title>
            <category>Guest Name</category>
            <itunes:category text="Comedy" />
            <enclosure url="https://cdn.test/one.mp3" type="audio/mpeg" />
          </item>
        </channel>
      </rss>
    `;
    const episodes = parseRssEpisodes(itemOnlyCategories);
    expect(episodes).toHaveLength(1);
    expect(episodes[0].feedCategories).toEqual([]);
  });

  it("returns the first episode or null and handles empty input", () => {
    expect(parseRssEpisode(sampleXml)?.title).toBe("Folge 1: News & Updates");
    expect(parseRssEpisode("")).toBeNull();
    expect(parseRssEpisode("<rss><channel><title>Empty</title></channel></rss>")).toBeNull();
    expect(parseRssEpisodes("")).toEqual([]);
  });

  it.each([
    ["", 0],
    ["   ", 0],
    ["90", 90],
    ["90.4", 90],
    ["90.6", 91],
    ["1:30", 90],
    ["01:02:03", 3723],
    ["1:2:3", 3723],
    ["1:xx", 0],
    ["abc", 0],
    ["1:2:3:4", 0],
    ["-5", 0],
  ])("parseDurationSeconds(%j) is %i", (raw, expected) => {
    expect(parseDurationSeconds(raw)).toBe(expected);
  });

  it("decodes XML/HTML entities and strips tags", () => {
    expect(decodeXmlEntities("<b>Hello</b> &amp; <i>world</i>")).toBe("Hello & world");
    expect(decodeXmlEntities("<![CDATA[Hello & bye]]>")).toBe("Hello & bye");
    expect(decodeXmlEntities("Caf&#233; &#xE9;t&#xE9; &quot;ok&quot;")).toBe('Café été "ok"');
    expect(decodeXmlEntities("  a&nbsp;&nbsp; b  ")).toBe("a b");
  });

  it("creates stable short ids and formats publish dates", () => {
    expect(hashMediaId("episode-1")).toBe(hashMediaId("episode-1"));
    expect(hashMediaId("episode-1")).not.toBe(hashMediaId("episode-2"));
    expect(hashMediaId("https://cdn.test/ep1.mp3?token=1&x=2")).toMatch(/^[0-9a-z]+$/);

    const rawDate = "Mon, 28 Dec 2026 12:00:00 GMT";
    const expectedDate = new Date(rawDate).toLocaleDateString("en", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    expect(formatEpisodeDate(rawDate)).toBe(expectedDate);
    expect(formatEpisodeDate("not a real date")).toBe("not a real date");
    const invalidLong = "Mon, 32 Dec 2026 99:99:99 GMT";
    expect(formatEpisodeDate(invalidLong)).toBe(invalidLong.slice(0, 24));
    expect(formatEpisodeDate("")).toBe("");
  });
});
