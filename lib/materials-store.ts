import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { getDb, dbInsert, dbSelect, dbSelectOne, dbUpsert, dbDelete, dbCount, ensureUserMaterialsDir } from "@/lib/db";
import { LANGUAGES } from "@/lib/languages";
import type { LibrarySource, SourceSummary, Topic, TopicSummary } from "@/lib/types";

const BUILTIN_ROOT = path.join(process.cwd(), "study materials");
const AUDIO_EXTENSIONS = new Set([".mp3", ".wma", ".m4a", ".ogg", ".wav", ".aac", ".flac"]);

const MAPPING_FILE = path.join(process.cwd(), "scripts", "pdf-url-mapping.json");

function loadBlobUrlMap(): Record<string, string> {
  const hardcoded: Record<string, string> = {
    "B1-B2_Deutsch_Uebungen_Teil 1.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/B1-B2_Deutsch_Uebungen_Teil_1.pdf",
    "B1-B2_Deutsch_Uebungen_Teil 2.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/B1-B2_Deutsch_Uebungen_Teil_2.pdf",
    "B2-C1_Deutsch_Uebungen_Teil 1.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/B2-C1_Deutsch_Uebungen_Teil_1.pdf",
    "B2-C1_Deutsch_Uebungen_Teil 2.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/B2-C1_Deutsch_Uebungen_Teil_2.pdf",
    "C1-C2_Deutsch_Uebungen_Teil 1.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/C1-C2_Deutsch_Uebungen_Teil_1.pdf",
    "C1-C2_Deutsch_Uebungen_Teil 2.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/C1-C2_Deutsch_Uebungen_Teil_2.pdf",
    "C2-und-darueber-hinaus_Deutsch_Uebungen_Teil 1.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/C2-und-darueber-hinaus_Deutsch_Uebungen_Teil_1.pdf",
    "C2-und-darueber-hinaus_Deutsch_Uebungen_Teil 2.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/C2-und-darueber-hinaus_Deutsch_Uebungen_Teil_2.pdf",
    "A2-B1_Deutsch_Uebungen_Teil 2.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/A2-B1_Deutsch_Uebungen_Teil_2.pdf",
    "German Grammar with 420 exercises with answers (4th edition).pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/German_Grammar_with_420_exercises_with_answers_4th_edition_.pdf",
    "A2-B1_Deutsch-Übungen  Teil 1.pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/A2-B1_Deutsch-Ubungen_Teil_1.pdf",
    "Treffpunkt_Deutsch_als_Zweitsprache_für_Alltag_und_Beruf_Übungsbuch (3).pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/Treffpunkt_Deutsch_als_Zweitsprache_fur_Alltag_und_Beruf_Ubungsbuch_3_.pdf",
    "Treffpunkt_Deutsch_als_Zweitsprache_für_Alltag_und_Beruf_Übungsbuch (4).pdf": "https://464ae0a3d6be942858c72bc14029a700.r2.cloudflarestorage.com/ai-assistant/pdfs/Treffpunkt_Deutsch_als_Zweitsprache_fur_Alltag_und_Beruf_Ubungsbuch_4_.pdf"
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

const BLOB_URL_MAP: Record<string, string> = loadBlobUrlMap();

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
  const audioFolderPath = row.audio_folder ? String(row.audio_folder) : undefined;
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
    ...(
      {
        filePath: row.file_path ? String(row.file_path) : undefined,
        audioFolderPath,
        ownerUserId: row.owner_user_id ? String(row.owner_user_id) : null,
        scope: String(row.scope),
        targetLanguage: String(row.target_language ?? ""),
        seriesName: row.series_name ? String(row.series_name) : undefined,
        category: row.category ? String(row.category) : undefined,
      } as any
    ),
  };
}

export function getMaterialSource(sourceId: string): LibrarySource | null {
  // Sync operation not available with Supabase; return null for sync callers.
  // Async callers should use getMaterialSourceAsync.
  return null;
}

export async function getMaterialSourceAsync(sourceId: string): Promise<LibrarySource | null> {
  const sb = getDb();
  const { data: row, error } = await sb.from("materials").select("*").eq("id", sourceId).maybeSingle();
  if (error) throw error;
  if (!row) return null;
  return rowToSource(row);
}

export async function materialTopics(sourceId: string): Promise<TopicSummary[]> {
  const source = await getMaterialSourceAsync(sourceId);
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

export async function listMaterialSources(userId: string | null, languageCode: string | null, showAll: boolean): Promise<LibrarySource[]> {
  await seedBuiltInMaterials();
  const sb = getDb();

  let query = sb.from("materials").select("*").eq("scope", "builtin");
  const { data: builtinRows, error: builtinError } = await query;
  if (builtinError) throw builtinError;
  const rows: any[] = Array.isArray(builtinRows) ? builtinRows : [];

  if (userId) {
    const { data: userRows, error: userError } = await sb
      .from("materials")
      .select("*")
      .eq("scope", "user")
      .eq("owner_user_id", userId);
    if (userError) throw userError;
    rows.push(...(Array.isArray(userRows) ? userRows : []));
  }

  let sources = rows.map(rowToSource);
  if (!showAll && languageCode) {
    sources = sources.filter(
      (source) =>
        (source as any).scope === "builtin" ||
        (source as any).targetLanguage === languageCode ||
        !(source as any).targetLanguage,
    );
  }
  return sources.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.title.localeCompare(b.title));
}

async function seedBuiltInMaterials(): Promise<void> {
  const sb = getDb();
  const { count } = await sb.from("materials").select("*", { count: "exact", head: true }).eq("scope", "builtin");
  if (count ?? 0 > 0) return;

  let library: any = null;
  try {
    library = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", "library.json"), "utf8"));
  } catch {
    return;
  }
  const sources = Array.isArray(library?.sources) ? library.sources : [];
  const now = nowIso();

  const blobUrlMap = new Map(Object.entries(BLOB_URL_MAP));

  for (const source of sources) {
    try {
      const filePath = path.join(BUILTIN_ROOT, String(source.file ?? ""));
      const blobUrl = blobUrlMap.get(String(source.file ?? ""));
      let size = Number(source.sizeBytes ?? 0);
      let mtime = 0;
      try {
        const stat = fs.statSync(filePath);
        size = stat.size;
        mtime = stat.mtimeMs;
      } catch {
        // file not found on serverless; use defaults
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
      await dbInsert("materials", {
        id: `builtin_${source.id}`,
        owner_user_id: null,
        scope: "builtin",
        target_language: "en",
        title: String(source.title),
        series_name: String(source.title).split("·")[0].trim() || String(source.title),
        cefr_level: String(source.level ?? "ALL"),
        sequence_order: Number(source.order ?? 0) || null,
        category,
        chapters: JSON.stringify(chapters),
        summary: `Imported from the built-in library. ${source.badges?.join(", ") ?? ""}`.trim(),
        file_path: blobUrl ?? filePath,
        file_name: String(source.file ?? ""),
        file_size: size,
        mtime_ms: mtime,
        fingerprint,
        audio_folder: source.audio?.folder ?? null,
        audio_track_count: Number(source.audio?.trackCount ?? 0),
        page_count: Number(source.pageCount ?? 0) || 1,
        status: String(source.status ?? "ready"),
        cover_url: source.cover ?? null,
        created_at: now,
        updated_at: now,
      });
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

export async function upsertMaterial(filePath: string, scope: "builtin" | "user", userId: string | null, languageHint?: string): Promise<void> {
  const sb = getDb();
  let stat: fs.Stats;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return;
  }
  const fileName = path.basename(filePath);
  const fingerprint = `${filePath}|${stat.size}|${stat.mtimeMs}`;
  const existing = await dbSelectOne("materials", "id", "file_path", filePath);
  const id = existing?.id ?? `${scope}_${Buffer.from(filePath).toString("base64url").slice(0, 48)}`;
  const root = scope === "builtin" ? BUILTIN_ROOT : ensureUserMaterialsDir(userId!);
  const audio = findCompanionAudio(root, filePath);
  const { classifyCoursebook } = await import("@/src/lib/classifyCoursebook");
  let classification: any = null;
  try {
    classification = await classifyCoursebook({ filePath, fileName, fallbackLanguageCode: languageHint });
  } catch {
    classification = { title: fileName, language: languageHint ?? "de", cefrLevel: "A1", category: "Coursebook", chapters: [], summary: "", pageCount: 1, sequenceOrder: null };
  }
  const languageCode = languageCodeFromName(classification.language);
  const now = nowIso();
  const chapters = classification.chapters ?? [];
  const status = (classification.openingText?.trim().length ?? 0) < 100 ? "needs_ocr" : "ready";
  if (existing) {
    await dbDelete("materials", "id", id);
  }
  await dbInsert("materials", {
    id,
    user_id: userId,
    scope,
    target_language: languageCode,
    title: classification.title,
    series_name: classification.seriesName ?? null,
    cefr_level: classification.cefrLevel,
    sequence_order: classification.sequenceOrder ?? null,
    category: classification.category ?? "Coursebook",
    chapters: JSON.stringify(chapters),
    summary: classification.summary ?? "",
    file_path: filePath,
    file_name: fileName,
    file_size: stat.size,
    mtime_ms: stat.mtimeMs,
    fingerprint,
    audio_folder: audio.folder,
    audio_track_count: audio.trackCount,
    page_count: classification.pageCount ?? 1,
    status,
    cover_url: null,
    created_at: now,
    updated_at: now,
  });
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
    await seedBuiltInMaterials();
    const roots: { root: string; scope: "builtin" | "user"; userId: string | null }[] = [];
    roots.push({ root: BUILTIN_ROOT, scope: "builtin", userId: null });
    if (userId) roots.push({ root: ensureUserMaterialsDir(userId), scope: "user", userId });

    const pdfs: { file: string; scope: "builtin" | "user"; userId: string | null }[] = [];
    for (const rootInfo of roots) {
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
