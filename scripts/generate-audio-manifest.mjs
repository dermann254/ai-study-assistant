import fs from "node:fs";
import path from "node:path";

const MATERIALS_DIR = path.join(process.cwd(), "study materials");
const LIBRARY_FILE = path.join(process.cwd(), "data", "library.json");
const MANIFEST_FILE = path.join(process.cwd(), "data", "audio-manifest.json");
const R2_PUBLIC_BASE = "https://pub-9c350160de894689ab571504e596860d.r2.dev";

const AUDIO_CONTENT_TYPES = {
  ".mp3": "audio/mpeg",
  ".wma": "audio/x-ms-wma",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
};
const PLAYABLE = new Set([".mp3", ".m4a", ".ogg", ".wav", ".aac"]);

function parseAudioFilename(filename) {
  const clean = filename.replace(/\.[^/.]+$/, "");
  const trackMatch = clean.match(/^(\d+)/);
  const track = trackMatch ? Math.max(1, Math.trunc(Number(trackMatch[1]))) : 1;
  const cdMatch = clean.match(/(?:CD[\s-]?)?(\d+)/i);
  const cd = cdMatch ? Math.max(1, Math.trunc(Number(cdMatch[1]))) : null;
  return { track, cd };
}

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

function encodeKeyPath(relative) {
  return relative.split("/").map((seg) => encodeURIComponent(seg)).join("/");
}

const lib = JSON.parse(fs.readFileSync(LIBRARY_FILE, "utf8"));
const sources = Array.isArray(lib?.sources) ? lib.sources : [];

const manifest = {};
for (const source of sources) {
  if (!source?.audio?.folder) continue;
  const folderName = source.audio.folder;
  if (folderName.includes("/") || folderName.includes("\\")) continue;
  const folderPath = path.join(MATERIALS_DIR, folderName);
  if (!fs.existsSync(folderPath)) {
    console.error("Missing folder:", folderName);
    continue;
  }
  const files = collectAudioFiles(folderPath).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }),
  );
  const tracks = files.map((filePath, index) => {
    const ext = path.extname(filePath).toLowerCase();
    const relative = path.relative(folderPath, filePath);
    const parent = path.dirname(relative);
    const name = path.basename(filePath, path.extname(filePath));
    const { track, cd } = parseAudioFilename(name);
    const key = `audio/${folderName}/${relative}`.split(path.sep).join("/");
    const url = `${R2_PUBLIC_BASE}/${encodeKeyPath(key)}`;
    return {
      index,
      name,
      group: parent === "." ? folderName : parent,
      ext,
      playable: PLAYABLE.has(ext),
      track,
      cd,
      url,
      relative: relative.split(path.sep).join("/"),
    };
  });
  manifest[source.id] = { folder: folderName, tracks };
  console.log(source.id, folderName, tracks.length);
}

fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2));
console.log("Manifest written:", MANIFEST_FILE);