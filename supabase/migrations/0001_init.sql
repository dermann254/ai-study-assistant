-- Enable pgvector
create extension if not exists vector;

create table if not exists profiles (
  user_id uuid primary key,
  cefr_level text not null default 'B1' check (cefr_level in ('A1','A2','B1','B2','C1','C2')),
  target_language text not null default 'de' check (target_language in ('de','en','es','fr','it','pt','nl','sv','no','da','fi','pl','cs','sk','hu','ro','bg','el','tr','ru','uk','hr','sr','ar','he','fa','hi','ur','zh','ja','ko','vi','id','ms','sw','tl')),
  active_book_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(user_id) on delete cascade,
  title text not null,
  file_url text not null,
  level text,
  status text not null default 'ready',
  created_at timestamptz not null default now()
);

create table if not exists book_chunks (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  page_number int not null,
  content text not null,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create table if not exists book_assets (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  page_number int not null,
  image_url text not null,
  scene_json jsonb,
  created_at timestamptz not null default now()
);

create table if not exists learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(user_id) on delete cascade,
  skill_mode text not null,
  transcript jsonb,
  mistakes_log jsonb,
  created_at timestamptz not null default now()
);

-- Storage bucket for book images (create via Supabase dashboard or CLI)
-- insert into storage.buckets (id, name, public) values ('book-images','book-images',true) on conflict do nothing;