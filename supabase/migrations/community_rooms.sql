-- Community Rooms Migration
-- Run this once in your Supabase SQL Editor to create the rooms table, policies, and Realtime broadcast channel.

CREATE TABLE IF NOT EXISTS public.community_rooms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  language TEXT NOT NULL,
  name TEXT NOT NULL,
  topic TEXT,
  room_type TEXT NOT NULL DEFAULT 'text', -- 'text' | 'voice'
  is_private BOOLEAN DEFAULT FALSE,
  invite_code TEXT UNIQUE,
  created_by TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.community_rooms ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read community_rooms" ON public.community_rooms;
CREATE POLICY "Public read community_rooms"
  ON public.community_rooms FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public insert community_rooms" ON public.community_rooms;
CREATE POLICY "Public insert community_rooms"
  ON public.community_rooms FOR INSERT WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.community_rooms;
