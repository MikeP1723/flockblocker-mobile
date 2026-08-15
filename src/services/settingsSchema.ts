import { DEFAULT_ALERT_RADIUS_M } from "../config.ts";

// User-adjustable preferences. Pure + dependency-free so validation is testable.
export interface Settings {
  alertRadiusM: number;
  cooldownMinutes: number;
  paused: boolean;
}

// Radius presets shown as chips. Labels are feet (US audience); values stay in
// meters (what the engine + geo math use). ~250/500/1000/1500 ft.
export interface RadiusPreset {
  label: string;
  meters: number;
}
export const RADIUS_PRESETS: RadiusPreset[] = [
  { label: "250 ft", meters: 75 },
  { label: "500 ft", meters: 150 },
  { label: "1000 ft", meters: 300 },
  { label: "1500 ft", meters: 460 },
];
export const RADIUS_OPTIONS_M = RADIUS_PRESETS.map((p) => p.meters);

export const COOLDOWN_OPTIONS_MIN = [1, 5, 15, 30];

export const DEFAULT_SETTINGS: Settings = {
  alertRadiusM: DEFAULT_ALERT_RADIUS_M, // 150m (≈500 ft) — must be a RADIUS_OPTIONS_M value
  cooldownMinutes: 5,
  paused: false,
};

function nearestOption(
  value: unknown,
  options: number[],
  fallback: number
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  if (options.includes(value)) return value;
  return options.reduce(
    (best, o) => (Math.abs(o - value) < Math.abs(best - value) ? o : best),
    options[0]
  );
}

// Coerce arbitrary/persisted input into a valid Settings object. Unknown or
// out-of-range values snap to the nearest allowed option (or default).
export function coerceSettings(input: unknown): Settings {
  const src = (input && typeof input === "object" ? input : {}) as Record<
    string,
    unknown
  >;
  return {
    alertRadiusM: nearestOption(
      src.alertRadiusM,
      RADIUS_OPTIONS_M,
      DEFAULT_SETTINGS.alertRadiusM
    ),
    cooldownMinutes: nearestOption(
      src.cooldownMinutes,
      COOLDOWN_OPTIONS_MIN,
      DEFAULT_SETTINGS.cooldownMinutes
    ),
    paused: src.paused === true,
  };
}
