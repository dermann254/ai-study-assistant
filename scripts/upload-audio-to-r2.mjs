import fs from "node:fs";
import path from "node:path";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";

const ACCOUNT_ID = "464ae0a3d6be942858c72bc14029a700";
const BUCKET = "ai-assistant";
const ACCESS_KEY_ID = "bb80f66d28ac6eaa14660ff777d3bd65";
const SECRET_ACCESS_KEY = "5393af9c74a8c1af7382d09f86e66d1220ecb6dd7a32de6c1dd3113c0f9498d1";
const ENDPOINT = `https://${ACCOUNT_ID}.r2.cloudflarestorage.com`;
const MATERIALS_DIR = path.join(process.cwd(), "study materials");
const MANIFEST_FILE = path.join(process.cwd(), "data", "audio-manifest.json");

const s3 = new S3Client({
  endpoint: ENDPOINT,
  region: "auto",
  credentials: { accessKeyId: ACCESS_KEY_ID, secretAccessKey: SECRET_ACCESS_KEY },
  forcePathStyle: true,
});

const AUDIO_CONTENT_TYPES = {
  ".mp3": "audio/mpeg",
  ".wma": "audio/x-ms-wma",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
};

function collectAudioFiles(dir, base = dir) {
  const result = [];
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return result; }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...collectAudioFiles(full, base));
    else if (entry.isFile() && AUDIO_CONTENT_TYPES[path.extname(entry.name).toLowerCase()]) result.push(full);
  }
  return result;
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, "utf8"));
const tasks = [];
for (const [sourceId, entry] of Object.entries(manifest)) {
  const folderName = entry.folder;
  const folderPath = path.join(MATERIALS_DIR, folderName);
  if (!fs.existsSync(folderPath)) { console.error("Missing folder", folderName); continue; }
  const files = collectAudioFiles(folderPath).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  files.forEach((filePath, index) => {
    const relative = path.relative(folderPath, filePath).split(path.sep).join("/");
    const key = `audio/${folderName}/${relative}`.split(path.sep).join("/");
    tasks.push({ filePath, key, size: fs.statSync(filePath).size });
  });
}

console.log("Total files to process:", tasks.length);

let done = 0, skipped = 0, failed = 0;
const CONCURRENCY = 4;
const queue = [...tasks];

async function exists(key) {
  try { await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key })); return true; } catch { return false; }
}

async function uploadOne(task) {
  if (await exists(task.key)) { skipped++; done++; return; }
  const ext = path.extname(task.key).toLowerCase();
  const ct = AUDIO_CONTENT_TYPES[ext] || "application/octet-stream";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const buf = fs.readFileSync(task.filePath);
      await s3.send(new PutObjectCommand({
        Bucket: BUCKET,
        Key: task.key,
        Body: buf,
        ContentType: ct,
        CacheControl: "public, max-age=31536000",
      }));
      done++;
      if (done % 25 === 0) console.log(`Progress: ${done}/${tasks.length} (skipped ${skipped}, failed ${failed})`);
      return;
    } catch (err) {
      if (attempt < 3) { await new Promise(r => setTimeout(r, 5000 * attempt)); }
      else { failed++; done++; console.error("FAIL", task.key, err.message); }
    }
  }
}

async function worker() {
  while (queue.length) {
    const task = queue.shift();
    if (!task) break;
    await uploadOne(task);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
console.log(`Done: total ${tasks.length}, skipped ${skipped}, failed ${failed}`);