import { NextRequest, NextResponse } from "next/server";
import { getNvidiaConfig } from "@/lib/ai";
import { audioManifest } from "@/lib/audio-manifest";
import { apiError, originAllowed, readJson } from "@/lib/http";

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  try {
    if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
    const parsedBody = await readJson(request);
    if (!parsedBody.ok || !parsedBody.data || typeof parsedBody.data !== "object" || Array.isArray(parsedBody.data)) return apiError(400, "invalid_json", "Provide a JSON object.");
    const { bookSlug, track, pageText, languageCode, languageName } = parsedBody.data as Record<string, unknown>;
    if (typeof bookSlug !== "string" || typeof track !== "string" || !bookSlug.trim() || !track.trim()) return apiError(400, "missing_params", "bookSlug and track must be nonempty strings.");
    if ((pageText !== undefined && typeof pageText !== "string") || (languageCode !== undefined && typeof languageCode !== "string") || (languageName !== undefined && typeof languageName !== "string")) return apiError(400, "invalid_params", "Text and language fields must be strings.");
    if (bookSlug.length > 200 || track.length > 40 || (typeof pageText === "string" && pageText.length > 12000)) return apiError(400, "invalid_params", "Track context is too long.");

    if (!bookSlug || !track) {
      return NextResponse.json({ error: { code: "missing_params", message: "bookSlug and track are required" } }, { status: 400 });
    }

    // Tier 1: Check R2 for existing MP3
    // Search R2 bucket for matching MP3
    const r2Url = await findR2Audio(bookSlug, track);
    if (r2Url) {
      return NextResponse.json({ source: "r2", audioUrl: r2Url, badge: "✓ Original Book Audio (R2)" });
    }

    // Tier 2: AI multi-speaker dialogue reconstruction
    const cfg = getNvidiaConfig();
    if (!cfg.apiKey) {
      return NextResponse.json({ error: { code: "no_api_key", message: "AI not configured" } }, { status: 503 });
    }

    // Reconstruct dialogue using NVIDIA VL model
    const systemPrompt = `You are an expert language teacher. Reconstruct the exact native multi-speaker listening script for a textbook exercise. The target language is ${languageName} (${languageCode}). Write the dialogue in ${languageName} only. Include character names as speakers. Output valid JSON with: { "speakers": [{"name": "string", "gender": "male"|"female", "lines": ["string"]}], "transcript": "string" }.`;

    const userPrompt = `Book: ${bookSlug}, Track: ${track}
Page text context: ${pageText || "No text available"}

Reconstruct the multi-speaker dialogue for this listening exercise. Include all speakers and their lines. The transcript should be the full dialogue text.`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60_000);

    try {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
          top_p: 0.95,
          max_tokens: 2048,
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        return NextResponse.json({ error: { code: "ai_failed", message: text || "AI request failed" } }, { status: 502 });
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        return NextResponse.json({ error: { code: "no_content", message: "No AI response" } }, { status: 502 });
      }

      // Parse JSON from content
      let parsed: { speakers?: { name: string; gender: string; lines: string[] }[]; transcript?: string };
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content);
      } catch {
        parsed = { speakers: [], transcript: content };
      }

      return NextResponse.json({
        source: "ai",
        badge: "✨ AI Reconstructed Track (Upload MP3 to R2 for original)",
        speakers: parsed.speakers || [],
        transcript: parsed.transcript || "",
      });
    } catch (e) {
      clearTimeout(timer);
      return NextResponse.json({ error: { code: "ai_error", message: e instanceof Error ? e.message : "Unknown error" } }, { status: 502 });
    }
  } catch (e) {
    return NextResponse.json({ error: { code: "server_error", message: e instanceof Error ? e.message : "Unknown error" } }, { status: 500 });
  }
}

async function findR2Audio(bookSlug: string, track: string): Promise<string | null> {
  const entry = (audioManifest as any)?.[bookSlug];
  if (!entry?.tracks) return null;

  const cdMatch = track.match(/^(\d+)[.\-\s](\d+)$/);
  const trackNum = cdMatch ? Number(cdMatch[2]) : parseInt(track.replace(/[^0-9]/g, ""), 10);
  const cdNum = cdMatch ? Number(cdMatch[1]) : null;

  const found = entry.tracks.find((t: any) => {
    if (!t.playable || t.ext !== ".mp3") return false;
    if (cdNum !== null && t.cd !== cdNum) return false;
    return t.track === trackNum;
  });

  return found?.url ?? null;
}