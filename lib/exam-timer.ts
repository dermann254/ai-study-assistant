/** One wall-clock deadline for the whole paper; section changes never replace it. */
export function examDeadline(durationMinutes: number, now: number): number {
  return now + Math.max(0, Number.isFinite(durationMinutes) ? durationMinutes : 0) * 60_000;
}

export function examSecondsRemaining(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
