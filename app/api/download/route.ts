import { NextResponse } from "next/server";
import { apiError } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { dbSelectOne } from "@/lib/db";
import { s3PresignedUrl } from "@/lib/s3";
import { uploadDisplayName } from "@/lib/upload-chunks";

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

  // Use the saved original file name; the storage key keeps its unique prefix.
  const fileName = uploadDisplayName(material.file_name, key);
  const asciiName = fileName.replace(/[\r\n"]/g, "_").replace(/[^\x20-\x7E]/g, "_");
  const disposition = `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
  const url = await s3PresignedUrl(key, 3600, disposition);
  return NextResponse.json({ url });
}
