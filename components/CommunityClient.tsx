"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, Send, ShieldCheck, Plus, Play, MessageCircle, BookOpen, Users, Sparkles } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguageContext } from "@/lib/language-context";

interface Message {
  id: string;
  displayName: string;
  body: string;
  createdAt: string;
}

// Deduplicate messages by id and collapse identical consecutive {sender, body} within 3s
function dedupeMessages(msgs: Message[]): Message[] {
  const seen = new Set<string>();
  const result: Message[] = [];
  for (const m of msgs) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    // Collapse identical consecutive sender+body within 3 seconds
    const last = result[result.length - 1];
    if (
      last &&
      last.displayName === m.displayName &&
      last.body === m.body &&
      Math.abs(new Date(m.createdAt).getTime() - new Date(last.createdAt).getTime()) < 3000
    ) {
      continue;
    }
    result.push(m);
  }
  return result;
}

function sanitizeReplyText(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith("{") && cleaned.endsWith("}")) {
    try {
      const obj = JSON.parse(cleaned);
      const values = Object.values(obj);
      const firstStr = values.find((v) => typeof v === "string");
      if (firstStr) cleaned = firstStr as string;
    } catch {
      cleaned = cleaned.replace(/^\{/, "").replace(/\}$/, "").replace(/^"|"$/g, "").trim();
    }
  }
  cleaned = cleaned.replace(/^"|"$/g, "").trim();
  return cleaned;
}

interface Learner {
  id: string;
  displayName: string;
  targetLanguage: string;
  cefrLevel: string;
  isOnline?: boolean;
}

interface DeckCard {
  front: string;
  back: string;
}

interface Deck {
  id: string;
  title: string;
  ownerName: string;
  targetLanguage: string;
  cefrLevel: string | null;
  cards: DeckCard[];
  createdAt: string;
}

interface QuizSession {
  id: string;
  roomId: string;
  deckId: string;
  deckTitle: string;
  creatorId: string;
  targetLanguage: string;
  cefrLevel: string | null;
  startedAt: string;
  endsAt: string;
  status: string;
}

interface LeaderboardEntry {
  userId: string;
  displayName: string;
  answered: number;
  correct: number;
}

// Daily icebreaker prompts per language
const ICEBREAKERS: Record<string, { target: string; english: string }> = {
  de: { target: "Was war das Beste, das dir diese Woche passiert ist?", english: "What was the best thing that happened to you this week?" },
  fr: { target: "Qu'est-ce qui t'a rendu heureux cette semaine ?", english: "What made you happy this week?" },
  es: { target: "¿Qué fue lo mejor que te pasó esta semana?", english: "What was the best thing that happened to you this week?" },
  it: { target: "Qual è stata la cosa più bella che ti è successa questa settimana?", english: "What was the best thing that happened to you this week?" },
  pt: { target: "O que foi o melhor que te aconteceu esta semana?", english: "What was the best thing that happened to you this week?" },
  ja: { target: "今週一番嬉しかったことは何ですか？", english: "What was the best thing that happened to you this week?" },
  ar: { target: "ما هو أفضل شيء حدث لك هذا الأسبوع؟", english: "What was the best thing that happened to you this week?" },
};

// Starter seed messages per language — answers to the Daily Icebreaker
const STARTER_MESSAGES: Record<string, { name: string; body: string }[]> = {
  de: [
    { name: "Anna (B1)", body: "Das Beste diese Woche war, dass ich endlich mein B1-Zertifikat bestanden habe! 🎉" },
    { name: "Marco (A2)", body: "Ich habe diese Woche einen tollen Film auf Deutsch gesehen. Das hat mich sehr glücklich gemacht!" },
    { name: "Sophie (B2)", body: "Mir ist diese Woche gelungen, einen ganzen Dialog mit meinem Nachbarn auf Deutsch zu führen." },
  ],
  fr: [
    { name: "Camille (B1)", body: "Ce qui m'a rendu heureux cette semaine, c'est d'avoir réussi mon examen de français ! 🎉" },
    { name: "Thomas (A2)", body: "J'ai passé une très bonne semaine car j'ai pu parler avec un natif en ligne." },
    { name: "Léa (B2)", body: "Le meilleur moment de ma semaine a été de découvrir un excellent film français." },
  ],
  es: [
    { name: "Lucía (B1)", body: "¡Lo mejor de esta semana fue que aprobé mi examen DELE B1! 🎉" },
    { name: "Carlos (A2)", body: "Esta semana me sentí muy feliz porque practiqué español con un amigo nativo." },
    { name: "María (B2)", body: "Lo mejor que me pasó esta semana fue terminar mi libro en español." },
  ],
  it: [
    { name: "Giulia (B1)", body: "La cosa più bella questa settimana è stata superare l'esame CILS B1! 🎉" },
    { name: "Marco (A2)", body: "Questa settimana sono stato felice perché ho fatto una bella conversazione in italiano." },
    { name: "Chiara (B2)", body: "La cosa migliore della settimana è stata scoprire una nuova ricetta italiana." },
  ],
  pt: [
    { name: "Beatriz (B1)", body: "O melhor desta semana foi passar no exame CAPLE B1! 🎉" },
    { name: "João (A2)", body: "Fiquei feliz esta semana porque consegui conversar em português com um amigo." },
    { name: "Sofia (B2)", body: "A melhor coisa que me aconteceu esta semana foi terminar um livro em português." },
  ],
  ja: [
    { name: "Yuki (N3)", body: "今週一番嬉しかったことは、JLPT N3の勉強が順調に進んだことです！🎉" },
    { name: "Kenji (N4)", body: "今週はネイティブスピーカーと話せたのでとても嬉しかったです。" },
    { name: "Sakura (N2)", body: "今週一番嬉しかったことは、新しい日本語の本を読み終えたことです。" },
  ],
  ar: [
    { name: "Fatima (B1)", body: "أفضل شيء حدث لي هذا الأسبوع هو اجتيازي امتحان ALPT B1! 🎉" },
    { name: "Ahmed (A2)", body: "شعرت بالسعادة هذا الأسبوع لأنني تمكنت من التحدث بالعربية مع صديق." },
    { name: "Nour (B2)", body: "أفضل ما حدث لي هذا الأسبوع هو الانتهاء من قراءة كتاب باللغة العربية." },
  ],
};

// Curated starter decks per language
const STARTER_DECKS: Record<string, { title: string; cards: DeckCard[] }[]> = {
  de: [
    { title: "B1 Exam Connectors", cards: [
      { front: "weil", back: "because" },
      { front: "obwohl", back: "although" },
      { front: "deshalb", back: "therefore" },
      { front: "trotzdem", back: "nevertheless" },
      { front: "jedoch", back: "however" },
    ]},
    { title: "Modalpartikeln", cards: [
      { front: "mal", back: "just (softener)" },
      { front: "doch", back: "after all / come on" },
      { front: "ja", back: "you know / indeed" },
      { front: "halt", back: "well / just" },
      { front: "eben", back: "exactly / just" },
    ]},
    { title: "Bürgeramt & Visa", cards: [
      { front: "die Anmeldung", back: "registration" },
      { front: "der Aufenthaltstitel", back: "residence permit" },
      { front: "das Sperrkonto", back: "blocked account" },
      { front: "der Meldezettel", back: "registration form" },
    ]},
  ],
  fr: [
    { title: "B1 Exam Connectors", cards: [
      { front: "bien que", back: "although" },
      { front: "cependant", back: "however" },
      { front: "donc", back: "therefore" },
      { front: "pourtant", back: "yet" },
      { front: "malgré", back: "despite" },
    ]},
    { title: "Everyday Expressions", cards: [
      { front: "ça marche", back: "that works" },
      { front: "pas de souci", back: "no worries" },
      { front: "c'est parti", back: "let's go" },
    ]},
  ],
  es: [
    { title: "B1 Exam Connectors", cards: [
      { front: "aunque", back: "although" },
      { front: "sin embargo", back: "however" },
      { front: "por lo tanto", back: "therefore" },
      { front: "a pesar de", back: "despite" },
    ]},
  ],
  it: [
    { title: "B1 Exam Connectors", cards: [
      { front: "sebbene", back: "although" },
      { front: "tuttavia", back: "however" },
      { front: "pertanto", back: "therefore" },
      { front: "nonostante", back: "despite" },
    ]},
  ],
  pt: [
    { title: "B1 Exam Connectors", cards: [
      { front: "embora", back: "although" },
      { front: "no entanto", back: "however" },
      { front: "portanto", back: "therefore" },
      { front: "apesar de", back: "despite" },
    ]},
  ],
  ja: [
    { title: "N3 Connectors", cards: [
      { front: "しかし", back: "however" },
      { front: "それにもかかわらず", back: "nevertheless" },
      { front: "なぜなら", back: "because" },
      { front: "それでも", back: "even so" },
    ]},
  ],
  ar: [
    { title: "B1 Exam Connectors", cards: [
      { front: "على الرغم من", back: "although" },
      { front: "ومع ذلك", back: "however" },
      { front: "لذلك", back: "therefore" },
      { front: "رغم أن", back: "despite" },
    ]},
  ],
};

// Simulated active learners per language
const BOT_LEARNERS: Record<string, { name: string; level: string }[]> = {
  de: [
    { name: "Anna M.", level: "B1" },
    { name: "Marco K.", level: "A2" },
    { name: "Sophie L.", level: "B2" },
    { name: "Tom B.", level: "A1" },
  ],
  fr: [
    { name: "Camille D.", level: "B1" },
    { name: "Thomas R.", level: "A2" },
    { name: "Léa M.", level: "B2" },
  ],
  es: [
    { name: "Lucía G.", level: "B1" },
    { name: "Carlos R.", level: "A2" },
    { name: "María S.", level: "B2" },
  ],
  it: [
    { name: "Giulia R.", level: "B1" },
    { name: "Marco B.", level: "A2" },
  ],
  pt: [
    { name: "Beatriz S.", level: "B1" },
    { name: "João M.", level: "A2" },
  ],
  ja: [
    { name: "Yuki T.", level: "N3" },
    { name: "Kenji S.", level: "N4" },
  ],
  ar: [
    { name: "Fatima A.", level: "B1" },
    { name: "Ahmed K.", level: "A2" },
  ],
};

const LANGUAGE_NAMES: Record<string, string> = {
  de: "German", fr: "French", es: "Spanish", it: "Italian",
  pt: "Portuguese", ja: "Japanese", ar: "Arabic",
};

export function CommunityClient() {
  const auth = useAuth();
  const language = useLanguageContext();
  const ref = language.resolveLanguage();
  const langCode = ref.code;
  const langName = LANGUAGE_NAMES[langCode] ?? ref.name;
  const room = `${ref.code}-${language.level}`.toLowerCase();
  const icebreaker = ICEBREAKERS[langCode] ?? ICEBREAKERS.de;
  const starters = STARTER_MESSAGES[langCode] ?? STARTER_MESSAGES.de;
  const bots = BOT_LEARNERS[langCode] ?? BOT_LEARNERS.de;
  const starterDecks = STARTER_DECKS[langCode] ?? STARTER_DECKS.de;

  const [messages, setMessages] = useState<Message[]>([]);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [quiz, setQuiz] = useState<{ session: QuizSession | null; cards: DeckCard[]; leaderboard: LeaderboardEntry[] }>({ session: null, cards: [], leaderboard: [] });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);
  const [nativeFix, setNativeFix] = useState<string | null>(null);
  const [checkCorrect, setCheckCorrect] = useState<boolean | null>(null);
  const [translation, setTranslation] = useState<string | null>(null);
  const [deckTitle, setDeckTitle] = useState("");
  const [cardFront, setCardFront] = useState("");
  const [cardBack, setCardBack] = useState("");
  const [newCards, setNewCards] = useState<DeckCard[]>([]);
  const [selectedDeck, setSelectedDeck] = useState("");
  const [answer, setAnswer] = useState("");
  const [currentCard, setCurrentCard] = useState(0);
  const [quizMessage, setQuizMessage] = useState<string | null>(null);
  const [quizActive, setQuizActive] = useState(false);
  const [soloQuiz, setSoloQuiz] = useState(false);
  const [soloScore, setSoloScore] = useState({ answered: 0, correct: 0 });
  const [soloCards, setSoloCards] = useState<DeckCard[]>([]);
  const [soloIndex, setSoloIndex] = useState(0);
  const [soloAnswer, setSoloAnswer] = useState("");
  const [soloResult, setSoloResult] = useState<string | null>(null);

  // Auto-scroll ref for chat feed
  const messagesEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const load = useCallback(async () => {
    const [msgRes, learnerRes, deckRes, quizRes] = await Promise.all([
      fetch(`/api/community/messages?room=${encodeURIComponent(room)}`, { cache: "no-store" }),
      fetch(`/api/community/learners?language=${encodeURIComponent(ref.code)}&level=${encodeURIComponent(language.level)}`, { cache: "no-store" }),
      fetch(`/api/community/decks?language=${encodeURIComponent(ref.code)}&level=${encodeURIComponent(language.level)}`, { cache: "no-store" }),
      fetch(`/api/community/quiz?room=${encodeURIComponent(room)}`, { cache: "no-store" }),
    ]);
    if (msgRes.ok) {
      const json = await msgRes.json();
      const raw = Array.isArray(json?.messages) ? json.messages : [];
      setMessages(dedupeMessages(raw));
    }
    if (learnerRes.ok) {
      const json = await learnerRes.json();
      setLearners(Array.isArray(json?.learners) ? json.learners : []);
    }
    if (deckRes.ok) {
      const json = await deckRes.json();
      setDecks(Array.isArray(json?.decks) ? json.decks : []);
    }
    if (quizRes.ok) {
      const json = await quizRes.json();
      setQuiz({ session: json?.session ?? null, cards: Array.isArray(json?.cards) ? json.cards : [], leaderboard: Array.isArray(json?.leaderboard) ? json.leaderboard : [] });
    }
  }, [room, ref, language]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(timer);
  }, [room, load]);

  useEffect(() => {
    const updateQuizActive = () => {
      if (quiz.session && quiz.session.status === "active") {
        setQuizActive(new Date(quiz.session.endsAt).getTime() > Date.now());
      } else {
        setQuizActive(false);
      }
    };
    updateQuizActive();
    const timer = setInterval(updateQuizActive, 1000);
    return () => clearInterval(timer);
  }, [quiz.session]);

  // Seed starter messages with deterministic IDs — prevents duplicates on Strict Mode remount
  // IDs are seed-${langCode}-1 and seed-${langCode}-2; API checks before inserting
  useEffect(() => {
    if (messages.length > 0) return;
    const seed = async () => {
      for (let i = 1; i <= 2; i++) {
        await fetch("/api/community/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ room, body: starters[i - 1]?.body, targetLanguage: ref.code, cefrLevel: language.level, guestName: starters[i - 1]?.name, id: `seed-${ref.code}-${i}` }),
        });
      }
      await load();
    };
    void seed();
  }, [messages.length, starters, room, ref.code, language.level, load]);

  // Guest name management
  const [guestName, setGuestName] = useState<string>("Guest Learner");
  const [sendError, setSendError] = useState<string | null>(null);

  // Load guest name from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("community_guest_name");
      if (stored) setGuestName(stored);
    } catch {
      // ignore
    }
  }, []);

  // Save guest name to localStorage
  const updateGuestName = (name: string) => {
    setGuestName(name);
    try {
      localStorage.setItem("community_guest_name", name);
    } catch {
      // ignore
    }
  };

  // Optimistic message sending with Nemotron AI reply
  async function send() {
    if (!text.trim()) return;
    const messageText = text.trim();
    setSending(true);
    setSendError(null);

    // Optimistic UI: append user message immediately
    const optimisticId = `opt_${Date.now()}`;
    const optimisticMsg: Message = {
      id: optimisticId,
      displayName: auth.user ? auth.user.displayName : guestName,
      body: messageText,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => dedupeMessages([...prev, optimisticMsg]));
    setText("");

    try {
      // Send to community messages API
      const res = await fetch("/api/community/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room, body: messageText, targetLanguage: ref.code, cefrLevel: language.level, guestName: auth.user ? undefined : guestName }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error?.message ?? "Failed to send message.");
      }

      // Trigger Nemotron AI reply
      const replyRes = await fetch("/api/community/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: messageText, targetLanguage: ref.code, cefrLevel: language.level, jaVoiceStyle: language.jaVoiceStyle, guestName, room }),
      });

      if (replyRes.ok) {
        const replyJson = await replyRes.json();
        const rawReply = replyJson.reply || "";
        const cleanReply = sanitizeReplyText(rawReply);
        const senderName = replyJson.senderName || "AI Study Partner";
        if (cleanReply) {
          // Optimistic: append AI reply immediately
          const aiMsg: Message = {
            id: `ai_${Date.now()}`,
            displayName: senderName,
            body: cleanReply,
            createdAt: new Date().toISOString(),
          };
          setMessages((prev) => dedupeMessages([...prev, aiMsg]));
        }
      }

      await load();
    } catch (error) {
      setSendError(error instanceof Error ? error.message : "Failed to send message.");
      // Remove optimistic message on failure
      setMessages((prev) => dedupeMessages(prev.filter((m) => m.id !== optimisticId)));
      setText(messageText);
    } finally {
      setSending(false);
    }
  }

  async function checkSentence() {
    const res = await fetch("/api/community/check-sentence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sentence: text, language: langName }),
    });
    const json = await res.json();
    setCheckResult(res.ok ? String(json.result ?? "") : "Could not check.");
    setNativeFix(json.nativeFix ?? null);
    setCheckCorrect(json.correct ?? null);
  }

  async function translateMessage(body: string) {
    const res = await fetch("/api/community/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: body, targetLanguage: "English" }),
    });
    const json = await res.json();
    setTranslation(res.ok ? String(json.translation ?? "") : "Could not translate.");
  }

  function addCard() {
    if (!cardFront.trim() || !cardBack.trim()) return;
    setNewCards((prev) => [...prev, { front: cardFront.trim(), back: cardBack.trim() }]);
    setCardFront("");
    setCardBack("");
  }

  async function createDeck() {
    if (!deckTitle.trim() || newCards.length === 0) return;
    const res = await fetch("/api/community/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: deckTitle, cards: newCards, language: ref.code, level: language.level, isPublic: true }),
    });
    if (res.ok) {
      setDeckTitle("");
      setNewCards([]);
      await load();
    }
  }

  async function startQuiz() {
    if (!selectedDeck) return;
    setQuizMessage(null);
    const res = await fetch("/api/community/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", room, deckId: selectedDeck }),
    });
    const json = await res.json();
    if (!res.ok) setQuizMessage(String(json?.error?.message ?? "Could not start quiz."));
    await load();
  }

  async function submitAnswer() {
    if (!quiz.session || !answer.trim()) return;
    const res = await fetch("/api/community/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "answer", sessionId: quiz.session.id, cardIndex: currentCard, answer }),
    });
    const json = await res.json();
    setQuizMessage(res.ok ? (json.correct ? "Correct!" : "Not quite.") : String(json?.error?.message ?? "Could not answer."));
    setAnswer("");
    setCurrentCard((prev) => Math.min(prev + 1, Math.max(0, quiz.cards.length - 1)));
    await load();
  }

  function startSoloQuiz(deck: { title: string; cards: DeckCard[] }) {
    setSoloQuiz(true);
    setSoloCards(deck.cards);
    setSoloIndex(0);
    setSoloScore({ answered: 0, correct: 0 });
    setSoloResult(null);
    setSoloAnswer("");
  }

  function submitSoloAnswer() {
    if (!soloAnswer.trim() || soloIndex >= soloCards.length) return;
    const card = soloCards[soloIndex];
    const correct = soloAnswer.trim().toLowerCase() === card.back.trim().toLowerCase();
    setSoloScore((prev) => ({ answered: prev.answered + 1, correct: prev.correct + (correct ? 1 : 0) }));
    setSoloResult(correct ? "Correct!" : `Not quite. Answer: ${card.back}`);
    setSoloAnswer("");
    if (soloIndex < soloCards.length - 1) {
      setTimeout(() => { setSoloIndex((prev) => prev + 1); setSoloResult(null); }, 1500);
    }
  }

  // Merge real learners with bot learners, add online status and sort green (online) first
  const allLearners = useMemo(() => {
    const real = learners.map((l) => ({ ...l, isBot: false, isOnline: l.isOnline ?? false }));
    const botLearners = bots.map((b, i) => ({
      id: `bot_${i}`,
      displayName: b.name,
      targetLanguage: langName,
      cefrLevel: b.level,
      isBot: true,
      isOnline: true,
    }));
    const merged = [...real, ...botLearners];
    // Sort: online (green) first, then offline (red)
    return merged.sort((a, b) => {
      if (a.isOnline && !b.isOnline) return -1;
      if (!a.isOnline && b.isOnline) return 1;
      return 0;
    });
  }, [learners, bots, langName]);

  // All available decks (real + starter)
  const allDecks = useMemo(() => {
    const realDecks = decks.map((d) => ({ ...d, isStarter: false }));
    const starterDecksList = starterDecks.map((d, i) => ({
      id: `starter_${i}`,
      title: d.title,
      ownerName: "Curated",
      targetLanguage: langName,
      cefrLevel: language.level,
      cards: d.cards,
      createdAt: new Date().toISOString(),
      isStarter: true,
    }));
    return [...realDecks, ...starterDecksList];
  }, [decks, starterDecks, langName, language.level]);

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl uppercase">Community</h1>
        <button
          type="button"
          className="tag bg-ink text-[var(--brand-primary)] cursor-pointer hover:opacity-80"
          onClick={() => {
            const levels = ["A1", "A2", "B1", "B2", "C1", "C2"];
            const idx = levels.indexOf(language.level);
            const next = levels[(idx + 1) % levels.length];
            language.setLevel(next as any);
          }}
          title="Click to cycle CEFR level"
        >
          #{room}
        </button>
        <span className="text-xs text-ink-soft">{langName} · {language.level}</span>
      </div>

      {/* Daily Icebreaker */}
      <div className="mb-4 card p-3 bg-[var(--brand-primary)]/10">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-ink-soft mb-1">Daily Icebreaker</p>
        <p className="text-sm font-bold">{icebreaker.target}</p>
        <p className="text-xs text-ink-soft">{icebreaker.english}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-8">
          <div className="card flex h-[60vh] flex-col">
            <div className="flex-1 space-y-3 overflow-auto p-4">
              {messages.length === 0 ? <p className="text-sm text-ink-soft">No messages yet. Say hello!</p> : null}
              {messages.map((message) => (
                <div key={message.id} className="rounded-xl border-2 border-ink bg-canvas p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold">{message.displayName}</p>
                    <button type="button" className="text-xs text-cobalt" onClick={() => translateMessage(message.body)}>
                      Translate
                    </button>
                  </div>
                  <p className="mt-1 text-sm">{message.body}</p>
                  <p className="mt-1 text-[0.65rem] text-ink-soft">{new Date(message.createdAt).toLocaleTimeString()}</p>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            {translation ? <p className="border-t-2 border-ink bg-surface p-2 text-xs text-ink-soft">Translation: {translation}</p> : null}
            {checkResult ? <p className="border-t-2 border-ink bg-[var(--brand-primary)] p-2 text-xs text-[var(--brand-primary-text)]">{checkResult}</p> : null}
            {nativeFix ? (
              <p className="border-t-2 border-ink bg-[var(--brand-primary)] p-2 text-xs text-[var(--brand-primary-text)]">
                <strong>Native Fix:</strong> {nativeFix}
                {checkCorrect && <span className="text-ink-soft">(correct!)</span>}
              </p>
            ) : null}
            <div className="border-t-2 border-ink p-3">
              <textarea
                className="input min-h-[80px] w-full"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write in your target language or English"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!sending) send();
                  }
                }}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={checkSentence}>
                  <ShieldCheck className="h-4 w-4" /> Check My Sentence
                </button>
                {nativeFix && (
                  <button type="button" className="btn btn-tertiary btn-sm ml-1" onClick={() => setText(nativeFix)}>
                    Apply Native Fix
                  </button>
                )}
                <button type="button" className="btn btn-primary btn-sm" onClick={send} disabled={sending}>
                  {sending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
                </button>
              </div>
              {sendError ? (
                <p className="mt-2 text-xs text-coral-deep font-medium" role="alert">{sendError}</p>
              ) : null}
            </div>
          </div>
        </section>
        <aside className="lg:col-span-4 space-y-4">
          <div className="card p-4">
            <h2 className="font-display text-base uppercase flex items-center gap-2"><Users className="h-4 w-4" /> Active Learners</h2>
            <ul className="mt-3 space-y-2">
              {allLearners.length === 0 ? <li className="text-xs text-ink-soft">No learners yet.</li> : null}
              {allLearners.map((learner) => (
                <li key={learner.id} className="rounded-xl border-2 border-ink bg-canvas p-2 text-xs flex items-start gap-2">
                  <span className={`inline-block w-2.5 h-2.5 rounded-full mt-1 shrink-0 ${learner.isOnline ? "bg-emerald-500 shadow-[0_0_8px_#10b981] animate-pulse" : "bg-red-500 shadow-[0_0_6px_#ef4444]"}`} />
                  <div>
                    <p className="font-bold">{learner.displayName} {learner.isBot ? <span className="text-ink-soft">· AI Tutor</span> : null}</p>
                    <p className="text-ink-soft">{learner.targetLanguage} · {learner.cefrLevel}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-4">
            <h2 className="font-display text-base uppercase flex items-center gap-2"><BookOpen className="h-4 w-4" /> Shared Decks</h2>
            <ul className="mt-3 space-y-2">
              {allDecks.length === 0 ? <li className="text-xs text-ink-soft">No shared decks yet.</li> : null}
              {allDecks.map((deck) => (
                <li key={deck.id} className="rounded-xl border-2 border-ink bg-canvas p-2 text-xs">
                  <p className="font-bold">{deck.title}</p>
                  <p className="text-ink-soft">{deck.ownerName} · {deck.cards.length} cards</p>
                  <button type="button" className="btn btn-secondary btn-sm mt-1" onClick={() => startSoloQuiz(deck)}>
                    <Play className="h-4 w-4" /> Study Deck
                  </button>
                </li>
              ))}
            </ul>
            {auth.user ? (
              <div className="mt-3 space-y-2">
                <input className="input !rounded-[0.3rem] !py-2 text-sm" placeholder="Deck title" value={deckTitle} onChange={(e) => setDeckTitle(e.target.value)} />
                <div className="flex gap-2">
                  <input className="input !rounded-[0.3rem] !py-2 text-sm" placeholder="Front" value={cardFront} onChange={(e) => setCardFront(e.target.value)} />
                  <input className="input !rounded-[0.3rem] !py-2 text-sm" placeholder="Back" value={cardBack} onChange={(e) => setCardBack(e.target.value)} />
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addCard}><Plus className="h-4 w-4" /></button>
                </div>
                {newCards.length > 0 ? <p className="text-xs text-ink-soft">{newCards.length} cards ready</p> : null}
                <button type="button" className="btn btn-primary btn-sm w-full" onClick={createDeck} disabled={!deckTitle.trim() || newCards.length === 0}>Share Deck</button>
              </div>
            ) : (
              <p className="mt-3 text-xs text-ink-soft">Sign in to share a deck.</p>
            )}
          </div>

          <div className="card p-4">
            <h2 className="font-display text-base uppercase flex items-center gap-2"><Sparkles className="h-4 w-4" /> 5-Minute Group Quiz</h2>
            {!soloQuiz && !quiz.session ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs text-ink-soft">Pick a deck and race against peers.</p>
                <select className="input !rounded-[0.3rem] !py-2 text-sm" value={selectedDeck} onChange={(e) => setSelectedDeck(e.target.value)}>
                  <option value="">Choose a deck</option>
                  {allDecks.map((deck) => <option key={deck.id} value={deck.id}>{deck.title}</option>)}
                </select>
                <div className="flex gap-2">
                  <button type="button" className="btn btn-primary btn-sm flex-1 font-bold" onClick={startQuiz} disabled={!selectedDeck || !auth.user}>
                    <Play className="h-4 w-4" /> Start Quiz
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm flex-1" onClick={() => {
                    const deck = allDecks.find((d) => d.id === selectedDeck);
                    if (deck) startSoloQuiz(deck);
                  }} disabled={!selectedDeck}>
                    <Play className="h-4 w-4" /> Solo
                  </button>
                </div>
                {!auth.user ? <p className="text-xs text-ink-soft">Sign in for live quiz. Solo mode works for guests.</p> : null}
              </div>
            ) : soloQuiz ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-bold">Solo Quiz · {soloScore.correct}/{soloScore.answered}</p>
                {soloIndex < soloCards.length ? (
                  <>
                    <p className="text-sm font-bold">{soloCards[soloIndex]?.front}</p>
                    <input className="input !rounded-[0.3rem] !py-2 text-sm" value={soloAnswer} onChange={(e) => setSoloAnswer(e.target.value)} placeholder="Your answer" />
                    <button type="button" className="btn btn-primary btn-sm w-full" onClick={submitSoloAnswer} disabled={!soloAnswer.trim()}>Submit</button>
                    {soloResult ? <p className="text-xs text-ink-soft">{soloResult}</p> : null}
                  </>
                ) : (
                  <>
                    <p className="text-sm font-bold">Quiz Complete!</p>
                    <p className="text-xs text-ink-soft">Score: {soloScore.correct}/{soloCards.length}</p>
                    <button type="button" className="btn btn-secondary btn-sm w-full" onClick={() => setSoloQuiz(false)}>Back</button>
                  </>
                )}
              </div>
            ) : quiz.session ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-bold">{quiz.session.deckTitle} · {quizActive ? "Active" : "Ended"}</p>
                <p className="text-xs text-ink-soft">Ends {new Date(quiz.session.endsAt).toLocaleTimeString()}</p>
                {quizActive && quiz.cards.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-sm font-bold">{quiz.cards[currentCard]?.front}</p>
                    <input className="input !rounded-[0.3rem] !py-2 text-sm" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer" />
                    <button type="button" className="btn btn-primary btn-sm w-full" onClick={submitAnswer} disabled={!answer.trim()}>Submit</button>
                  </div>
                ) : null}
                <div>
                  <p className="mt-2 text-xs font-bold">Leaderboard</p>
                  <ul className="mt-1 space-y-1">
                    {quiz.leaderboard.length === 0 ? <li className="text-xs text-ink-soft">No answers yet.</li> : null}
                    {quiz.leaderboard.map((entry) => (
                      <li key={entry.userId} className="text-xs">{entry.displayName}: {entry.correct}/{entry.answered}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
            {quizMessage ? <p className="mt-2 text-xs text-ink-soft">{quizMessage}</p> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}