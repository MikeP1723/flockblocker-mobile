import { coerceSettings, DEFAULT_SETTINGS, type Settings } from "./settingsSchema.ts";
import { getKV, setKV } from "../data/cameraStore.ts";
import { setAlertRadius, setCooldownMs, setPaused } from "./proximityEngine.ts";

// Owns user preferences: persists them (SQLite kv) and pushes them into the
// engine. One-directional dependency (settings → engine) — the engine never
// imports settings, so there's no import cycle.

const KEY = "user-settings";
let current: Settings = DEFAULT_SETTINGS;
let listeners: ((s: Settings) => void)[] = [];

export function getSettings(): Settings {
  return current;
}

export function subscribeSettings(fn: (s: Settings) => void): () => void {
  listeners.push(fn);
  fn(current);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}

function emit(): void {
  for (const l of listeners) l(current);
}

function applyToEngine(s: Settings): void {
  setAlertRadius(s.alertRadiusM);
  setCooldownMs(s.cooldownMinutes * 60_000);
  void setPaused(s.paused);
}

function safeParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Load persisted settings and apply them to the engine. Call before startEngine
// so the first geofence plan uses the user's radius/paused preference.
export async function initSettings(): Promise<Settings> {
  const raw = await getKV(KEY);
  current = coerceSettings(raw ? safeParse(raw) : null);
  applyToEngine(current);
  emit();
  return current;
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  current = coerceSettings({ ...current, ...patch });
  await setKV(KEY, JSON.stringify(current));
  applyToEngine(current);
  emit();
}
