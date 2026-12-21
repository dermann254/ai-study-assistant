-- Create user_progress table if it doesn't exist.
-- Tracks per-user, per-language progress including streak, activity dates, completed chapters, and skill mastery.

CREATE TABLE IF NOT EXISTS user_progress (
  user_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT,
  streak_days INTEGER DEFAULT 1,
  last_active_date TEXT,
  activity_dates TEXT DEFAULT '[]',
  completed_chapters TEXT DEFAULT '[]',
  skill_mastery TEXT DEFAULT '{}',
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (user_id, target_language)
);

CREATE INDEX IF NOT EXISTS idx_user_progress_user_id ON user_progress(user_id);