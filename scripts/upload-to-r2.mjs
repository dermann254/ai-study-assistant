import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const ACCOUNT_ID = "464ae0a3d6be942858c72bc14029a700";
const BUCKET = "ai-assistant";
const ACCESS_KEY_ID = "bb80f66d28ac6eaa14660ff777d3bd65";
const SECRET_ACCESS_KEY = "5393af9c74a8c1af7382d09f86e66d1220ecb6dd7a32de6c1dd3113c0f9498d1";
const ENDPOINT = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`;
const PUBLIC_BASE = `${ENDPOINT}/${BUCKET}`;
const MATERIALS_DIR = path.join(process.cwd(), "study materials");
const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

const s3 = new S3Client({
  endpoint: ENDPOINT,
  region: "auto",
  credentials: { accessKeyId: ACCESS_KEY_ID, secretAccessKey: SECRET_ACCESS_KEY },
  forcePathStyle: true,
});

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

function loadExistingMapping() {
  try {
    return JSON.parse(fs.readFileSync(MAPPING_FILE, "utf8"));
  } catch {
    return [];
  }
}

function saveMapping(mapping) {
  fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
}

function sanitizeKey(fileName) {
  return fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]/gi, "_")
    .replace(/_+/g, "_");
}

async function uploadFile(filePath, storageKey) {
  const fileBuffer = fs.readFileSync(filePath);
  const objectKey = `pdfs/${storageKey}`;
  const publicUrl = `${PUBLIC_BASE}/${objectKey}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: objectKey,
    Body: fileBuffer,
    ContentType: "application/pdf",
    CacheControl: "public, max-age=3600",
  });

  await s3.send(command);
  return publicUrl;
}

async function main() {
  const mapping = loadExistingMapping();
  const existingNames = new Set(mapping.map((m) => normalize(m.fileName)));

  const lib = JSON.parse(await fsp.readFile(path.join(process.cwd(), "data", "library.json"), "utf8"));
  const sources = Array.isArray(lib?.sources) ? lib.sources : [];
  const fileNames = [...new Set(sources.map((s) => s.file).filter(Boolean))];

  const toUpload = [];
  let notFound = 0;
  for (const fileName of fileNames) {
    if (existingNames.has(normalize(fileName))) continue;
    const matches = findPdf(MATERIALS_DIR, fileName);
    if (matches.length === 0) {
      console.error(`✗ Not found on disk: ${fileName}`);
      notFound += 1;
      continue;
    }
    const stat = fs.statSync(matches[0]);
    toUpload.push({ fileName, filePath: matches[0], size: stat.size });
  }

  toUpload.sort((a, b) => a.size - b.size);

  console.log(`Found ${toUpload.length} files to upload (sorted by size)`);
  console.log(`Already in mapping: ${mapping.length}`);
  console.log(`Not found on disk: ${notFound}`);

  let uploaded = mapping.length;
  let failed = 0;

  for (const { fileName, filePath, size } of toUpload) {
    const storageKey = sanitizeKey(fileName);
    const timeoutMs = Math.max(600000, Math.ceil((size / 1024 / 1024) * 300000));
    console.log(`→ Uploading: ${fileName} (${(size / 1024 / 1024).toFixed(1)} MB)`);

    let success = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        const url = await uploadFile(filePath, storageKey);

        clearTimeout(timeoutId);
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
      console.log(`   ⚠ Skipping ${fileName}`);
    }

    saveMapping(mapping);
  }

  console.log(`\nDone: ${uploaded} uploaded, ${failed} failed`);
  console.log(`Mapping saved to ${MAPPING_FILE}`);
}

main().catch((error) => {
  console.error("Upload failed:", error);
  process.exit(1);
});
