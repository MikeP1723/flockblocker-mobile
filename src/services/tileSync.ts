import { encodeGeohash, neighborhood } from "../data/geohash.ts";
import { loadTiles } from "../data/tileClient.ts";
import {
  upsertCameras,
  freshTileKeys,
  markTilesFetched,
} from "../data/cameraStore.ts";
import { regionForPoint, TILE_PRECISION, TILE_TTL_MS } from "../config.ts";

// Ensures the tiles covering a point (its cell + 8 neighbors) are present and
// fresh in the local DB. Skips tiles already cached within the TTL, so this is
// cheap to call on every location update and works offline once cached.
export async function syncAround(lat: number, lon: number): Promise<void> {
  const region = regionForPoint(lat, lon);
  if (!region) return; // outside any published region pack

  const cells = neighborhood(encodeGeohash(lat, lon, TILE_PRECISION));
  const keys = cells.map((c) => `${region}/${c}`);
  const fresh = await freshTileKeys(keys, TILE_TTL_MS);

  const staleCells = cells.filter((c) => !fresh.has(`${region}/${c}`));
  if (staleCells.length === 0) return;

  const cameras = await loadTiles(region, staleCells);
  await upsertCameras(cameras);
  await markTilesFetched(staleCells.map((c) => `${region}/${c}`));
}
