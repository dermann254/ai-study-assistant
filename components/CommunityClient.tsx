"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle, Send, ShieldCheck, Plus, Play } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLanguageContext } from "@/lib/language-context";

interface Message {
  id: string;
  displayName: string;
  body: string;
  createdAt: string;
}

interface Learner {
  id: string;
  displayName: string;
  targetLanguage: string;
  cefrLevel: string;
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

export function CommunityClient() {
  const auth = useAuth();
  const language = useLanguageContext();
  const ref = language.resolveLanguage();
  const room = `${ref.code}-${language.level}`.toLowerCase();
  const [messages, setMessages] = useState<Message[]>([]);
  const [learners, setLearners] = useState<Learner[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [quiz, setQuiz] = useState<{ session: QuizSession | null; cards: DeckCard[]; leaderboard: LeaderboardEntry[] }>({ session: null, cards: [], leaderboard: [] });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);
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

  const load = useCallback(async () => {
    const [msgRes, learnerRes, deckRes, quizRes] = await Promise.all([
      fetch(`/api/community/messages?room=${encodeURIComponent(room)}`, { cache: "no-store" }),
      fetch(`/api/community/learners?language=${encodeURIComponent(ref.code)}&level=${encodeURIComponent(language.level)}`, { cache: "no-store" }),
      fetch(`/api/community/decks?language=${encodeURIComponent(ref.code)}&level=${encodeURIComponent(language.level)}`, { cache: "no-store" }),
      fetch(`/api/community/quiz?room=${encodeURIComponent(room)}`, { cache: "no-store" }),
    ]);
    if (msgRes.ok) {
      const json = await msgRes.json();
      setMessages(Array.isArray(json?.messages) ? json.messages : []);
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(timer);
  }, [room, load]);

  // Keep quizActive in sync with the session end time without calling Date.now() during render.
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

  async function send() {
    if (!text.trim()) return;
    setSending(true);
    try {
      await fetch("/api/community/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room, body: text, targetLanguage: ref.code, cefrLevel: language.level, guestName: auth.user ? undefined : "Guest" }),
      });
      setText("");
      await load();
    } finally {
      setSending(false);
    }
  }

  async function checkSentence() {
    const res = await fetch("/api/community/check-sentence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sentence: text, language: ref.name }),
    });
    const json = await res.json();
    setCheckResult(res.ok ? String(json.result ?? "") : "Could not check.");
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

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10">
      <div className="mb-4 flex items-center gap-3">
        <h1 className="font-display text-2xl uppercase">Community</h1>
        <span className="tag bg-ink text-sun">#{room}</span>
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
            </div>
            {translation ? <p className="border-t-2 border-ink bg-surface p-2 text-xs text-ink-soft">Translation: {translation}</p> : null}
            {checkResult ? <p className="border-t-2 border-ink bg-sun p-2 text-xs">{checkResult}</p> : null}
            <div className="border-t-2 border-ink p-3">
              <textarea className="input min-h-[80px] w-full" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write in your target language or English" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-secondary btn-sm" onClick={checkSentence}>
                  <ShieldCheck className="h-4 w-4" /> Check My Sentence
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={send} disabled={sending}>
                  {sending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send
                </button>
              </div>
            </div>
          </div>
        </section>
        <aside className="lg:col-span-4">
          <div className="card p-4">
            <h2 className="font-display text-base uppercase">Active Learners</h2>
            <ul className="mt-3 space-y-2">
              {learners.length === 0 ? <li className="text-xs text-ink-soft">No learners yet.</li> : null}
              {learners.map((learner) => (
                <li key={learner.id} className="rounded-xl border-2 border-ink bg-canvas p-2 text-xs">
                  <p className="font-bold">{learner.displayName}</p>
                  <p className="text-ink-soft">{learner.targetLanguage} · {learner.cefrLevel}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="card mt-4 p-4">
            <h2 className="font-display text-base uppercase">Shared Decks</h2>
            <ul className="mt-3 space-y-2">
              {decks.length === 0 ? <li className="text-xs text-ink-soft">No shared decks yet.</li> : null}
              {decks.map((deck) => (
                <li key={deck.id} className="rounded-xl border-2 border-ink bg-canvas p-2 text-xs">
                  <p className="font-bold">{deck.title}</p>
                  <p className="text-ink-soft">{deck.ownerName} · {deck.cards.length} cards</p>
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

          <div className="card mt-4 p-4">
            <h2 className="font-display text-base uppercase">5-Minute Group Quiz</h2>
            {auth.user ? (
              <div className="mt-3 space-y-2">
                <select className="input !rounded-[0.3rem] !py-2 text-sm" value={selectedDeck} onChange={(e) => setSelectedDeck(e.target.value)}>
                  <option value="">Choose a deck</option>
                  {decks.map((deck) => <option key={deck.id} value={deck.id}>{deck.title}</option>)}
                </select>
                <button type="button" className="btn btn-primary btn-sm w-full" onClick={startQuiz} disabled={!selectedDeck}>
                  <Play className="h-4 w-4" /> Start Quiz
                </button>
              </div>
            ) : (
              <p className="mt-3 text-xs text-ink-soft">Sign in to start a quiz.</p>
            )}
            {quizMessage ? <p className="mt-2 text-xs text-ink-soft">{quizMessage}</p> : null}
            {quiz.session ? (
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
          </div>
        </aside>
      </div>
    </div>
  );
}