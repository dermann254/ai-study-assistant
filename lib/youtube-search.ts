import { GetListByKeyword } from "youtube-search-api";
import { deadline, VIDEO_ID } from "@/lib/video-api";
export interface SearchVideo { videoId: string; title: string; channel: string; thumbnail: string; duration: string; }
type RawVideo = { id?: string; title?: string; channelTitle?: string; shortBylineText?: string; isLive?: boolean; length?: { seconds?: number; simpleText?: string; text?: string } };
/** Uses the supported Data API when configured. Legacy public search is bounded,
 * never retries a block, and makes no caption or embeddability promises. */
export async function searchVideos(query: string): Promise<SearchVideo[]> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (key) {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({ key, part: "snippet", type: "video", videoEmbeddable: "true", maxResults: "50", q: query }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!response.ok) throw new Error("YOUTUBE_SEARCH_UNAVAILABLE");
    const data = await response.json();
    const rows: SearchVideo[] = [];
    for (const item of data.items ?? []) {
      const id = item?.id?.videoId;
      if (typeof id !== "string" || !VIDEO_ID.test(id) || typeof item?.snippet?.title !== "string" || item.snippet.liveBroadcastContent === "live" || item.snippet.liveBroadcastContent === "upcoming") continue;
      rows.push({ videoId: id, title: item.snippet.title, channel: item.snippet.channelTitle ?? "", thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, duration: "" });
    }
    return rows.filter((v, index) => rows.findIndex(other => other.videoId === v.videoId) === index);
  }
  const result = await deadline(GetListByKeyword(query, false, 50, [{ type: "video" }]), 8000);
  const seen = new Set<string>();
  const rows: SearchVideo[] = [];
  for (const item of (result.items ?? []) as RawVideo[]) {
    if (!item.id || !VIDEO_ID.test(item.id) || seen.has(item.id) || typeof item.title !== "string" || !item.title.trim() || item.isLive || (typeof item.length?.seconds === "number" && item.length.seconds < 60)) continue;
    seen.add(item.id);
    rows.push({ videoId: item.id, title: item.title, channel: item.channelTitle || (typeof item.shortBylineText === "string" ? item.shortBylineText : ""), thumbnail: `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`, duration: item.length?.simpleText || item.length?.text || "" });
  }
  return rows;
}
