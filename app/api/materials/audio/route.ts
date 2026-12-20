import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { buildRangeResponse, getAudioTrackFile, listAudioTracks, parseByteRange } from "@/lib/materials";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return apiError(400, "missing_id", "Provide a book id.");

    const trackParam = searchParams.get("track");
    if (trackParam === null) {
      const listing = listAudioTracks(id);
      if (!listing) return apiError(404, "audio_not_found", "This book has no companion audio folder.");
      const fs = await import("node:fs");
      const path = await import("node:path");
      const manifestPath = path.join(process.cwd(), "data", "audio-manifest.json");
      const debug = { cwd: process.cwd(), manifestExists: fs.existsSync(manifestPath) };
      return NextResponse.json({ ...listing, debug });
    }

    const index = Number.parseInt(trackParam, 10);
    if (!Number.isFinite(index) || index < 0) {
      return apiError(400, "bad_track", "Track index must be a positive number.");
    }
    const file = getAudioTrackFile(id, index);
    if (!file) {
      const listing = listAudioTracks(id);
      const track = listing?.tracks[index];
      if (track?.url && /^https?:\/\//.test(track.url)) {
        return NextResponse.redirect(track.url, 302);
      }
      return apiError(404, "track_not_found", "That companion audio track was not found.");
    }

    const range = parseByteRange(request.headers.get("range"), file.size);
    if (range === "invalid") {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${file.size}`, "Accept-Ranges": "bytes" },
      });
    }
    return buildRangeResponse(file.filePath, file.size, range, {
      contentType: file.contentType,
      fileName: file.name,
    });
  } catch {
    return apiError(500, "audio_failed", "Could not load companion audio. Try again.", true);
  }
}
