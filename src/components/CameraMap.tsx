import React, { useMemo, useRef, useEffect, useCallback } from "react";
import { View, Pressable, Text, StyleSheet } from "react-native";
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
  // MapLibre Camera handle for imperative recenter. The ref type varies across
  // library versions, so it's kept loose.
  const cameraRef = useRef<any>(null);
  const didInitialCenter = useRef(false);

  const centerOn = useCallback(
    (lat: number, lon: number, animationDuration: number) => {
      cameraRef.current?.setCamera({
        centerCoordinate: [lon, lat],
        zoomLevel: 15,
        animationDuration,
      });
    },
    []
  );

  // Center on the user the first time a fix arrives (map lets you pan freely
  // afterward; the recenter button brings you back).
  useEffect(() => {
    if (fix && !didInitialCenter.current) {
      didInitialCenter.current = true;
      centerOn(fix.lat, fix.lon, 0);
    }
  }, [fix, centerOn]);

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
    <View style={styles.container}>
      <MapView style={styles.map} mapStyle={MAP_STYLE_URL} logoEnabled={false}>
        <MapCamera
          ref={cameraRef}
          defaultSettings={{
            centerCoordinate: fix ? [fix.lon, fix.lat] : [-84.39, 33.75],
            zoomLevel: fix ? 15 : 10,
          }}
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

      {fix ? (
        <Pressable
          onPress={() => centerOn(fix.lat, fix.lon, 500)}
          style={({ pressed }) => [styles.recenter, pressed && styles.recenterPressed]}
          hitSlop={8}
          accessibilityLabel="Re-center on my location"
        >
          <Text style={styles.recenterIcon}>◎</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  recenter: {
    position: "absolute",
    right: 16,
    bottom: 130, // sits above the bottom alert banner
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(17,24,39,0.92)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  recenterPressed: { backgroundColor: "rgba(55,65,81,0.95)" },
  recenterIcon: { color: "#fff", fontSize: 24, lineHeight: 28 },
});
