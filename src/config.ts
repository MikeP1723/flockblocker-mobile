// App configuration. Values prefixed EXPO_PUBLIC_ are readable in the client.

// Where region tiles are served from. In dev, serve the pipeline's output/ dir
// (e.g. `npx serve output` from data-pipeline) and set this to that URL.
export const TILE_BASE_URL =
  process.env.EXPO_PUBLIC_TILE_BASE_URL ?? "http://localhost:3000";

// Free, no-API-key map style (keeps us off Google billing + privacy-aligned).
export const MAP_STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL ??
  "https://tiles.openfreemap.org/styles/liberty";

// Must match the pipeline's TILE_PRECISION.
export const TILE_PRECISION = 5;

// Default alert radius; user-adjustable later.
export const DEFAULT_ALERT_RADIUS_M = 150;

// --- Background proximity engine ---------------------------------------------

// Cameras within this radius of the user are the "working set" we keep in the
// DB and consider for geofencing.
export const WORKING_SET_RADIUS_M = 5_000;

// Radius within which the OS layer activates geofences (nearest ~20). Larger =
// earlier wake-ups but more churn.
export const GEOFENCE_PROXIMITY_RADIUS_M = 3_000;

// Cap on geofences handed to the native layer (it activates the nearest ~20).
export const GEOFENCE_MAX_COUNT = 200;

// Don't re-notify for the same camera within this window.
export const NOTIFY_COOLDOWN_MS = 5 * 60 * 1000;

// Don't log the same camera to trip history more than once per this window
// (so sitting near a camera counts as one pass, but re-passing later re-logs).
export const ENCOUNTER_COOLDOWN_MS = 10 * 60 * 1000;

// Re-sync tiles/geofences after the user moves this far from the last sync.
export const RESYNC_DISTANCE_M = 1_000;

// How long a downloaded tile is considered fresh (offline cache TTL).
export const TILE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface RegionDef {
  name: string;
  bbox: [number, number, number, number]; // south, west, north, east
}

// Mirror of data-pipeline regions — used to resolve which region pack a given
// location belongs to. A single nationwide pack now covers the continental US;
// geohash tiles are globally unique, so one region is enough.
export const REGIONS: RegionDef[] = [
  { name: "us-lower48", bbox: [24.5, -125.0, 49.5, -66.9] },
];

export function regionForPoint(lat: number, lon: number): string | null {
  for (const r of REGIONS) {
    const [s, w, n, e] = r.bbox;
    if (lat >= s && lat <= n && lon >= w && lon <= e) return r.name;
  }
  return null;
}

export function tileUrl(region: string, geohash: string): string {
  return `${TILE_BASE_URL}/tiles/${region}/${geohash}.json`;
}
