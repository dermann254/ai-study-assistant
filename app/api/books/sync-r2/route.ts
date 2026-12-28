import { NextResponse } from "next/server";
import { apiError, originAllowed } from "@/lib/http";
import { s3 } from "@/lib/s3";
import { BUCKET } from "@/lib/s3";
import { getSupabaseServiceRole } from "@/lib/supabase";
import { getR2PublicUrl } from "@/lib/r2-public";
import { parseBookPath, parseAudioPath } from "@/lib/parse-r2-paths";

export const runtime = "nodejs";
/** List all objects recursively with pagination - returns all Key values */
async function listAllObjects(prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let continuationToken: string | undefined = undefined;

  let result: any;
  do {
    // Type assertion for ListObjectsV2Command result
    const listCmd = new (await import("@aws-sdk/client-s3")).ListObjectsV2Command({
      Bucket: BUCKET,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    });

    result = await s3.send(listCmd);
    const contents = result.Contents;

    if (contents && Array.isArray(contents)) {
      keys.push(...contents.map((o: any) => o.Key || "").filter((k: string) => !!k));
    }

    continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
  } while (result.IsTruncated && continuationToken);

  return keys;
}

export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return apiError(403, "bad_origin", "This app does not accept requests from that page.");
  }

  // This global importer uses service-role privileges; it is not a user sync.
  const adminSecret = process.env.CRON_SECRET;
  if (!adminSecret || request.headers.get("authorization") !== `Bearer ${adminSecret}`) {
    return apiError(403, "admin_required", "Catalog imports require administrator authorization.");
  }

  let supa: any = null;

  try {
    // Try to get service-role Supabase client for upsert operations
    try {
      supa = getSupabaseServiceRole();
    } catch (e: any) {
      console.error("[R2 Sync] Could not get service-role Supabase client:", (e as Error).message || "unknown");
    }
  } catch {
    console.error("[R2 Sync] Supabase unavailable");
  }

  if (!supa) return apiError(503, "catalog_unavailable", "Catalog storage is not configured.");

  const startTime = Date.now();
  let syncedPdfs = 0;
  let skippedPdfs = 0;
  let syncedAudio = 0;
  let errors = 0;

  // Collect all PDF and audio keys across all prefixes
  const prefixesToScan: string[] = [
    "pdfs/",
    "discover-cache/",
    "audio/",
  ];

  let allPdfKeys: string[] = [];
  let allAudioKeys: string[] = [];

  for (const prefix of prefixesToScan) {
    const keys = await listAllObjects(prefix);
    for (const key of keys) {
      if (key.toLowerCase().endsWith(".pdf")) {
        allPdfKeys.push(key);
      } else if (
        key.toLowerCase().endsWith(".mp3") ||
        key.toLowerCase().endsWith(".m4a") ||
        key.toLowerCase().endsWith(".wav")
      ) {
        allAudioKeys.push(key);
      }
    }
  }

  // ---- PROCESS PDFS ----
  for (const pdfKey of allPdfKeys) {
    try {
      // Parse path using shared helper
      const parsed = parseBookPath(pdfKey);
      const languageCode = parsed?.languageCode ?? "";
      const level = parsed?.level ?? "A1";
      const title = parsed?.title ?? "Unknown";

      // Build R2 public URL
      const pdfUrl = getR2PublicUrl(pdfKey);

      // Check if already exists via service role client
      let existingBook: any = null;
      try {
        if (supa) {
          const { data } = await supa.from("books").select("id, title").eq("pdf_url", pdfUrl).maybeSingle();
          existingBook = data;
        }
      } catch (e: any) {
        // Ignore, will try regular client below
      }

      // Upsert using service role client (deterministic insert with r2_key)
      if (!existingBook && supa) {
        try {
          const { data: upsertData, error } = await supa.from("books").upsert(
            {
              id: pdfKey, // use key as id for deterministic upsert
              title,
              language_code: languageCode,
              level,
              pdf_url: pdfUrl,
              r2_key: pdfKey,
              source: "r2",
            },
            { onConflict: "r2_key" }
          );
          if (!error) {
            syncedPdfs++;
            continue;
          } else {
            errors++;
            console.error("[R2 Sync] upsert error for", pdfKey, ":", error.message);
          }
        } catch (e: any) {
          console.error("[R2 Sync] Service-role upsert error:", (e as Error).message);
        }
      }
    } catch (e: any) {
      console.error("[R2 Sync] Error processing PDF key", pdfKey, ":", (e as Error).message);
      errors++;
    }
  }

  // ---- PROCESS AUDIO TRACKS ----
  // Group audio keys by book slug (folder name under audio/)
  const audioByBook: Record<string, { languageCode: string; slug: string; tracks: string[] }> = {};

  for (const audioKey of allAudioKeys) {
    // Parse audio path using shared helper
    const parsed = parseAudioPath(audioKey);
    if (!parsed) continue;

    if (!audioByBook[parsed.slug]) {
      audioByBook[parsed.slug] = { languageCode: parsed.languageCode, slug: parsed.slug, tracks: [] };
    }
    audioByBook[parsed.slug].tracks.push(audioKey);
  }

  // For each audio folder, find matching book and insert tracks
  for (const [slug, { languageCode, tracks }] of Object.entries(audioByBook)) {
    try {
      // Normalize slug: strip "Audios" or " Audios" suffix to get book name
      const bookName = slug.replace(/\s*audios?\s*$/i, "").trim();

      // Single query with service-role client
      let matchedBook: any = null;
      try {
        const serviceSupa = getSupabaseServiceRole();
        const { data: books } = await (serviceSupa as any).from("books").select("*").eq("language_code", languageCode);
        if (books && books.length > 0) {
          for (const b of books) {
            const normBookTitle = (b.title || "")
              .toLowerCase()
              .replace(/\.pdf$/i, "")
              .replace(/[-_]/g, " ")
              .trim();
            const normSlug = bookName.toLowerCase().replace(/[-_]/g, " ");
            // Check word overlap
            const bookWords = normBookTitle.split(" ");
            const slugWords = normSlug.split(" ");
            const shared = bookWords.filter((w: string) => slugWords.includes(w));
            if (shared.length >= 2) {
              matchedBook = b;
              break;
            }
            // Also check if slug is contained in title or vice versa
            if (normBookTitle.includes(normSlug) || normSlug.includes(normBookTitle)) {
              matchedBook = b;
              break;
            }
          }
        }
      } catch (e: any) {
        console.error("[R2 Sync] Service-role audio matching error:", (e as Error).message);
      }

      // Insert all audio tracks if matched
      if (matchedBook) {
        for (const trackKey of tracks) {
          try {
            const serviceSupa = getSupabaseServiceRole();
            const { data: existingTrack } = await (serviceSupa as any)
              .from("audio_tracks")
              .select("id")
              .eq("book_id", matchedBook.id)
              .eq("track_key", trackKey)
              .maybeSingle();

            if (!existingTrack) {
              await (serviceSupa as any).from("audio_tracks").insert({
                id: trackKey,
                book_id: matchedBook.id,
                track_key: trackKey,
                track_name: trackKey.split("/").pop() || "track",
                language_code: languageCode,
              });
              syncedAudio++;
            }
          } catch (e: any) {
            console.error("[R2 Sync] Audio track insert error:", (e as Error).message);
            errors++;
          }
        }
      } else {
        errors++; // no matching book for this audio folder
      }
    } catch (e: any) {
      console.error("[R2 Sync] Error processing audio folder", slug, ":", (e as Error).message);
      errors++;
    }
  }

  // ---- BUILD FINAL RESPONSE ----
  // Fetch the current books list from Supabase (service role) to return to UI
  let booksForUI: any[] = [];
  try {
    const supaClient = getSupabaseServiceRole();
    const { data } = await supaClient.from("books").select("id, title, language_code, level, pdf_url").order("title", { ascending: true });
    booksForUI = data || [];
  } catch (e: any) {
    console.error("[R2 Sync] Error fetching books for UI:", (e as Error).message);
  }

  return NextResponse.json({
    ok: errors === 0,
    scannedCount: allPdfKeys.length + allAudioKeys.length,
    syncedPdfs,
    skippedPdfs,
    syncedAudio,
    errors,
    message: `Synced ${syncedPdfs} PDFs (${skippedPdfs} skipped) and ${syncedAudio} audio tracks from R2 bucket`,
    books: booksForUI,
  });
}