'use client';

import React, { useState } from 'react';
import { X, MessageSquare, Video, Globe, Lock, Key } from 'lucide-react';
import { useLanguageContext } from '@/lib/language-context';
import { getCommunityConfig } from '@/lib/communityConfig';

interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (room: {
    name: string;
    topic: string;
    roomType: 'text' | 'voice';
    isPrivate: boolean;
    inviteCode: string | null;
  }) => void;
  onJoinCode: (code: string) => void;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export default function CreateRoomModal({
  isOpen,
  onClose,
  onCreate,
  onJoinCode,
}: CreateRoomModalProps) {
  const language = useLanguageContext();
  const targetLanguage = language.languageCode || 'de';
  const config = getCommunityConfig(targetLanguage);
  const isRtl = targetLanguage === 'ar';

  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [roomType, setRoomType] = useState<'text' | 'voice'>('text');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleCreate = () => {
    if (!name.trim()) {
      setError('Room name is required.');
      return;
    }
    const inviteCode = isPrivate ? generateInviteCode() : null;
    onCreate({ name: name.trim(), topic: topic.trim(), roomType, isPrivate, inviteCode });
    // Reset
    setName('');
    setTopic('');
    setRoomType('text');
    setIsPrivate(false);
    setError('');
    onClose();
  };

  const handleJoin = () => {
    if (!joinCode.trim() || joinCode.trim().length !== 6) {
      setError('Enter a valid 6-character invite code.');
      return;
    }
    onJoinCode(joinCode.trim().toUpperCase());
    setJoinCode('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="bg-zinc-950/90 backdrop-blur-2xl border border-white/15 rounded-2xl p-6 shadow-2xl w-full max-w-lg mx-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white">
            {mode === 'create' ? 'Create Room' : 'Join Private Room'}
          </h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => { setMode('create'); setError(''); }}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition ${
              mode === 'create'
                ? 'bg-[var(--accent-primary)] text-zinc-950'
                : 'bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            Create Room
          </button>
          <button
            onClick={() => { setMode('join'); setError(''); }}
            className={`flex-1 py-2 rounded-xl text-sm font-semibold transition ${
              mode === 'join'
                ? 'bg-[var(--accent-primary)] text-zinc-950'
                : 'bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            Join with Code
          </button>
        </div>

        {mode === 'create' ? (
          <div className="space-y-4">
            {/* Room Name */}
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Room Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Weekend Plans"
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-900/50 border border-white/15 text-white placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {/* Topic */}
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Discussion Topic / Icebreaker
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. What did you do this weekend?"
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-900/50 border border-white/15 text-white placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {/* Format Selector */}
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setRoomType('text')}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition ${
                    roomType === 'text'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-white'
                      : 'border-white/15 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <MessageSquare className="w-5 h-5" />
                  <span className="text-xs font-semibold">Text Discussion</span>
                </button>
                <button
                  onClick={() => setRoomType('voice')}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition ${
                    roomType === 'voice'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-white'
                      : 'border-white/15 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Video className="w-5 h-5" />
                  <span className="text-xs font-semibold">Live Voice & Video</span>
                </button>
              </div>
            </div>

            {/* Privacy Selector */}
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Privacy
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setIsPrivate(false)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition ${
                    !isPrivate
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-white'
                      : 'border-white/15 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Globe className="w-5 h-5" />
                  <span className="text-xs font-semibold">Public</span>
                  <span className="text-[10px] text-zinc-400">Open to all</span>
                </button>
                <button
                  onClick={() => setIsPrivate(true)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border transition ${
                    isPrivate
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-white'
                      : 'border-white/15 bg-zinc-900/50 text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <Lock className="w-5 h-5" />
                  <span className="text-xs font-semibold">Private</span>
                  <span className="text-[10px] text-zinc-400">Invite-only</span>
                </button>
              </div>
            </div>

            {error && <p className="text-red-400 text-xs">{error}</p>}

            <button
              onClick={handleCreate}
              className="w-full py-2.5 rounded-xl bg-[var(--accent-primary)] text-zinc-950 font-bold text-sm transition hover:bg-opacity-90"
            >
              Create Room
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Invite Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ABC123"
                  maxLength={6}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-zinc-900/50 border border-white/15 text-white placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)] uppercase tracking-widest text-center font-mono"
                />
                <button
                  onClick={handleJoin}
                  className="px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-zinc-950 font-bold text-sm transition hover:bg-opacity-90 flex items-center gap-1.5"
                >
                  <Key className="w-4 h-4" />
                  Join
                </button>
              </div>
            </div>
            {error && <p className="text-red-400 text-xs">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
