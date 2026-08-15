// Suppresses repeat notifications for the same camera. Pure + testable so the
// dedup behavior can be verified without any native modules.
export interface AlertTracker {
  cooldownMs: number;
  last: Map<string, number>; // cameraId -> last-notified epoch ms
}

export function createTracker(cooldownMs: number): AlertTracker {
  return { cooldownMs, last: new Map() };
}

// Returns true (and records the time) if this camera hasn't been notified
// within the cooldown window; false otherwise.
export function shouldNotify(
  tracker: AlertTracker,
  cameraId: string,
  now: number = Date.now()
): boolean {
  const prev = tracker.last.get(cameraId);
  if (prev !== undefined && now - prev < tracker.cooldownMs) return false;
  tracker.last.set(cameraId, now);
  return true;
}

// Drop entries older than the cooldown so the map doesn't grow unbounded.
export function prune(tracker: AlertTracker, now: number = Date.now()): void {
  for (const [id, ts] of tracker.last) {
    if (now - ts > tracker.cooldownMs) tracker.last.delete(id);
  }
}
