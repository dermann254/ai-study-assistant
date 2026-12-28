import { NextResponse } from "next/server";
import { apiError, VIDEO_ID, languageValid } from "@/lib/video-api";
import { parseCaptionVtt } from "@/lib/video-captions";
export const dynamic = "force-dynamic";
export const maxDuration = 20;
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const videoId = params.get("videoId") ?? "";
  const language = params.get("language") ?? "en";
  const empty = { lines: [], timeUnit: "milliseconds" };
  if (!VIDEO_ID.test(videoId) || (language !== "en" && !languageValid(language))) return apiError(400, "INVALID_TRANSCRIPT_REQUEST", "Provide an 11-character YouTube video ID and supported language.", empty);
  // captions.download requires OAuth permission to manage the video's captions.
  // An API key cannot download arbitrary public captions. Never bypass that restriction.
  const token = process.env.YOUTUBE_CAPTIONS_ACCESS_TOKEN?.trim();
  if (!token) return apiError(503, "CAPTIONS_UNAVAILABLE", "Automatic captions are unavailable. Paste a transcript you have permission to use.", empty);
  try {
    const signal = AbortSignal.timeout(12000);
    const headers = { Authorization: "Bearer " + token };
    const url = new URL("https://www.googleapis.com/youtube/v3/captions");
    url.search = new URLSearchParams({ part: "snippet", videoId }).toString();
    const response = await fetch(url, { headers, signal, cache: "no-store" });
    if (!response.ok) throw new Error("CAPTIONS_UNAVAILABLE");
    const data = await response.json();
    const track = (data.items ?? []).find((item: {id?: string; snippet?: {language?: string; status?: string; isDraft?: boolean}}) => item.id && item.snippet?.language === language && item.snippet?.status === "serving" && !item.snippet?.isDraft);
    if (!track) return apiError(404, "CAPTIONS_UNAVAILABLE", "No authorized captions are available in the selected language. Paste a transcript you have permission to use.", empty);
    const captions = await fetch("https://www.googleapis.com/youtube/v3/captions/" + encodeURIComponent(track.id) + "?tfmt=vtt", { headers, signal, cache: "no-store" });
    if (!captions.ok) throw new Error("CAPTIONS_UNAVAILABLE");
    const lines = parseCaptionVtt(await captions.text());
    if (!lines.length) return apiError(404, "CAPTIONS_UNAVAILABLE", "The caption track is empty or unreadable. Paste a transcript you have permission to use.", empty);
    return NextResponse.json({ lines, timeUnit: "milliseconds", language, source: "youtube-authorized-captions" });
  } catch {
    return apiError(503, "CAPTIONS_UNAVAILABLE", "Authorized captions could not be loaded. Paste a transcript you have permission to use.", empty);
  }
}
