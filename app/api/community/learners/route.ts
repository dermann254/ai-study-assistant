import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const url = new URL(request.url);
  const language = url.searchParams.get("language");
  const level = url.searchParams.get("level");

  const sb = getDb();
  let qb = sb.from("users").select("id, display_name, target_language, cefr_level, is_public_profile, updated_at");
  if (language) qb = qb.eq("target_language", language);
  if (level) qb = qb.eq("cefr_level", level);
  qb = qb.order("updated_at", { ascending: false }).limit(20);
  const { data: rows, error } = await qb;
  if (error) throw error;
  const learners = (rows ?? []).map((row: any) => ({
    id: String(row.id),
    displayName: String(row.display_name),
    targetLanguage: String(row.target_language),
    cefrLevel: String(row.cefr_level),
    isPublic: Boolean(row.is_public_profile),
  }));
  return NextResponse.json({ learners });
}
