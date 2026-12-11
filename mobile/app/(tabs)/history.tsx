/** History screen: 7-day hydration bars, today's drink feed with Undo, and active caffeine summary. */
import React from "react";
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import { useOtti } from "../../src/lib/store";

export default function HistoryScreen() {
  const { dash, busy, undo } = useOtti();

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Lịch sử uống nước</Text>

        {/* 7-day bar card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Nhịp 7 ngày</Text>
            <Text style={styles.streakBadge}>Chuỗi {dash.progression.streakDays} ngày</Text>
          </View>
          <View style={styles.barsRow}>
            {dash.weeklyHistory.map((d) => {
              const h = Math.min(100, Math.max(8, d.percent));
              return (
                <View key={d.dayLabel} style={styles.barCol}>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { height: `${h}%` }, d.isToday && styles.barToday]} />
                  </View>
                  <Text style={[styles.barLabel, d.isToday && styles.barLabelToday]}>{d.dayLabel}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Caffeine card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Caffeine ước tính</Text>
          <View style={styles.caffRow}>
            <View>
              <Text style={styles.caffNum}>~{Math.round(dash.caffeine.activeMgNow)} mg</Text>
              <Text style={styles.caffSub}>Đang hoạt động hiện tại</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={styles.caffBed}>~{Math.round(dash.caffeine.bedtimeMg)} mg</Text>
              <Text style={styles.caffSub}>Ước tính lúc đi ngủ</Text>
            </View>
          </View>
        </View>

        {/* Today's drinks with Undo */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Hôm nay ({dash.intakes.length} lần)</Text>
          {dash.intakes.length === 0 ? (
            <Text style={styles.empty}>Chưa ghi ly nào hôm nay. Quay lại tab đầu tiên để rót nhé.</Text>
          ) : (
            dash.intakes.map((item) => (
              <View key={item.id} style={styles.drinkRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.drinkName}>{item.label}</Text>
                  <Text style={styles.drinkMeta}>
                    +{item.volumeMl} ml (bù ~{item.effectiveHydrationMl} ml)
                    {item.caffeineMg > 0 ? ` · ${item.caffeineMg} mg caffeine` : ""}
                  </Text>
                </View>
                <Pressable disabled={busy} onPress={() => undo(item.id)} style={styles.undoBtn}>
                  <RotateCcw size={13} color="#4B5563" />
                  <Text style={styles.undoText}>Hoàn tác</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FBF8F1" },
  scroll: { padding: 16, gap: 14 },
  title: { fontSize: 24, fontWeight: "800", color: "#10343B" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 18, shadowColor: "#0B5563", shadowOpacity: 0.06, shadowRadius: 10 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#10343B" },
  streakBadge: { fontSize: 12, fontWeight: "700", color: "#C2591A", backgroundColor: "#FEF3E2", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  barsRow: { flexDirection: "row", justifyContent: "space-between", height: 112, alignItems: "flex-end", gap: 8 },
  barCol: { flex: 1, alignItems: "center", gap: 6 },
  barTrack: { width: "100%", height: 92, borderRadius: 12, backgroundColor: "#F1EDE4", justifyContent: "flex-end", overflow: "hidden" },
  barFill: { width: "100%", backgroundColor: "#22C1C3", borderRadius: 12 },
  barToday: { backgroundColor: "#0E8A9D" },
  barLabel: { fontSize: 11, fontWeight: "600", color: "#6B7280" },
  barLabelToday: { color: "#0E8A9D", fontWeight: "800" },
  caffRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
  caffNum: { fontSize: 28, fontWeight: "800", color: "#10343B" },
  caffBed: { fontSize: 22, fontWeight: "700", color: "#2E7D5B" },
  caffSub: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  empty: { fontSize: 13, color: "#6B7280", marginTop: 10 },
  drinkRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#F1EDE4" },
  drinkName: { fontSize: 14, fontWeight: "700", color: "#10343B" },
  drinkMeta: { fontSize: 12, color: "#6B7280", marginTop: 2 },
  undoBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#F5F2EB", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  undoText: { fontSize: 11, fontWeight: "700", color: "#4B5563" },
});
