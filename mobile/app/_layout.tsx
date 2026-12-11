import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppIconSync } from "../src/lib/appIcon";
import { OttiProvider } from "../src/lib/store";
import { RemindersProvider } from "../src/lib/useReminders";

export default function RootLayout() {
  return (
    <OttiProvider>
      <RemindersProvider>
        <AppIconSync />
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="reminders-intro" options={{ presentation: "modal" }} />
        </Stack>
      </RemindersProvider>
    </OttiProvider>
  );
}
