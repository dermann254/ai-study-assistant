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
  const targetFile = process.argv[2];
  if (!targetFile) {
    console.error("Usage: node scripts/upload-one.mjs <filename>");
    process.exit(1);
  }

  const env = readEnvLocal();
  const token = env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    console.error("BLOB_READ_WRITE_TOKEN not found in .env.local");
    process.exit(1);
  }

  const matches = findPdf(MATERIALS_DIR, targetFile);
  if (matches.length === 0) {
    console.error(`✗ Not found on disk: ${targetFile}`);
    process.exit(1);
  }
  const filePath = matches[0];
  const stat = fs.statSync(filePath);
  console.log(`→ Uploading: ${targetFile} (${(stat.size / 1024 / 1024).toFixed(1)} MB)`);

  try {
    const fileBuffer = fs.readFileSync(filePath);
    const blob = await put(`pdfs/${targetFile}`, fileBuffer, {
      access: "public",
      contentType: "application/pdf",
      addRandomSuffix: false,
      allowOverwrite: true,
      token,
    });
    console.log(`   ✓ -> ${blob.url}`);

    // Load existing mapping, add, save
    let mapping = [];
    try {
      mapping = JSON.parse(await fsp.readFile(MAPPING_FILE, "utf8"));
    } catch {}
    mapping = mapping.filter((m) => m.fileName !== targetFile);
    mapping.push({ localPath: filePath, fileName: targetFile, url: blob.url });
    await fsp.writeFile(MAPPING_FILE, JSON.stringify(mapping, null, 2));
    console.log(`   Mapping updated. Total: ${mapping.length}`);
  } catch (err) {
    console.error(`   ✗ Failed: ${targetFile} - ${err.message}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Upload failed:", error);
  process.exit(1);
});
