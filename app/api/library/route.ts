import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getTopic, searchLibrary } from "@/lib/library";
import { listMaterialSources, materialTopics } from "@/lib/materials-store";
import type { LibraryResponse, TopicSummary } from "@/lib/types";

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

    const language = searchParams.get("language") || user?.targetLanguage || "de";
    const showAll = searchParams.get("all") === "1" || searchParams.get("all") === "true";
    const sources = listMaterialSources(user?.id ?? null, language, showAll);

    const sourceId = searchParams.get("source");
    if (sourceId) {
      const topics = materialTopics(sourceId);
      const response: LibraryResponse = { sources, topics };
      return NextResponse.json(response);
    }

    const query = searchParams.get("q") ?? "";
    let topics: TopicSummary[] = [];
    if (query.trim()) {
      topics = searchLibrary(query, 20);
      // Add material chapter matches.
      for (const source of sources) {
        for (const topic of materialTopics(source.id)) {
          if (topic.title.toLowerCase().includes(query.toLowerCase()) || topic.preview.toLowerCase().includes(query.toLowerCase())) {
            topics.push(topic);
          }
        }
      }
      topics = topics.slice(0, 40);
    } else {
      topics = sources.flatMap((source) => materialTopics(source.id).slice(0, 3)).slice(0, 18);
    }
    const response: LibraryResponse = { sources, topics };
    return NextResponse.json(response);
  } catch (error) {
    console.error("[library] failed:", error);
    return apiError(500, "library_failed", "Could not load the library.");
  }
}
