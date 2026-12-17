import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { apiError, originAllowed } from "@/lib/http";
import { getCurrentUser } from "@/lib/auth";
import { ensureUserMaterialsDir } from "@/lib/db";
import { upsertMaterial } from "@/lib/materials-store";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILE_BYTES = 300 * 1024 * 1024;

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

  const dir = ensureUserMaterialsDir(user.id);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const filePath = path.join(dir, safeName);
  const bytes = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(filePath, bytes);

  try {
    await upsertMaterial(filePath, "user", user.id);
  } catch (error) {
    return apiError(500, "classify_failed", error instanceof Error ? error.message : "Could not classify the uploaded book.");
  }
  return NextResponse.json({ ok: true, filePath });
}
