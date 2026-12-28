'use client';

export const dynamic = "force-dynamic";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Hash,
  Send,
  Volume2,
  Reply,
  X,
  CheckCircle2,
  Users,
  BookOpen,
  Lock,
  Plus,
  Key,
  MessageSquare,
  Video,
  Copy,
  Check,
  ChevronDown,
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import {
  useCommunityRealtime,
  ChatMessage,
  OnlineUser,
} from '@/hooks/useCommunityRealtime';
import { useLanguageContext } from '@/lib/language-context';
import { SiteHeader } from '@/components/SiteHeader';
import { getCommunityConfig, DEFAULT_TEXT_CHANNELS } from '@/lib/communityConfig';
import CreateRoomModal from '@/components/community/CreateRoomModal';

// Supabase client for realtime subscriptions
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

interface CommunityRoom {
  id: string;
  language: string;
  name: string;
  topic: string | null;
  room_type: 'text' | 'voice';
  is_private: boolean;
  invite_code: string | null;
  created_by: string;
  created_by_name: string;
  created_at: string;
}

const ICEBREAKERS: Record<string, { target: string; en: string }> = {
  de: { target: 'Was war das Beste, das dir diese Woche passiert ist?', en: 'What was the best thing that happened to you this week?' },
  fr: { target: "Quelle est la meilleure chose qui te soit arrivée cette semaine ?", en: 'What was the best thing that happened to you this week?' },
  es: { target: '¿Qué fue lo mejor que te pasó esta semana?', en: 'What was the best thing that happened to you this week?' },
  it: { target: 'Qual è stata la cosa più bella che ti è successa questa settimana?', en: 'What was the best thing that happened to you this week?' },
  pt: { target: 'Qual foi a melhor coisa que aconteceu com você esta semana?', en: 'What was the best thing that happened to you this week?' },
  ja: { target: '今週あった一番良かったことは何ですか？', en: 'What was the best thing that happened to you this week?' },
  ar: { target: 'ما هو أفضل شيء حدث لك هذا الأسبوع؟', en: 'What was the best thing that happened to you this week?' },
};

import { Suspense } from 'react';

function CommunityPageInner() {
  const language = useLanguageContext();
  const targetLanguage: string = language.languageCode || 'de';
  const cefrLevel: string = language.level || 'B1';
  const config = getCommunityConfig(targetLanguage);
  const isRtl = targetLanguage === 'ar';

  const searchParams = useSearchParams();
  const router = useRouter();

  const [activeChannel, setActiveChannel] = useState('general-chat');
  const [activeRoom, setActiveRoom] = useState<CommunityRoom | null>(null);
  const [mobileChannelsOpen, setMobileChannelsOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<OnlineUser | null>(null);
  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [translatedIds, setTranslatedIds] = useState<Record<string, string>>({});
  const [grammarTip, setGrammarTip] = useState<string | null>(null);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);

  // Rooms state
  const [rooms, setRooms] = useState<CommunityRoom[]>([]);
  const [voiceParticipants, setVoiceParticipants] = useState<Record<string, string[]>>({});
  const [unlockedRooms, setUnlockedRooms] = useState<Set<string>>(new Set());
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' | 'info' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const presenceChannelRef = useRef<any>(null);

  // Load unlocked rooms from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('unlocked_private_rooms');
      if (stored) {
        setUnlockedRooms(new Set(JSON.parse(stored)));
      }
    } catch {
      // ignore
    }
  }, []);

  // Create persistent per-tab session identity
  useEffect(() => {
    let storedId = sessionStorage.getItem('sia_guest_id');
    let storedName = sessionStorage.getItem('sia_guest_name');
    if (!storedId) {
      storedId = `guest-${Math.random().toString(36).slice(0, 8)}`;
      storedName = `Learner #${Math.floor(100 + Math.random() * 900)}`;
      sessionStorage.setItem('sia_guest_id', storedId);
      sessionStorage.setItem('sia_guest_name', storedName);
    }
    setCurrentUser({
      userId: storedId,
      username: storedName || 'Learner',
      cefrLevel,
      isGuest: true,
    });
  }, [cefrLevel]);

  // Fetch rooms for active language
  const showToast = useCallback((message: string, type: 'error' | 'success' | 'info' = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const fetchRooms = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('community_rooms')
        .select('*')
        .eq('language', targetLanguage)
        .order('created_at', { ascending: false });
      if (error) {
        showToast('Failed to load rooms. Please try again.', 'error');
        return;
      }
      if (data) {
        setRooms(data as CommunityRoom[]);
      }
    } catch {
      showToast('Failed to load rooms. Please try again.', 'error');
    }
  }, [targetLanguage, showToast]);

  useEffect(() => {
    fetchRooms();

    // Subscribe to realtime changes on community_rooms
    const channel = supabase
      .channel(`community_rooms:${targetLanguage}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'community_rooms',
          filter: `language=eq.${targetLanguage}`,
        },
        () => {
          fetchRooms();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [targetLanguage, fetchRooms]);

  // Handle URL query params for joining private rooms
  useEffect(() => {
    const roomCode = searchParams.get('room');
    const langParam = searchParams.get('lang');
    if (langParam && langParam !== targetLanguage) {
      language.setLanguageCode(langParam);
      return;
    }
    if (roomCode) {
      // Look up the room by invite code
      supabase
        .from('community_rooms')
        .select('*')
        .eq('invite_code', roomCode.toUpperCase())
        .single()
        .then(({ data, error }) => {
          if (!error && data) {
            const room = data as CommunityRoom;
            // Unlock locally
            setUnlockedRooms((prev) => {
              const next = new Set(prev);
              next.add(room.id);
              localStorage.setItem('unlocked_private_rooms', JSON.stringify([...next]));
              return next;
            });
            // Switch language if needed
            if (room.language !== targetLanguage) {
              language.setLanguageCode(room.language);
            }
            setActiveRoom(room);
            setActiveChannel(room.id);
          }
        });
    }
  }, [searchParams, targetLanguage, language]);

  // Presence tracking for voice rooms
  useEffect(() => {
    if (!activeRoom || activeRoom.room_type !== 'voice' || !currentUser) return;

    const channelName = `voice_room:${targetLanguage}:${activeRoom.id}`;
    const channel = supabase.channel(channelName, {
      config: { presence: { key: currentUser.userId } },
    });

    try {
      channel.on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const participants: string[] = [];
        for (const key in state) {
          const presences = state[key] as any[];
          for (const p of presences) {
            if (p.username) participants.push(p.username);
          }
        }
        setVoiceParticipants((prev) => ({
          ...prev,
          [activeRoom.id]: participants,
        }));
      });
    } catch {
      // Channel already subscribed (e.g., by sidebar tracking) — skip adding callback
    }

    if (channel.state !== 'joined' && channel.state !== 'joining') {
      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            userId: currentUser.userId,
            username: currentUser.username,
          });
        }
      });
    } else {
      // Already subscribed — just track presence
      channel.track({
        userId: currentUser.userId,
        username: currentUser.username,
      });
    }

    presenceChannelRef.current = channel;

    return () => {
      channel.untrack();
      supabase.removeChannel(channel);
      presenceChannelRef.current = null;
    };
  }, [activeRoom, targetLanguage, currentUser]);

  // Presence for sidebar voice lounges (track participant counts)
  useEffect(() => {
    const channels: any[] = [];

    // Track user-created voice rooms (which have real database IDs)
    // Default lounges are tracked only after they are created as real rooms
    const voiceRooms = rooms.filter((r) => r.room_type === 'voice');
    voiceRooms.forEach((room) => {
      const channelName = `voice_room:${targetLanguage}:${room.id}`;
      const ch = supabase.channel(channelName);
      try {
        ch.on('presence', { event: 'sync' }, () => {
          const state = ch.presenceState();
          const participants: string[] = [];
          for (const key in state) {
            const presences = state[key] as any[];
            for (const p of presences) {
              if (p.username) participants.push(p.username);
            }
          }
          setVoiceParticipants((prev) => ({
            ...prev,
            [room.id]: participants,
          }));
        });
        if (ch.state !== 'joined' && ch.state !== 'joining') {
          ch.subscribe();
        }
      } catch {
        // Channel already subscribed (e.g., by active room tracking) — skip
      }
      channels.push(ch);
    });

    return () => {
      channels.forEach((ch) => supabase.removeChannel(ch));
    };
  }, [targetLanguage, rooms, config.voiceLounges]);

  const {
    messages,
    onlineUsers,
    typingUsers,
    isLoading,
    sendMessage,
    toggleReaction,
    broadcastTyping,
  } = useCommunityRealtime({
    language: targetLanguage,
    channel: activeChannel,
    currentUser,
  });

  // Auto-scroll on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingUsers]);

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || !currentUser) return;

    setInputText('');
    setGrammarTip(null);
    const parentId = replyingTo?.id || null;
    setReplyingTo(null);

    await sendMessage(text, parentId);

    const mentioned = config.aiPartners.find((p) =>
      text.toLowerCase().includes(p.mention.toLowerCase())
    );
    const otherHumansOnline = onlineUsers.filter(
      (u) => u.userId !== currentUser.userId
    ).length;

    if (mentioned || otherHumansOnline === 0) {
      const partner = mentioned || config.aiPartners[0];
      broadcastTyping(partner.name);

      setTimeout(async () => {
        await fetch('/api/community/ai-reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            language: targetLanguage,
            channel: activeChannel,
            messageContent: text,
            senderUsername: currentUser.username,
            mentionedPartner: partner.id,
            recentMessages: messages.slice(-6),
          }),
        });
      }, 1200);
    }
  };

  const handleSpeak = async (text: string) => {
    if (!text || !text.trim()) return;
    try {
      const { playNativeSpeech } = await import('@/lib/speak');
      await playNativeSpeech({
        text,
        languageCode: targetLanguage,
        voiceGender: 'female',
      });
    } catch {
      showToast('Failed to play speech. Please try again.', 'error');
    }
  };

  const handleToggleTranslate = (msg: ChatMessage) => {
    if (translatedIds[msg.id]) {
      const copy = { ...translatedIds };
      delete copy[msg.id];
      setTranslatedIds(copy);
      return;
    }
    setTranslatedIds((prev) => ({
      ...prev,
      [msg.id]: `Translation preview: "${msg.content}"`,
    }));
  };

  const handleCheckSentence = async () => {
    if (!inputText.trim()) return;
    setIsCheckingGrammar(true);
    try {
      const res = await fetch('/api/learn/check-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLanguage,
          cefrLevel,
          prompt: `Community chat message in #${activeChannel}`,
          userAnswer: inputText,
        }),
      });
      const data = await res.json();
      setGrammarTip(
        data.correctedSentence
          ? `Suggested: ${data.correctedSentence} — ${data.tip || data.feedback}`
          : 'Looks natural and ready to send!'
      );
    } catch {
      setGrammarTip('Ready to send!');
    } finally {
      setIsCheckingGrammar(false);
    }
  };

  const insertToken = (token: string) => {
    setInputText((prev) => `${prev}${token}`);
    inputRef.current?.focus();
  };

  const icebreaker = ICEBREAKERS[targetLanguage] || ICEBREAKERS.de;
  const charChips = config.specialChars;

  // Filter rooms
  const publicRooms = rooms.filter((r) => !r.is_private);
  const privateRooms = rooms.filter(
    (r) => r.is_private && (unlockedRooms.has(r.id) || r.created_by === currentUser?.userId)
  );

  const textRooms = [...publicRooms, ...privateRooms].filter((r) => r.room_type === 'text');
  const voiceRooms = [...publicRooms, ...privateRooms].filter((r) => r.room_type === 'voice');

  const handleCreateRoom = async (roomData: {
    name: string;
    topic: string;
    roomType: 'text' | 'voice';
    isPrivate: boolean;
    inviteCode: string | null;
  }) => {
    if (!currentUser) return;
    try {
      const { data, error } = await supabase
        .from('community_rooms')
        .insert({
          language: targetLanguage,
          name: roomData.name,
          topic: roomData.topic || null,
          room_type: roomData.roomType,
          is_private: roomData.isPrivate,
          invite_code: roomData.inviteCode,
          created_by: currentUser.userId,
          created_by_name: currentUser.username,
        })
        .select()
        .single();

      if (error) {
        showToast('Failed to create room. Please try again.', 'error');
        return;
      }

      if (data) {
        const newRoom = data as CommunityRoom;
        if (roomData.isPrivate && roomData.inviteCode) {
          setUnlockedRooms((prev) => {
            const next = new Set(prev);
            next.add(newRoom.id);
            localStorage.setItem('unlocked_private_rooms', JSON.stringify([...next]));
            return next;
          });
        }
        setActiveRoom(newRoom);
        setActiveChannel(newRoom.id);
        showToast('Room created successfully.', 'success');
      }
    } catch {
      showToast('Failed to create room. Please try again.', 'error');
    }
  };

  const handleJoinCode = async (code: string) => {
    try {
      const { data, error } = await supabase
        .from('community_rooms')
        .select('*')
        .eq('invite_code', code)
        .single();

      if (error || !data) {
        showToast('Room not found. Check the invite code.', 'error');
        return;
      }

      const room = data as CommunityRoom;
      setUnlockedRooms((prev) => {
        const next = new Set(prev);
        next.add(room.id);
        localStorage.setItem('unlocked_private_rooms', JSON.stringify([...next]));
        return next;
      });
      if (room.language !== targetLanguage) {
        language.setLanguageCode(room.language);
      }
      setActiveRoom(room);
      setActiveChannel(room.id);
      showToast('Joined room successfully.', 'success');
    } catch {
      showToast('Failed to join room. Please try again.', 'error');
    }
  };

  const handleLeaveRoom = () => {
    if (presenceChannelRef.current) {
      presenceChannelRef.current.untrack();
      supabase.removeChannel(presenceChannelRef.current);
      presenceChannelRef.current = null;
    }
    setActiveRoom(null);
    setActiveChannel('general-chat');
  };

  const handleCopyInviteLink = () => {
    if (!activeRoom?.invite_code) return;
    const link = `${window.location.origin}/community?lang=${targetLanguage}&room=${activeRoom.invite_code}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Voice & Video lounge active
  const isVoiceLounge = activeRoom?.room_type === 'voice';

  if (isVoiceLounge && activeRoom) {
    return (
      <>
        <SiteHeader />
        {toast && (
          <div
            className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl shadow-lg text-sm font-medium transition-all ${
              toast.type === 'error'
                ? 'bg-red-500/90 text-white'
                : toast.type === 'success'
                ? 'bg-green-500/90 text-white'
                : 'bg-zinc-800/90 text-white'
            }`}
          >
            {toast.message}
          </div>
        )}
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="min-h-[calc(100vh-5.5rem)] max-w-7xl mx-auto px-3 sm:px-6 py-4 flex flex-col gap-4 text-white"
        >
          {/* Top Control Bar */}
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-zinc-950/65 backdrop-blur-xl border border-white/15 p-4">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-white">{activeRoom.name}</h1>
              {activeRoom.is_private && activeRoom.invite_code && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800 text-xs text-zinc-300">
                  <Lock className="w-3 h-3" />
                  {activeRoom.invite_code}
                </span>
              )}
              <span className="px-2 py-0.5 rounded-full bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] text-xs font-bold">
                {targetLanguage.toUpperCase()}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {activeRoom.invite_code && (
                <button
                  onClick={handleCopyInviteLink}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/50 border border-white/15 text-xs text-white hover:bg-zinc-800 transition"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied!' : 'Copy Invite Link'}
                </button>
              )}
              <button
                onClick={handleLeaveRoom}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/90 hover:bg-red-500 text-white text-xs font-bold transition"
              >
                <X className="w-3.5 h-3.5" />
                Leave Call
              </button>
            </div>
          </div>

          {/* Jitsi Meet Embed */}
          <div className="flex-1 rounded-2xl bg-zinc-950/65 backdrop-blur-xl border border-white/15 overflow-hidden min-h-[500px]">
            <iframe
              src={`https://meet.jit.si/SayItAgain-${targetLanguage}-${activeRoom.id}#userInfo.displayName="${encodeURIComponent(currentUser?.username || 'Learner')}"&config.startWithAudioMuted=false&config.startWithVideoMuted=true&config.prejoinPageEnabled=false&interfaceConfig.SHOW_JITSI_WATERMARK=false`}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="w-full h-full border-0"
              title="Voice & Video Lounge"
            />
          </div>

          {/* AI Topic Prompts Drawer */}
          <div className="rounded-2xl bg-zinc-950/65 backdrop-blur-xl border border-white/15 p-4">
            <h3 className="text-sm font-bold text-white mb-2">AI Discussion Starters</h3>
            <div className="grid gap-2">
              {[
                `Describe your favorite ${config.voiceLounges[0]} experience.`,
                `What challenges have you faced learning ${targetLanguage.toUpperCase()}?`,
                `Share a cultural fact about a ${targetLanguage.toUpperCase()}-speaking country.`,
              ].map((prompt, idx) => (
                <div key={idx} className="p-2 rounded-xl bg-zinc-900/50 border border-white/10 text-sm text-zinc-300">
                  {prompt}
                </div>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      {toast && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl shadow-lg text-sm font-medium transition-all ${
            toast.type === 'error'
              ? 'bg-red-500/90 text-white'
              : toast.type === 'success'
              ? 'bg-green-500/90 text-white'
              : 'bg-zinc-800/90 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="min-h-[calc(100vh-5.5rem)] max-w-7xl mx-auto px-3 sm:px-6 py-4 flex gap-4 text-white"
      >
        {/* LEFT SIDEBAR */}
        <aside
          className={`${
            mobileChannelsOpen
              ? 'fixed inset-y-20 left-4 z-40 w-64 bg-zinc-950/95'
              : 'hidden md:flex w-60 bg-zinc-900/45'
          } flex-col rounded-2xl backdrop-blur-xl border border-white/15 p-3.5 shadow-xl shrink-0 overflow-y-auto`}
        >
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
            <div>
              <p className="text-[11px] font-bold tracking-widest text-[var(--accent-primary)] uppercase">
                {config.serverName}
              </p>
              <h2 className="text-sm font-semibold text-white">Live Study Server</h2>
            </div>
            {mobileChannelsOpen && (
              <button
                onClick={() => setMobileChannelsOpen(false)}
                className="md:hidden p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Section A: Text Channels */}
          <p className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase px-2 mb-2">
            Text Channels
          </p>
          <nav className="space-y-1 mb-4">
            {DEFAULT_TEXT_CHANNELS.map((ch) => {
              const active = activeChannel === ch.id && !activeRoom;
              return (
                <button
                  key={ch.id}
                  onClick={() => {
                    setActiveRoom(null);
                    setActiveChannel(ch.id);
                    setMobileChannelsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl transition-all duration-150 flex items-start gap-2.5 ${
                    active
                      ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                      : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Hash
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      active ? 'text-[var(--accent-primary)]' : 'text-zinc-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{ch.label}</div>
                    <div className="text-[11px] text-zinc-400 truncate">{ch.desc}</div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Section B: Live Discussions */}
          <div className="mb-4">
            <div className="flex items-center justify-between px-2 mb-2">
              <p className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase">
                Live Discussions
              </p>
              <div className="flex gap-1">
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="p-1 rounded-lg bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/30 transition"
                  title="Create Room"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="p-1 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition"
                  title="Join with Code"
                >
                  <Key className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <nav className="space-y-1">
              {textRooms.map((room) => {
                const active = activeRoom?.id === room.id;
                const isLocked = room.is_private && !unlockedRooms.has(room.id) && room.created_by !== currentUser?.userId;
                return (
                  <button
                    key={room.id}
                    onClick={() => {
                      if (isLocked) return;
                      setActiveRoom(room);
                      setActiveChannel(room.id);
                      setMobileChannelsOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-all duration-150 flex items-start gap-2.5 ${
                      active
                        ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                        : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                    } ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    {room.is_private ? (
                      <Lock className="w-4 h-4 mt-0.5 shrink-0 text-zinc-400" />
                    ) : (
                      <MessageSquare className="w-4 h-4 mt-0.5 shrink-0 text-zinc-400" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{room.name}</div>
                      {room.topic && (
                        <div className="text-[11px] text-zinc-400 truncate">{room.topic}</div>
                      )}
                    </div>
                  </button>
                );
              })}
              {textRooms.length === 0 && (
                <p className="text-zinc-500 text-xs px-3 py-2">No discussions yet. Create one!</p>
              )}
            </nav>
          </div>

          {/* Section C: Voice & Video Lounges */}
          <div className="mb-4">
            <p className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase px-2 mb-2">
              Voice & Video Lounges
            </p>
            <nav className="space-y-1">
              {config.voiceLounges
                .filter((lounge) => !voiceRooms.some((r) => r.name === lounge))
                .map((lounge, idx) => {
                // Find the real DB room for this default lounge (if created)
                const realRoom = voiceRooms.find((r) => r.name === lounge);
                const roomId = realRoom ? realRoom.id : `default-voice-${idx}`;
                const participants = voiceParticipants[roomId] || [];
                return (
                  <button
                    key={roomId}
                    onClick={async () => {
                      try {
                        // Check if a room with this name already exists in the DB for this language
                        const { data: existingRoom, error: fetchError } = await supabase
                          .from('community_rooms')
                          .select('*')
                          .eq('language', targetLanguage)
                          .eq('name', lounge)
                          .eq('room_type', 'voice')
                          .limit(1)
                          .maybeSingle();

                        if (fetchError) {
                          showToast('Failed to check for existing room.', 'error');
                          return;
                        }

                        if (existingRoom) {
                          const room = existingRoom as CommunityRoom;
                          // Update local rooms state if not already present
                          setRooms((prev) => {
                            if (prev.some((r) => r.id === room.id)) return prev;
                            return [room, ...prev];
                          });
                          setActiveRoom(room);
                          setActiveChannel(room.id);
                        } else {
                          // Create a new voice room
                          await handleCreateRoom({
                            name: lounge,
                            topic: '',
                            roomType: 'voice',
                            isPrivate: false,
                            inviteCode: null,
                          });
                        }
                      } catch {
                        showToast('Failed to open voice lounge. Please try again.', 'error');
                      }
                      setMobileChannelsOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl transition-all duration-150 flex items-start gap-2.5 text-zinc-300 hover:bg-white/10 hover:text-white"
                  >
                    <Volume2 className="w-4 h-4 mt-0.5 shrink-0 text-[var(--accent-primary)]" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{lounge}</div>
                      {participants.length > 0 && (
                        <div className="text-[11px] text-zinc-400 truncate">
                          {participants.join(', ')}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
              {voiceRooms.map((room) => {
                const participants = voiceParticipants[room.id] || [];
                return (
                  <button
                    key={room.id}
                    onClick={() => {
                      setActiveRoom(room);
                      setActiveChannel(room.id);
                      setMobileChannelsOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-all duration-150 flex items-start gap-2.5 ${
                      activeRoom?.id === room.id
                        ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                        : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Video className="w-4 h-4 mt-0.5 shrink-0 text-[var(--accent-primary)]" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate flex items-center gap-1">
                        {room.is_private && <Lock className="w-3 h-3" />}
                        {room.name}
                      </div>
                      {participants.length > 0 && (
                        <div className="text-[11px] text-zinc-400 truncate">
                          {participants.join(', ')}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* User profile */}
          {currentUser && (
            <div className="mt-auto pt-3 border-t border-white/10 flex items-center gap-2.5 px-2">
              <div className="w-8 h-8 rounded-full bg-[var(--accent-primary)] text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
                {currentUser.username.slice(0, 2).toUpperCase()}
              </div>
              <span className="text-sm font-medium">{currentUser.username}</span>
              {currentUser.isGuest && <span className="text-zinc-400 text-xs">· Guest</span>}
              <span className="text-zinc-400 text-xs ml-2">· {currentUser.cefrLevel}</span>
            </div>
          )}
        </aside>

        {/* CENTER COLUMN */}
        <main className={`flex-1 w-0 ${mobileChannelsOpen ? 'pl-8' : 'md:pl-6'}`}>
          <div className="bg-zinc-950/45 backdrop-blur-md border border-white/15 rounded-2xl p-4 h-full flex flex-col">
            {/* Channel Header */}
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-widest text-[var(--accent-primary)] uppercase">
                  {activeRoom ? activeRoom.name.toUpperCase() : activeChannel.toUpperCase()}
                </p>
                <h1 className="text-2xl font-bold text-white">
                  {targetLanguage.toUpperCase()} · {cefrLevel}
                </h1>
              </div>
              <button
                onClick={() => setMobileChannelsOpen(true)}
                className="md:hidden p-1.5 rounded-lg bg-white/10 text-white"
                aria-label="Open channels"
              >
                <Hash className="w-4 h-4" />
              </button>
            </div>

            {/* Daily Icebreaker */}
            <div className="mb-4 rounded-xl bg-zinc-950/50 p-3 border border-white/10">
              <p className="text-[10px] font-bold tracking-widest text-[var(--accent-primary)] uppercase">
                Daily Icebreaker
              </p>
              <p className="text-sm font-bold">{icebreaker.target}</p>
              <p className="text-zinc-400 text-sm">{icebreaker.en}</p>
              <button
                onClick={() => handleSpeak(icebreaker.target)}
                className="mt-2 p-1 rounded-lg bg-white/10 hover:bg-white/20 text-[var(--accent-primary)] shrink-0 transition"
                title="Listen to prompt"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Message Feed */}
            <div className="flex-1 h-[calc(70vh-4rem)] overflow-auto space-y-2" ref={chatEndRef}>
              {isLoading ? (
                <p className="text-zinc-400 text-sm text-center py-8">Connecting to live channel...</p>
              ) : messages.length === 0 ? (
                <p className="text-zinc-400 text-sm text-center py-8">
                  No messages in #{activeChannel} yet. Say hello or mention{' '}
                  {config.aiPartners[0].mention} to start chatting!
                </p>
              ) : (
                messages.map((msg) => {
                  const parentMsg = msg.reply_to_id
                    ? messages.find((m) => m.id === msg.reply_to_id)
                    : null;
                  const reactionEntries = Object.entries(msg.reactions || {}).filter(
                    ([, users]) => users.length > 0
                  );
                  return (
                    <div
                      key={msg.id}
                      className="flex items-start gap-3 rounded-xl bg-zinc-900/50 p-3 border border-white/10"
                    >
                      <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs bg-zinc-800">
                        {msg.username.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{msg.username}</p>
                        <p className="text-sm text-zinc-300 break-words">{msg.content}</p>
                        <p className="text-[10px] text-zinc-400 truncate mt-1">
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      {parentMsg && (
                        <div className="mt-1 text-xs text-zinc-400">
                          <strong>{parentMsg.username} said:</strong> {parentMsg.content}
                        </div>
                      )}
                      {reactionEntries.length > 0 && (
                        <div className="flex gap-1">
                          {reactionEntries.map(([emoji, users]) => {
                            const reacted =
                              currentUser && users.includes(currentUser.userId);
                            return (
                              <button
                                key={emoji}
                                onClick={() => toggleReaction(msg.id, emoji)}
                                className={`
                                  px-2 py-0.5 rounded-full text-xs flex items-center gap-1 border transition
                                  ${reacted ? 'bg-[var(--accent-primary)]/20 border-[var(--accent-primary)] text-white' : 'bg-white/10 border-white/15 text-zinc-300 hover:bg-white/15'}
                                `}
                              >
                                {emoji}
                                {users.length}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {msg.is_ai && (
                        <span className="mt-0.5 text-[10px] font-bold bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] rounded border border-[var(--accent-primary)]/40 px-1.5 py-0.5">
                          AI • {msg.cefr_level}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Typing Indicator */}
            {typingUsers.length > 0 && (
              <div className="p-3 rounded-xl bg-zinc-950/30 border border-white/10 text-zinc-400 mb-3">
                {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
              </div>
            )}

            {/* Composer */}
            <div className="mt-3 rounded-xl bg-zinc-950/60 border border-white/15 p-3 flex flex-col gap-2">
              {replyingTo && (
                <div className="flex items-center gap-2 mb-2 px-2 py-1 rounded bg-zinc-950/30">
                  <p className="text-zinc-300 text-xs">
                    Replying to @{replyingTo.username}: {replyingTo.content}
                  </p>
                  <button
                    onClick={() => setReplyingTo(null)}
                    className="text-zinc-400 hover:text-white text-xs"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {grammarTip && (
                <div className="mb-2 p-2 rounded bg-zinc-950/40 text-zinc-300 text-xs">
                  {grammarTip}
                  <button
                    onClick={() => setGrammarTip(null)}
                    className="ml-2 text-zinc-400 hover:text-white text-xs"
                  >
                    ✕
                  </button>
                </div>
              )}

              {charChips.length > 0 && (
                <div className="flex gap-1 mb-1 flex-wrap">
                  {charChips.map((char) => (
                    <button
                      key={char}
                      type="button"
                      onClick={() => insertToken(char)}
                      className="px-2 py-0.5 rounded bg-zinc-950/40 hover:bg-zinc-950/30 text-zinc-300 text-xs font-medium transition"
                    >
                      {char}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex gap-2 items-end">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={inputText}
                  onChange={(e) => {
                    setInputText(e.target.value);
                    broadcastTyping();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={`Message #${activeChannel} or @mention a tutor...`}
                  className="flex-1 resize-none rounded-xl bg-zinc-950/60 border border-white/15 min-h-[44px] py-2.5 px-3.5 leading-normal text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-[var(--accent-primary)]"
                />

                <div className="flex gap-1 items-center shrink-0">
                  <button
                    type="button"
                    onClick={handleCheckSentence}
                    disabled={isCheckingGrammar || !inputText.trim()}
                    className="px-3 py-2.5 rounded-xl bg-zinc-950/50 hover:bg-zinc-950/40 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 transition"
                    title="Check grammar before sending"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {isCheckingGrammar ? 'Checking...' : 'Check'}
                  </button>

                  <button
                    type="button"
                    onClick={handleSend}
                    className="px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-zinc-950 font-semibold text-xs transition hover:bg-opacity-90 flex items-center gap-1.5"
                    title="Send message"
                  >
                    <Send className="w-4 h-4" />
                    SEND
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* RIGHT SIDEBAR */}
        <aside
          className={`${
            mobileChannelsOpen
              ? 'fixed inset-y-20 right-4 z-40 w-64 bg-zinc-950/95'
              : 'hidden md:flex w-72 bg-zinc-900/45'
          } flex-col gap-4 rounded-2xl backdrop-blur-xl border border-white/15 p-4 shadow-xl shrink-0 overflow-y-auto`}
        >
          {/* AI Language Partners */}
          <div>
            <p className="text-[10px] font-bold tracking-widest text-[var(--accent-primary)] uppercase flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              AI Language Partners
            </p>
            {config.aiPartners.map((partner) => (
              <button
                key={partner.id}
                onClick={() => insertToken(`${partner.mention} `)}
                className="w-full text-left px-3 py-2 rounded-xl bg-zinc-950/45 hover:bg-white/10 border border-white/10 flex items-center justify-between transition mb-2 whitespace-nowrap"
                title={`Mention ${partner.mention}`}
              >
                <span className="whitespace-nowrap">{partner.name}</span>
                <span className="text-zinc-400 text-xs whitespace-nowrap">
                  AI Tutor • {partner.level}
                </span>
                <span className="text-zinc-400 text-xs whitespace-nowrap">
                  {partner.mention}
                </span>
              </button>
            ))}
          </div>

          {/* Online Learners */}
          <div>
            <p className="text-[10px] font-bold tracking-widest text-[var(--accent-primary)] uppercase flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              Online Learners ({onlineUsers.length})
            </p>
            {onlineUsers.map((learner) => (
              <div
                key={learner.userId}
                className="w-full text-left px-3 py-2 rounded-xl bg-zinc-900/50 border border-white/10 mb-1 transition"
              >
                <span className="font-medium">{learner.username}</span>
                <span className="text-zinc-400 text-xs ml-1">
                  {targetLanguage} · {learner.cefrLevel}
                </span>
              </div>
            ))}
          </div>

          {/* Shared Decks */}
          <div className="w-full">
            <p className="text-[10px] font-bold tracking-widest text-[var(--accent-primary)] uppercase flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              Shared Decks
            </p>
            <div className="mt-2 p-2 rounded bg-zinc-950/40 border border-white/10 w-full">
              <p className="text-zinc-400 text-xs">Curated • 5 cards</p>
              <p className="font-medium text-sm mt-1">STUDY DECK</p>
            </div>
          </div>

          {/* 5-Minute Group Quiz */}
          <div className="w-full">
            <p className="text-[10px] font-bold tracking-widest text-[var(--accent-primary)] uppercase flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" />
              5-Minute Group Quiz
            </p>
            <div className="mt-2 p-2 rounded bg-zinc-950/40 border border-white/10 w-full">
              <p className="text-zinc-400 text-xs">Quick vocabulary challenge</p>
              <button className="mt-2 w-full px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-zinc-950 text-xs font-semibold transition hover:bg-opacity-90">
                Start Quiz
              </button>
            </div>
          </div>
        </aside>

        {/* Create Room Modal */}
        <CreateRoomModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateRoom}
          onJoinCode={handleJoinCode}
        />
      </div>
    </>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-zinc-950 text-white">Loading...</div>}>
      <CommunityPageInner />
    </Suspense>
  );
}