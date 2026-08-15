import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import type { NearbyCamera } from "../geo/proximity.ts";
import { formatDistanceFt } from "../geo/units.ts";
import { highestLevel, type AlertLevel } from "../geo/alertLevel.ts";

interface Props {
  nearby: NearbyCamera[];
  onPressNearest?: (cam: NearbyCamera) => void;
}

const TIER: Record<
  AlertLevel,
  { title: string; bg: string; pressed: string; sub: string; chevron: string }
> = {
  capturing: {
    title: "📸 Camera capturing you",
    bg: "#e11d48", // rose — highest
    pressed: "#be123c",
    sub: "#fee2e2",
    chevron: "#fecdd3",
  },
  nearby: {
    title: "⚠️ Camera nearby",
    bg: "#d97706", // amber — cautious
    pressed: "#b45309",
    sub: "#fef3c7",
    chevron: "#fde68a",
  },
  passive: {
    title: "Camera nearby · facing away",
    bg: "#374151", // gray — quiet/informational
    pressed: "#4b5563",
    sub: "#d1d5db",
    chevron: "#9ca3af",
  },
};

// Foreground proximity alert, colored by the highest directional tier among
// nearby cameras. Tapping focuses the nearest camera on the map.
export function AlertBanner({ nearby, onPressNearest }: Props) {
  const level = highestLevel(nearby);

  if (level === null) {
    return (
      <View style={[styles.banner, styles.clear]}>
        <Text style={styles.clearText}>No cameras nearby</Text>
      </View>
    );
  }

  const nearest = nearby[0];
  const tier = TIER[level];

  return (
    <Pressable
      onPress={() => onPressNearest?.(nearest)}
      style={({ pressed }) => [
        styles.banner,
        { backgroundColor: pressed ? tier.pressed : tier.bg },
      ]}
    >
      <View style={styles.row}>
        <View style={styles.textCol}>
          <Text style={styles.title}>{tier.title}</Text>
          <Text style={[styles.text, { color: tier.sub }]}>
            {nearby.length} within range · nearest {formatDistanceFt(nearest.distanceM)}
            {nearest.type === "flock_alpr" ? " · Flock" : ""}
          </Text>
        </View>
        <Text style={[styles.chevron, { color: tier.chevron }]}>›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  clear: { backgroundColor: "#1f2937" },
  clearText: { color: "#9ca3af", fontSize: 15, fontWeight: "500" },
  row: { flexDirection: "row", alignItems: "center" },
  textCol: { flex: 1 },
  title: { color: "#fff", fontSize: 17, fontWeight: "700" },
  text: { fontSize: 14, marginTop: 2 },
  chevron: { fontSize: 28, fontWeight: "300", paddingLeft: 8 },
});
