-- Multi-language tagging for uploaded PDFs and the profile language preference.
-- Run against the Neon database before deploying multi-language uploads.

-- Create user_materials table if it doesn't exist (for new deployments).
CREATE TABLE IF NOT EXISTS user_materials (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  key TEXT NOT NULL,
  bucket TEXT NOT NULL DEFAULT 'uploads',
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  target_language TEXT,
  language_code TEXT,
  cefr_level TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_materials_user_language
  ON user_materials (user_id, language_code);

-- Add columns to existing user_materials tables (CREATE TABLE IF NOT EXISTS
-- does not alter existing tables).
ALTER TABLE user_materials ADD COLUMN IF NOT EXISTS language_code TEXT;
ALTER TABLE user_materials ADD COLUMN IF NOT EXISTS cefr_level TEXT;

-- Profile language preference. target_language stays the source of truth for
-- existing APIs.
-- preferred_language mirrors it for clients that use the new name.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS preferred_language TEXT;
UPDATE profiles SET preferred_language = target_language WHERE preferred_language IS NULL;