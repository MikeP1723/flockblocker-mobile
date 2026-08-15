import type { NearbyCamera } from "./proximity.ts";

// Directional alert tiers. A camera's `facingUser` (whether you're within its
// field of view) determines how urgent the alert is:
//   capturing — you're in its view → loud (haptic + notification)
//   nearby    — direction unknown → cautious (haptic + notification)
//   passive   — facing away from you → quiet (map/banner only, no interruption)
export type AlertLevel = "capturing" | "nearby" | "passive";

const RANK: Record<AlertLevel, number> = { capturing: 3, nearby: 2, passive: 1 };

export function cameraAlertLevel(cam: NearbyCamera): AlertLevel {
  if (cam.facingUser === true) return "capturing";
  if (cam.facingUser === null) return "nearby"; // no direction data — can't rule out
  return "passive"; // facing away
}

// Only capturing/nearby warrant interrupting the user (haptic + notification).
export function isActiveAlert(level: AlertLevel): boolean {
  return level !== "passive";
}

// Highest-severity level among a set of cameras (null if empty).
export function highestLevel(cams: NearbyCamera[]): AlertLevel | null {
  let best: AlertLevel | null = null;
  for (const cam of cams) {
    const level = cameraAlertLevel(cam);
    if (best === null || RANK[level] > RANK[best]) best = level;
  }
  return best;
}
