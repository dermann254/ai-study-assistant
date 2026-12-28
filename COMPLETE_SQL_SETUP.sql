-- ============================================================
-- COMPLETE SQL SETUP SCRIPT FOR NEW SUPABASE PROJECT
-- ==========================================================--
-- This script creates ONLY the tables used by Supabase:
--   - books (accessed via Supabase client in sync-r2/route.ts)
--   - audio_tracks (accessed via Supabase client in sync-r2/route.ts)
--
-- All other core app tables (users, sessions, profiles, etc.) live
-- in Neon (DATABASE_URL) and are NOT part of this script.
-- ==========================================================--

-- ============================================================
-- SUPABASE TABLES ONLY
-- ============================================================

-- books table (accessed via Supabase client in sync-r2/route.ts)
CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  language_code TEXT NOT NULL,
  level TEXT,
  pdf_url TEXT,
  source TEXT DEFAULT 'r2',
  r2_key TEXT UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- audio_tracks table (accessed via Supabase client in sync-r2/route.ts)
CREATE TABLE IF NOT EXISTS audio_tracks (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  track_key TEXT NOT NULL,
  track_name TEXT NOT NULL DEFAULT '',
  language_code TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audio_tracks_book_id ON audio_tracks(book_id);
CREATE INDEX IF NOT EXISTS idx_audio_tracks_language ON audio_tracks(language_code);

-- ============================================================
-- NOTES
-- ============================================================
-- Core app tables (users, sessions, profiles, user_progress,
-- review_cards, user_roadmaps, user_materials, community_*)
-- live in Neon (DATABASE_URL) and use custom auth (cookie-based sessions).
-- Cloudflare R2 is used for all PDF/audio file storage.
-- SUPABASE_SERVICE_ROLE_KEY is required for server-side operations
-- bypassing RLS in the sync-r2 endpoint.
-- Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
-- and SUPABASE_SERVICE_ROLE_KEY to the new project's values.
-- ============================================================
