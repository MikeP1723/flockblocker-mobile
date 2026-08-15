import { getDb } from "./cameraStore.ts";
import type { AlertLevel } from "../geo/alertLevel.ts";

// A logged "pass" — a time you came within alert range of a camera.
export interface Encounter {
  id: number;
  cameraId: string;
  type: "flock_alpr" | "alpr";
  lat: number;
  lon: number;
  level: AlertLevel;
  distanceM: number;
  ts: number; // epoch ms
}

export interface TripStats {
  today: number;
  todayCaptured: number; // level === "capturing"
  total: number;
}

export async function recordEncounter(e: Omit<Encounter, "id">): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO encounters (camera_id, type, lat, lon, level, distance_m, ts)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [e.cameraId, e.type, e.lat, e.lon, e.level, e.distanceM, e.ts]
  );
}

interface EncounterRow {
  id: number;
  camera_id: string;
  type: "flock_alpr" | "alpr";
  lat: number;
  lon: number;
  level: AlertLevel;
  distance_m: number;
  ts: number;
}

export async function recentEncounters(limit = 100): Promise<Encounter[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<EncounterRow>(
    `SELECT id, camera_id, type, lat, lon, level, distance_m, ts
       FROM encounters ORDER BY ts DESC LIMIT ?`,
    [limit]
  );
  return rows.map((r) => ({
    id: r.id,
    cameraId: r.camera_id,
    type: r.type,
    lat: r.lat,
    lon: r.lon,
    level: r.level,
    distanceM: r.distance_m,
    ts: r.ts,
  }));
}

export async function tripStats(now: number = Date.now()): Promise<TripStats> {
  const db = await getDb();
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const startOfToday = midnight.getTime();

  const today = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM encounters WHERE ts >= ?`,
    [startOfToday]
  );
  const captured = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM encounters WHERE ts >= ? AND level = 'capturing'`,
    [startOfToday]
  );
  const total = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM encounters`
  );

  return {
    today: today?.n ?? 0,
    todayCaptured: captured?.n ?? 0,
    total: total?.n ?? 0,
  };
}

export async function clearHistory(): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM encounters`);
}
