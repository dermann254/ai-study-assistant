-- Phase 1: Learning feature tables
-- Run these statements against the Neon database before the first deploy.
-- JSON values are stored as TEXT, matching the existing convention in user_progress.
-- No Row-Level Security: Neon serverless pooling breaks session-level settings,
-- so access is enforced at the app layer via WHERE user_id = $1.

CREATE TABLE IF NOT EXISTS user_roadmaps (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  persona TEXT NOT NULL,
  goal TEXT NOT NULL,
  current_level TEXT NOT NULL,
  target_exam TEXT NOT NULL,
  target_date TEXT NOT NULL,
  daily_study_minutes INTEGER NOT NULL,
  completion_percent INTEGER DEFAULT 0,
  milestones TEXT DEFAULT '[]',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS user_roadmaps_user_id_idx ON user_roadmaps(user_id);
