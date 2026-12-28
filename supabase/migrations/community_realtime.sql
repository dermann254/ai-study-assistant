-- Community Realtime Migration
-- Run this once in your Supabase SQL Editor to create the table, policies, and Realtime broadcast channel.

CREATE TABLE IF NOT EXISTS public.community_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  language TEXT NOT NULL,
  channel TEXT NOT NULL,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  cefr_level TEXT DEFAULT 'A2',
  is_ai BOOLEAN DEFAULT FALSE,
  content TEXT NOT NULL,
  reply_to_id UUID REFERENCES public.community_messages(id) ON DELETE SET NULL,
  reactions JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.community_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read community_messages" ON public.community_messages;
CREATE POLICY "Public read community_messages"
  ON public.community_messages FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public insert community_messages" ON public.community_messages;
CREATE POLICY "Public insert community_messages"
  ON public.community_messages FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public update reactions" ON public.community_messages;
CREATE POLICY "Public update reactions"
  ON public.community_messages FOR UPDATE USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.community_messages;
