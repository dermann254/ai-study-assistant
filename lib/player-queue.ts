import type { MediaItem } from "@/lib/media";

export interface QueuePosition {
  queue: MediaItem[];
  queueIndex: number;
}

/**
 * Work out the queue and selected position when `play(item, nextQueue)` runs.
 * - With an explicit queue, the item's position in it is used. If the item is
 *   absent, it is added to the front.
 * - Without an explicit queue, a known item keeps its place in the current
 *   queue; a new item replaces the queue with itself.
 */
export function resolvePlayQueue(
  item: MediaItem,
  nextQueue: MediaItem[] | undefined,
  currentQueue: MediaItem[],
): QueuePosition {
  if (nextQueue) {
    let queue = nextQueue.length > 0 ? nextQueue : [item];
    let queueIndex = queue.findIndex((entry) => entry.id === item.id);
    if (queueIndex < 0) {
      queue = [item, ...queue];
      queueIndex = 0;
    }
    return { queue, queueIndex };
  }

  const existingIndex = currentQueue.findIndex((entry) => entry.id === item.id);
  if (existingIndex >= 0) return { queue: currentQueue, queueIndex: existingIndex };
  return { queue: [item], queueIndex: 0 };
}

/** Index reached when the current item ends, or null when the queue is done. */
export function advanceQueueIndex(queueLength: number, currentIndex: number): number | null {
  const nextIndex = currentIndex + 1;
  return nextIndex < queueLength ? nextIndex : null;
}

/** Index reached by the Previous button, or null at the start of the queue. */
export function rewindQueueIndex(currentIndex: number): number | null {
  const previousIndex = currentIndex - 1;
  return previousIndex >= 0 ? previousIndex : null;
}

export function hasNextInQueue(queueLength: number, queueIndex: number): boolean {
  return queueIndex >= 0 && queueIndex < queueLength - 1;
}

export function hasPreviousInQueue(queueIndex: number): boolean {
  return queueIndex > 0;
}

/** Number of items left after the current position. */
export function upcomingInQueue(queueLength: number, queueIndex: number): number {
  return queueIndex >= 0 ? Math.max(0, queueLength - queueIndex - 1) : 0;
}
