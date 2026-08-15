import * as SQLite from "expo-sqlite";
import type { Camera } from "./types.ts";
import { encodeGeohash, neighborhood } from "./geohash.ts";
import { TILE_PRECISION } from "../config.ts";
import { findNearby, type NearbyCamera } from "../geo/proximity.ts";

// Persistent on-device camera store. Doubles as the offline cache: cameras and
// the tiles they came from survive app restarts and work with no connectivity.
// Indexed by geohash so nearest-neighbor queries stay fast without an R-tree.

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function db(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const conn = await SQLite.openDatabaseAsync("flockblocker.db");
      await conn.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS cameras (
          id TEXT PRIMARY KEY,
          lat REAL NOT NULL,
          lon REAL NOT NULL,
          type TEXT NOT NULL,
          direction REAL,
          manufacturer TEXT,
          operator TEXT,
          last_edit_at TEXT,
          geohash TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_cameras_geohash ON cameras(geohash);
        CREATE TABLE IF NOT EXISTS tiles (
          key TEXT PRIMARY KEY,      -- "<region>/<geohash>"
          fetched_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS kv (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS encounters (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          camera_id TEXT NOT NULL,
          type TEXT NOT NULL,
          lat REAL NOT NULL,
          lon REAL NOT NULL,
          level TEXT NOT NULL,
          distance_m REAL NOT NULL,
          ts INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_encounters_ts ON encounters(ts);
      `);
      // Migration for DBs created before last_edit_at existed. Throws (and is
      // ignored) if the column is already present.
      try {
        await conn.execAsync(`ALTER TABLE cameras ADD COLUMN last_edit_at TEXT`);
      } catch {
        // column already exists
      }
      return conn;
    })();
  }
  return dbPromise;
}

export async function initStore(): Promise<void> {
  await db();
}

// Shared connection for sibling stores (e.g. tripStore) — schema is owned here.
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  return db();
}

export async function upsertCameras(cameras: Camera[]): Promise<void> {
  if (cameras.length === 0) return;
  const conn = await db();
  await conn.withTransactionAsync(async () => {
    for (const c of cameras) {
      await conn.runAsync(
        `INSERT OR REPLACE INTO cameras
           (id, lat, lon, type, direction, manufacturer, operator, last_edit_at, geohash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          c.lat,
          c.lon,
          c.type,
          c.direction,
          c.manufacturer,
          c.operator,
          c.lastEditAt,
          encodeGeohash(c.lat, c.lon, TILE_PRECISION),
        ]
      );
    }
  });
}

interface CameraRow {
  id: string;
  lat: number;
  lon: number;
  type: "flock_alpr" | "alpr";
  direction: number | null;
  manufacturer: string | null;
  operator: string | null;
  last_edit_at: string | null;
}

function rowToCamera(r: CameraRow): Camera {
  const { last_edit_at, ...rest } = r;
  return { ...rest, source: "osm", lastEditAt: last_edit_at };
}

// All cameras in the geohash neighborhood of a point (for the map / working set).
export async function camerasAround(lat: number, lon: number): Promise<Camera[]> {
  const conn = await db();
  const cells = neighborhood(encodeGeohash(lat, lon, TILE_PRECISION));
  const placeholders = cells.map(() => "?").join(",");
  const rows = await conn.getAllAsync<CameraRow>(
    `SELECT id, lat, lon, type, direction, manufacturer, operator, last_edit_at
       FROM cameras WHERE geohash IN (${placeholders})`,
    cells
  );
  return rows.map(rowToCamera);
}

// Cameras within a radius (meters) of a point, nearest-first.
export async function nearbyCameras(
  lat: number,
  lon: number,
  radiusM: number
): Promise<NearbyCamera[]> {
  const around = await camerasAround(lat, lon);
  return findNearby(lat, lon, around, radiusM);
}

// --- Tile bookkeeping (offline cache freshness) ------------------------------

export async function freshTileKeys(
  keys: string[],
  ttlMs: number,
  now: number = Date.now()
): Promise<Set<string>> {
  if (keys.length === 0) return new Set();
  const conn = await db();
  const placeholders = keys.map(() => "?").join(",");
  const rows = await conn.getAllAsync<{ key: string; fetched_at: number }>(
    `SELECT key, fetched_at FROM tiles WHERE key IN (${placeholders})`,
    keys
  );
  const fresh = new Set<string>();
  for (const r of rows) {
    if (now - r.fetched_at < ttlMs) fresh.add(r.key);
  }
  return fresh;
}

export async function markTilesFetched(
  keys: string[],
  now: number = Date.now()
): Promise<void> {
  if (keys.length === 0) return;
  const conn = await db();
  await conn.withTransactionAsync(async () => {
    for (const key of keys) {
      await conn.runAsync(
        `INSERT OR REPLACE INTO tiles (key, fetched_at) VALUES (?, ?)`,
        [key, now]
      );
    }
  });
}

// --- Key/value store (user settings) -----------------------------------------

export async function getKV(key: string): Promise<string | null> {
  const conn = await db();
  const row = await conn.getFirstAsync<{ value: string }>(
    `SELECT value FROM kv WHERE key = ?`,
    [key]
  );
  return row?.value ?? null;
}

export async function setKV(key: string, value: string): Promise<void> {
  const conn = await db();
  await conn.runAsync(
    `INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)`,
    [key, value]
  );
}
