/** Home Lagoon screen: full-bleed rising water + one-tap haptic Pour Dock + daily check-in pill. */
import React from "react";
import { Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { CalendarCheck, Coffee, Droplet, Zap } from "lucide-react-native";
import { LagoonView } from "../../src/components/LagoonView";
import { evaluateSafety } from "../../src/lib/hydration";
import { useOtti } from "../../src/lib/store";

export default function HomeScreen() {
  const { dash, busy, pour, checkIn } = useOtti();
  const h = dash.hydration;
  const safety = h.safetyStatus ?? evaluateSafety(h.rawVolumeMl, h.lastHourMl ?? 0, h.goalMl);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>OttiSip</Text>
        <Pressable
          onPress={checkIn}
          disabled={busy || dash.progression.checkedInToday}
          style={[styles.checkInBtn, dash.progression.checkedInToday && styles.checkedIn]}
        >
          <CalendarCheck size={14} color="#8A5D0B" />
          <Text style={styles.checkInText}>
            {dash.progression.checkedInToday ? `Ngày ${dash.progression.checkinDayInCycle} ✓` : "Điểm danh"}
          </Text>
        </Pressable>
      </View>

      <LagoonView
        species={dash.companion.species}
        percent={h.percent}
        effectiveMl={h.effectiveHydrationMl}
        goalMl={h.goalMl}
        safetyStatus={safety}
      />

      <View style={styles.dock}>
        <Pressable disabled={busy} onPress={() => pour("water", 250)} style={[styles.btn, styles.btnPrimary]}>
          <Droplet size={16} color="#FFFFFF" />
          <Text style={styles.btnPrimaryText}>+250 ml</Text>
        </Pressable>
        <Pressable disabled={busy} onPress={() => pour("ca_phe_sua_da", 200)} style={styles.btn}>
          <Coffee size={15} color="#9A4A20" />
          <Text style={styles.btnText}>+200</Text>
        </Pressable>
        <Pressable disabled={busy} onPress={() => pour("electrolyte", 350)} style={styles.btn}>
          <Zap size={15} color="#2E7D5B" />
          <Text style={styles.btnText}>+350</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#E6F7FA" },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingTop: 6, paddingBottom: 4 },
  brand: { fontSize: 18, fontWeight: "800", color: "#10343B" },
  checkInBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.9)", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  checkedIn: { opacity: 0.72 },
  checkInText: { fontSize: 12, fontWeight: "700", color: "#8A5D0B" },
  dock: { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#E8CFA4" },
  btn: { flex: 1, minHeight: 50, borderRadius: 999, backgroundColor: "#FFFDF9", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  btnPrimary: { flex: 1.5, backgroundColor: "#0E8A9D" },
  btnPrimaryText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  btnText: { color: "#10343B", fontSize: 14, fontWeight: "700" },
});
