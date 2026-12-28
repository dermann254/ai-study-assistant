// Coordinates audio owners in one tab so only one playback stream runs at a time.

const owners = new Map<string, () => void>();

/** Register a stop function for an audio owner. Returns an unregister function. */
export function registerAudioOwner(ownerId: string, stop: () => void): () => void {
  owners.set(ownerId, stop);
  return () => {
    if (owners.get(ownerId) === stop) owners.delete(ownerId);
  };
}

/** Stop every registered audio owner except the given one. */
export function stopOtherAudio(ownerId: string): void {
  for (const [id, stop] of [...owners]) {
    if (id === ownerId) continue;
    try { stop(); } catch { /* ignore */ }
  }
}