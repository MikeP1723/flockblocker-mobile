import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import type { NearbyCamera } from "../geo/proximity.ts";
import { formatDistanceFt } from "../geo/units.ts";

interface Props {
  nearby: NearbyCamera[];
  onPressNearest?: (cam: NearbyCamera) => void;
}

// Foreground proximity alert. A red banner when the user is inside the alert
// radius of one or more cameras; a calm status line otherwise. Tapping the
// alert focuses the nearest camera on the map.
export function AlertBanner({ nearby, onPressNearest }: Props) {
  if (nearby.length === 0) {
    return (
      <View style={[styles.banner, styles.clear]}>
        <Text style={styles.clearText}>No cameras nearby</Text>
      </View>
    );
  }

  const nearest = nearby[0];
  const watching = nearby.some((c) => c.facingUser === true);

  return (
    <Pressable
      onPress={() => onPressNearest?.(nearest)}
      style={({ pressed }) => [styles.banner, styles.alert, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        <View style={styles.textCol}>
          <Text style={styles.alertTitle}>
            {watching ? "📸 Camera facing you" : "⚠️ Camera nearby"}
          </Text>
          <Text style={styles.alertText}>
            {nearby.length} within range · nearest {formatDistanceFt(nearest.distanceM)}
            {nearest.type === "flock_alpr" ? " · Flock" : ""}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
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
  alert: { backgroundColor: "#e11d48" },
  pressed: { backgroundColor: "#be123c" },
  row: { flexDirection: "row", alignItems: "center" },
  textCol: { flex: 1 },
  alertTitle: { color: "#fff", fontSize: 17, fontWeight: "700" },
  alertText: { color: "#fee2e2", fontSize: 14, marginTop: 2 },
  chevron: { color: "#fecdd3", fontSize: 28, fontWeight: "300", paddingLeft: 8 },
});
