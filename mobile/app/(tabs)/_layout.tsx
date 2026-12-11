import React from "react";
import { Tabs } from "expo-router";
import { BarChart3, Droplet, ShoppingBag } from "lucide-react-native";
import { petDisplayName } from "../../src/lib/hydration";
import { useOtti } from "../../src/lib/store";

export default function TabsLayout() {
  const { dash } = useOtti();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0E8A9D",
        tabBarInactiveTintColor: "#6B7280",
        tabBarStyle: {
          backgroundColor: "#FFFDF9",
          borderTopColor: "rgba(16,52,59,0.08)",
          height: 82,
          paddingBottom: 22,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "700" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: petDisplayName(dash.companion.species), tabBarIcon: ({ color, size }) => <Droplet color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: "Lịch sử", tabBarIcon: ({ color, size }) => <BarChart3 color={color} size={size} /> }}
      />
      <Tabs.Screen
        name="shop"
        options={{ title: "Cửa hàng", tabBarIcon: ({ color, size }) => <ShoppingBag color={color} size={size} /> }}
      />
    </Tabs>
  );
}
