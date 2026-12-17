import type { NewCardInput, ReviewCard } from "@/lib/types";

export const DAY_MS = 86_400_000;
export const REVIEW_STEPS = [1, 3, 7, 16, 35, 60] as const;
export const MAX_CARDS_PER_REVIEW = 8;

function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function languageKey(card: Pick<ReviewCard, "languageCode" | "languageName">): string {
  return card.languageCode ?? `name:${normalize(card.languageName)}`;
}

function sameCard(a: Pick<ReviewCard, "languageCode" | "languageName" | "said" | "fix">, b: NewCardInput): boolean {
  return (
    languageKey(a) === (b.languageCode ?? `name:${normalize(b.languageName)}`) &&
    normalize(a.said) === normalize(b.said) &&
    normalize(a.fix) === normalize(b.fix)
  );
}

export function nextIntervalDays(current: number): number {
  const next = REVIEW_STEPS.find((step) => step > current);
  return next ?? REVIEW_STEPS[REVIEW_STEPS.length - 1];
}

export interface AddCardResult {
  cards: ReviewCard[];
  card: ReviewCard;
  created: boolean;
}

/** Add one correction, or refresh the text of an existing card with the same language and fix. */
export function addCard(cards: ReviewCard[], input: NewCardInput, now: number = Date.now()): AddCardResult {
  const existing = cards.find((card) => sameCard(card, input));
  if (existing) {
    const updated: ReviewCard = {
      ...existing,
      why: input.why,
      source: input.source,
      materialTitle: input.materialTitle,
      languageName: input.languageName,
      locale: input.locale,
    };
    return {
      cards: cards.map((card) => (card.id === existing.id ? updated : card)),
      card: updated,
      created: false,
    };
  }

  const card: ReviewCard = {
    id: crypto.randomUUID(),
    languageCode: input.languageCode,
    languageName: input.languageName,
    locale: input.locale,
    said: input.said.trim(),
    fix: input.fix.trim(),
    why: input.why.trim(),
    source: input.source,
    materialTitle: input.materialTitle,
    createdAt: now,
    dueAt: now + DAY_MS,
    intervalDays: 1,
    successes: 0,
  };
  return { cards: [...cards, card], card, created: true };
}

/** Add several corrections at once. Returns the next card list and the cards as stored. */
export function addCards(cards: ReviewCard[], inputs: NewCardInput[], now: number = Date.now()): { cards: ReviewCard[]; saved: ReviewCard[] } {
  let next = cards;
  const saved: ReviewCard[] = [];
  for (const input of inputs) {
    const result = addCard(next, input, now);
    next = result.cards;
    saved.push(result.card);
  }
  return { cards: next, saved };
}

/** Grade one review card. A correct answer advances the interval; a miss resets it to one day. */
export function gradeCard(cards: ReviewCard[], id: string, correct: boolean, now: number = Date.now()): ReviewCard[] {
  return cards.map((card) => {
    if (card.id !== id) return card;
    if (correct) {
      const intervalDays = nextIntervalDays(card.intervalDays);
      return {
        ...card,
        intervalDays,
        successes: card.successes + 1,
        dueAt: now + intervalDays * DAY_MS,
      };
    }
    return {
      ...card,
      intervalDays: 1,
      successes: 0,
      dueAt: now + DAY_MS,
    };
  });
}

export function isDue(card: ReviewCard, now: number = Date.now()): boolean {
  return card.dueAt <= now;
}

export function dueCards(cards: ReviewCard[], now: number = Date.now()): ReviewCard[] {
  return cards
    .filter((card) => isDue(card, now))
    .sort((a, b) => a.dueAt - b.dueAt || a.createdAt - b.createdAt);
}

/** Up to `limit` due cards from the language of the most overdue card. */
export function firstDueGroup(cards: ReviewCard[], now: number = Date.now(), limit: number = MAX_CARDS_PER_REVIEW): ReviewCard[] {
  const due = dueCards(cards, now);
  if (due.length === 0) return [];
  const key = languageKey(due[0]);
  return due.filter((card) => languageKey(card) === key).slice(0, limit);
}

/** Oldest saved cards, used for "Practice anyway" when nothing is due. */
export function oldestCards(cards: ReviewCard[], limit: number = 5): ReviewCard[] {
  return [...cards].sort((a, b) => a.createdAt - b.createdAt).slice(0, limit);
}

export interface DueGroup {
  key: string;
  languageCode: string | null;
  languageName: string;
  cards: ReviewCard[];
}

export function groupDueByLanguage(cards: ReviewCard[], now: number = Date.now()): DueGroup[] {
  const groups = new Map<string, DueGroup>();
  for (const card of dueCards(cards, now)) {
    const key = languageKey(card);
    const group = groups.get(key);
    if (group) {
      group.cards.push(card);
    } else {
      groups.set(key, {
        key,
        languageCode: card.languageCode,
        languageName: card.languageName,
        cards: [card],
      });
    }
  }
  return [...groups.values()];
}

export function formatDueLabel(card: Pick<ReviewCard, "dueAt">, now: number = Date.now()): string {
  const diff = card.dueAt - now;
  if (diff <= 0) {
    const overdue = Math.floor(-diff / DAY_MS);
    if (overdue >= 1) return `Due ${overdue} day${overdue === 1 ? "" : "s"} ago`;
    return "Due now";
  }
  const days = Math.ceil(diff / DAY_MS);
  return days <= 1 ? "Due tomorrow" : `Due in ${days} days`;
}

function isoDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

/** Plain-text study list of all saved fixes, ready to download or print. */
export function buildReviewExport(cards: ReviewCard[], now: number = Date.now()): string {
  const lines: string[] = ["# Say It Again: saved fixes", `Exported: ${isoDate(now)}`, `Fixes: ${cards.length}`, ""];
  if (cards.length === 0) {
    lines.push("No fixes saved yet.");
    return lines.join("\n");
  }
  const sorted = [...cards].sort((a, b) => a.dueAt - b.dueAt || a.createdAt - b.createdAt);
  sorted.forEach((card, index) => {
    lines.push(`## ${index + 1}. ${card.fix} (${card.languageName})`);
    lines.push(`- You said: ${card.said}`);
    lines.push(`- Fix: ${card.fix}`);
    lines.push(`- Why: ${card.why}`);
    lines.push(
      `- Review: ${formatDueLabel(card, now)}; step ${card.intervalDays} day${card.intervalDays === 1 ? "" : "s"}; ${card.successes} correct so far`,
    );
    lines.push(`- Saved: ${isoDate(card.createdAt)}`);
    lines.push(
      card.source === "materials" && card.materialTitle ? `- From material: ${card.materialTitle}` : "- From: free talk",
    );
    lines.push("");
  });
  return lines.join("\n").trimEnd() + "\n";
}

/** Build the queue for a specific card plus the other due cards in the same language. */
export function queueForCard(cards: ReviewCard[], cardId: string, now: number = Date.now()): ReviewCard[] {
  const card = cards.find((item) => item.id === cardId);
  if (!card) return [];
  const key = languageKey(card);
  const rest = dueCards(cards, now).filter((item) => item.id !== cardId && languageKey(item) === key);
  return [card, ...rest].slice(0, MAX_CARDS_PER_REVIEW);
}
