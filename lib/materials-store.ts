import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { getDb, ensureUserMaterialsDir, userMaterialsDir } from "@/lib/db";
import { classifyCoursebook } from "@/src/lib/classifyCoursebook";
import { LANGUAGES } from "@/lib/languages";
import type { LibrarySource, SourceSummary, Topic, TopicSummary } from "@/lib/types";

const BUILTIN_ROOT = path.join(process.cwd(), "study materials");
const AUDIO_EXTENSIONS = new Set([".mp3", ".wma", ".m4a", ".ogg", ".wav", ".aac", ".flac"]);

interface SyncJob {
  running: boolean;
  total: number;
  done: number;
  current: string | null;
  message: string;
  startedAt: number;
}

const syncJobs = new Map<string, SyncJob>();

function nowIso() {
  return new Date().toISOString();
}

function languageCodeFromName(name: string): string {
  const found = LANGUAGES.find((language) => language.name.toLowerCase() === name.trim().toLowerCase());
  return found ? found.code : name.trim().toLowerCase().slice(0, 2) || "other";
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function categoryToBadge(category: string): string {
  return category.toUpperCase();
}

function chaptersToTopics(sourceId: string, chapters: any[]): Topic[] {
  return chapters.map((chapter, index) => ({
    id: `${sourceId}-ch-${index + 1}`,
    title: String(chapter?.title ?? `Chapter ${index + 1}`),
    sourceId,
    preview: Array.isArray(chapter?.topics) ? chapter.topics.join(", ") : "",
    text: Array.isArray(chapter?.topics) ? chapter.topics.join("\n") : "",
    pageStart: Number.isFinite(Number(chapter?.pageStart)) ? Number(chapter.pageStart) : 1,
    pageEnd: Number.isFinite(Number(chapter?.pageEnd)) ? Number(chapter.pageEnd) : (Number.isFinite(Number(chapter?.pageStart)) ? Number(chapter.pageStart) : 1),
  }));
}

function rowToSource(row: any): LibrarySource {
  let chapters: any[] = [];
  try {
    chapters = JSON.parse(String(row.chapters ?? "[]"));
    if (!Array.isArray(chapters)) chapters = [];
  } catch {
    chapters = [];
  }
  const topics = chaptersToTopics(String(row.id), chapters);
  const audioRoot = row.scope === "builtin" ? BUILTIN_ROOT : (row.owner_user_id ? userMaterialsDir(String(row.owner_user_id)) : BUILTIN_ROOT);
  const audioFolderPath = row.audio_folder ? path.join(audioRoot, String(row.audio_folder)) : undefined;
  const badges = [String(row.target_language ?? ""), categoryToBadge(String(row.category ?? "Coursebook"))];
  if (chapters.length > 0) badges.push(`${chapters.length} chapters`);
  if (Number(row.audio_track_count ?? 0) > 0) badges.push("AUDIO INCLUDED");
  return {
    id: String(row.id),
    title: String(row.title),
    level: row.cefr_level ? String(row.cefr_level) : null,
    kind: String(row.category ?? "coursebook").toLowerCase(),
    status: (row.status === "needs_ocr" || row.status === "unclear" ? row.status : "ready") as any,
    pageCount: Number(row.page_count ?? 0) || 1,
    topicCount: topics.length,
    topics,
    file: row.file_name ? String(row.file_name) : undefined,
    section: undefined,
    sublevel: row.cefr_level ? String(row.cefr_level) : null,
    order: Number.isFinite(Number(row.sequence_order)) ? Number(row.sequence_order) : undefined,
    badges,
    audio: row.audio_folder
      ? {
          folder: String(row.audio_folder),
          trackCount: Number(row.audio_track_count ?? 0),
          playableCount: 0,
        }
      : null,
    cover: row.cover_url ? String(row.cover_url) : null,
    sizeBytes: row.file_size ? Number(row.file_size) : undefined,
    // internal fields stored in extra properties via cast
    ...( {
      filePath: row.file_path ? String(row.file_path) : undefined,
      audioFolderPath,
      ownerUserId: row.owner_user_id ? String(row.owner_user_id) : null,
      scope: String(row.scope),
      targetLanguage: String(row.target_language ?? ""),
      seriesName: row.series_name ? String(row.series_name) : undefined,
      category: row.category ? String(row.category) : undefined,
    } as any),
  };
}

// Extend LibrarySource type at runtime; TypeScript cast helpers.
export function getMaterialSource(sourceId: string): LibrarySource | null {
  const row = getDb().prepare("SELECT * FROM materials WHERE id = ?").get(sourceId) as any;
  if (!row) return null;
  return rowToSource(row);
}

export function materialTopics(sourceId: string): TopicSummary[] {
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

export function listMaterialSources(userId: string | null, languageCode: string | null, showAll: boolean): LibrarySource[] {
  seedBuiltInMaterials();
  const db = getDb();
  const rows: any[] = [];
  // Built-ins always visible.
  rows.push(...(db.prepare("SELECT * FROM materials WHERE scope = 'builtin'").all() as any[]));
  if (userId) {
    rows.push(...(db.prepare("SELECT * FROM materials WHERE scope = 'user' AND owner_user_id = ?").all(userId) as any[]));
  }
  let sources = rows.map(rowToSource);
  if (!showAll && languageCode) {
    sources = sources.filter((source) => (source as any).scope === "builtin" || (source as any).targetLanguage === languageCode || !(source as any).targetLanguage);
  }
  return sources.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.title.localeCompare(b.title));
}

function seedBuiltInMaterials(): void {
  const db = getDb();
  const count = db.prepare("SELECT COUNT(*) AS c FROM materials WHERE scope = 'builtin'").get() as any;
  if (Number(count?.c ?? 0) > 0) return;

  let library: any = null;
  try {
    library = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "library.json"), "utf8"));
  } catch {
    return;
  }
  const sources = Array.isArray(library?.sources) ? library.sources : [];
  const insert = db.prepare(
    `INSERT OR IGNORE INTO materials
     (id, owner_user_id, scope, target_language, title, series_name, cefr_level, sequence_order, category, chapters, summary, file_path, file_name, file_size, mtime_ms, fingerprint, audio_folder, audio_track_count, page_count, status, cover_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const now = nowIso();
  for (const source of sources) {
    try {
      const filePath = path.join(BUILTIN_ROOT, String(source.file ?? ""));
      let size = Number(source.sizeBytes ?? 0);
      let mtime = 0;
      if (fs.existsSync(filePath)) {
        const stat = fs.statSync(filePath);
        size = stat.size;
        mtime = stat.mtimeMs;
      }
      const fingerprint = `${source.file ?? source.id}|${size}|${mtime}`;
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
      const chapters = Array.isArray(source.topics)
        ? source.topics.map((topic: any) => ({ title: topic.title, pageStart: topic.pageStart, pageEnd: topic.pageEnd }))
        : [];
      insert.run(
        `builtin_${source.id}`,
        null,
        "builtin",
        "de",
        String(source.title),
        String(source.title).split("·")[0].trim() || String(source.title),
        String(source.level ?? "ALL"),
        Number(source.order ?? 0) || null,
        category,
        JSON.stringify(chapters),
        `Imported from the built-in library. ${source.badges?.join(", ") ?? ""}`.trim(),
        filePath,
        String(source.file ?? ""),
        size,
        mtime,
        fingerprint,
        source.audio?.folder ?? null,
        Number(source.audio?.trackCount ?? 0),
        Number(source.pageCount ?? 0) || 1,
        String(source.status ?? "ready"),
        source.cover ?? null,
        now,
        now,
      );
    } catch (error) {
      console.warn("[materials-store] seed failed for", source?.id, error);
    }
  }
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
    // fallback: any directory with same first token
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

// The UPDATE path above is error-prone; replace with a simpler delete+insert for changed fingerprints.
export async function upsertMaterial(filePath: string, scope: "builtin" | "user", userId: string | null, languageHint?: string): Promise<void> {
  const db = getDb();
  const stat = await fsp.stat(filePath);
  const fileName = path.basename(filePath);
  const fingerprint = `${filePath}|${stat.size}|${stat.mtimeMs}`;
  const existing = db.prepare("SELECT id FROM materials WHERE file_path = ?").get(filePath) as any;
  const id = existing?.id ?? `${scope}_${Buffer.from(filePath).toString("base64url").slice(0, 48)}`;
  const root = scope === "builtin" ? BUILTIN_ROOT : userMaterialsDir(userId!);
  const audio = findCompanionAudio(root, filePath);
  const classification = await classifyCoursebook({ filePath, fileName, fallbackLanguageCode: languageHint });
  const languageCode = languageCodeFromName(classification.language);
  const now = nowIso();
  const chapters = classification.chapters;
  const status = classification.openingText.trim().length < 100 ? "needs_ocr" : "ready";
  if (existing) {
    db.prepare("DELETE FROM materials WHERE id = ?").run(id);
  }
  db.prepare(
    `INSERT INTO materials (id, owner_user_id, scope, target_language, title, series_name, cefr_level, sequence_order, category, chapters, summary, file_path, file_name, file_size, mtime_ms, fingerprint, audio_folder, audio_track_count, page_count, status, cover_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    userId,
    scope,
    languageCode,
    classification.title,
    classification.seriesName,
    classification.cefrLevel,
    classification.sequenceOrder,
    classification.category,
    JSON.stringify(chapters),
    classification.summary,
    filePath,
    fileName,
    stat.size,
    stat.mtimeMs,
    fingerprint,
    audio.folder,
    audio.trackCount,
    classification.pageCount || 1,
    status,
    null,
    now,
    now,
  );
}

export async function syncMaterials(userId: string | null): Promise<void> {
  const jobKey = userId ?? "builtin";
  const job = syncJobs.get(jobKey) ?? { running: false, total: 0, done: 0, current: null, message: "Idle", startedAt: Date.now() };
  if (job.running) return;
  job.running = true;
  job.done = 0;
  job.current = null;
  job.message = "Scanning…";
  syncJobs.set(jobKey, job);

  try {
    seedBuiltInMaterials();
    const roots: { root: string; scope: "builtin" | "user"; userId: string | null }[] = [];
    roots.push({ root: BUILTIN_ROOT, scope: "builtin", userId: null });
    if (userId) roots.push({ root: userMaterialsDir(userId), scope: "user", userId });

    const pdfs: { file: string; scope: "builtin" | "user"; userId: string | null }[] = [];
    for (const rootInfo of roots) {
      if (rootInfo.scope === "user" && rootInfo.userId) ensureUserMaterialsDir(rootInfo.userId);
      for (const file of collectPdfFiles(rootInfo.root)) {
        pdfs.push({ file, scope: rootInfo.scope, userId: rootInfo.userId });
      }
    }

    job.total = pdfs.length;
    job.message = `Found ${pdfs.length} PDFs.`;

    for (const item of pdfs) {
      job.current = path.basename(item.file);
      job.message = `Classifying ${job.done + 1} of ${job.total}: ${job.current}`;
      try {
        await upsertMaterial(item.file, item.scope, item.userId);
      } catch (error) {
        console.warn("[sync] failed", item.file, error);
      }
      job.done += 1;
    }
    job.message = `Done. ${job.done} books indexed.`;
  } finally {
    job.running = false;
    job.current = null;
    syncJobs.set(jobKey, job);
  }
}

// Fix ensureUserMaterialsDir call above: it expects userId string; adjust usage.
function ensureUserMaterialsDirSafe(userId: string | null) {
  if (!userId) return;
  ensureUserMaterialsDir(userId);
}

export function getSyncStatus(userId: string | null): SyncJob {
  const jobKey = userId ?? "builtin";
  if (!syncJobs.has(jobKey)) {
    syncJobs.set(jobKey, { running: false, total: 0, done: 0, current: null, message: "Idle", startedAt: Date.now() });
  }
  return syncJobs.get(jobKey)!;
}

export function startSyncInBackground(userId: string | null): void {
  const job = getSyncStatus(userId);
  if (job.running) return;
  void syncMaterials(userId);
}
