import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = path.join(process.cwd(), "data");

let db: DatabaseSync | null = null;

function resolveDbPath(): string {
  return process.env.TEST_DB_PATH ?? path.join(DATA_DIR, "app.db");
}

export function getDb(): DatabaseSync {
  if (db) return db;
  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  fs.mkdirSync(path.join(path.dirname(dbPath), "users"), { recursive: true });
  const instance = new DatabaseSync(dbPath);
  instance.exec("PRAGMA journal_mode = WAL;");
  instance.exec("PRAGMA foreign_keys = ON;");
  instance.exec(SCHEMA);
  db = instance;
  return db;
}

/** Test helper: reset the in-memory DB singleton and point to a fresh test DB. */
export function resetDbForTests(testDbPath: string): void {
  if (db) {
    try {
      db.close();
    } catch {
      // ignore
    }
    db = null;
  }
  process.env.TEST_DB_PATH = testDbPath;
}

export function closeDbForTests(): void {
  if (db) {
    try {
      db.close();
    } catch {
      // ignore
    }
    db = null;
  }
  process.env.TEST_DB_PATH = undefined;
}

export function userMaterialsDir(userId: string): string {
  return path.join(DATA_DIR, "users", userId, "materials");
}

export function ensureUserMaterialsDir(userId: string): string {
  const dir = userMaterialsDir(userId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  password_hash TEXT,
  password_salt TEXT,
  display_name TEXT NOT NULL,
  target_language TEXT NOT NULL DEFAULT 'de',
  cefr_level TEXT NOT NULL DEFAULT 'A2',
  bio TEXT,
  is_public_profile INTEGER NOT NULL DEFAULT 0,
  is_guest INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS materials (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT,
  scope TEXT NOT NULL,
  target_language TEXT NOT NULL,
  title TEXT NOT NULL,
  series_name TEXT,
  cefr_level TEXT,
  sequence_order INTEGER,
  category TEXT,
  chapters TEXT NOT NULL DEFAULT '[]',
  summary TEXT,
  file_path TEXT,
  file_name TEXT,
  file_size INTEGER,
  mtime_ms INTEGER,
  fingerprint TEXT,
  audio_folder TEXT,
  audio_track_count INTEGER NOT NULL DEFAULT 0,
  page_count INTEGER,
  status TEXT NOT NULL DEFAULT 'ready',
  cover_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS materials_fingerprint_idx ON materials(fingerprint) WHERE fingerprint IS NOT NULL;
CREATE INDEX IF NOT EXISTS materials_owner_idx ON materials(owner_user_id);
CREATE INDEX IF NOT EXISTS materials_scope_idx ON materials(scope);
CREATE INDEX IF NOT EXISTS materials_language_idx ON materials(target_language);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT NOT NULL,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_active_date TEXT,
  completed_chapters TEXT NOT NULL DEFAULT '[]',
  skill_mastery TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, target_language),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS review_cards (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  language_code TEXT,
  language_name TEXT NOT NULL,
  locale TEXT,
  said TEXT NOT NULL,
  fix TEXT NOT NULL,
  why TEXT NOT NULL,
  source TEXT,
  material_title TEXT,
  created_at TEXT NOT NULL,
  due_at TEXT,
  interval_days INTEGER NOT NULL DEFAULT 1,
  successes INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (id, user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS exam_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT NOT NULL,
  board TEXT NOT NULL,
  title TEXT NOT NULL,
  module_scores TEXT NOT NULL DEFAULT '[]',
  total_score REAL,
  passed INTEGER,
  report TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS study_rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT,
  owner_user_id TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_posts (
  id TEXT PRIMARY KEY,
  room_id TEXT,
  user_id TEXT NOT NULL,
  target_language TEXT,
  cefr_level TEXT,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (room_id) REFERENCES study_rooms(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS shared_decks (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT,
  title TEXT NOT NULL,
  cards TEXT NOT NULL DEFAULT '[]',
  is_public INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_quiz_sessions (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL,
  deck_id TEXT NOT NULL,
  creator_user_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT,
  started_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  FOREIGN KEY (deck_id) REFERENCES shared_decks(id) ON DELETE CASCADE,
  FOREIGN KEY (creator_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_quiz_answers (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  card_index INTEGER NOT NULL,
  answer TEXT NOT NULL,
  correct INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(session_id, user_id, card_index),
  FOREIGN KEY (session_id) REFERENCES community_quiz_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  hits TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_updated_at_idx ON rate_limits(updated_at);
`;
