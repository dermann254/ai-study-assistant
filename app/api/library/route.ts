import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getTopic, searchLibrary } from "@/lib/library";
import { listMaterialSources, materialTopics } from "@/lib/materials-store";
import { OPEN_COURSEBOOKS } from "@/src/config/openCoursebooks";
import { languageRefFromCode, LANGUAGES } from "@/lib/languages";
import type { LibraryResponse, TopicSummary } from "@/lib/types";

function openCoursebookToSource(book: (typeof OPEN_COURSEBOOKS)[number]): any {
  const languageCode =
    LANGUAGES.find((item) => item.name.toLowerCase() === book.language.toLowerCase())?.code ?? null;
  return {
    id: "open_" + book.id,
    title: book.title,
    level: book.cefrLevel,
    kind: "coursebook",
    status: "ready",
    topicCount: 0,
    topics: [],
    pageCount: 1,
    section: book.cefrLevel === "C1" || book.cefrLevel === "C2" ? "C1-C2" : book.cefrLevel,
    sublevel: book.cefrLevel,
    order: 0,
    badges: [book.language, book.category.toUpperCase()],
    audio: null,
    cover: null,
    sizeBytes: undefined,
    targetLanguage: book.language,
    languageCode,
    scope: "open",
    filePath: undefined,
    audioFolderPath: undefined,
    ownerUserId: null,
    seriesName: undefined,
    category: book.category,
  };
}

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    if (!originAllowed(request)) {
      return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    }
    const { searchParams } = new URL(request.url);
    const user = await getCurrentUser();
    const topicId = searchParams.get("topic");
    if (topicId) {
      const topic = getTopic(topicId);
      if (!topic) return NextResponse.json({ error: { code: "topic_not_found", message: "That topic is not available. Pick another one." } }, { status: 404 });
      return NextResponse.json(topic);
    }

    const language = searchParams.get("language") || user?.targetLanguage || "en";
    const showAll = searchParams.get("all") === "1" || searchParams.get("all") === "true";
    let sources = await listMaterialSources(user?.id ?? null, language, showAll);

    // Add OPEN_COURSEBOOKS entries so every language has books at every level.
    // Resolve language code (e.g. "en") to name (e.g. "English") for matching.
    const languageName = languageRefFromCode(language).name;
    const openSources = OPEN_COURSEBOOKS.filter((book) => {
      if (showAll) return true;
      return book.language === languageName;
    }).map(openCoursebookToSource);
    sources = [...sources, ...openSources];

    const sourceId = searchParams.get("source");
    if (sourceId) {
      const topics = await materialTopics(sourceId);
      const response: LibraryResponse = { sources, topics };
      return NextResponse.json(response);
    }

    const query = searchParams.get("q") ?? "";
    let topics: TopicSummary[] = [];
    if (query.trim()) {
      topics = searchLibrary(query, 20);
      // Add material chapter matches.
      for (const source of sources) {
        const sourceTopics = await materialTopics(source.id);
        for (const topic of sourceTopics) {
          if (topic.title.toLowerCase().includes(query.toLowerCase()) || topic.preview.toLowerCase().includes(query.toLowerCase())) {
            topics.push(topic);
          }
        }
      }
      topics = topics.slice(0, 40);
    } else {
      const allTopics: TopicSummary[] = [];
      for (const source of sources) {
        const sourceTopics = await materialTopics(source.id);
        allTopics.push(...sourceTopics.slice(0, 3));
      }
      topics = allTopics.slice(0, 18);
    }
    const response: LibraryResponse = { sources, topics };
    return NextResponse.json(response);
  } catch (error) {
    console.error("[library] failed:", error);
    return apiError(500, "library_failed", "Could not load the library.");
  }
}
