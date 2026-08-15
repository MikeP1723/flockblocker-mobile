import React, { useMemo } from "react";
import { StyleSheet } from "react-native";
import {
  MapView,
  Camera as MapCamera,
  ShapeSource,
  CircleLayer,
  UserLocation,
} from "@maplibre/maplibre-react-native";
import type { Camera } from "../data/types.ts";
import { MAP_STYLE_URL } from "../config.ts";

interface Props {
  cameras: Camera[];
  fix: { lat: number; lon: number } | null;
}

// Renders all loaded cameras as a single GeoJSON source + GPU CircleLayer —
// handles thousands of points far better than individual markers.
export function CameraMap({ cameras, fix }: Props) {
  const featureCollection = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: cameras.map((c) => ({
        type: "Feature" as const,
        id: c.id,
        geometry: { type: "Point" as const, coordinates: [c.lon, c.lat] },
        properties: { type: c.type },
      })),
    }),
    [cameras]
  );

  return (
    <MapView style={styles.map} mapStyle={MAP_STYLE_URL} logoEnabled={false}>
      <MapCamera
        followUserLocation={!!fix}
        followZoomLevel={15}
        defaultSettings={
          fix
            ? { centerCoordinate: [fix.lon, fix.lat], zoomLevel: 15 }
            : undefined
        }
      />
      <UserLocation visible renderMode="native" />

      <ShapeSource id="cameras" shape={featureCollection}>
        <CircleLayer
          id="camera-dots"
          style={{
            circleRadius: 6,
            circleColor: [
              "match",
              ["get", "type"],
              "flock_alpr",
              "#e11d48", // rose — Flock
              "#f59e0b", // amber — other ALPR
            ] as unknown as string,
            circleStrokeWidth: 1.5,
            circleStrokeColor: "#ffffff",
            circleOpacity: 0.9,
          }}
        />
      </ShapeSource>
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
});
