import type { Camera, TileFile } from "./types.ts";
import { tileUrl } from "../config.ts";

// In-memory tile cache. Roadmap v1 adds persistent offline caching
// (expo-file-system) so a downloaded region works with no connectivity;
// the fetch/merge contract here stays the same.
const cache = new Map<string, Camera[]>();

async function fetchTile(region: string, geohash: string): Promise<Camera[]> {
  const key = `${region}/${geohash}`;
  const cached = cache.get(key);
  if (cached) return cached;

  try {
    const res = await fetch(tileUrl(region, geohash));
    if (res.status === 404) {
      cache.set(key, []); // no cameras in this cell — remember that
      return [];
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as TileFile;
    const cameras = data.cameras ?? [];
    cache.set(key, cameras);
    return cameras;
  } catch (err) {
    // Don't cache transient failures; let a later attempt retry.
    console.warn(`tile ${key} failed:`, err);
    return [];
  }
}

// Load several tiles and return a de-duplicated camera list.
export async function loadTiles(
  region: string,
  geohashes: string[]
): Promise<Camera[]> {
  const results = await Promise.all(geohashes.map((g) => fetchTile(region, g)));
  const byId = new Map<string, Camera>();
  for (const list of results) {
    for (const cam of list) byId.set(cam.id, cam);
  }
  return [...byId.values()];
}
