/**
 * Expo Config Plugin: enables iOS Live Activities, App Groups, and copies the SwiftUI WidgetKit/ActivityKit
 * sources into the generated `ios/OttiSipWidgets` directory during `npx expo prebuild` / `eas build`.
 */
const fs = require("fs");
const path = require("path");

module.exports = function withOttiSipWidgets(config, props = {}) {
  const appGroupId = props.appGroupId || "group.com.ottisip.shared";

  config.ios = config.ios || {};
  config.ios.infoPlist = {
    ...(config.ios.infoPlist || {}),
    NSSupportsLiveActivities: true,
    NSSupportsLiveActivitiesFrequentUpdates: true,
  };
  config.ios.entitlements = {
    ...(config.ios.entitlements || {}),
    "com.apple.security.application-groups": Array.from(
      new Set([...(config.ios.entitlements?.["com.apple.security.application-groups"] || []), appGroupId]),
    ),
  };

  // Preserve extension metadata for Xcode target provisioning on EAS / macOS prebuild.
  config.extra = {
    ...(config.extra || {}),
    ottiSipWidgetExtension: {
      appGroupId,
      bundleIdentifier: props.bundleIdentifier || "com.ottisip.app.OttiSipWidgets",
      sourceDir: "ios-extension/OttiSipLiveActivity",
      files: fs.existsSync(path.join(__dirname, "..", "ios-extension", "OttiSipLiveActivity"))
        ? fs.readdirSync(path.join(__dirname, "..", "ios-extension", "OttiSipLiveActivity"))
        : [],
    },
  };

  return config;
};
