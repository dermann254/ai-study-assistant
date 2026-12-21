export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { nvidiaJsonCompletion, extractJsonFromReply } from "@/lib/nvidia";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded !== "") {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp !== "") {
    return realIp;
  }
  return "unknown";
}

interface LiveExamSession {
  id: string;
  examDate: string;
  registrationPeriod: string;
  level: string;
  format: string;
  fee: string;
  availability: "Open" | "Limited" | "Check Portal";
  sourceUrl: string;
}

interface CacheEntry {
  sessions: LiveExamSession[];
  fallbackNote?: string;
  sourceUrl: string;
  timestamp: number;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const cache = new Map<string, CacheEntry>();

function cacheKey(examBodyId: string, level: string, city: string): string {
  return `${examBodyId}:${level}:${city}`;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(req: NextRequest) {
  // Rate limit: 10 live-date requests per minute per IP (calls external AI)
  const ip = getClientIp(req);
  const rl = await checkRateLimit(`live-dates:${ip}`, 10, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: { code: "rate_limited", message: "Too many requests. Try again later.", retryable: true } },
      { status: 429 },
    );
  }
  try {
    const body = await req.json();
    const examBodyId = typeof body.examBodyId === "string" ? body.examBodyId.trim() : "";
    const examBodyName = typeof body.examBody === "string" ? body.examBody.trim() : "";
    const level = typeof body.level === "string" ? body.level.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";
    const sourceUrl = typeof body.sourceUrl === "string" ? body.sourceUrl.trim() : "";

    if (!examBodyId || !level || !city) {
      return NextResponse.json(
        { error: "Missing required fields: examBodyId, level, city" },
        { status: 400 },
      );
    }

    const key = cacheKey(examBodyId, level, city);

    // Check cache first
    const cached = cache.get(key);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({
        sessions: cached.sessions,
        fallbackNote: cached.fallbackNote,
        sourceUrl: cached.sourceUrl,
        cached: true,
      });
    }

    if (!sourceUrl) {
      return NextResponse.json(
        { error: "Missing sourceUrl for exam body" },
        { status: 400 },
      );
    }

    // Fetch official page
    let pageText = "";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(sourceUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.9",
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const html = await res.text();
      pageText = stripHtml(html).slice(0, 15000);
    } catch (fetchErr) {
      console.error("[live-dates] fetch failed:", fetchErr);
      pageText = "";
    }

    // If page text is empty or too short, return fallback
    if (!pageText || pageText.length < 100) {
      const fallbackNote =
        "Live calendar requires interactive selection on the official portal. The page could not be loaded or contains no readable exam dates.";
      const entry: CacheEntry = {
        sessions: [],
        fallbackNote,
        sourceUrl,
        timestamp: Date.now(),
      };
      cache.set(key, entry);
      return NextResponse.json({
        sessions: [],
        fallbackNote,
        sourceUrl,
        cached: false,
      });
    }

    // Extract structured sessions via Nemotron
    const systemPrompt = `You are an exam date extraction assistant. Given the text of an official exam center webpage and a target exam body, level, and city, extract all real upcoming exam sessions found in the page text.

Return ONLY valid JSON with this exact structure:
{
  "sessions": [
    {
      "id": "unique-id",
      "examDate": "YYYY-MM-DD or readable date range",
      "registrationPeriod": "e.g. Open until 15 Feb 2027",
      "level": "the level",
      "format": "e.g. Full Exam (All 4 Modules) or Digital",
      "fee": "extracted fee if listed, else empty string",
      "availability": "Open" | "Limited" | "Check Portal",
      "sourceUrl": "${sourceUrl}"
    }
  ],
  "fallbackNote": "optional note if no dates found or portal is JS-gated"
}

Rules:
- ONLY extract real upcoming dates explicitly found in the page text. Never invent or guess dates.
- If the page requires an interactive login or JS widget that hides dates from static HTML, return sessions: [] with fallbackNote: "Live calendar requires interactive selection on the official portal".
- If no upcoming dates are found, return sessions: [] with an appropriate fallbackNote.
- Do not include past dates.
- Keep examDate as ISO YYYY-MM-DD when a specific date is given; use a readable string for ranges.
- availability should be "Open" if registration appears open, "Limited" if seats are limited, "Check Portal" if unclear.`;

    const userPrompt = `Exam Body: ${examBodyName || examBodyId}
Level: ${level}
City: ${city}
Source URL: ${sourceUrl}

Page text:
${pageText}`;

    let sessions: LiveExamSession[] = [];
    let fallbackNote: string | undefined;

    try {
      const raw = await nvidiaJsonCompletion(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        2000,
        { model: "nvidia/nemotron-3.5-super-vl-120b-a12b", timeoutMs: 30000 },
      );
      const jsonStr = extractJsonFromReply(raw);
      const parsed = JSON.parse(jsonStr) as {
        sessions?: LiveExamSession[];
        fallbackNote?: string;
      };
      sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
      fallbackNote = parsed.fallbackNote;
    } catch (aiErr) {
      console.error("[live-dates] AI parsing failed:", aiErr);
      fallbackNote =
        "Could not parse exam dates from the official page. Please check the portal directly.";
    }

    // If no sessions found, set fallback note
    if (sessions.length === 0 && !fallbackNote) {
      fallbackNote =
        "No upcoming exam dates found on the official page. Please check the portal directly.";
    }

    // Cache result
    const entry: CacheEntry = {
      sessions,
      fallbackNote,
      sourceUrl,
      timestamp: Date.now(),
    };
    cache.set(key, entry);

    return NextResponse.json({
      sessions,
      fallbackNote,
      sourceUrl,
      cached: false,
    });
  } catch (err) {
    console.error("[live-dates] error:", err);
    return NextResponse.json(
      { error: "Failed to fetch live exam dates" },
      { status: 500 },
    );
  }
}
