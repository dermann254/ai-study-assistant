import { describe, expect, it } from "vitest";
import {
  DAY_MS,
  addCard,
  addCards,
  buildReviewExport,
  dueCards,
  formatDueLabel,
  firstDueGroup,
  gradeCard,
  groupDueByLanguage,
  nextIntervalDays,
  oldestCards,
  queueForCard,
} from "@/lib/review";
import type { NewCardInput, ReviewCard } from "@/lib/types";

const NOW = 1_800_000_000_000;

function input(overrides: Partial<NewCardInput> = {}): NewCardInput {
  return {
    languageCode: "de",
    languageName: "German",
    locale: "de-DE",
    said: "ich gehen",
    fix: "ich gehe",
    why: "Use the right verb form.",
    source: "free",
    ...overrides,
  };
}

function makeCard(overrides: Partial<ReviewCard> = {}): ReviewCard {
  return {
    id: crypto.randomUUID(),
    languageCode: "de",
    languageName: "German",
    locale: "de-DE",
    said: "ich gehen",
    fix: "ich gehe",
    why: "Use the right verb form.",
    source: "free",
    createdAt: NOW,
    dueAt: NOW + DAY_MS,
    intervalDays: 1,
    successes: 0,
    ...overrides,
  };
}

describe("addCard", () => {
  it("creates a new card due in one day", () => {
    const { cards, card, created } = addCard([], input(), NOW);
    expect(created).toBe(true);
    expect(cards).toHaveLength(1);
    expect(card.id).toBeTruthy();
    expect(card.intervalDays).toBe(1);
    expect(card.successes).toBe(0);
    expect(card.createdAt).toBe(NOW);
    expect(card.dueAt).toBe(NOW + DAY_MS);
  });

  it("does not add a duplicate, updates the reason, and keeps the schedule", () => {
    const first = makeCard({ why: "old reason", dueAt: NOW + 5 * DAY_MS, intervalDays: 7 });
    const { cards, card, created } = addCard(
      [first],
      input({ said: "  ICH   GEHEN ", fix: "Ich gehe", why: "new reason", source: "materials" }),
      NOW + 2 * DAY_MS,
    );
    expect(created).toBe(false);
    expect(cards).toHaveLength(1);
    expect(card.id).toBe(first.id);
    expect(card.why).toBe("new reason");
    expect(card.source).toBe("materials");
    expect(card.dueAt).toBe(first.dueAt);
    expect(card.intervalDays).toBe(7);
  });

  it("treats a different language as a different card", () => {
    const first = makeCard();
    const { cards, created } = addCard([first], input({ languageCode: "es", languageName: "Spanish", locale: "es-ES" }), NOW);
    expect(created).toBe(true);
    expect(cards).toHaveLength(2);
  });

  it("addCards saves every correction and dedupes within the batch", () => {
    const result = addCards([], [input(), input(), input({ said: "zwei apple", fix: "zwei Äpfel" })], NOW);
    expect(result.saved).toHaveLength(3);
    expect(result.cards).toHaveLength(2);
  });
});

describe("gradeCard", () => {
  it("moves a correct card through 3, 7, 16, 35 and 60 days", () => {
    let cards = [makeCard()];
    const seen: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const now = NOW + (i + 1) * 10 * DAY_MS;
      cards = gradeCard(cards, cards[0].id, true, now);
      seen.push(cards[0].intervalDays);
      expect(cards[0].dueAt).toBe(now + cards[0].intervalDays * DAY_MS);
    }
    expect(seen).toEqual([3, 7, 16, 35, 60, 60]);
    expect(cards[0].successes).toBe(6);
  });

  it("resets a missed card to one day without changing other cards", () => {
    const other = makeCard({ id: "other", intervalDays: 16, successes: 4 });
    const missed = makeCard({ intervalDays: 16, successes: 4 });
    const now = NOW + 20 * DAY_MS;
    const cards = gradeCard([missed, other], missed.id, false, now);
    expect(cards[0].intervalDays).toBe(1);
    expect(cards[0].successes).toBe(0);
    expect(cards[0].dueAt).toBe(now + DAY_MS);
    expect(cards[1]).toEqual(other);
  });

  it("leaves the original list untouched and ignores unknown ids", () => {
    const original = [makeCard()];
    const updated = gradeCard(original, "missing", true, NOW);
    expect(updated[0]).toEqual(original[0]);
    expect(original[0].intervalDays).toBe(1);
  });

  it("nextIntervalDays picks the next step above the current value", () => {
    expect(nextIntervalDays(1)).toBe(3);
    expect(nextIntervalDays(2)).toBe(3);
    expect(nextIntervalDays(35)).toBe(60);
    expect(nextIntervalDays(60)).toBe(60);
  });
});

describe("buildReviewExport", () => {
  it("lists every saved fix with its due state and source", () => {
    const due = makeCard({
      id: "due",
      fix: "Ich gehe nach Hause.",
      said: "Ich gehen nach Hause.",
      why: "Use the ich form.",
      dueAt: NOW - 2 * DAY_MS,
      intervalDays: 3,
      successes: 1,
      createdAt: NOW - 5 * DAY_MS,
    });
    const later = makeCard({
      id: "later",
      languageCode: "es",
      languageName: "Spanish",
      locale: "es-ES",
      fix: "Voy a casa.",
      said: "Yo ir a casa.",
      why: "Conjugate ir.",
      dueAt: NOW + 3 * DAY_MS,
      intervalDays: 7,
      successes: 2,
      source: "materials",
      materialTitle: "Übung 4",
    });
    const text = buildReviewExport([later, due], NOW);
    expect(text).toContain("# Say It Again: saved fixes");
    expect(text).toContain("Fixes: 2");
    expect(text.indexOf("Ich gehe nach Hause.")).toBeLessThan(text.indexOf("Voy a casa."));
    expect(text).toContain("You said: Ich gehen nach Hause.");
    expect(text).toContain("Review: Due 2 days ago; step 3 days; 1 correct so far");
    expect(text).toContain("Review: Due in 3 days; step 7 days; 2 correct so far");
    expect(text).toContain("From material: Übung 4");
    expect(text).toContain("From: free talk");
  });

  it("handles an empty list and due labels", () => {
    expect(buildReviewExport([], NOW)).toContain("No fixes saved yet.");
    expect(formatDueLabel({ dueAt: NOW + DAY_MS / 2 }, NOW)).toBe("Due tomorrow");
    expect(formatDueLabel({ dueAt: NOW + 3 * DAY_MS - 1 }, NOW)).toBe("Due in 3 days");
    expect(formatDueLabel({ dueAt: NOW - 1000 }, NOW)).toBe("Due now");
  });
});

describe("queues", () => {
  it("dueCards keeps only due cards and sorts by dueAt then createdAt", () => {
    const a = makeCard({ id: "a", dueAt: NOW - 5 * DAY_MS });
    const b = makeCard({ id: "b", dueAt: NOW - 9 * DAY_MS });
    const c = makeCard({ id: "c", dueAt: NOW + 1 });
    expect(dueCards([a, b, c], NOW).map((card) => card.id)).toEqual(["b", "a"]);
  });

  it("firstDueGroup takes up to 8 cards from the most overdue card's language", () => {
    const es = makeCard({ id: "es", languageCode: "es", languageName: "Spanish", locale: "es-ES", dueAt: NOW - 10 * DAY_MS });
    const german = Array.from({ length: 10 }, (_, index) =>
      makeCard({ id: `de-${index}`, dueAt: NOW - (9 - index) * DAY_MS }),
    );
    const queue = firstDueGroup([...german, es], NOW);
    expect(queue).toHaveLength(1);
    expect(queue[0].id).toBe("es");

    const germanQueue = firstDueGroup(german, NOW);
    expect(germanQueue).toHaveLength(8);
    expect(germanQueue[0].id).toBe("de-0");
  });

  it("oldestCards returns the earliest created cards up to the limit", () => {
    const cards = Array.from({ length: 8 }, (_, index) => makeCard({ id: `c-${index}`, createdAt: NOW + index * 1000 }));
    expect(oldestCards(cards, 5).map((card) => card.id)).toEqual(["c-0", "c-1", "c-2", "c-3", "c-4"]);
  });

  it("groups due cards by language in overdue order", () => {
    const cards = [
      makeCard({ id: "es-1", languageCode: "es", languageName: "Spanish", dueAt: NOW - 100 }),
      makeCard({ id: "de-1", dueAt: NOW - 500 }),
      makeCard({ id: "de-2", dueAt: NOW - 400 }),
      makeCard({ id: "later", languageCode: "fr", languageName: "French", dueAt: NOW + 10 }),
    ];
    const groups = groupDueByLanguage(cards, NOW);
    expect(groups.map((group) => group.languageName)).toEqual(["German", "Spanish"]);
    expect(groups[0].cards.map((card) => card.id)).toEqual(["de-1", "de-2"]);
  });

  it("queueForCard starts with that card and adds due cards of the same language", () => {
    const first = makeCard({ id: "first", dueAt: NOW - 100 });
    const second = makeCard({ id: "second", dueAt: NOW - 50, said: "a", fix: "b" });
    const other = makeCard({ id: "other", languageCode: "es", languageName: "Spanish", dueAt: NOW - 900 });
    const queue = queueForCard([first, second, other], "first", NOW);
    expect(queue.map((card) => card.id)).toEqual(["first", "second"]);
  });
});
