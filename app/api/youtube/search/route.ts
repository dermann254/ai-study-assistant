import { NextResponse } from "next/server";
import { apiError, LANGUAGES, languageValid, LEVELS } from "@/lib/video-api";
import { searchVideos } from "@/lib/youtube-search";
export const dynamic = "force-dynamic";
export const maxDuration = 15;
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("query") ?? "").trim();
  const language = params.get("language") ?? "de";
  const level = params.get("level") ?? "A1";
  const page = Number(params.get("page") ?? "1");
  const limit = Number(params.get("limit") ?? "8");
  const empty = { videos: [], hasMore: false };
  if (!languageValid(language) || !LEVELS.test(level) || query.length > 200 || !Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50 || page * limit > 50) {
    return apiError(400, "INVALID_SEARCH", "Use a supported language and level, a query up to 200 characters, and pagination within the first 50 results.", empty);
  }
  if (!query) return NextResponse.json(empty);
  try {
    const results = await searchVideos(query + " " + LANGUAGES[language] + " learning " + level);
    return NextResponse.json({ videos: results.slice((page - 1) * limit, page * limit), hasMore: page * limit < results.length });
  } catch {
    return apiError(503, "SEARCH_UNAVAILABLE", "Video search is temporarily unavailable. Try again later or open a video directly. The administrator can configure YOUTUBE_API_KEY for supported YouTube search.", empty);
  }
}
