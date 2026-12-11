/** One-time explainer shown after the first logged drink, before the OS notification prompt. */
import React from "react";
import { Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { petDisplayName } from "../src/lib/hydration";
import { useOtti } from "../src/lib/store";
import { useReminders } from "../src/lib/useReminders";

export default function RemindersIntro() {
  const { enable, skipIntro } = useReminders();
  const pet = petDisplayName(useOtti().dash.companion.species);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.body}>
        <Text style={styles.emoji}>💧</Text>
        <Text style={styles.title}>Để {pet} nhắc bạn uống nước nhé?</Text>
        <Text style={styles.text}>
          Khoảng mỗi 1,5–2 giờ trong lúc bạn thức. {pet} tự im lặng khi bạn vừa uống, khi đã đạt mục tiêu, khi đang uống quá
          nhanh và vào ban đêm.
        </Text>
        <Text style={styles.text}>Không bật cũng không sao: {pet} vẫn ở Màn hình khóa và Widget, bạn có thể đổi trong Cài đặt.</Text>
      </View>
      <View style={styles.actions}>
        <Pressable
          style={[styles.btn, styles.primary]}
          onPress={async () => {
            await enable();
            close();
          }}
        >
          <Text style={styles.primaryText}>Bật nhắc nhở</Text>
        </Pressable>
        <Pressable
          style={styles.btn}
          onPress={() => {
            skipIntro();
            close();
          }}
        >
          <Text style={styles.btnText}>Để sau</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#E6F7FA", justifyContent: "space-between" },
  body: { padding: 28, paddingTop: 56, gap: 14 },
  emoji: { fontSize: 48 },
  title: { fontSize: 24, fontWeight: "800", color: "#10343B" },
  text: { fontSize: 15, lineHeight: 22, color: "#35545A" },
  actions: { padding: 20, gap: 10 },
  btn: { minHeight: 52, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: "#FFFDF9" },
  primary: { backgroundColor: "#0E8A9D" },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  btnText: { color: "#10343B", fontSize: 15, fontWeight: "700" },
});
