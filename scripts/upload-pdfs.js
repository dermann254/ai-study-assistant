import { put } from "@vercel/blob";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const MATERIALS_DIR = path.join(process.cwd(), "study materials");

async function getPdfFiles(dir) {
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...await getPdfFiles(full));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".pdf")) {
      results.push(full);
    }
  }
  return results;
}

async function main() {
  const files = await getPdfFiles(MATERIALS_DIR);
  console.log(`Found ${files.length} PDF files`);

  const uploads = [];
  for (const filePath of files) {
    const fileName = path.basename(filePath);
    const fileBuffer = fs.readFileSync(filePath);

    try {
      const blob = await put(`pdfs/${fileName}`, fileBuffer, {
        access: "public",
        contentType: "application/pdf",
        addRandomSuffix: false,
        allowOverwrite: true,
      });
      console.log(`✓ Uploaded: ${fileName} -> ${blob.url}`);
      uploads.push({ localPath: filePath, fileName, url: blob.url });
    } catch (err) {
      console.error(`✗ Failed: ${fileName} - ${err.message}`);
    }
  }

  // Save mapping for database update
  fs.writeFileSync(
    path.join(process.cwd(), "scripts", "pdf-url-mapping.json"),
    JSON.stringify(uploads, null, 2)
  );
  console.log(`\nUpload complete: ${uploads.length}/${files.length} files`);
  console.log("Mapping saved to scripts/pdf-url-mapping.json");
}

main().catch((error) => {
  console.error("Upload failed:", error);
  process.exit(1);
});
