// Geohash encode + neighbor lookup (dependency-free).
// The app encodes the user's position to a geohash cell, then loads that tile
// plus its 8 neighbors so cameras just across a cell boundary aren't missed.

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

export function encodeGeohash(lat: number, lon: number, precision = 5): string {
  let idx = 0;
  let bit = 0;
  let evenBit = true;
  let geohash = "";
  let latMin = -90;
  let latMax = 90;
  let lonMin = -180;
  let lonMax = 180;

  while (geohash.length < precision) {
    if (evenBit) {
      const lonMid = (lonMin + lonMax) / 2;
      if (lon >= lonMid) {
        idx = idx * 2 + 1;
        lonMin = lonMid;
      } else {
        idx = idx * 2;
        lonMax = lonMid;
      }
    } else {
      const latMid = (latMin + latMax) / 2;
      if (lat >= latMid) {
        idx = idx * 2 + 1;
        latMin = latMid;
      } else {
        idx = idx * 2;
        latMax = latMid;
      }
    }
    evenBit = !evenBit;
    if (++bit === 5) {
      geohash += BASE32[idx];
      bit = 0;
      idx = 0;
    }
  }
  return geohash;
}

type Dir = "n" | "s" | "e" | "w";

const NEIGHBOR: Record<Dir, [string, string]> = {
  n: ["p0r21436x8zb9dcf5h7kjnmqesgutwvy", "bc01fg45238967deuvhjyznpkmstqrwx"],
  s: ["14365h7k9dcfesgujnmqp0r2twvyx8zb", "238967debc01fg45kmstqrwxuvhjyznp"],
  e: ["bc01fg45238967deuvhjyznpkmstqrwx", "p0r21436x8zb9dcf5h7kjnmqesgutwvy"],
  w: ["238967debc01fg45kmstqrwxuvhjyznp", "14365h7k9dcfesgujnmqp0r2twvyx8zb"],
};

const BORDER: Record<Dir, [string, string]> = {
  n: ["prxz", "bcfguvyz"],
  s: ["028b", "0145hjnp"],
  e: ["bcfguvyz", "prxz"],
  w: ["0145hjnp", "028b"],
};

function adjacent(geohash: string, dir: Dir): string {
  const gh = geohash.toLowerCase();
  const last = gh.charAt(gh.length - 1);
  let parent = gh.slice(0, -1);
  const type = gh.length % 2; // 0 = even length, 1 = odd

  if (BORDER[dir][type].indexOf(last) !== -1 && parent !== "") {
    parent = adjacent(parent, dir);
  }
  return parent + BASE32.charAt(NEIGHBOR[dir][type].indexOf(last));
}

// Center cell + 8 neighbors (N, NE, E, SE, S, SW, W, NW).
export function neighborhood(geohash: string): string[] {
  const n = adjacent(geohash, "n");
  const s = adjacent(geohash, "s");
  return [
    geohash,
    n,
    adjacent(n, "e"),
    adjacent(geohash, "e"),
    adjacent(s, "e"),
    s,
    adjacent(s, "w"),
    adjacent(geohash, "w"),
    adjacent(n, "w"),
  ];
}
