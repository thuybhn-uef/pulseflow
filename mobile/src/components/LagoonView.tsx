/**
 * Native React Native SVG Lagoon with fill-from-empty rising water (5% → 88%),
 * glass fill ticks (25/50/75/100%), and dry-beach vs swimming Otti animation.
 */
import React, { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { isDryBeachMode, waterFillFraction } from "../lib/hydration";
import type { CompanionSpecies, SafetyStatus } from "../lib/types";

const PET_IMAGES: Record<CompanionSpecies, ReturnType<typeof require>> = {
  sea_otter: require("../../assets/pets/sea_otter-swim.webp"),
  axolotl: require("../../assets/pets/axolotl-swim.webp"),
  seal: require("../../assets/pets/seal-swim.webp"),
  penguin: require("../../assets/pets/penguin-swim.webp"),
  capybara: require("../../assets/pets/capybara-swim.webp"),
};

export function LagoonView({
  species,
  percent,
  effectiveMl,
  goalMl,
  safetyStatus,
}: {
  species: CompanionSpecies;
  percent: number;
  effectiveMl: number;
  goalMl: number;
  safetyStatus: SafetyStatus;
}) {
  const pct = Math.max(0, Math.round(percent));
  const dry = isDryBeachMode(pct);
  const fill = waterFillFraction(pct);
  const caution = safetyStatus !== "ok";

  const floatAnim = useRef(new Animated.Value(0)).current;
  const glideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const bob = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: 1, duration: 1600, useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 0, duration: 1600, useNativeDriver: true }),
      ]),
    );
    const glide = Animated.loop(
      Animated.sequence([
        Animated.timing(glideAnim, { toValue: 1, duration: dry ? 2800 : 3400, useNativeDriver: true }),
        Animated.timing(glideAnim, { toValue: -1, duration: dry ? 2800 : 3400, useNativeDriver: true }),
        Animated.timing(glideAnim, { toValue: 0, duration: dry ? 1800 : 2200, useNativeDriver: true }),
      ]),
    );
    bob.start();
    glide.start();
    return () => {
      bob.stop();
      glide.stop();
    };
  }, [dry, floatAnim, glideAnim]);

  const translateY = floatAnim.interpolate({ inputRange: [0, 1], outputRange: dry ? [0, -5] : [-8, 8] });
  const translateX = glideAnim.interpolate({ inputRange: [-1, 1], outputRange: [-46, 46] });

  return (
    <View style={styles.container}>
      {/* Top hydration readout */}
      <View style={styles.header}>
        <Text style={styles.pctText}>{pct}%</Text>
        <Text style={styles.mlText}>
          {Math.round(effectiveMl).toLocaleString()} / {Math.round(goalMl).toLocaleString()} ml
        </Text>
        {caution && (
          <View style={styles.cautionPill}>
            <Text style={styles.cautionText}>Uống chậm lại chút để cơ thể kịp hấp thu</Text>
          </View>
        )}
      </View>

      {/* Glass gauge ticks */}
      {[25, 50, 75, 100].map((mark) => {
        const bottomPct = waterFillFraction(mark) * 100;
        const reached = pct >= mark;
        return (
          <View key={mark} style={[styles.tickRow, { bottom: `${bottomPct}%`, opacity: reached ? 0.85 : 0.35 }]}>
            <Text style={styles.tickLabel}>{mark}%</Text>
            <View style={[styles.tickLine, reached && styles.tickLineActive]} />
          </View>
        );
      })}

      {/* Rising water layer */}
      <View style={[styles.waterWrap, { height: `${fill * 100}%` }]}>
        <Svg width="100%" height={26} viewBox="0 0 360 26" preserveAspectRatio="none" style={styles.waveSvg}>
          <Defs>
            <LinearGradient id="waveGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={caution ? "#F59E0B" : "#44D1DC"} stopOpacity="0.88" />
              <Stop offset="1" stopColor={caution ? "#D97706" : "#0E8A9D"} stopOpacity="0.96" />
            </LinearGradient>
          </Defs>
          <Path d="M0 14 Q90 0 180 12 T360 10 L360 26 L0 26 Z" fill="url(#waveGrad)" />
        </Svg>
        <View style={[styles.waterBody, caution && { backgroundColor: "#D97706" }]} />
      </View>

      {/* Golden sandy seabed */}
      <View style={styles.seabed} />

      {/* Companion swimming or standing on dry beach */}
      <Animated.View
        style={[
          styles.petWrap,
          { bottom: dry ? 28 : `${Math.max(12, fill * 52)}%`, transform: [{ translateX }, { translateY }] },
        ]}
      >
        <View style={styles.speechBubble}>
          <Text style={styles.speechText}>
            {caution ? "Nghỉ nhịp chút nha" : dry ? "Rót 1 ly để đầy hồ bơi nha" : pct >= 100 ? "Đủ nước hôm nay rồi" : "Bơi đã quá"}
          </Text>
        </View>
        <Image source={PET_IMAGES[species]} style={styles.petImg} resizeMode="contain" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#E6F7FA", overflow: "hidden", position: "relative" },
  header: { alignItems: "center", paddingTop: 18, zIndex: 10 },
  pctText: { fontSize: 54, fontWeight: "800", color: "#10343B", fontVariant: ["tabular-nums"] },
  mlText: { fontSize: 14, fontWeight: "600", color: "#10343B", opacity: 0.72, marginTop: 2 },
  cautionPill: { marginTop: 10, backgroundColor: "#FEF3C7", paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  cautionText: { fontSize: 12, fontWeight: "700", color: "#92400E" },
  tickRow: { position: "absolute", right: 12, flexDirection: "row", alignItems: "center", gap: 6, zIndex: 4 },
  tickLabel: { fontSize: 10, fontWeight: "700", color: "#0B5563" },
  tickLine: { width: 10, height: 1.5, backgroundColor: "#0B5563", borderRadius: 2 },
  tickLineActive: { width: 16, backgroundColor: "#0E8A9D" },
  waterWrap: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2 },
  waveSvg: { marginBottom: -1 },
  waterBody: { flex: 1, backgroundColor: "#149EB3", opacity: 0.88 },
  seabed: { position: "absolute", left: 0, right: 0, bottom: 0, height: 26, backgroundColor: "#E8CFA4", zIndex: 3 },
  petWrap: { position: "absolute", alignSelf: "center", alignItems: "center", zIndex: 5 },
  speechBubble: { backgroundColor: "rgba(255,255,255,0.94)", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, marginBottom: 6, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 6 },
  speechText: { fontSize: 12, fontWeight: "700", color: "#10343B" },
  petImg: { width: 136, height: 96 },
});
