// Mirrors the record shape emitted by the data-pipeline (keep in sync).
export interface Camera {
  id: string;
  lat: number;
  lon: number;
  type: "flock_alpr" | "alpr";
  direction: number | null; // facing bearing °, null if unknown
  manufacturer: string | null;
  operator: string | null;
  source: "osm";
  lastEditAt: string | null;
}

// A tile file as served from the CDN: { geohash, cameras: [...] }
export interface TileFile {
  geohash: string;
  cameras: Camera[];
}
