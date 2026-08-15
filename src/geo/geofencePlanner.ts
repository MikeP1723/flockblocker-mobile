import type { Camera } from "../data/types.ts";
import { haversineMeters } from "./distance.ts";

// A geofence spec in the shape react-native-background-geolocation expects.
export interface GeofenceSpec {
  identifier: string;
  latitude: number;
  longitude: number;
  radius: number;
  notifyOnEntry: true;
  notifyOnExit: false;
  extras: { type: string; direction: number | null };
}

export interface PlanOptions {
  maxCount: number; // hard cap on geofences handed to the OS layer
  radiusM: number; // geofence radius (OS min is ~150m on both platforms)
  maxDistanceM: number; // only consider cameras within this working-set radius
}

// Pick which cameras to register as native geofences: nearest-first, within the
// working set, capped. The library then activates only the nearest ~20 of these
// as the user moves, so we can safely hand it a few hundred.
export function planGeofences(
  lat: number,
  lon: number,
  cameras: Camera[],
  opts: PlanOptions
): GeofenceSpec[] {
  const withDist: { cam: Camera; d: number }[] = [];
  for (const cam of cameras) {
    const d = haversineMeters(lat, lon, cam.lat, cam.lon);
    if (d <= opts.maxDistanceM) withDist.push({ cam, d });
  }
  withDist.sort((a, b) => a.d - b.d);

  return withDist.slice(0, opts.maxCount).map(({ cam }) => ({
    identifier: cam.id,
    latitude: cam.lat,
    longitude: cam.lon,
    radius: Math.max(opts.radiusM, 150),
    notifyOnEntry: true,
    notifyOnExit: false,
    extras: { type: cam.type, direction: cam.direction },
  }));
}
