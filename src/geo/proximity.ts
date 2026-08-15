import type { Camera } from "../data/types.ts";
import { haversineMeters, bearingDeg, angleDelta } from "./distance.ts";

export interface NearbyCamera extends Camera {
  distanceM: number;
  bearingDeg: number; // from user toward camera
  // Rough heuristic for v2: is the user plausibly within the camera's view?
  // A camera's `direction` is the way it faces; if the bearing from the camera
  // back to the user is within ~60° of that facing, treat it as "watching".
  facingUser: boolean | null;
}

const FIELD_OF_VIEW_HALF_ANGLE = 60; // degrees each side of facing

export function findNearby(
  lat: number,
  lon: number,
  cameras: Camera[],
  radiusM: number
): NearbyCamera[] {
  const out: NearbyCamera[] = [];

  for (const cam of cameras) {
    const distanceM = haversineMeters(lat, lon, cam.lat, cam.lon);
    if (distanceM > radiusM) continue;

    let facingUser: boolean | null = null;
    if (cam.direction !== null) {
      const camToUser = bearingDeg(cam.lat, cam.lon, lat, lon);
      facingUser = angleDelta(cam.direction, camToUser) <= FIELD_OF_VIEW_HALF_ANGLE;
    }

    out.push({
      ...cam,
      distanceM,
      bearingDeg: bearingDeg(lat, lon, cam.lat, cam.lon),
      facingUser,
    });
  }

  return out.sort((a, b) => a.distanceM - b.distanceM);
}
