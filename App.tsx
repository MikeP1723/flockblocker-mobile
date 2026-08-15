import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { useEngine } from "./src/hooks/useEngine.ts";
import { CameraMap } from "./src/components/CameraMap.tsx";
import { AlertBanner } from "./src/components/AlertBanner.tsx";
import { SettingsSheet } from "./src/components/SettingsSheet.tsx";

export default function App() {
  const { status, error, fix, region, loaded, nearby, paused } = useEngine();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Haptic buzz on entering an alert state (not on every fix while inside it,
  // and not while paused).
  const wasAlerting = useRef(false);
  useEffect(() => {
    const alerting = nearby.length > 0 && !paused;
    if (alerting && !wasAlerting.current) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
    }
    wasAlerting.current = alerting;
  }, [nearby.length, paused]);

  const subtitle =
    status === "denied"
      ? "Location permission needed"
      : status === "error"
        ? "Engine error"
        : paused
          ? "Paused — monitoring off"
          : region
            ? `${loaded.length} cameras loaded · ${region}`
            : fix
              ? "Outside covered region"
              : "Starting engine…";

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.mapWrap}>
        <CameraMap cameras={loaded} fix={fix} />
      </View>

      <SafeAreaView style={styles.overlayTop} pointerEvents="box-none">
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>FlockBlocker</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
          <Pressable
            onPress={() => setSettingsOpen(true)}
            hitSlop={12}
            style={styles.gear}
          >
            <Text style={styles.gearIcon}>⚙️</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <SafeAreaView style={styles.overlayBottom} pointerEvents="box-none">
        {status === "starting" ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color="#fff" />
          </View>
        ) : paused ? (
          <View style={[styles.pausedBanner]}>
            <Text style={styles.pausedText}>Monitoring paused</Text>
          </View>
        ) : (
          <AlertBanner nearby={nearby} />
        )}
      </SafeAreaView>

      <SettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#111827" },
  mapWrap: { ...StyleSheet.absoluteFillObject },
  overlayTop: { position: "absolute", top: 0, left: 0, right: 0 },
  overlayBottom: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 16 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    margin: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: "rgba(17,24,39,0.85)",
  },
  headerText: { flex: 1 },
  title: { color: "#fff", fontSize: 22, fontWeight: "800" },
  subtitle: { color: "#d1d5db", fontSize: 13, marginTop: 2 },
  error: { color: "#fca5a5", fontSize: 12, marginTop: 4 },
  gear: { paddingLeft: 12, paddingTop: 2 },
  gearIcon: { fontSize: 22 },
  loadingRow: { alignItems: "center", padding: 16 },
  pausedBanner: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "#374151",
  },
  pausedText: { color: "#d1d5db", fontSize: 15, fontWeight: "600" },
});
