import { NextResponse } from "next/server";
import {
  classifyPodcastCategories,
  hashMediaId,
  inferCefrLevel,
  isMediaCategoryId,
  isMediaLanguage,
  ITUNES_COUNTRY_CODES,
  MEDIA_CATEGORIES,
  parseRssEpisodes,
  podcastSearchTerm,
  type MediaCategoryId,
  type MediaLanguage,
  type PodcastEpisode,
} from "@/lib/media";

export const dynamic = "force-dynamic";
export const maxDuration = 25;

interface ItunesPodcast {
  trackId?: unknown;
  collectionId?: unknown;
  collectionName?: unknown;
  artistName?: unknown;
  feedUrl?: unknown;
  artworkUrl600?: unknown;
  artworkUrl100?: unknown;
  primaryGenreName?: unknown;
  genres?: unknown;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const FEED_TIMEOUT_MS = 5000;
const FEED_CONCURRENCY = 8;
const PODCASTS_PER_CATEGORY = 15;
const cache = new Map<string, { at: number; episodes: PodcastEpisode[] }>();

async function mapLimit<T, R>(items: T[], limit: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

async function searchPodcasts(term: string, country: string): Promise<ItunesPodcast[]> {
  const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=podcast&country=${encodeURIComponent(country)}&limit=${PODCASTS_PER_CATEGORY}`;
  const searchRes = await fetch(searchUrl, {
    headers: { "User-Agent": "SayItAgain/1.0", Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!searchRes.ok) throw new Error(`iTunes responded ${searchRes.status}`);

  const data: unknown = await searchRes.json();
  const results = (data as { results?: unknown })?.results;
  return (Array.isArray(results) ? (results as ItunesPodcast[]) : [])
    .filter((podcast) => typeof podcast.feedUrl === "string" && podcast.feedUrl.length > 0)
    .slice(0, PODCASTS_PER_CATEGORY);
}

interface FeedTask {
  podcast: ItunesPodcast;
  categoryIds: MediaCategoryId[];
  language: MediaLanguage;
}

/** Real genre names reported by the iTunes catalog for a show. */
function itunesGenreNames(podcast: ItunesPodcast): string[] {
  const raw = Array.isArray(podcast.genres) ? podcast.genres : [];
  const names = [podcast.primaryGenreName, ...raw]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => value.trim());
  return Array.from(new Set(names));
}

async function fetchPodcastEpisodes(task: FeedTask): Promise<PodcastEpisode[]> {
  const { podcast, categoryIds, language } = task;
  const feedUrl = typeof podcast.feedUrl === "string" ? podcast.feedUrl : "";
  if (!feedUrl) return [];
  try {
    const res = await fetch(feedUrl, {
      headers: { "User-Agent": "SayItAgain/1.0", Accept: "application/rss+xml, application/xml, text/xml, */*" },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const parsedEpisodes = parseRssEpisodes(xml);
    if (!parsedEpisodes.length) return [];

    const show = String(podcast.collectionName || podcast.artistName || "Podcast").trim();
    const baseId = String(podcast.trackId ?? podcast.collectionId ?? feedUrl);
    const artwork = String(podcast.artworkUrl600 || podcast.artworkUrl100 || "");
    const feedCategories = parsedEpisodes[0]?.feedCategories ?? [];
    const primaryGenre = typeof podcast.primaryGenreName === "string" ? podcast.primaryGenreName.trim() : "";
    const genre = primaryGenre || feedCategories[0] || "";
    // iTunes genres and RSS channel categories are real genre data.
    const realGenres = Array.from(new Set([...itunesGenreNames(podcast), ...feedCategories]));

    return parsedEpisodes.map((parsed) => {
      const categories = classifyPodcastCategories({
        genres: realGenres,
        fallbackText: `${show} ${parsed.title} ${parsed.description} ${realGenres.join(" ")}`,
        fallbackCategories: categoryIds,
      });
      return {
        id: `${baseId}:${hashMediaId(parsed.guid || parsed.audioUrl)}`,
        title: parsed.title || show,
        show,
        audioUrl: parsed.audioUrl,
        artwork,
        feedUrl,
        genre,
        releaseDate: parsed.releaseDate,
        description: parsed.description,
        durationSeconds: parsed.durationSeconds,
        language,
        categories,
        level: inferCefrLevel({
          kind: "podcast",
          title: `${show} ${parsed.title}`,
          description: parsed.description,
          genre: [genre, ...feedCategories].join(" "),
          categories,
        }),
      };
    });
  } catch {
    return [];
  }
}

async function buildEpisodes(language: MediaLanguage, categoryIds: MediaCategoryId[]): Promise<PodcastEpisode[]> {
  const country = ITUNES_COUNTRY_CODES[language];
  const searchResults = await Promise.allSettled(
    categoryIds.map(async (categoryId) => {
      const term = podcastSearchTerm(categoryId, language);
      const podcasts = await searchPodcasts(term, country);
      return podcasts.map((podcast) => ({ podcast, categoryId }));
    }),
  );

  // One RSS fetch per show, even when the show is found under several categories.
  const byFeed = new Map<string, FeedTask>();
  for (const result of searchResults) {
    if (result.status !== "fulfilled") continue;
    for (const { podcast, categoryId } of result.value) {
      const feedUrl = typeof podcast.feedUrl === "string" ? podcast.feedUrl : "";
      if (!feedUrl) continue;
      const existing = byFeed.get(feedUrl);
      if (existing) {
        if (!existing.categoryIds.includes(categoryId)) existing.categoryIds.push(categoryId);
      } else {
        byFeed.set(feedUrl, { podcast, categoryIds: [categoryId], language });
      }
    }
  }

  const tasks = Array.from(byFeed.values());
  if (!tasks.length) throw new Error("Podcast search is unavailable.");

  const lists = await mapLimit(tasks, FEED_CONCURRENCY, (task) => fetchPodcastEpisodes(task));

  // Merge duplicate episodes by id, then drop repeated audio URLs.
  const byId = new Map<string, PodcastEpisode>();
  for (const episode of lists.flat()) {
    const existing = byId.get(episode.id);
    if (!existing) {
      byId.set(episode.id, episode);
      continue;
    }
    const mergedCategories = Array.from(new Set([...existing.categories, ...episode.categories]));
    existing.categories = mergedCategories;
    existing.level = inferCefrLevel({
      kind: "podcast",
      title: `${existing.show} ${existing.title}`,
      description: existing.description,
      genre: existing.genre,
      categories: mergedCategories,
    });
  }

  const seenAudio = new Set<string>();
  const episodes: PodcastEpisode[] = [];
  for (const episode of byId.values()) {
    if (seenAudio.has(episode.audioUrl)) continue;
    seenAudio.add(episode.audioUrl);
    episodes.push(episode);
  }
  return episodes;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const languageRaw = (params.get("language") ?? "de").toLowerCase();
  const categoryRaw = (params.get("category") ?? "news").toLowerCase();

  if (!isMediaLanguage(languageRaw)) {
    return NextResponse.json({ episodes: [], error: "Unsupported language." }, { status: 400 });
  }
  const language = languageRaw;

  const categoryIds: MediaCategoryId[] =
    categoryRaw === "all"
      ? MEDIA_CATEGORIES.map((category) => category.id)
      : [isMediaCategoryId(categoryRaw) ? categoryRaw : "news"];
  const categoryKey = categoryRaw === "all" ? "all" : categoryIds[0];
  const cacheKey = `${language}:${categoryKey}`;

  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json({ episodes: cached.episodes });
  }

  try {
    const episodes = await buildEpisodes(language, categoryIds);
    cache.set(cacheKey, { at: Date.now(), episodes });
    return NextResponse.json({ episodes });
  } catch {
    return NextResponse.json(
      { episodes: [], error: "Podcasts are temporarily unavailable. Try again in a moment." },
      { status: 503 },
    );
  }
}
