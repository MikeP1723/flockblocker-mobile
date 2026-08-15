import React from "react";
import { Modal, View, Text, Pressable, Switch, StyleSheet } from "react-native";
import { useSettings } from "../hooks/useSettings.ts";
import {
  RADIUS_PRESETS,
  COOLDOWN_OPTIONS_MIN,
} from "../services/settingsSchema.ts";

interface Props {
  visible: boolean;
  onClose: () => void;
}

interface ChipOption {
  label: string;
  value: number;
}

function ChipRow({
  options,
  selected,
  onSelect,
}: {
  options: ChipOption[];
  selected: number;
  onSelect: (v: number) => void;
}) {
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const active = opt.value === selected;
        return (
          <Pressable
            key={opt.label}
            onPress={() => onSelect(opt.value)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SettingsSheet({ visible, onClose }: Props) {
  const { settings, update } = useSettings();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>Settings</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={styles.done}>Done</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>Alert radius</Text>
          <Text style={styles.hint}>How close a camera must be to alert you.</Text>
          <ChipRow
            options={RADIUS_PRESETS.map((p) => ({ label: p.label, value: p.meters }))}
            selected={settings.alertRadiusM}
            onSelect={(alertRadiusM) => update({ alertRadiusM })}
          />

          <Text style={styles.label}>Notification cooldown</Text>
          <Text style={styles.hint}>
            Minimum time before re-alerting for the same camera.
          </Text>
          <ChipRow
            options={COOLDOWN_OPTIONS_MIN.map((m) => ({ label: `${m} min`, value: m }))}
            selected={settings.cooldownMinutes}
            onSelect={(cooldownMinutes) => update({ cooldownMinutes })}
          />

          <View style={styles.pauseRow}>
            <View style={styles.pauseText}>
              <Text style={styles.label}>Pause monitoring</Text>
              <Text style={styles.hint}>
                Stops background alerts and geofencing.
              </Text>
            </View>
            <Switch
              value={settings.paused}
              onValueChange={(paused) => update({ paused })}
              trackColor={{ true: "#e11d48", false: "#4b5563" }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  backdropFill: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: {
    backgroundColor: "#1f2937",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36, // clears the home indicator (no safe-area-context available)
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#4b5563",
    marginTop: 8,
    marginBottom: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  title: { color: "#fff", fontSize: 20, fontWeight: "800" },
  done: { color: "#f87171", fontSize: 16, fontWeight: "600" },
  label: { color: "#fff", fontSize: 16, fontWeight: "600", marginTop: 18 },
  hint: { color: "#9ca3af", fontSize: 13, marginTop: 2, marginBottom: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: "#374151",
  },
  chipActive: { backgroundColor: "#e11d48" },
  chipText: { color: "#d1d5db", fontSize: 14, fontWeight: "600" },
  chipTextActive: { color: "#fff" },
  pauseRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  pauseText: { flex: 1, paddingRight: 12 },
});
