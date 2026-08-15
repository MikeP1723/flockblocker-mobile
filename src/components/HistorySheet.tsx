import React from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
} from "react-native";
import { useTripHistory } from "../hooks/useTripHistory.ts";
import { formatDistanceFt, formatRelativeTime } from "../geo/units.ts";
import type { AlertLevel } from "../geo/alertLevel.ts";
import type { Encounter } from "../data/tripStore.ts";

interface Props {
  visible: boolean;
  onClose: () => void;
}

const LEVEL_LABEL: Record<AlertLevel, { text: string; color: string }> = {
  capturing: { text: "captured", color: "#f87171" },
  nearby: { text: "nearby", color: "#fbbf24" },
  passive: { text: "passed", color: "#9ca3af" },
};

function Row({ e }: { e: Encounter }) {
  const isFlock = e.type === "flock_alpr";
  const level = LEVEL_LABEL[e.level];
  return (
    <View style={styles.row}>
      <View style={[styles.badge, isFlock ? styles.badgeFlock : styles.badgeAlpr]}>
        <Text style={styles.badgeText}>{isFlock ? "FLOCK" : "ALPR"}</Text>
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>
          <Text style={{ color: level.color }}>{level.text}</Text>
          <Text style={styles.rowDim}> · {formatDistanceFt(e.distanceM)}</Text>
        </Text>
        <Text style={styles.rowTime}>{formatRelativeTime(e.ts)}</Text>
      </View>
    </View>
  );
}

export function HistorySheet({ visible, onClose }: Props) {
  const { stats, encounters, clear } = useTripHistory(visible);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>Trip history</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Text style={styles.done}>Done</Text>
            </Pressable>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{stats.today}</Text>
              <Text style={styles.statLabel}>today</Text>
            </View>
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: "#f87171" }]}>
                {stats.todayCaptured}
              </Text>
              <Text style={styles.statLabel}>captured today</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{stats.total}</Text>
              <Text style={styles.statLabel}>all time</Text>
            </View>
          </View>

          {encounters.length === 0 ? (
            <Text style={styles.empty}>No cameras passed yet.</Text>
          ) : (
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {encounters.map((e) => (
                <Row key={e.id} e={e} />
              ))}
            </ScrollView>
          )}

          {encounters.length > 0 ? (
            <Pressable onPress={() => void clear()} style={styles.clear} hitSlop={8}>
              <Text style={styles.clearText}>Clear history</Text>
            </Pressable>
          ) : null}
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
    paddingBottom: 36,
    maxHeight: "80%",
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
    marginBottom: 12,
  },
  title: { color: "#fff", fontSize: 20, fontWeight: "800" },
  done: { color: "#f87171", fontSize: 16, fontWeight: "600" },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 12,
    marginBottom: 8,
    borderRadius: 14,
    backgroundColor: "#111827",
  },
  stat: { alignItems: "center" },
  statNum: { color: "#fff", fontSize: 24, fontWeight: "800" },
  statLabel: { color: "#9ca3af", fontSize: 12, marginTop: 2 },
  empty: { color: "#9ca3af", fontSize: 15, textAlign: "center", paddingVertical: 32 },
  list: { flexGrow: 0 },
  listContent: { paddingVertical: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#374151",
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginRight: 12 },
  badgeFlock: { backgroundColor: "#e11d48" },
  badgeAlpr: { backgroundColor: "#f59e0b" },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  rowText: { flex: 1, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  rowDim: { color: "#d1d5db", fontWeight: "400" },
  rowTime: { color: "#9ca3af", fontSize: 13 },
  clear: { alignItems: "center", paddingVertical: 14, marginTop: 4 },
  clearText: { color: "#f87171", fontSize: 15, fontWeight: "600" },
});
