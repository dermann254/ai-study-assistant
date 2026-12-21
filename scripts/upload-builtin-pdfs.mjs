import { put } from "@vercel/blob";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

const MATERIALS_DIR = path.join(process.cwd(), "study materials");
const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

function readEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  try {
    const text = fs.readFileSync(envPath, "utf8");
    const env = {};
    for (const line of text.split("\n")) {
      const match = line.match(/^([^=]+)=(.*)$/);
      if (match) {
        let value = match[2].trim();
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        env[match[1].trim()] = value;
      }
    }
    return env;
  } catch {
    return {};
  }
}

function normalize(name) {
  return name.normalize("NFC");
}

function findPdf(root, targetName) {
  const targetNorm = normalize(targetName);
  const results = [];
  const walk = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && normalize(entry.name) === targetNorm) {
        results.push(full);
      }
    }
  };
  walk(root);
  return results;
}

async function main() {
  const env = readEnvLocal();
  const token = env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    console.error("BLOB_READ_WRITE_TOKEN not found in .env.local");
    process.exit(1);
  }

  const lib = JSON.parse(await fsp.readFile(path.join(process.cwd(), "data", "library.json"), "utf8"));
  const sources = Array.isArray(lib?.sources) ? lib.sources : [];
  const fileNames = [...new Set(sources.map((s) => s.file).filter(Boolean))];
  console.log(`Looking for ${fileNames.length} PDF files referenced in library.json`);

  const uploads = [];
  let failed = 0;

  for (const fileName of fileNames) {
    const matches = findPdf(MATERIALS_DIR, fileName);
    if (matches.length === 0) {
      console.error(`✗ Not found on disk: ${fileName}`);
      failed += 1;
      continue;
    }
    const filePath = matches[0];
    const stat = fs.statSync(filePath);
    console.log(`→ Uploading: ${fileName} (${(stat.size / 1024 / 1024).toFixed(1)} MB)`);

    try {
      const fileStream = fs.createReadStream(filePath);
      const blob = await put(`pdfs/${fileName}`, fileStream, {
        access: "public",
        contentType: "application/pdf",
        addRandomSuffix: false,
        allowOverwrite: true,
        token,
      });
      console.log(`   ✓ -> ${blob.url}`);
      uploads.push({ localPath: filePath, fileName, url: blob.url });
    } catch (err) {
      console.error(`   ✗ Failed: ${fileName} - ${err.message}`);
      failed += 1;
    }
  }

  await fsp.writeFile(MAPPING_FILE, JSON.stringify(uploads, null, 2));
  console.log(`\nUpload complete: ${uploads.length}/${fileNames.length} files, ${failed} failed`);
  console.log(`Mapping saved to ${MAPPING_FILE}`);
}

main().catch((error) => {
  console.error("Upload failed:", error);
  process.exit(1);
});
