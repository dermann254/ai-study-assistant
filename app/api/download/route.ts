import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { dbSelectOne } from "@/lib/db";
import { s3PresignedUrl } from "@/lib/s3";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");
  if (!key) {
    return apiError(400, "missing_key", "Provide a file key.");
  }

  const user = await getCurrentUser();
  if (!user) {
    return apiError(401, "not_authenticated", "Log in or continue as guest to download files.");
  }

  const material = await dbSelectOne("user_materials", "*", "key", key, "user_id", user.id);
  if (!material) {
    return apiError(404, "pdf_not_found", "PDF file not found.");
  }

  const fileName = key.split("/").pop() ?? key;
  const url = await s3PresignedUrl(key, 3600, `attachment; filename="${fileName}"`);
  return NextResponse.json({ url });
}
