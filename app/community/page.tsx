'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Hash,
  Reply,
  X,
} from 'lucide-react';
import { useCommunityRealtime,
  ChatMessage,
  OnlineUser,
} from '@/hooks/useCommunityRealtime';
import { useLanguageContext } from '@/lib/language-context';


const CHANNELS = [
  { id: 'general-chat', label: 'general-chat', desc: 'Everyday live conversation' },
  { id: 'daily-icebreaker', label: 'daily-icebreaker', desc: 'Topic of the day' },
  { id: 'grammar-clinic', label: 'grammar-clinic', desc: 'Sentence checks & tips' },
  { id: 'culture-and-media', label: 'culture-and-media', desc: 'Radio, podcasts & history' },
];

const AI_PARTNERS = [
  { id: 'anna', name: 'Anna M.', level: 'B1', mention: '@Anna' },
  { id: 'marco', name: 'Marco K.', level: 'A2', mention: '@Marco' },
  { id: 'sophie', name: 'Sophie L.', level: 'B2', mention: '@Sophie' },
];

const SPECIAL_CHARS: Record<string, string[]> = {
  de: ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'],
  fr: ['é', 'è', 'ê', 'à', 'ç', 'ô', 'ù'],
  es: ['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'],
  it: ['à', 'è', 'é', 'ì', 'ò', 'ù'],
  pt: ['ã', 'õ', 'ç', 'á', 'é', 'ê', 'ó'],
  ja: ['。', '、', '「', '」', '〜'],
  ar: ['،', '؟', '؛', 'ء', 'أ', 'إ'],
};

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '🎉'];

const ICEBREAKERS: Record<string, { target: string; en: string }> = {
  de: {
    target: 'Was war das Beste, das dir diese Woche passiert ist?',
    en: 'What was the best thing that happened to you this week?',
  },
  fr: {
    target: "Quelle est la meilleure chose qui te soit arrivée cette semaine ?",
    en: 'What was the best thing that happened to you this week?',
  },
  es: {
    target: '¿Qué fue lo mejor que te pasó esta semana?',
    en: 'What was the best thing that happened to you this week?',
  },
  it: {
    target: 'Qual è stata la cosa più bella che ti è successa questa settimana?',
    en: 'What was the best thing that happened to you this week?',
  },
  pt: {
    target: 'Qual foi a melhor coisa que aconteceu com você esta semana?',
    en: 'What was the best thing that happened to you this week?',
  },
  ja: {
    target: '今週あった一番良かったことは何ですか？',
    en: 'What was the best thing that happened to you this week?',
  },
  ar: {
    target: 'ما هو أفضل شيء حدث لك هذا الأسبوع؟',
    en: 'What was the best thing that happened to you this week?',
  },
};

export default function CommunityPage() {
  const language = useLanguageContext();
  const targetLanguage: string = language.languageCode || 'de';
  const cefrLevel: string = language.level || 'B1';
  const [activeChannel, setActiveChannel] = useState('general-chat');
  const [mobileChannelsOpen, setMobileChannelsOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<OnlineUser | null>(null);
  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [translatedIds, setTranslatedIds] = useState<Record<string, string>>({});
  const [grammarTip, setGrammarTip] = useState<string | null>(null);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Create persistent per-tab session identity so Guest users never duplicate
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

  // Auto-scroll smoothly on new messages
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

    // Check if an AI partner was @mentioned or if room has no other live humans
    const mentioned = AI_PARTNERS.find((p) =>
      text.toLowerCase().includes(p.mention.toLowerCase())
    );
    const otherHumansOnline = onlineUsers.filter(
      (u) => u.userId !== currentUser.userId
    ).length;

    if (mentioned || otherHumansOnline === 0) {
      const partner = mentioned || AI_PARTNERS[0];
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

  const handleSpeak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLanguage;
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleTranslate = (msg: ChatMessage) => {
    if (translatedIds[msg.id]) {
      const copy = { ...translatedIds };
      delete copy[msg.id];
      setTranslatedIds(copy);
      return;
    }
    // Plug into your existing translation helper or endpoint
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
  const charChips = SPECIAL_CHARS[targetLanguage] || [];

  return (
    <div
      dir={targetLanguage === 'ar' ? 'rtl' : 'ltr'}
      className="h-[calc(100vh-5rem)] max-w-7xl mx-auto px-3 sm:px-6 py-4 flex gap-4 text-white"
    >
      {/* LEFT SIDEBAR: Discord Channel Rail */}
      <aside
        className={`${
          mobileChannelsOpen
            ? 'fixed inset-y-20 left-4 z-40 w-64 bg-zinc-950/95'
            : 'hidden md:flex w-60 bg-zinc-900/45'
        } flex-col rounded-2xl backdrop-blur-xl border border-white/15 p-3.5 shadow-xl shrink-0`}
      >
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
          <div>
            <p className="text-[11px] font-bold tracking-widest text-[#FACC15] uppercase">
              {targetLanguage.toUpperCase()} LOUNGE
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

        <p className="text-[10px] font-bold tracking-wider text-zinc-400 uppercase px-2 mb-2">
          Text Channels
        </p>

        <nav className="space-y-1 flex-1">
          {CHANNELS.map((ch) => {
            const active = activeChannel === ch.id;
            return (
              <button
                key={ch.id}
                onClick={() => {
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
                    active ? 'text-[#FACC15]' : 'text-zinc-400'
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

        {currentUser && (
          <div className="mt-auto pt-3 border-t border-white/10 flex items-center gap-2.5 px-2">
            <div className="w-8 h-8 rounded-full bg-[#FACC15] text-zinc-950 font-bold text-xs flex items-center justify-center shrink-0">
              {currentUser.username.slice(0, 2).toUpperCase()}
            </div>
            <span className="text-sm font-medium">{currentUser.username}</span>
            {currentUser.isGuest && <span className="text-zinc-400 text-xs">· Guest</span>}
            <span className="text-zinc-400 text-xs ml-2">· {currentUser.cefrLevel}</span>
          </div>
        )}
      </aside>

      {/* CENTER COLUMN: Live Chat Stream + Pinned Composer */}
      <main className={`flex-1 w-0 ${mobileChannelsOpen ? 'pl-8' : 'md:pl-6'}`}>

          {/* Channel Top Header */}
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold tracking-widest text-[#FACC15] uppercase">
                {activeChannel}
              </p>
              <h1 className="text-2xl font-bold text-white">{targetLanguage.toUpperCase()} · {cefrLevel}</h1>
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
            <p className="text-[10px] font-bold tracking-widest text-[#FACC15] uppercase">
              Daily Icebreaker
            </p>
            <p className="text-sm font-bold">{icebreaker.target}</p>
            <p className="text-zinc-400 text-sm">{icebreaker.en}</p>
            <button
              onClick={() => handleSpeak(icebreaker.target)}
              className="mt-2 p-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#FACC15] shrink-0 transition"
              title="Listen to prompt"
            >
              <Hash className="w-3 h-3" />
            </button>
          </div>

          {/* Scrollable Discord Message Feed */}
          <div className="flex-1 h-[calc(70vh-4rem)] overflow-auto space-y-2" ref={chatEndRef}>
            {isLoading ? (
              <p className="text-zinc-400 text-sm text-center py-8">Connecting to live channel...</p>
            ) : messages.length === 0 ? (
              <p className="text-zinc-400 text-sm text-center py-8">
                No messages in #{activeChannel} yet. Say hello or mention{' '}
                @Anna to start chatting!
              </p>
            ) : messages.map((msg) => {
              const parentMsg = msg.reply_to_id
                ? messages.find((m) => m.id === msg.reply_to_id)
                : null;
              const reactionEntries = Object.entries(msg.reactions || {}).filter(
                ([, users]) => users.length > 0
              );
              return (
                <div
                  key={msg.id}
                  className="flex items-start gap-3 rounded-xl bg-zinc-900/50 p-3 border border-white/10/30"
                >
                  {/* Avatar */}
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs">
                    {msg.username.slice(0, 2).toUpperCase()}
                  </div>

                  {/* Message Content */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{msg.username}</p>
                    <p className="text-sm text-zinc-300 truncate">{msg.content}</p>
                    <p className="text-[10px] text-zinc-400 truncate mt-1">
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  {/* Optional Quoted Parent Reply */}
                  {parentMsg && (
                    <div className="mt-1 text-xs text-zinc-400">
                      <strong>{parentMsg.username} said:</strong> {parentMsg.content}
                    </div>
                  )}

                  {/* Live Emoji Reaction Pills */}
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
                              ${reacted ? "bg-[#FACC15]/20 border-[#FACC15] text-white" : "bg-white/10 border-white/15 text-zinc-300 hover:bg-white/15"}
                            `}
                          >
                            {emoji}
                            {users.length}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Optional AI Tag */}
                  {msg.is_ai && (
                    <span className="mt-0.5 text-[10px] font-bold bg-[#FACC15]/20 text-[#FACC15] rounded border border-[#FACC15]/40 px-1.5 py-0.5">
                      AI • {msg.cefr_level}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Live Typing Indicator */}
          {typingUsers.length > 0 && (
            <div className="p-3 rounded-xl bg-zinc-950/30 border border-white/10/20 text-zinc-400 mb-3">
              {typingUsers.join(", ")}{" "}{typingUsers.length === 1 ? "is" : "are"} typing...
            </div>
          )}

          {/* Pinned Bottom Message Composer */}
          <div className="mt-3 rounded-xl bg-zinc-950/60 border border-white/15 p-3 flex gap-2">
            {/* Replying to preview */}
            {replyingTo && (
              <div className="flex items-center gap-2 mb-2 px-2 py-1 rounded bg-zinc-950/30">
                <p className="text-zinc-300 text-xs">Replying to@{replyingTo.username}: {replyingTo.content}</p>
                <button
                  onClick={() => setReplyingTo(null)}
                  className="text-zinc-400 hover:text-white text-xs"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* Grammar Tip Area */}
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

            {/* Special Character Chips */}
            {charChips.length > 0 && (
              <div className="flex gap-1 mb-2">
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

            {/* Textarea */}
            <textarea
              ref={inputRef}
              rows={1}
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                broadcastTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={`Message #${activeChannel} (mention @Anna, @Marco, or @Sophie)...`}
              className="flex-1 resize-none rounded-xl bg-zinc-950/60 border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder-zinc-400 focus:outline-none focus:border-[#FACC15]"
            />

            {/* Action Buttons */}
            <div className="flex gap-1 items-center">
              <button
                type="button"
                onClick={handleCheckSentence}
                disabled={isCheckingGrammar || !inputText.trim()}
                className="px-3 py-2.5 rounded-xl bg-zinc-950/50 hover:bg-zinc-950/40 disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 transition"
                title="Check grammar before sending"
              >
                {isCheckingGrammar ? "Checking..." : "Check"}
              </button>

              <button
                type="button"
                onClick={handleSend}
                className="px-4 py-2.5 rounded-xl bg-[#FACC15] text-zinc-950 font-semibold text-xs transition hover:bg-opacity-90"
                title="Send message"
              >
                SEND
              </button>
            </div>
          </div>
        </main>

        {/* RIGHT SIDEBAR: AI Language Partners, Online Learners & Shared Decks */}
        <aside
          className={`${
            mobileChannelsOpen
              ? 'fixed inset-y-20 right-4 z-40 w-64 bg-zinc-950/95'
              : 'hidden md:flex w-64 bg-zinc-900/45'
        } rounded-2xl backdrop-blur-xl border border-white/15 p-4 shadow-xl shrink-0`}
        >
          {/* AI Language Partners */}
          <div className="mb-4">
            <p className="text-[10px] font-bold tracking-widest text-[#FACC15] uppercase">
              AI Language Partners
            </p>
            {AI_PARTNERS.map((partner) => (
              <button
                key={partner.id}
                onClick={() => insertToken(`${partner.mention} `)}
                className="w-full text-left px-3 py-2 rounded-xl bg-zinc-950/45 hover:bg-white/10 border border-white/10 flex items-center justify-between transition mb-2"
                title={`Mention ${partner.mention}`}
              >
                <span>{partner.name}</span>
                <span className="text-zinc-400 text-xs">AI Tutor • {partner.level}</span>
                <span className="text-zinc-400 text-xs">{partner.mention}</span>
              </button>
            ))}
          </div>

          {/* Online Learners */}
          <div>
            <p className="text-[10px] font-bold tracking-widest text-[#FACC15] uppercase">
              Online Learners ({onlineUsers.length})
            </p>
            {onlineUsers.map((learner) => (
              <div
                key={learner.userId}
                className="w-full text-left px-3 py-2 rounded-xl bg-zinc-900/50 border border-white/10 px-2 mb-1 transition"
              >
                <span className="font-medium">{learner.username}</span>
                <span className="text-zinc-400 text-xs ml-1">{targetLanguage} · {learner.cefrLevel}</span>
              </div>
            ))}
          </div>

          {/* Shared Decks */}
          <div>
            <p className="text-[10px] font-bold tracking-widest text-[#FACC15] uppercase">
              Shared Decks
            </p>
            <div className="mt-2 p-2 rounded bg-zinc-950/40 border border-white/10">
              <p className="text-zinc-400 text-xs">Curated • 5 cards</p>
              <p className="font-medium text-sm mt-1">STUDY DECK</p>
            </div>
          </div>
        </aside>
      </div>
  );
}
