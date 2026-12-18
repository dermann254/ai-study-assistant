-- Create tables for the AI Study Assistant app (replacing SQLite schema)

create table if not exists users (
  id text primary key,
  email text unique,
  password_hash text,
  password_salt text,
  display_name text not null default '',
  target_language text not null default 'de',
  cefr_level text not null default 'A2',
  bio text,
  is_public_profile integer not null default 0,
  is_guest integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sessions (
  token text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists materials (
  id text primary key,
  owner_user_id text references users(id) on delete cascade,
  scope text not null,
  target_language text not null,
  title text not null,
  series_name text,
  cefr_level text,
  sequence_order integer,
  category text,
  chapters jsonb not null default '[]'::jsonb,
  summary text,
  file_path text,
  file_name text,
  file_size integer,
  mtime_ms bigint,
  fingerprint text,
  audio_folder text,
  audio_track_count integer not null default 0,
  page_count integer,
  status text not null default 'ready',
  cover_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists materials_fingerprint_idx on materials(fingerprint) where fingerprint is not null;
create index if not exists materials_owner_idx on materials(owner_user_id);
create index if not exists materials_scope_idx on materials(scope);
create index if not exists materials_language_idx on materials(target_language);

create table if not exists user_progress (
  user_id text not null references users(id) on delete cascade,
  target_language text not null,
  cefr_level text not null,
  streak_days integer not null default 0,
  last_active_date date,
  completed_chapters jsonb not null default '[]'::jsonb,
  skill_mastery jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, target_language)
);

create table if not exists review_cards (
  id text not null,
  user_id text not null references users(id) on delete cascade,
  language_code text,
  language_name text not null,
  locale text,
  said text not null,
  fix text not null,
  why text not null,
  source text,
  material_title text,
  created_at timestamptz not null default now(),
  due_at timestamptz,
  interval_days integer not null default 1,
  successes integer not null default 0,
  primary key (id, user_id)
);

create table if not exists exam_attempts (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  target_language text not null,
  cefr_level text not null,
  board text not null,
  title text not null,
  module_scores jsonb not null default '[]'::jsonb,
  total_score real,
  passed integer,
  report text,
  created_at timestamptz not null default now()
);

create table if not exists study_rooms (
  id text primary key,
  name text not null,
  target_language text not null,
  cefr_level text,
  owner_user_id text not null references users(id) on delete cascade,
  is_public integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists community_posts (
  id text primary key,
  room_id text,
  user_id text not null references users(id) on delete cascade,
  target_language text,
  cefr_level text,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists shared_decks (
  id text primary key,
  owner_user_id text not null references users(id) on delete cascade,
  target_language text not null,
  cefr_level text,
  title text not null,
  cards jsonb not null default '[]'::jsonb,
  is_public integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists community_quiz_sessions (
  id text primary key,
  room_id text not null,
  deck_id text not null references shared_decks(id) on delete cascade,
  creator_user_id text not null references users(id) on delete cascade,
  target_language text not null,
  cefr_level text,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'active'
);

create table if not exists community_quiz_answers (
  id text primary key,
  session_id text not null references community_quiz_sessions(id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  card_index integer not null,
  answer text not null,
  correct integer not null default 0,
  created_at timestamptz not null default now(),
  unique(session_id, user_id, card_index)
);

create table if not exists rate_limits (
  key text primary key,
  hits jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists rate_limits_updated_at_idx on rate_limits(updated_at);

-- Enable realtime for tables that need it (optional)
-- alter publication supabase_realtime add table users, materials, community_posts, shared_decks;
