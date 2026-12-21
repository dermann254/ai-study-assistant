-- Create review_cards table if it doesn't exist.
CREATE TABLE IF NOT EXISTS review_cards (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  language_code TEXT,
  language_name TEXT NOT NULL DEFAULT 'German',
  locale TEXT,
  said TEXT NOT NULL DEFAULT '',
  fix TEXT NOT NULL DEFAULT '',
  why TEXT NOT NULL DEFAULT '',
  source TEXT,
  material_title TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  due_at TIMESTAMP WITH TIME ZONE,
  interval_days INTEGER DEFAULT 1,
  successes INTEGER DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_review_cards_user_id ON review_cards(user_id);
CREATE INDEX IF NOT EXISTS idx_review_cards_due_at ON review_cards(user_id, due_at);