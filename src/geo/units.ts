// Display units. Internally everything is meters (correct for all geo math);
// we only convert for display. US audience → feet at alert ranges.
export const FEET_PER_METER = 3.28084;

export const metersToFeet = (m: number): number => m * FEET_PER_METER;

// Human-readable distance for alerts. Alert ranges are always < ~0.3 mi, so
// feet reads best; round to a tidy increment to avoid noisy figures like 499 ft.
export function formatDistanceFt(meters: number): string {
  const ft = metersToFeet(meters);
  const rounded = ft < 100 ? Math.round(ft / 5) * 5 : Math.round(ft / 10) * 10;
  if (rounded === 0) return "<5 ft";
  return `${rounded} ft`;
}

const COMPASS_16 = [
  "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
  "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
];

// Bearing in degrees → 16-point compass label.
export function bearingToCompass(deg: number): string {
  return COMPASS_16[Math.round(deg / 22.5) % 16];
}

// Short relative time, e.g. "just now", "5m ago", "3h ago", "2d ago".
export function formatRelativeTime(ts: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
