import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { OPEN_COURSEBOOKS } from "../src/config/openCoursebooks.ts";

const ACCOUNT_ID = "464ae0a3d6be942858c72bc14029a700";
const BUCKET = "ai-assistant";
const ACCESS_KEY_ID = "bb80f66d28ac6eaa14660ff777d3bd65";
const SECRET_ACCESS_KEY = "5393af9c74a8c1af7382d09f86e66d1220ecb6dd7a32de6c1dd3113c0f9498d1";
const ENDPOINT = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`;
const PUBLIC_BASE = `https://pub-9c350160de894689ab571504e596860d.r2.dev`;
const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

const s3 = new S3Client({
  endpoint: ENDPOINT,
  region: "auto",
  credentials: { accessKeyId: ACCESS_KEY_ID, secretAccessKey: SECRET_ACCESS_KEY },
  forcePathStyle: true,
});

function sanitizeKey(fileName: string): string {
  return fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]/gi, "_")
    .replace(/_+/g, "_");
}

function loadMapping(): Array<{ localPath: string; fileName: string; url: string }> {
  try {
    const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf8"));
    if (Array.isArray(mapping)) return mapping as Array<{ localPath: string; fileName: string; url: string }>;
  } catch {
    // no mapping yet
  }
  return [];
}

function saveMapping(mapping: Array<{ localPath: string; fileName: string; url: string }>): void {
  fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
}

async function downloadToFile(url: string, destPath: string): Promise<void> {
  const response = await fetch(url, { signal: AbortSignal.timeout(300_000), cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = response.body;
  if (!body) throw new Error("Empty response body.");
  const webStream = Readable.fromWeb(body as unknown as ReadableStream<Uint8Array>);
  await pipeline(webStream, fs.createWriteStream(destPath));
}

async function uploadFile(filePath: string, storageKey: string): Promise<string> {
  const objectKey = `pdfs/${storageKey}`;
  const publicUrl = `${PUBLIC_BASE}/${objectKey}`;
  const fileStream = fs.createReadStream(filePath);

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: objectKey,
    Body: fileStream as unknown as NodeJS.ReadableStream,
    ContentType: "application/pdf",
    CacheControl: "public, max-age=3600",
  });

  await s3.send(command);
  return publicUrl;
}

async function main(): Promise<void> {
  const mapping = loadMapping();
  const existingNames = new Set(mapping.map((m) => m.fileName));

  const tmpDir = path.join(os.tmpdir(), "open-coursebook-r2-uploads");
  fs.mkdirSync(tmpDir, { recursive: true });

  let uploaded = mapping.length;
  let skipped = 0;
  let failed = 0;

  for (const book of OPEN_COURSEBOOKS) {
    const { fileName, pdfUrl } = book;
    if (existingNames.has(fileName)) {
      console.log(`= Skipping (already mapped): ${fileName}`);
      skipped += 1;
      continue;
    }

    const destPath = path.join(tmpDir, sanitizeKey(fileName));
    console.log(`→ Downloading: ${fileName} from ${pdfUrl}`);

    let downloadedPath: string | null = null;
    try {
      await downloadToFile(pdfUrl, destPath);
      const stat = fs.statSync(destPath);
      const header = (await fsp.readFile(destPath)).subarray(0, 5).toString("ascii");
      if (!header.startsWith("%PDF-")) {
        throw new Error("downloaded file is not a valid PDF");
      }
      downloadedPath = destPath;
      console.log(`   ↳ ${(stat.size / 1024 / 1024).toFixed(1)} MB`);
    } catch (err) {
      console.error(`   ✗ Download failed: ${err.message}`);
      failed += 1;
      continue;
    }

    try {
      const url = await uploadFile(downloadedPath!, sanitizeKey(fileName));
      console.log(`   ✓ -> ${url}`);
      mapping.push({ localPath: downloadedPath!, fileName, url });
      uploaded += 1;
    } catch (err) {
      console.error(`   ✗ Upload failed: ${err.message}`);
      failed += 1;
    } finally {
      if (downloadedPath) {
        try { fs.rmSync(downloadedPath, { force: true }); } catch { /* ignore */ }
      }
    }

    saveMapping(mapping);
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });

  console.log(`\nDone: ${uploaded} mapped, ${skipped} skipped, ${failed} failed`);
  console.log(`Mapping saved to ${MAPPING_FILE}`);
}

main().catch((error) => {
  console.error("Upload failed:", error);
  process.exit(1);
});
