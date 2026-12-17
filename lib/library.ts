import rawLibrary from "@/data/library.json";
import { getMaterialSource } from "@/lib/materials-store";
import type {
  LibraryData,
  LibrarySource,
  SourceSummary,
  Topic,
  TopicSummary,
} from "@/lib/types";

const library = rawLibrary as unknown as LibraryData;

export function normalizeSearch(input: string): string {
  return input
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let position = 0;
  while (true) {
    const found = haystack.indexOf(needle, position);
    if (found === -1) return count;
    count += 1;
    position = found + Math.max(1, needle.length);
  }
}

/**
 * Score a topic for the given normalized query. All query words must appear
 * somewhere in the topic. Title hits count three times; body hits count once.
 */
export function scoreTopic(topic: Pick<Topic, "title" | "text">, query: string): number {
  const tokens = normalizeSearch(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return 0;
  const title = normalizeSearch(topic.title);
  const body = normalizeSearch(topic.text);
  let score = 0;
  for (const token of tokens) {
    const titleHits = countOccurrences(title, token);
    const bodyHits = countOccurrences(body, token);
    if (titleHits + bodyHits === 0) return 0;
    score += titleHits * 3 + bodyHits;
  }
  return score;
}

/** Rank topics for a query, best first. Empty queries return no topics. */
export function rankTopics(topics: Topic[], query: string, limit: number = 20): Topic[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  return topics
    .map((topic) => ({ topic, score: scoreTopic(topic, trimmed) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.topic.title.localeCompare(b.topic.title))
    .slice(0, limit)
    .map((item) => item.topic);
}

function orderedSources(): LibrarySource[] {
  return library.sources
    .map((source, index) => ({ source, index }))
    .sort((a, b) => (a.source.order ?? Number.MAX_SAFE_INTEGER) - (b.source.order ?? Number.MAX_SAFE_INTEGER) || a.index - b.index)
    .map((item) => item.source);
}

function readySources(): LibrarySource[] {
  return orderedSources().filter((source) => source.status === "ready");
}

function allTopics(): Topic[] {
  return readySources().flatMap((source) => source.topics);
}

export function getSource(sourceId: string): LibrarySource | null {
  const staticSource = library.sources.find((source) => source.id === sourceId);
  if (staticSource) return staticSource;
  try {
    return getMaterialSource(sourceId);
  } catch {
    return null;
  }
}

export function listSources(): SourceSummary[] {
  return orderedSources().map((source) => ({
    id: source.id,
    title: source.title,
    level: source.level,
    status: source.status,
    topicCount: source.status === "ready" ? source.topics.length : 0,
    topics: [],
    pageCount: source.pageCount,
    kind: source.kind,
    file: source.file,
    section: source.section,
    sublevel: source.sublevel ?? null,
    order: source.order,
    badges: source.badges ?? [],
    audio: source.audio ?? null,
    cover: source.cover ?? null,
    sizeBytes: source.sizeBytes,
  }));
}

export function getTopic(topicId: string): Topic | null {
  for (const source of readySources()) {
    const topic = source.topics.find((item) => item.id === topicId);
    if (topic) return topic;
  }
  return null;
}

export function topicSummary(topic: Topic, source: LibrarySource): TopicSummary {
  return {
    id: topic.id,
    sourceId: source.id,
    sourceTitle: source.title,
    title: topic.title,
    preview: topic.preview,
    images: topic.images,
    pageStart: topic.pageStart,
    pageEnd: topic.pageEnd,
    sourceLevel: source.level,
    sourceSection: source.section,
    cover: source.cover ?? null,
    badges: source.badges ?? [],
    sourceStatus: source.status,
    sourcePageCount: source.pageCount,
  };
}

export function searchLibrary(query: string, limit: number = 20): TopicSummary[] {
  const ranked = rankTopics(allTopics(), query, limit);
  const sourceById = new Map(readySources().map((source) => [source.id, source]));
  return ranked.flatMap((topic) => {
    const source = sourceById.get(topic.sourceId);
    return source ? [topicSummary(topic, source)] : [];
  });
}

/** Topic summaries for one ready source, used when a source card is expanded. */
export function topicsForSource(sourceId: string, limit: number = 200): TopicSummary[] {
  const source = readySources().find((item) => item.id === sourceId);
  if (!source) return [];
  return source.topics.slice(0, limit).map((topic) => topicSummary(topic, source));
}

/** First topics of each ready source, shown before the learner searches. */
export function featuredTopics(perSource: number = 3, limit: number = 18): TopicSummary[] {
  const result: TopicSummary[] = [];
  for (const source of readySources()) {
    for (const topic of source.topics.slice(0, perSource)) {
      result.push(topicSummary(topic, source));
      if (result.length >= limit) return result;
    }
  }
  return result;
}

export function libraryStats() {
  const sources = library.sources;
  const topics = allTopics();
  const readyChars = topics.reduce((sum, topic) => sum + topic.text.length, 0);
  return {
    sources: sources.length,
    readySources: sources.filter((source) => source.status === "ready").length,
    needsOcr: sources.filter((source) => source.status === "needs_ocr").length,
    unclear: sources.filter((source) => source.status === "unclear").length,
    topics: topics.length,
    readyChars,
    generatedAt: library.generatedAt,
  };
}
