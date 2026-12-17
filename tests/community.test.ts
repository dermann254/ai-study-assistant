import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import { resetDbForTests, closeDbForTests, getDb } from "@/lib/db";
import { resetRateLimitBuckets } from "@/lib/rate-limit";

const TEST_DB = "C:/temp/opencode/test-community.db";

// Mock the auth module so we can control whether a request is authenticated.
vi.mock("@/lib/auth", () => ({
  getCurrentUser: vi.fn(),
}));

import { getCurrentUser } from "@/lib/auth";
import { GET as decksGet, POST as decksPost } from "@/app/api/community/decks/route";
import { GET as quizGet, POST as quizPost } from "@/app/api/community/quiz/route";

function mockUser(overrides: Partial<any> = {}) {
  return {
    id: "user_1",
    email: "alice@example.com",
    displayName: "Alice",
    targetLanguage: "de",
    cefrLevel: "A1",
    bio: "Learning German",
    isPublicProfile: true,
    isGuest: false,
    ...overrides,
  };
}

function mockRequest(url: string, opts: { method?: string; body?: any } = {}): Request {
  return new Request(`http://localhost${url}`, {
    method: opts.method ?? "GET",
    headers: opts.body ? { "Content-Type": "application/json" } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
}

async function json(res: Response) {
  return res.json();
}

beforeEach(() => {
  // Fresh isolated database for every test.
  try {
    fs.unlinkSync(TEST_DB);
  } catch {
    // ignore
  }
  try {
    fs.unlinkSync(TEST_DB + "-wal");
  } catch {
    // ignore
  }
  try {
    fs.unlinkSync(TEST_DB + "-shm");
  } catch {
    // ignore
  }
  resetDbForTests(TEST_DB);
  resetRateLimitBuckets();
  vi.mocked(getCurrentUser).mockResolvedValue(null);
});

afterEach(() => {
  closeDbForTests();
});

function seedUser(db: any, user: any) {
  db.prepare(
    "INSERT INTO users (id, email, password_hash, password_salt, display_name, target_language, cefr_level, bio, is_public_profile, is_guest, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    user.id,
    user.email,
    "hash",
    "salt",
    user.displayName,
    user.targetLanguage,
    user.cefrLevel,
    user.bio ?? null,
    user.isPublicProfile ? 1 : 0,
    user.isGuest ? 1 : 0,
    new Date().toISOString(),
    new Date().toISOString(),
  );
}

function seedDeck(db: any, overrides: Partial<any> = {}) {
  const id = "deck_1";
  db.prepare(
    "INSERT INTO shared_decks (id, owner_user_id, target_language, cefr_level, title, cards, is_public, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    id,
    overrides.ownerUserId ?? "user_1",
    overrides.targetLanguage ?? "de",
    overrides.cefrLevel ?? "A1",
    overrides.title ?? "German Basics",
    JSON.stringify([
      { front: "Hallo", back: "Hello" },
      { front: "Danke", back: "Thank you" },
    ]),
    overrides.isPublic === false ? 0 : 1,
    new Date().toISOString(),
  );
  return id;
}

function seedSession(db: any, overrides: Partial<any> = {}) {
  const id = "quiz_1";
  const now = new Date();
  const ends = new Date(now.getTime() + 5 * 60 * 1000);
  db.prepare(
    "INSERT INTO community_quiz_sessions (id, room_id, deck_id, creator_user_id, target_language, cefr_level, started_at, ends_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    id,
    overrides.roomId ?? "general",
    overrides.deckId ?? "deck_1",
    overrides.creatorUserId ?? "user_1",
    overrides.targetLanguage ?? "de",
    overrides.cefrLevel ?? "A1",
    now.toISOString(),
    overrides.ended ? new Date(now.getTime() - 60_000).toISOString() : ends.toISOString(),
    overrides.status ?? "active",
  );
  return id;
}

describe("Community decks API", () => {
  it("requires authentication to create a deck", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const res = await decksPost(mockRequest("/api/community/decks", { method: "POST", body: { title: "T", cards: [] } }));
    expect(res.status).toBe(401);
    const body = await json(res);
    expect(body.error.code).toBe("auth_required");
  });

  it("creates a public deck when authenticated", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res = await decksPost(
      mockRequest("/api/community/decks", {
        method: "POST",
        body: { title: "My Deck", cards: [{ front: "Haus", back: "House" }], language: "de", level: "A1", isPublic: true },
      }),
    );
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.ok).toBe(true);
    expect(typeof body.id).toBe("string");
  });

  it("rejects empty deck title", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res = await decksPost(mockRequest("/api/community/decks", { method: "POST", body: { title: "", cards: [] } }));
    expect(res.status).toBe(400);
  });

  it("enforces rate limit on deck creation", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    // 5 decks allowed per 10-minute window.
    for (let i = 0; i < 5; i += 1) {
      const res = await decksPost(
        mockRequest("/api/community/decks", { method: "POST", body: { title: `Deck ${i}`, cards: [{ front: "a", back: "b" }] } }),
      );
      expect(res.status).toBe(200);
    }
    const res = await decksPost(
      mockRequest("/api/community/decks", { method: "POST", body: { title: "Deck 6", cards: [{ front: "a", back: "b" }] } }),
    );
    expect(res.status).toBe(429);
    const body = await json(res);
    expect(body.error.code).toBe("rate_limited");
  });

  it("lists only public decks", async () => {
    const db = getDb();
    seedUser(db, mockUser({ isPublicProfile: true }));
    seedDeck(db);
    // A private deck should not appear.
    db.prepare(
      "INSERT INTO shared_decks (id, owner_user_id, target_language, cefr_level, title, cards, is_public, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run("deck_private", "user_1", "de", "A1", "Private Deck", JSON.stringify([]), 0, new Date().toISOString());

    const res = await decksGet(mockRequest("/api/community/decks?language=de&level=A1"));
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.decks.length).toBe(1);
    expect(body.decks[0].title).toBe("German Basics");
  });
});

describe("Community quiz API", () => {
  it("requires authentication to start a quiz", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const res = await quizPost(mockRequest("/api/community/quiz", { method: "POST", body: { action: "start", deckId: "deck_1" } }));
    expect(res.status).toBe(401);
    const body = await json(res);
    expect(body.error.code).toBe("auth_required");
  });

  it("starts a quiz and returns cards", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    seedDeck(db);
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res = await quizPost(mockRequest("/api/community/quiz", { method: "POST", body: { action: "start", room: "de-a1", deckId: "deck_1" } }));
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.ok).toBe(true);
    expect(typeof body.sessionId).toBe("string");
  });

  it("rate limits quiz starts to one per 5 minutes", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    seedDeck(db);
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res1 = await quizPost(mockRequest("/api/community/quiz", { method: "POST", body: { action: "start", deckId: "deck_1" } }));
    expect(res1.status).toBe(200);

    const res2 = await quizPost(mockRequest("/api/community/quiz", { method: "POST", body: { action: "start", deckId: "deck_1" } }));
    expect(res2.status).toBe(429);
    const body = await json(res2);
    expect(body.error.code).toBe("rate_limited");
  });

  it("scores a correct answer", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    seedDeck(db);
    seedSession(db);
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res = await quizPost(
      mockRequest("/api/community/quiz", {
        method: "POST",
        body: { action: "answer", sessionId: "quiz_1", cardIndex: 0, answer: "Hello" },
      }),
    );
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.ok).toBe(true);
    expect(body.correct).toBe(true);
  });

  it("scores an incorrect answer", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    seedDeck(db);
    seedSession(db);
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res = await quizPost(
      mockRequest("/api/community/quiz", {
        method: "POST",
        body: { action: "answer", sessionId: "quiz_1", cardIndex: 0, answer: "Goodbye" },
      }),
    );
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.ok).toBe(true);
    expect(body.correct).toBe(false);
  });

  it("returns 410 when answering an expired quiz", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    seedDeck(db);
    seedSession(db, { ended: true }); // session ended in the past
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res = await quizPost(
      mockRequest("/api/community/quiz", {
        method: "POST",
        body: { action: "answer", sessionId: "quiz_1", cardIndex: 0, answer: "Hello" },
      }),
    );
    expect(res.status).toBe(410);
    const body = await json(res);
    expect(body.error.code).toBe("quiz_ended");
  });

  it("returns 404 for a nonexistent session", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    const res = await quizPost(
      mockRequest("/api/community/quiz", {
        method: "POST",
        body: { action: "answer", sessionId: "quiz_missing", cardIndex: 0, answer: "Hello" },
      }),
    );
    expect(res.status).toBe(404);
  });

  it("ends expired sessions and does not block new quizzes", async () => {
    const db = getDb();
    seedUser(db, mockUser());
    seedDeck(db);
    // Create an expired session in the room.
    seedSession(db, { roomId: "de-a1", ended: true, status: "active" });
    vi.mocked(getCurrentUser).mockResolvedValue(mockUser());

    // GET should report the session as ended.
    const getRes = await quizGet(mockRequest("/api/community/quiz?room=de-a1"));
    const getBody = await json(getRes);
    expect(getBody.session.status).toBe("ended");

    // Starting a new quiz should end the old one and succeed.
    const postRes = await quizPost(mockRequest("/api/community/quiz", { method: "POST", body: { action: "start", room: "de-a1", deckId: "deck_1" } }));
    expect(postRes.status).toBe(200);
    const postBody = await json(postRes);
    expect(postBody.ok).toBe(true);
  });
});
