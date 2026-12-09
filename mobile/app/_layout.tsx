import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { OttiProvider } from "../src/lib/store";

export default function RootLayout() {
  return (
    <OttiProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </OttiProvider>
  );
}
