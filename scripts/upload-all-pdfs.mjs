import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { execSync } from "node:child_process";

const MATERIALS_DIR = path.join(process.cwd(), "study materials");
const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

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

function alreadyUploaded(mapping, fileName) {
  return mapping.some((m) => normalize(m.fileName) === normalize(fileName));
}

function timeoutForSize(sizeBytes) {
  // ~22 KB/s upload speed, add 50% buffer, minimum 10 min, max 90 min
  const seconds = Math.max(600, Math.min(5400, Math.ceil((sizeBytes / 1024 / 1024) * 3)));
  return seconds * 1000;
}

async function main() {
  const lib = JSON.parse(await fsp.readFile(path.join(process.cwd(), "data", "library.json"), "utf8"));
  const sources = Array.isArray(lib?.sources) ? lib.sources : [];
  const fileNames = [...new Set(sources.map((s) => s.file).filter(Boolean))];

  let mapping = [];
  try {
    mapping = JSON.parse(await fsp.readFile(MAPPING_FILE, "utf8"));
  } catch {}

  const fileInfos = [];
  for (const fileName of fileNames) {
    if (alreadyUploaded(mapping, fileName)) continue;
    const matches = findPdf(MATERIALS_DIR, fileName);
    if (matches.length === 0) {
      console.error(`✗ Not found on disk: ${fileName}`);
      continue;
    }
    const stat = fs.statSync(matches[0]);
    fileInfos.push({ fileName, filePath: matches[0], size: stat.size });
  }
  fileInfos.sort((a, b) => a.size - b.size);

  console.log(`Found ${fileInfos.length} files to upload (sorted by size)`);
  console.log(`Already uploaded: ${mapping.length}`);

  let uploaded = mapping.length;
  let failed = 0;

  for (const { fileName, filePath, size } of fileInfos) {
    const timeout = timeoutForSize(size);
    console.log(`→ Uploading: ${fileName} (${(size / 1024 / 1024).toFixed(1)} MB, timeout ${Math.round(timeout / 60000)} min)`);

    let success = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const output = execSync(
          `vercel blob put "${filePath}" --access public --force --pathname "pdfs/${fileName}" --content-type "application/pdf" --no-multipart`,
          { encoding: "utf8", timeout, maxBuffer: 10 * 1024 * 1024 }
        );
        const urlMatch = output.match(/https?:\/\/[^\s]+/);
        const url = urlMatch ? urlMatch[0] : "";
        console.log(`   ✓ -> ${url}`);

        mapping.push({ localPath: filePath, fileName, url });
        uploaded += 1;
        success = true;
        break;
      } catch (err) {
        console.error(`   ✗ Attempt ${attempt} failed: ${err.message}`);
        if (attempt < 3) {
          console.log(`   Retrying in 10 seconds...`);
          await new Promise((r) => setTimeout(r, 10000));
        }
      }
    }

    if (!success) {
      failed += 1;
      console.log(`   ⚠ Skipping ${fileName}, will try again later`);
    }

    await fsp.writeFile(MAPPING_FILE, JSON.stringify(mapping, null, 2));
  }

  console.log(`\nDone: ${uploaded} uploaded, ${failed} failed`);
  console.log(`Mapping saved to ${MAPPING_FILE}`);
}

main().catch((error) => {
  console.error("Upload failed:", error);
  process.exit(1);
});
