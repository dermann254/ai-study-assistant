'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';

export interface ChatMessage {
  id: string;
  language: string;
  channel: string;
  user_id: string;
  username: string;
  cefr_level: string;
  is_ai: boolean;
  content: string;
  reply_to_id?: string | null;
  reactions?: Record<string, string[]>;
  created_at: string;
}

export interface OnlineUser {
  userId: string;
  username: string;
  cefrLevel: string;
  isGuest: boolean;
}

function sanitizeContent(raw: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const firstVal = Object.values(parsed).find((v) => typeof v === 'string');
      if (typeof firstVal === 'string') return firstVal;
    } catch {
      // Fallback to raw text
    }
  }
  return trimmed;
}

export function useCommunityRealtime({
  language,
  channel,
  currentUser,
}: {
  language: string;
  channel: string;
  currentUser: OnlineUser | null;
}) {
  const supabase = createClient();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const roomRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingCooldownRef = useRef<boolean>(false);

  useEffect(() => {
    if (!currentUser) return;
    setIsLoading(true);
    const roomName = `community:${language}:${channel}`;

    // 1. Load initial message history
    supabase
      .from('community_messages')
      .select('*')
      .eq('language', language)
      .eq('channel', channel)
      .order('created_at', { ascending: true })
      .limit(75)
      .then(({ data }) => {
        if (data) {
          setMessages(
            data.map((m) => ({ ...m, content: sanitizeContent(m.content) }))
          );
        }
        setIsLoading(false);
      });

    // 2. Join Supabase Realtime channel
    const room = supabase.channel(roomName, {
      config: { presence: { key: currentUser.userId } },
    });

    room
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'community_messages',
          filter: `language=eq.${language}`,
        },
        (payload) => {
          const incoming = payload.new as ChatMessage;
          if (incoming.channel === channel) {
            const cleanMsg = {
              ...incoming,
              content: sanitizeContent(incoming.content),
            };
            setMessages((prev) =>
              prev.some((m) => m.id === cleanMsg.id) ? prev : [...prev, cleanMsg]
            );
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'community_messages',
          filter: `language=eq.${language}`,
        },
        (payload) => {
          const updated = payload.new as ChatMessage;
          if (updated.channel === channel) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === updated.id
                  ? { ...updated, content: sanitizeContent(updated.content) }
                  : m
              )
            );
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = room.presenceState() as Record<string, OnlineUser[]>;
        const deduped = Object.values(state)
          .map((entries) => entries[0])
          .filter(
            (u): u is OnlineUser =>
              Boolean(u) &&
              !u.username.toLowerCase().includes('buffy test') &&
              u.username.toLowerCase() !== 'test'
          );
        setOnlineUsers(deduped);
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        if (payload?.username && payload.username !== currentUser.username) {
          setTypingUsers((prev) =>
            prev.includes(payload.username) ? prev : [...prev, payload.username]
          );
          setTimeout(() => {
            setTypingUsers((prev) =>
              prev.filter((name) => name !== payload.username)
            );
          }, 3000);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await room.track(currentUser);
        }
      });

    roomRef.current = room;

    return () => {
      supabase.removeChannel(room);
    };
  }, [language, channel, currentUser?.userId]);

  const sendMessage = useCallback(
    async (content: string, replyToId?: string | null) => {
      if (!currentUser || !content.trim()) return null;

      const { data, error } = await supabase
        .from('community_messages')
        .insert({
          language,
          channel,
          user_id: currentUser.userId,
          username: currentUser.username,
          cefr_level: currentUser.cefrLevel,
          is_ai: false,
          content: content.trim(),
          reply_to_id: replyToId || null,
          reactions: {},
        })
        .select()
        .single();

      return error ? null : (data as ChatMessage);
    },
    [language, channel, currentUser]
  );

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (!currentUser) return;
      const target = messages.find((m) => m.id === messageId);
      if (!target) return;

      const currentReactions = { ...(target.reactions || {}) };
      const usersForEmoji = new Set(currentReactions[emoji] || []);

      if (usersForEmoji.has(currentUser.userId)) {
        usersForEmoji.delete(currentUser.userId);
      } else {
        usersForEmoji.add(currentUser.userId);
      }

      if (usersForEmoji.size === 0) {
        delete currentReactions[emoji];
      } else {
        currentReactions[emoji] = Array.from(usersForEmoji);
      }

      // Optimistic UI update
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, reactions: currentReactions } : m
        )
      );

      await supabase
        .from('community_messages')
        .update({ reactions: currentReactions })
        .eq('id', messageId);
    },
    [messages, currentUser]
  );

  const broadcastTyping = useCallback(
    (overrideName?: string) => {
      if (!roomRef.current || !currentUser) return;
      const nameToSend = overrideName || currentUser.username;

      if (!overrideName) {
        if (typingCooldownRef.current) return;
        typingCooldownRef.current = true;
        setTimeout(() => {
          typingCooldownRef.current = false;
        }, 2000);
      }

      roomRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload: { username: nameToSend },
      });
    },
    [currentUser]
  );

  return {
    messages,
    onlineUsers,
    typingUsers,
    isLoading,
    sendMessage,
    toggleReaction,
    broadcastTyping,
  };
}
