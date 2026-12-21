import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { dbSelectWhere } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const url = new URL(request.url);
  const language = url.searchParams.get("language");
  const level = url.searchParams.get("level");

  const conditions: [string, any][] = [];
  if (language) conditions.push(["target_language", language]);
  if (level) conditions.push(["cefr_level", level]);
  const rows = await dbSelectWhere(
    "users",
    "id, display_name, target_language, cefr_level, is_public_profile, updated_at",
    conditions,
    { column: "updated_at", ascending: false },
    20,
  );
  const now = Date.now();
  const ONLINE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
  const learners = rows.map((row: any) => {
    const updatedAt = row.updated_at ? new Date(row.updated_at).getTime() : 0;
    return {
      id: String(row.id),
      displayName: String(row.display_name),
      targetLanguage: String(row.target_language),
      cefrLevel: String(row.cefr_level),
      isPublic: Boolean(row.is_public_profile),
      isOnline: updatedAt > 0 && now - updatedAt < ONLINE_WINDOW_MS,
    };
  });
  return NextResponse.json({ learners });
}
