import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import type { Camera } from "../data/types.ts";
import { haversineMeters, bearingDeg, angleDelta } from "../geo/distance.ts";
import { formatDistanceFt, bearingToCompass } from "../geo/units.ts";

interface Props {
  camera: Camera;
  fix: { lat: number; lon: number } | null;
  onClose: () => void;
}

const FIELD_OF_VIEW_HALF_ANGLE = 60;

// Details for a tapped/focused camera: type, distance, facing direction,
// whether you're in its view, and how recently it was mapped.
export function CameraDetails({ camera, fix, onClose }: Props) {
  const isFlock = camera.type === "flock_alpr";

  const distanceStr = fix
    ? formatDistanceFt(
        haversineMeters(fix.lat, fix.lon, camera.lat, camera.lon)
      ) + " away"
    : null;

  const facingStr =
    camera.direction != null
      ? `faces ${bearingToCompass(camera.direction)} (${Math.round(camera.direction)}°)`
      : null;

  let watching: boolean | null = null;
  if (camera.direction != null && fix) {
    const camToUser = bearingDeg(camera.lat, camera.lon, fix.lat, fix.lon);
    watching = angleDelta(camera.direction, camToUser) <= FIELD_OF_VIEW_HALF_ANGLE;
  }

  const mapped = camera.lastEditAt ? new Date(camera.lastEditAt) : null;
  const mappedStr =
    mapped && !Number.isNaN(mapped.getTime())
      ? mapped.toLocaleDateString(undefined, { year: "numeric", month: "short" })
      : null;

  const primary = [distanceStr, facingStr].filter(Boolean).join(" · ");
  const meta = [camera.manufacturer, camera.operator, mappedStr && `mapped ${mappedStr}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.badge, isFlock ? styles.badgeFlock : styles.badgeAlpr]}>
          <Text style={styles.badgeText}>{isFlock ? "FLOCK" : "ALPR"}</Text>
        </View>
        <Text style={styles.title}>
          {isFlock ? "Flock ALPR camera" : "ALPR camera"}
        </Text>
        <Pressable onPress={onClose} hitSlop={12} style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>

      {primary ? <Text style={styles.line}>{primary}</Text> : null}

      {watching !== null ? (
        <Text style={[styles.line, watching ? styles.watching : styles.away]}>
          {watching ? "📸 You're likely in its view" : "↩ Facing away from you"}
        </Text>
      ) : null}

      {meta ? <Text style={styles.meta}>{meta}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "rgba(17,24,39,0.95)",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  header: { flexDirection: "row", alignItems: "center" },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
  },
  badgeFlock: { backgroundColor: "#e11d48" },
  badgeAlpr: { backgroundColor: "#f59e0b" },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  title: { color: "#fff", fontSize: 16, fontWeight: "700", flex: 1 },
  close: { paddingHorizontal: 6 },
  closeText: { color: "#9ca3af", fontSize: 24, lineHeight: 26, fontWeight: "300" },
  line: { color: "#e5e7eb", fontSize: 14, marginTop: 6 },
  watching: { color: "#fca5a5", fontWeight: "600" },
  away: { color: "#9ca3af" },
  meta: { color: "#9ca3af", fontSize: 12, marginTop: 6 },
});
