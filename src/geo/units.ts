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
