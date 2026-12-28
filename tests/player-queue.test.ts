import { describe, expect, it } from "vitest";
import type { MediaItem } from "@/lib/media";
import {
  advanceQueueIndex,
  hasNextInQueue,
  hasPreviousInQueue,
  resolvePlayQueue,
  rewindQueueIndex,
  upcomingInQueue,
} from "@/lib/player-queue";

function makeEpisode(id: string, overrides: Partial<MediaItem> = {}): MediaItem {
  return {
    id,
    kind: "podcast",
    title: `Episode ${id}`,
    subtitle: "Test Show",
    url: `https://example.test/${id}.mp3`,
    isLive: false,
    language: "de",
    description: "",
    genre: "Nachrichten",
    categoryIds: ["news"],
    level: "B1",
    listeners: 0,
    durationSeconds: 300,
    releaseDate: "",
    feedUrl: "https://example.test/feed.xml",
    ...overrides,
  };
}

describe("player queue resolution", () => {
  const first = makeEpisode("1");
  const second = makeEpisode("2");
  const third = makeEpisode("3");
  const fourth = makeEpisode("4");

  it("starts at the selected episode inside an explicit queue", () => {
    const queue = [first, second, third, fourth];
    const result = resolvePlayQueue(third, queue, []);
    expect(result.queue).toBe(queue);
    expect(result.queueIndex).toBe(2);
    expect(result.queue[result.queueIndex].id).toBe("3");
  });

  it("adds an item to the front when it is missing from an explicit queue", () => {
    const queue = [second, third];
    const result = resolvePlayQueue(first, queue, []);
    expect(result.queue.map((item) => item.id)).toEqual(["1", "2", "3"]);
    expect(result.queueIndex).toBe(0);
    // The caller's array is not changed.
    expect(queue.map((item) => item.id)).toEqual(["2", "3"]);
  });

  it("uses a single-item queue when the explicit queue is empty", () => {
    const result = resolvePlayQueue(first, [], [second, third]);
    expect(result.queue.map((item) => item.id)).toEqual(["1"]);
    expect(result.queueIndex).toBe(0);
  });

  it("keeps the current queue when playing a queued item without a new queue", () => {
    const currentQueue = [first, second, third];
    const result = resolvePlayQueue(second, undefined, currentQueue);
    expect(result.queue).toBe(currentQueue);
    expect(result.queueIndex).toBe(1);
  });

  it("replaces the queue with one item when playing a new item without a queue", () => {
    const result = resolvePlayQueue(fourth, undefined, [first, second, third]);
    expect(result.queue.map((item) => item.id)).toEqual(["4"]);
    expect(result.queueIndex).toBe(0);
  });
});

describe("player queue navigation", () => {
  it("advances to the next index and stops after the last item", () => {
    expect(advanceQueueIndex(3, 0)).toBe(1);
    expect(advanceQueueIndex(3, 1)).toBe(2);
    expect(advanceQueueIndex(3, 2)).toBeNull();
    expect(advanceQueueIndex(0, -1)).toBeNull();
    expect(advanceQueueIndex(1, -1)).toBe(0);
  });

  it("rewinds one step and stays put at the start", () => {
    expect(rewindQueueIndex(2)).toBe(1);
    expect(rewindQueueIndex(1)).toBe(0);
    expect(rewindQueueIndex(0)).toBeNull();
    expect(rewindQueueIndex(-1)).toBeNull();
  });

  it("reports next and previous availability", () => {
    expect(hasNextInQueue(3, 0)).toBe(true);
    expect(hasNextInQueue(3, 1)).toBe(true);
    expect(hasNextInQueue(3, 2)).toBe(false);
    expect(hasNextInQueue(3, -1)).toBe(false);
    expect(hasNextInQueue(0, 0)).toBe(false);
    expect(hasNextInQueue(1, 0)).toBe(false);

    expect(hasPreviousInQueue(2)).toBe(true);
    expect(hasPreviousInQueue(1)).toBe(true);
    expect(hasPreviousInQueue(0)).toBe(false);
    expect(hasPreviousInQueue(-1)).toBe(false);
  });

  it("counts the items left after the current position", () => {
    expect(upcomingInQueue(3, 0)).toBe(2);
    expect(upcomingInQueue(3, 1)).toBe(1);
    expect(upcomingInQueue(3, 2)).toBe(0);
    expect(upcomingInQueue(3, -1)).toBe(0);
    expect(upcomingInQueue(0, 0)).toBe(0);
    expect(upcomingInQueue(3, 5)).toBe(0);
  });

  it("plays a show sequentially from the tapped episode to the end", () => {
    const queue = [makeEpisode("1"), makeEpisode("2"), makeEpisode("3")];
    const started = resolvePlayQueue(queue[0], queue, []);
    expect(started.queueIndex).toBe(0);
    expect(upcomingInQueue(started.queue.length, started.queueIndex)).toBe(2);

    const afterFirst = advanceQueueIndex(started.queue.length, started.queueIndex);
    expect(afterFirst).toBe(1);
    expect(started.queue[afterFirst!].id).toBe("2");

    const afterSecond = advanceQueueIndex(started.queue.length, afterFirst!);
    expect(afterSecond).toBe(2);
    expect(started.queue[afterSecond!].id).toBe("3");
    expect(hasNextInQueue(started.queue.length, afterSecond!)).toBe(false);

    // Auto-advance stops after the last episode ends.
    expect(advanceQueueIndex(started.queue.length, afterSecond!)).toBeNull();
  });
});
