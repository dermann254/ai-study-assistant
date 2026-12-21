import fs from "node:fs";
import path from "node:path";

const FILE = path.join(process.cwd(), "lib", "materials-store.ts");
const PUBLIC_BASE = "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant";

function sanitizeKey(fileName) {
  return fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]/gi, "_")
    .replace(/_+/g, "_");
}

let content = fs.readFileSync(FILE, "utf8");

// Replace all Vercel Blob URLs with R2 URLs
const blobRegex = /https:\/\/wyaylpmrrb5unfte\.public\.blob\.vercel-storage\.com\/pdfs\/([^"]+)/g;
let match;
let count = 0;

content = content.replace(blobRegex, (match, encodedName) => {
  // Decode the URL-encoded filename back to original
  const originalName = decodeURIComponent(encodedName);
  const storageKey = `pdfs/${sanitizeKey(originalName)}`;
  count++;
  return `${PUBLIC_BASE}/${storageKey}`;
});

fs.writeFileSync(FILE, content);
console.log(`Replaced ${count} Vercel Blob URLs with R2 URLs`);
