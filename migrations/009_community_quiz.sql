-- Community quiz sessions table
CREATE TABLE IF NOT EXISTS community_quiz_sessions (
  id TEXT PRIMARY KEY,
  room_id TEXT NOT NULL DEFAULT 'general',
  deck_id TEXT NOT NULL,
  creator_user_id TEXT NOT NULL,
  target_language TEXT NOT NULL,
  cefr_level TEXT,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE INDEX IF NOT EXISTS idx_community_quiz_sessions_room_id ON community_quiz_sessions(room_id);

-- Community quiz answers table
CREATE TABLE IF NOT EXISTS community_quiz_answers (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  card_index INTEGER NOT NULL,
  answer TEXT NOT NULL,
  correct INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_quiz_answers_session_id ON community_quiz_answers(session_id);