-- Shared flashcard decks table
CREATE TABLE IF NOT EXISTS shared_decks (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT,
  title TEXT NOT NULL,
  cards TEXT NOT NULL DEFAULT '[]',
  is_public INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shared_decks_target_language ON shared_decks(target_language);
CREATE INDEX IF NOT EXISTS idx_shared_decks_created_at ON shared_decks(created_at);