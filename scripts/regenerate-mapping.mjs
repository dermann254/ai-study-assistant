import fs from "node:fs";
import path from "node:path";

const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");
const PUBLIC_BASE = "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant";

function sanitizeKey(fileName) {
  return fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]/gi, "_")
    .replace(/_+/g, "_");
}

const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf8"));

for (const entry of mapping) {
  const storageKey = `pdfs/${sanitizeKey(entry.fileName)}`;
  entry.url = `${PUBLIC_BASE}/${storageKey}`;
}

fs.writeFileSync(MAPPING_FILE, JSON.stringify(mapping, null, 2));
console.log(`Regenerated ${mapping.length} URLs with R2 base`);
