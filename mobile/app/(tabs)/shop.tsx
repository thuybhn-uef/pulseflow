/** Shop & Settings screen: choose among 5 aquatic companions + single iOS Live Activity toggle. */
import React from "react";
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { PET_CATALOG } from "../../src/lib/hydration";
import { useOtti } from "../../src/lib/store";

export default function ShopScreen() {
  const { dash, busy, liveActivityOn, setLiveActivityOn, chooseSpecies } = useOtti();

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Cửa hàng & Cài đặt</Text>
          <View style={styles.shellBadge}>
            <Text style={styles.shellText}>🐚 {dash.companion.shells} vỏ sò</Text>
          </View>
        </View>

        {/* Single user-facing Live Activity switch (Apple HIG best practice) */}
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.cardTitle}>Dynamic Island & Màn hình khóa</Text>
              <Text style={styles.sub}>Hiển thị Ly Otti và mực nước theo thời gian thực ngoài màn hình khóa iPhone.</Text>
            </View>
            <Switch value={liveActivityOn} onValueChange={setLiveActivityOn} trackColor={{ true: "#0E8A9D" }} />
          </View>
        </View>

        {/* 5 companions */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>5 người bạn nước</Text>
          <View style={styles.petList}>
            {PET_CATALOG.map((pet) => {
              const active = dash.companion.species === pet.species;
              const unlocked = dash.companion.unlockedSpecies.includes(pet.species);
              return (
                <Pressable
                  key={pet.species}
                  disabled={busy}
                  onPress={() => chooseSpecies(pet.species)}
                  style={[styles.petRow, active && styles.petRowActive]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.petName}>
                      {pet.name} · {pet.titleVi}
                    </Text>
                    <Text style={styles.sub}>Bạn đôi: {pet.mate}</Text>
                  </View>
                  <Text style={[styles.petStatus, active && styles.petStatusActive]}>
                    {active ? "Đang bơi" : unlocked ? "Chọn" : `${pet.cost} sò`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FBF8F1" },
  scroll: { padding: 16, gap: 14 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 24, fontWeight: "800", color: "#10343B" },
  shellBadge: { backgroundColor: "#FEF3C7", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  shellText: { fontSize: 13, fontWeight: "800", color: "#92400E" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 24, padding: 18, shadowColor: "#0B5563", shadowOpacity: 0.06, shadowRadius: 10 },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { fontSize: 16, fontWeight: "700", color: "#10343B" },
  sub: { fontSize: 12, color: "#6B7280", marginTop: 3 },
  petList: { marginTop: 12, gap: 10 },
  petRow: { flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 16, backgroundColor: "#F7F4EC" },
  petRowActive: { backgroundColor: "#E0F7FA", borderWidth: 1.5, borderColor: "#0E8A9D" },
  petName: { fontSize: 15, fontWeight: "700", color: "#10343B" },
  petStatus: { fontSize: 12, fontWeight: "700", color: "#6B7280" },
  petStatusActive: { color: "#0E8A9D" },
});
