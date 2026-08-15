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
import { cameraAlertLevel, isActiveAlert } from "./src/geo/alertLevel.ts";
import { CameraMap } from "./src/components/CameraMap.tsx";
import { AlertBanner } from "./src/components/AlertBanner.tsx";
import { CameraDetails } from "./src/components/CameraDetails.tsx";
import { SettingsSheet } from "./src/components/SettingsSheet.tsx";
import { HistorySheet } from "./src/components/HistorySheet.tsx";

export default function App() {
  const { status, error, fix, region, loaded, nearby, paused } = useEngine();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [focused, setFocused] = useState<
    { id: string; lat: number; lon: number; recenter: boolean } | null
  >(null);

  // Full record for the focused camera (for the details card), looked up from
  // the loaded working set.
  const focusedCamera = focused
    ? (loaded.find((c) => c.id === focused.id) ?? null)
    : null;

  // Haptic buzz on entering an *active* alert (a camera facing you or of
  // unknown direction) — facing-away cameras stay silent. Not while paused.
  const hasActiveAlert =
    !paused && nearby.some((c) => isActiveAlert(cameraAlertLevel(c)));
  const wasAlerting = useRef(false);
  useEffect(() => {
    if (hasActiveAlert && !wasAlerting.current) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
    }
    wasAlerting.current = hasActiveAlert;
  }, [hasActiveAlert]);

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
        <CameraMap
          cameras={loaded}
          fix={fix}
          focused={focused}
          onFocusCamera={(cam) => setFocused({ ...cam, recenter: false })}
        />
      </View>

      {/* Absolute layer holds a normal SafeAreaView so insets actually apply. */}
      <View style={styles.overlayTop} pointerEvents="box-none">
        <SafeAreaView pointerEvents="box-none">
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>FlockBlocker</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {subtitle}
              </Text>
              {error ? (
                <Text style={styles.error} numberOfLines={2}>
                  {error}
                </Text>
              ) : null}
            </View>
            <View style={styles.headerButtons}>
              <Pressable
                onPress={() => setHistoryOpen(true)}
                hitSlop={12}
                style={({ pressed }) => [styles.gear, pressed && styles.gearPressed]}
              >
                <Text style={styles.gearIcon}>🕘</Text>
              </Pressable>
              <Pressable
                onPress={() => setSettingsOpen(true)}
                hitSlop={12}
                style={({ pressed }) => [styles.gear, pressed && styles.gearPressed]}
              >
                <Text style={styles.gearIcon}>⚙️</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>

      <View style={styles.overlayBottom} pointerEvents="box-none">
        <SafeAreaView pointerEvents="box-none">
          <View style={styles.bottomInner}>
            {status === "starting" ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : paused ? (
              <View style={styles.pausedBanner}>
                <Text style={styles.pausedText}>Monitoring paused</Text>
              </View>
            ) : (
              <>
                {focusedCamera ? (
                  <CameraDetails
                    camera={focusedCamera}
                    fix={fix}
                    onClose={() => setFocused(null)}
                  />
                ) : null}
                <AlertBanner
                  nearby={nearby}
                  onPressNearest={(cam) =>
                    setFocused({
                      id: cam.id,
                      lat: cam.lat,
                      lon: cam.lon,
                      recenter: true,
                    })
                  }
                />
              </>
            )}
          </View>
        </SafeAreaView>
      </View>

      <SettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <HistorySheet
        visible={historyOpen}
        onClose={() => setHistoryOpen(false)}
      />
    </View>
  );
}

const CARD_BG = "rgba(17,24,39,0.92)";

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#111827" },
  mapWrap: { ...StyleSheet.absoluteFillObject },

  overlayTop: { position: "absolute", top: 0, left: 0, right: 0 },
  overlayBottom: { position: "absolute", bottom: 0, left: 0, right: 0 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: CARD_BG,
    // subtle elevation so the card reads above the map
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  headerText: { flex: 1, paddingRight: 12 },
  title: { color: "#fff", fontSize: 22, fontWeight: "800" },
  subtitle: { color: "#d1d5db", fontSize: 13, marginTop: 2 },
  error: { color: "#fca5a5", fontSize: 12, marginTop: 4 },

  headerButtons: { flexDirection: "row", gap: 8 },
  gear: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  gearPressed: { backgroundColor: "rgba(255,255,255,0.18)" },
  gearIcon: { fontSize: 20 },

  bottomInner: { paddingHorizontal: 16, paddingBottom: 8 },
  loadingRow: {
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    backgroundColor: CARD_BG,
  },
  pausedBanner: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: "#374151",
  },
  pausedText: { color: "#d1d5db", fontSize: 15, fontWeight: "600" },
});
