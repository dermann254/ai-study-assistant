/**
 * Seed Supabase with library data from data/library.json.
 * Run with: node scripts/seed-supabase.js
 */
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.join(process.cwd(), ".env.local") });

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error("Missing Supabase env vars");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

async function main() {
  // Check if already seeded
  const { count } = await supabase
    .from("materials")
    .select("*", { count: "exact", head: true })
    .eq("scope", "builtin");
  if (count ?? 0 > 0) {
    console.log(`Already seeded: ${count} materials.`);
    return;
  }

  // Load library.json
  const libPath = path.join(process.cwd(), "data", "library.json");
  let library;
  try {
    library = JSON.parse(fs.readFileSync(libPath, "utf8"));
  } catch (e) {
    console.error("Could not read library.json:", e.message);
    process.exit(1);
  }

  const sources = Array.isArray(library?.sources) ? library.sources : [];
  console.log(`Seeding ${sources.length} materials...`);

  const now = new Date().toISOString();
  let inserted = 0;
  let failed = 0;

  for (const source of sources) {
    try {
      const filePath = path.join("study materials", String(source.file ?? ""));
      const category =
        source.kind === "coursebook"
          ? "Coursebook"
          : source.kind === "workbook"
            ? "Workbook"
            : source.kind === "grammar"
              ? "Grammar"
              : source.kind === "teacher"
                ? "Coursebook"
                : "Vocabulary";
      const chapters = Array.isArray(source.topics)
        ? source.topics.map((t) => ({ title: t.title, pageStart: t.pageStart, pageEnd: t.pageEnd }))
        : [];

      await supabase.from("materials").insert({
        id: `builtin_${source.id}`,
        owner_user_id: null,
        scope: "builtin",
        target_language: "de",
        title: String(source.title),
        series_name: String(source.title).split("·")[0].trim() || String(source.title),
        cefr_level: String(source.level ?? "ALL"),
        sequence_order: Number(source.order ?? 0) || null,
        category,
        chapters: JSON.stringify(chapters),
        summary: `Imported from built-in library. ${source.badges?.join(", ") ?? ""}`.trim(),
        file_path: filePath,
        file_name: String(source.file ?? ""),
        file_size: Number(source.sizeBytes ?? 0),
        mtime_ms: 0,
        fingerprint: `${source.file ?? source.id}|0|0`,
        audio_folder: source.audio?.folder ?? null,
        audio_track_count: Number(source.audio?.trackCount ?? 0),
        page_count: Number(source.pageCount ?? 0) || 1,
        status: String(source.status ?? "ready"),
        cover_url: source.cover ?? null,
        created_at: now,
        updated_at: now,
      });
      inserted++;
    } catch (e) {
      failed++;
      console.warn(`Failed to insert ${source.id}:`, e.message);
    }
  }

  console.log(`Done: ${inserted} inserted, ${failed} failed.`);
}

main().catch((e) => {
  console.error("Seed failed:", e);
  process.exit(1);
});
