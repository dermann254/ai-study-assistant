-- Community messages (posts) table
CREATE TABLE IF NOT EXISTS community_posts (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL DEFAULT 'general',
  user_id TEXT NOT NULL,
  target_language TEXT,
  cefr_level TEXT,
  body TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_posts_room_id ON community_posts(room_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_created_at ON community_posts(created_at);