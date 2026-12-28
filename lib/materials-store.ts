import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { dbInsert, dbSelect, isDbConfigured } from "@/lib/db";
import rawLibrary from "@/data/library.json";
import { getLanguage, LANGUAGES, languageRefFromCode } from "@/lib/languages";
import type { LibrarySource, TopicSummary } from "@/lib/types";
import { uploadDisplayName } from "@/lib/upload-chunks";

const BUILTIN_ROOT = path.join(process.cwd(), "study materials");
const AUDIO_EXTENSIONS = new Set([".mp3", ".wma", ".m4a", ".ogg", ".wav", ".aac", ".flac"]);

const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

function loadUrlMap(): Record<string, string> {
  const hardcoded: Record<string, string> = {
    "B1-B2_Deutsch_Uebungen_Teil 1.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/B1-B2_Deutsch_Uebungen_Teil_1.pdf",
    "B1-B2_Deutsch_Uebungen_Teil 2.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/B1-B2_Deutsch_Uebungen_Teil_2.pdf",
    "B2-C1_Deutsch_Uebungen_Teil 1.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/B2-C1_Deutsch_Uebungen_Teil_1.pdf",
    "B2-C1_Deutsch_Uebungen_Teil 2.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/B2-C1_Deutsch_Uebungen_Teil_2.pdf",
    "C1-C2_Deutsch_Uebungen_Teil 1.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/C1-C2_Deutsch_Uebungen_Teil_1.pdf",
    "C1-C2_Deutsch_Uebungen_Teil 2.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/C1-C2_Deutsch_Uebungen_Teil_2.pdf",
    "C2-und-darueber-hinaus_Deutsch_Uebungen_Teil 1.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/C2-und-darueber-hinaus_Deutsch_Uebungen_Teil_1.pdf",
    "C2-und-darueber-hinaus_Deutsch_Uebungen_Teil 2.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/C2-und-darueber-hinaus_Deutsch_Uebungen_Teil_2.pdf",
    "A2-B1_Deutsch_Uebungen_Teil 2.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/A2-B1_Deutsch_Uebungen_Teil_2.pdf",
    "German Grammar with 420 exercises with answers (4th edition).pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/German_Grammar_with_420_exercises_with_answers_4th_edition_.pdf",
    "A2-B1_Deutsch-Übungen  Teil 1.pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/A2-B1_Deutsch-Ubungen_Teil_1.pdf",
    "Treffpunkt_Deutsch_als_Zweitsprache_für_Alltag_und_Beruf_Übungsbuch (3).pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/Treffpunkt_Deutsch_als_Zweitsprache_fur_Alltag_und_Beruf_Ubungsbuch_3_.pdf",
    "Treffpunkt_Deutsch_als_Zweitsprache_für_Alltag_und_Beruf_Übungsbuch (4).pdf": "https://pub-9c350160de894689ab571504e596860d.r2.dev/pdfs/Treffpunkt_Deutsch_als_Zweitsprache_fur_Alltag_und_Beruf_Ubungsbuch_4_.pdf"
  };
  try {
    const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf8"));
    if (Array.isArray(mapping)) {
      for (const entry of mapping) {
        if (entry?.fileName && entry?.url) {
          hardcoded[String(entry.fileName)] = String(entry.url);
        }
      }
    }
  } catch {
    // mapping file not yet created; fall back to hardcoded entries
  }
  return hardcoded;
}

const URL_MAP: Record<string, string> = loadUrlMap();

function sourceToLibrarySource(source: any): LibrarySource {
  const topics = Array.isArray(source.topics)
    ? source.topics.map((topic: any, index: number) => ({
        id: `${source.id}-ch-${index + 1}`,
        title: String(topic?.title ?? `Chapter ${index + 1}`),
        sourceId: String(source.id),
        preview: Array.isArray(topic?.topics) ? topic.topics.join(", ") : "",
        text: Array.isArray(topic?.topics) ? topic.topics.join("\n") : "",
        pageStart: Number.isFinite(Number(topic?.pageStart)) ? Number(topic.pageStart) : 1,
        pageEnd: Number.isFinite(Number(topic?.pageEnd)) ? Number(topic.pageEnd) : 1,
      }))
    : [];

  const fileName = String(source.file ?? "");
  const url = URL_MAP[fileName];
  const category =
    source.kind === "coursebook"
      ? "Coursebook"
      : source.kind === "workbook"
        ? "Workbook"
        : source.kind === "grammar"
          ? "Grammar"
          : source.kind === "teacher"
            ? "Coursebook"
            : "Vocabulary";

  return {
    id: String(source.id),
    title: String(source.title),
    level: source.level ? String(source.level) : null,
    kind: String(source.kind ?? "coursebook").toLowerCase(),
    status: (source.status === "needs_ocr" || source.status === "unclear" ? source.status : "ready") as any,
    pageCount: Number(source.pageCount ?? 0) || 1,
    topicCount: topics.length,
    topics,
    file: fileName || undefined,
    section: source.section,
    sublevel: source.sublevel ?? null,
    order: Number.isFinite(Number(source.order)) ? Number(source.order) : undefined,
    badges: source.badges ?? [],
    audio: source.audio
      ? {
          folder: String(source.audio.folder ?? ""),
          trackCount: Number(source.audio.trackCount ?? 0),
          playableCount: 0,
        }
      : null,
    cover: source.cover ?? null,
    sizeBytes: source.sizeBytes ? Number(source.sizeBytes) : undefined,
    filePath: url || path.join(BUILTIN_ROOT, fileName),
    scope: "builtin",
    targetLanguage: "German",
    seriesName: String(source.title).split("·")[0].trim() || String(source.title),
    category,
  };
}

export function getMaterialSource(sourceId: string): LibrarySource | null {
  const library = rawLibrary as any;
  const sources = Array.isArray(library?.sources) ? library.sources : [];
  const source = sources.find((s: any) => String(s.id) === sourceId || String(`builtin_${s.id}`) === sourceId);
  if (!source) return null;
  return sourceToLibrarySource(source);
}

export async function getMaterialSourceAsync(sourceId: string): Promise<LibrarySource | null> {
  return getMaterialSource(sourceId);
}

export async function materialTopics(sourceId: string): Promise<TopicSummary[]> {
  const source = getMaterialSource(sourceId);
  if (!source) return [];
  return source.topics.map((topic) => ({
    id: topic.id,
    sourceId: source.id,
    sourceTitle: source.title,
    title: topic.title,
    preview: topic.preview,
    images: topic.images,
    pageStart: topic.pageStart,
    pageEnd: topic.pageEnd,
    sourceLevel: source.level,
    sourceSection: source.section,
    cover: source.cover ?? null,
    badges: source.badges ?? [],
    sourceStatus: source.status,
    sourcePageCount: source.pageCount,
  }));
}

function userSourceFromRow(row: any): LibrarySource {
  return {
    id: `user_${String(row.id)}`,
    title: uploadDisplayName(row.file_name, row.key),
    level: row.cefr_level ? String(row.cefr_level) : null,
    kind: "coursebook",
    status: "ready",
    topicCount: 0,
    topics: [],
    pageCount: 1,
    file: String(row.key),
    section: undefined,
    sublevel: null,
    order: undefined,
    badges: [],
    audio: null,
    cover: null,
    sizeBytes: Number.isFinite(Number(row.size_bytes)) ? Number(row.size_bytes) : undefined,
    filePath: undefined,
    scope: "user",
    targetLanguage: row.target_language ? String(row.target_language) : undefined,
    languageCode: row.language_code ? String(row.language_code) : null,
    cefrLevel: row.cefr_level ? String(row.cefr_level) : null,
    seriesName: undefined,
    category: "Coursebook",
  };
}

/** Fetch the signed-in user's own materials from Neon so they appear in the library. */
async function listUserMaterials(userId: string): Promise<LibrarySource[]> {
  if (!isDbConfigured()) return [];
  try {
    const rows = await dbSelect<any>("user_materials", "*", "user_id", userId);
    return Array.isArray(rows) ? rows.map((row) => userSourceFromRow(row)) : [];
  } catch {
    return [];
  }
}

export async function listMaterialSources(userId: string | null, languageCode: string | null, showAll: boolean): Promise<LibrarySource[]> {
  const library = rawLibrary as any;
  const sources = Array.isArray(library?.sources) ? library.sources : [];

  let result = sources.map((source: any) => sourceToLibrarySource(source));

  if (userId) {
    result = [...result, ...(await listUserMaterials(userId))];
  }

      if (!showAll && languageCode) {
    const languageName = languageRefFromCode(languageCode).name;
    result = result.filter((source: LibrarySource) => {
      if (source.languageCode) return source.languageCode === languageCode;
      return source.targetLanguage === languageName || !source.targetLanguage;
    });
  }
  return result.sort((a: LibrarySource, b: LibrarySource) => (a.order ?? 9999) - (b.order ?? 9999) || a.title.localeCompare(b.title));
}

function collectPdfFiles(root: string): string[] {
  const result: string[] = [];
  if (!fs.existsSync(root)) return result;
  const walk = (dir: string) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".pdf")) {
        result.push(full);
      }
    }
  };
  walk(root);
  return result;
}

function findCompanionAudio(root: string, pdfPath: string): { folder: string | null; trackCount: number; folderPath: string | null } {
  const pdfDir = path.dirname(pdfPath);
  const pdfStem = normalizeName(path.basename(pdfPath, path.extname(pdfPath)));
  let best: { dir: string; score: number } | null = null;
  const walkDirs = (dir: string, depth = 0) => {
    if (depth > 3) return;
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const full = path.join(dir, entry.name);
      const normalizedDir = normalizeName(entry.name);
      let score = 0;
      if (normalizedDir === pdfStem) score = 5;
      if (normalizedDir.startsWith(pdfStem) && (normalizedDir.includes("audio") || normalizedDir.includes("cd") || normalizedDir.includes("hör") || normalizedDir.includes("audios"))) score = Math.max(score, 4);
      if (normalizedDir.includes("audio") && normalizedDir.includes(pdfStem.split(" ")[0])) score = Math.max(score, 3);
      if (score > 0 && (!best || score > best.score)) best = { dir: full, score };
      walkDirs(full, depth + 1);
    }
  };
  walkDirs(root);
  if (!best) {
    const firstToken = pdfStem.split(" ")[0];
    walkDirs(root);
  }
  if (!best) return { folder: null, trackCount: 0, folderPath: null };

  let trackCount = 0;
  const walkFiles = (dir: string) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walkFiles(full);
      else if (entry.isFile() && AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) trackCount += 1;
    }
  };
  const chosen = best as { dir: string; score: number };
  walkFiles(chosen.dir);
  const folderName = path.basename(chosen.dir);
  return { folder: folderName, trackCount, folderPath: chosen.dir };
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

// --- User-upload features ---

function resolveLanguageTag(hint?: string | null): { code: string | null; name: string | null } {
  if (!hint) return { code: null, name: null };
  const trimmed = hint.trim();
  if (!trimmed) return { code: null, name: null };
  const byCode = getLanguage(trimmed.toLowerCase());
  if (byCode) return { code: byCode.code, name: byCode.name };
  const byName = LANGUAGES.find((l) => l.name.toLowerCase() === trimmed.toLowerCase());
  if (byName) return { code: byName.code, name: byName.name };
  return { code: null, name: trimmed };
}

export async function upsertMaterial(
  filePath: string,
  scope: "builtin" | "user",
  userId: string | null,
  languageHint?: string,
  contentType?: string,
  cefrLevel?: string,
  displayName?: string,
): Promise<void> {
  if (scope !== "user" || !userId) return;
  const tag = resolveLanguageTag(languageHint);
  const level = cefrLevel && /^(A1|A2|B1|B2|C1|C2)$/i.test(cefrLevel.trim()) ? cefrLevel.trim().toUpperCase() : null;
  const base = {
    id: `um_${crypto.randomUUID()}`,
    user_id: userId,
    key: filePath,
    bucket: process.env.R2_BUCKET ?? "uploads",
    file_name: displayName?.trim() || filePath.split("/").pop() || filePath,
    content_type: contentType ?? "application/octet-stream",
    size_bytes: 0,
    target_language: tag.name,
  };
  try {
    await dbInsert("user_materials", { ...base, language_code: tag.code, cefr_level: level });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Tolerate databases where migration 003 has not added the new columns yet.
    if (/language_code|cefr_level|column/i.test(message)) {
      try {
        await dbInsert("user_materials", base);
        return;
      } catch (retryError) {
        console.warn("[materials-store] upsertMaterial retry failed:", retryError instanceof Error ? retryError.message : retryError);
        throw retryError;
      }
    }
    console.warn("[materials-store] upsertMaterial failed:", message);
    throw error;
  }
}

interface SyncJob {
  running: boolean;
  total: number;
  done: number;
  current: string | null;
  message: string;
  startedAt: number;
}

const syncJobs = new Map<string, SyncJob>();

export async function syncMaterials(userId: string | null): Promise<void> {
  console.warn("[materials-store] syncMaterials is disabled without Supabase.");
}

export function getSyncStatus(userId: string | null): SyncJob {
  return { running: false, total: 0, done: 0, current: null, message: "Disabled without Supabase", startedAt: 0 };
}

export function startSyncInBackground(userId: string | null): void {
  console.warn("[materials-store] startSyncInBackground is disabled without Supabase.");
}
