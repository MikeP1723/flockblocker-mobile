import React, { useMemo, useRef, useEffect, useState } from "react";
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

interface FocusedCamera {
  id: string;
  lat: number;
  lon: number;
  recenter: boolean; // banner tap flies + zooms; map-dot tap only highlights
}

interface Props {
  cameras: Camera[];
  fix: { lat: number; lon: number } | null;
  focused: FocusedCamera | null;
  onFocusCamera?: (cam: { id: string; lat: number; lon: number }) => void;
}

interface CamTarget {
  center: [number, number];
  zoom: number;
  key: number; // bump to remount the Camera and re-apply the target
}

// Renders all loaded cameras as a single GeoJSON source + GPU CircleLayer —
// handles thousands of points far better than individual markers.
export function CameraMap({ cameras, fix, focused, onFocusCamera }: Props) {
  // All camera moves go through one keyed remount: imperative setCamera/flyTo
  // only fired once under the new architecture, so we remount the Camera to
  // re-apply its initial center/zoom. Between moves, location updates don't
  // touch the camera, so you can pan freely.
  const [cam, setCam] = useState<CamTarget>({
    center: [-84.39, 33.75],
    zoom: 10,
    key: 0,
  });
  const didInitialCenter = useRef(false);

  // Center on the user the first time a fix arrives.
  useEffect(() => {
    if (fix && !didInitialCenter.current) {
      didInitialCenter.current = true;
      setCam((c) => ({ center: [fix.lon, fix.lat], zoom: 15, key: c.key + 1 }));
    }
  }, [fix]);

  // A banner tap (recenter: true) flies + zooms to the camera; a map-dot tap
  // (recenter: false) only highlights it (handled by the layer filter below).
  useEffect(() => {
    if (focused?.recenter) {
      setCam((c) => ({
        center: [focused.lon, focused.lat],
        zoom: 17,
        key: c.key + 1,
      }));
    }
  }, [focused]);

  const recenterOnMe = () => {
    if (!fix) return;
    setCam((c) => ({ center: [fix.lon, fix.lat], zoom: 15, key: c.key + 1 }));
  };

  // Tapping a camera dot focuses it (highlight only, no camera move).
  const handleDotPress = (e: {
    features?: Array<{
      properties?: Record<string, unknown>;
      geometry?: { coordinates?: number[] };
    }>;
  }) => {
    const f = e.features?.[0];
    const id = f?.properties?.id;
    const coords = f?.geometry?.coordinates;
    if (typeof id === "string" && coords && coords.length >= 2) {
      onFocusCamera?.({ id, lat: coords[1], lon: coords[0] });
    }
  };

  const featureCollection = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: cameras.map((c) => ({
        type: "Feature" as const,
        id: c.id,
        geometry: { type: "Point" as const, coordinates: [c.lon, c.lat] },
        properties: { type: c.type, id: c.id },
      })),
    }),
    [cameras]
  );

  return (
    <View style={styles.container}>
      <MapView style={styles.map} mapStyle={MAP_STYLE_URL} logoEnabled={false}>
        <MapCamera
          key={`cam-${cam.key}`}
          defaultSettings={{ centerCoordinate: cam.center, zoomLevel: cam.zoom }}
        />
        <UserLocation visible renderMode="native" />

        <ShapeSource
          id="cameras"
          shape={featureCollection}
          onPress={handleDotPress}
          hitbox={{ width: 22, height: 22 }}
        >
          {/* Highlight halo behind the dot for the focused camera. */}
          <CircleLayer
            id="camera-focus"
            filter={["==", ["get", "id"], focused?.id ?? ""]}
            style={{
              circleRadius: 16,
              circleColor: "rgba(34,211,238,0.35)", // cyan halo
              circleStrokeColor: "#22d3ee",
              circleStrokeWidth: 3,
            }}
          />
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
          onPress={recenterOnMe}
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
