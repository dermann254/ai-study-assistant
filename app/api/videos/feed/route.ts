import { NextResponse } from "next/server";
import { apiError, LANGUAGES, languageValid, LEVELS } from "@/lib/video-api";
import { searchVideos, type SearchVideo } from "@/lib/youtube-search";
export const dynamic = "force-dynamic";
export const maxDuration = 15;
const cache = new Map<string, { videos: SearchVideo[]; until: number }>();
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const lang = params.get("lang") ?? "de";
  const level = params.get("level") ?? "A1";
  if (!languageValid(lang) || !LEVELS.test(level)) return apiError(400, "INVALID_FEED", "Choose a supported language and level.", { videos: [], hasMore: false });
  const key = lang + ":" + level;
  let videos = cache.get(key);
  try {
    if (!videos || videos.until <= Date.now()) {
      const found = await searchVideos(LANGUAGES[lang] + " " + level + " language lesson conversation");
      videos = { videos: found.slice(0, 12), until: Date.now() + 60 * 60 * 1000 };
      // Key space is bounded by supported languages and levels. Do not cache failures/empty results.
      if (videos.videos.length) cache.set(key, videos);
    }
    return NextResponse.json({ videos: videos.videos.map(v => ({ ...v, channelName: v.channel, level, topic: "" })), hasMore: false });
  } catch {
    return apiError(503, "FEED_UNAVAILABLE", "Starter videos could not be loaded. Search again later or open a video directly.", { videos: [], hasMore: false });
  }
}
