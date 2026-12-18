import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

dotenv.config({ path: ".env.local" });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

async function main() {
  const mappingPath = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");
  if (!fs.existsSync(mappingPath)) {
    console.error("pdf-url-mapping.json not found. Run upload-pdfs.js first.");
    process.exit(1);
  }

  const mapping = JSON.parse(fs.readFileSync(mappingPath, "utf8"));

  // Build lookup by filename with NFC normalization
  const byFileName = {};
  for (const item of mapping) {
    byFileName[item.fileName.normalize("NFC")] = item.url;
  }

  // Get all materials from Supabase
  const { data: materials } = await supabase
    .from("materials")
    .select("id, title, file_path, file_name");

  console.log(`Found ${materials.length} materials in database`);

  let updated = 0;
  let notFound = 0;

  for (const mat of materials) {
    if (!mat.file_name) {
      console.log(`✗ No file_name for: ${mat.title}`);
      notFound++;
      continue;
    }
    const normName = mat.file_name.normalize("NFC");
    const url = byFileName[normName];
    if (url) {
      await supabase
        .from("materials")
        .update({ file_path: url })
        .eq("id", mat.id);
      updated++;
      console.log(`✓ ${mat.title} -> ${url}`);
    } else {
      notFound++;
      console.log(`✗ No URL for: ${mat.file_name}`);
    }
  }

  console.log(`\nUpdated: ${updated}, Not found: ${notFound}`);
}

main().catch(console.error);
