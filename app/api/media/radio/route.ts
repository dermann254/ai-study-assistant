import { NextResponse } from "next/server";
import {
  inferCefrLevel,
  isMediaLanguage,
  RADIO_LANGUAGE_NAMES,
  stationCategories,
  type RadioStation,
} from "@/lib/media";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

interface RawStation {
  stationuuid?: unknown;
  name?: unknown;
  url?: unknown;
  url_resolved?: unknown;
  homepage?: unknown;
  favicon?: unknown;
  tags?: unknown;
  country?: unknown;
  bitrate?: unknown;
  codec?: unknown;
  clickcount?: unknown;
  ssl_error?: unknown;
}

export async function GET(request: Request) {
  const languageRaw = (new URL(request.url).searchParams.get("language") ?? "de").toLowerCase();
  if (!isMediaLanguage(languageRaw)) {
    return NextResponse.json({ stations: [], error: "Unsupported language." }, { status: 400 });
  }
  const language = languageRaw;

  const languageName = RADIO_LANGUAGE_NAMES[language];
  const endpoint = `https://de1.api.radio-browser.info/json/stations/bylanguage/${encodeURIComponent(languageName)}?order=clickcount&reverse=true&limit=60`;

  try {
    const res = await fetch(endpoint, {
      headers: { "User-Agent": "SayItAgain/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Radio Browser responded ${res.status}`);

    const raw: unknown = await res.json();
    const rows = Array.isArray(raw) ? (raw as RawStation[]) : [];
    const stations: RadioStation[] = [];
    const seen = new Set<string>();

    for (const item of rows) {
      // Only keep stations that report no TLS error and serve an HTTPS stream.
      if (Number(item.ssl_error ?? 1) !== 0) continue;
      const url = String(item.url_resolved || item.url || "").trim();
      if (!/^https:\/\//i.test(url)) continue;

      const id = String(item.stationuuid || url);
      if (seen.has(id)) continue;
      seen.add(id);

      const name = String(item.name || "Unknown station").trim();
      const tags = String(item.tags || "");
      const country = String(item.country || "");
      const categories = stationCategories({ name, tags });

      stations.push({
        id,
        name,
        url,
        homepage: String(item.homepage || ""),
        favicon: String(item.favicon || ""),
        tags,
        country,
        language,
        bitrate: Number(item.bitrate || 0),
        codec: String(item.codec || ""),
        clickcount: Number(item.clickcount || 0),
        description: tags ? tags.replace(/\s*,\s*/g, ", ") : `Live radio from ${country || "native stations"}`,
        categories,
        level: inferCefrLevel({ kind: "radio", title: name, genre: tags, categories }),
      });
    }

    stations.sort((a, b) => b.clickcount - a.clickcount);
    return NextResponse.json(
      { stations },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch {
    return NextResponse.json(
      { stations: [], error: "Live radio is temporarily unavailable. Try again in a moment." },
      { status: 503 },
    );
  }
}
