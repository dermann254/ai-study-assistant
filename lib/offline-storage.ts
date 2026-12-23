"use client";

import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "say-it-again-offline";
const DB_VERSION = 2;
const BOOKS_STORE = "books";
const AUDIO_STORE = "audio_tracks";
const ASSETS_STORE = "assets";

export interface OfflineBookRecord {
  id: string;
  title: string;
  languageCode: string;
  level: string;
  source: "r2" | "local";
  sizeBytes: number;
  pageCount: number;
  downloadedAt: number;
  pdfBlob: Blob;
  extractedPages: Record<number, string>;
  guide?: unknown;
  chapters?: { pageNum: number; title: string }[];
}

export interface OfflineAudioTrack {
  id: string;
  bookId: string;
  trackKey: string;
  audioBlob: Blob;
  sizeBytes: number;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(BOOKS_STORE)) {
          db.createObjectStore(BOOKS_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(ASSETS_STORE)) {
          db.createObjectStore(ASSETS_STORE);
        }
      },
    });
  }
  return dbPromise;
}

export async function saveBookOffline(
  bookMeta: {
    id: string;
    title: string;
    languageCode: string;
    level: string;
    source: "r2" | "local";
    pageCount?: number;
  },
  pdfUrlOrBlob: string | Blob,
  onProgress?: (percent: number) => void,
): Promise<OfflineBookRecord> {
  let blob: Blob;
  if (typeof pdfUrlOrBlob === "string") {
    const response = await fetch(pdfUrlOrBlob);
    if (!response.ok) throw new Error("Failed to download PDF");
    const contentLength = response.headers.get("content-length");
    const total = contentLength ? parseInt(contentLength, 10) : 0;
    const reader = response.body?.getReader();
    if (!reader) throw new Error("No response body");

    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        if (total > 0 && onProgress) {
          onProgress(Math.round((received / total) * 100));
        }
      }
    }
    blob = new Blob(chunks as BlobPart[], { type: "application/pdf" });
    if (onProgress) onProgress(100);
  } else {
    blob = pdfUrlOrBlob;
  }

  const record: OfflineBookRecord = {
    id: bookMeta.id,
    title: bookMeta.title,
    languageCode: bookMeta.languageCode,
    level: bookMeta.level,
    source: bookMeta.source,
    sizeBytes: blob.size,
    pageCount: bookMeta.pageCount ?? 0,
    downloadedAt: Date.now(),
    pdfBlob: blob,
    extractedPages: {},
  };

  const db = await getDb();
  await db.put(BOOKS_STORE, record);

  // Request persistent storage so the browser doesn't evict cached textbooks
  if (navigator.storage?.persist) {
    await navigator.storage.persist().catch(() => {});
  }

  return record;
}

export async function getBookSourceUrl(bookId: string): Promise<string | null> {
  const db = await getDb();
  const record = await db.get(BOOKS_STORE, bookId) as OfflineBookRecord | undefined;
  if (record?.pdfBlob) {
    return URL.createObjectURL(record.pdfBlob);
  }
  return null;
}

export async function getOfflineBook(bookId: string): Promise<OfflineBookRecord | undefined> {
  const db = await getDb();
  return db.get(BOOKS_STORE, bookId) as Promise<OfflineBookRecord | undefined>;
}

export async function deleteOfflineBook(bookId: string): Promise<void> {
  const db = await getDb();
  await db.delete(BOOKS_STORE, bookId);
  // Also delete associated audio tracks
  const tx = db.transaction(AUDIO_STORE, "readwrite");
  const store = tx.objectStore(AUDIO_STORE);
  const allTracks = await store.getAll() as OfflineAudioTrack[];
  for (const track of allTracks) {
    if (track.bookId === bookId) {
      await store.delete(track.id);
    }
  }
  await tx.done;
}

export async function getDeviceStorageUsage(): Promise<{ usedMB: number; quotaMB: number }> {
  let usedMB = 0;
  try {
    const db = await getDb();
    const books = await db.getAll(BOOKS_STORE) as OfflineBookRecord[];
    for (const book of books) {
      usedMB += book.sizeBytes / (1024 * 1024);
      const tracks = await db.getAll(AUDIO_STORE) as OfflineAudioTrack[];
      for (const track of tracks) {
        if (track.bookId === book.id) {
          usedMB += track.sizeBytes / (1024 * 1024);
        }
      }
    }
  } catch {
    // ignore
  }

  let quotaMB = 0;
  try {
    if (navigator.storage?.estimate) {
      const estimate = await navigator.storage.estimate();
      quotaMB = (estimate.quota ?? 0) / (1024 * 1024);
    }
  } catch {
    // ignore
  }

  return { usedMB: Math.round(usedMB * 10) / 10, quotaMB: Math.round(quotaMB * 10) / 10 };
}

export async function listOfflineBooks(): Promise<OfflineBookRecord[]> {
  const db = await getDb();
  return db.getAll(BOOKS_STORE) as Promise<OfflineBookRecord[]>;
}

export async function updateBookExtractedPages(
  bookId: string,
  extractedPages: Record<number, string>,
  chapters?: { pageNum: number; title: string }[],
): Promise<void> {
  const db = await getDb();
  const record = await db.get(BOOKS_STORE, bookId) as OfflineBookRecord | undefined;
  if (!record) return;
  record.extractedPages = { ...record.extractedPages, ...extractedPages };
  if (chapters) record.chapters = chapters;
  await db.put(BOOKS_STORE, record);
}

export async function updateBookGuide(
  bookId: string,
  guide: unknown,
): Promise<void> {
  const db = await getDb();
  const record = await db.get(BOOKS_STORE, bookId) as OfflineBookRecord | undefined;
  if (!record) return;
  record.guide = guide;
  await db.put(BOOKS_STORE, record);
}

export async function saveAudioTrack(track: OfflineAudioTrack): Promise<void> {
  const db = await getDb();
  await db.put(AUDIO_STORE, track);
}

/** Store a small text asset (for example the PDF.js worker source) on this device. */
export async function saveAsset(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.put(ASSETS_STORE, value, key);
}

export async function getAsset(key: string): Promise<string | null> {
  try {
    const db = await getDb();
    const value = await db.get(ASSETS_STORE, key);
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}