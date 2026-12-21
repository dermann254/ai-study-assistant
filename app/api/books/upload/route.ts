import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { getLanguage, LANGUAGES } from "@/lib/languages";
import { s3Upload, s3PresignedUrl } from "@/lib/s3";
import { upsertMaterial } from "@/lib/materials-store";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILE_BYTES = 300 * 1024 * 1024;

function languageName(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // Accept a language code (e.g. "fr") or a language name (e.g. "French").
  const byCode = getLanguage(trimmed);
  if (byCode) return byCode.name;
  const byName = LANGUAGES.find((l) => l.name.toLowerCase() === trimmed.toLowerCase());
  if (byName) return byName.name;
  return trimmed;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  const user = await getCurrentUser();
  if (!user) return apiError(401, "not_authenticated", "Log in or continue as guest to upload books.");

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, "invalid_form", "The request was not valid form data.");
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return apiError(400, "missing_file", "Upload a PDF file in the 'file' field.");
  if (file.size > MAX_FILE_BYTES) return apiError(413, "file_too_large", "The PDF is too large.");

  const language = languageName(formData.get("language")?.toString() ?? null) ?? user.targetLanguage;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `user-uploads/${user.id}/${safeName}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const contentType = file.type ?? "application/pdf";

  try {
    await s3Upload(key, bytes, contentType);
  } catch (error) {
    return apiError(500, "upload_failed", error instanceof Error ? error.message : "Could not upload the file to storage.");
  }

  try {
    await upsertMaterial(key, "user", user.id, language, contentType);
  } catch (error) {
    return apiError(500, "classify_failed", error instanceof Error ? error.message : "Could not classify the uploaded book.");
  }

  const fileUrl = await s3PresignedUrl(key);
  return NextResponse.json({ ok: true, key, fileUrl, targetLanguage: language ?? null });
}
