import ActivityKit
import Foundation
import React
import WidgetKit

/// React Native native bridge exposing `OttiSipLiveActivity.startOrUpdate(json)` & `end()` to JS.
@objc(OttiSipLiveActivity)
final class OttiSipLiveActivityBridge: NSObject {
  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc(startOrUpdate:resolver:rejecter:)
  func startOrUpdate(
    _ json: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard let data = json.data(using: .utf8),
          let state = try? JSONDecoder().decode(OttiSipActivityAttributes.ContentState.self, from: data) else {
      reject("BAD_PAYLOAD", "Invalid OttiSip Live Activity snapshot JSON", nil)
      return
    }

    OttiSipSharedStore.save(state)
    WidgetCenter.shared.reloadAllTimelines()

    guard #available(iOS 16.1, *), ActivityAuthorizationInfo().areActivitiesEnabled else {
      resolve(false)
      return
    }

    Task {
      let existing = Activity<OttiSipActivityAttributes>.activities.first
      if let activity = existing {
        await activity.update(ActivityContent(state: state, staleDate: nil))
        resolve(true)
      } else {
        do {
          let attr = OttiSipActivityAttributes(userLabel: "OttiSip")
          _ = try Activity<OttiSipActivityAttributes>.request(
            attributes: attr,
            content: ActivityContent(state: state, staleDate: nil),
            pushType: nil
          )
          resolve(true)
        } catch {
          reject("ACTIVITY_ERROR", error.localizedDescription, error)
        }
      }
    }
  }

  @objc(end:rejecter:)
  func end(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard #available(iOS 16.1, *) else {
      resolve(true)
      return
    }
    Task {
      for activity in Activity<OttiSipActivityAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      resolve(true)
    }
  }
}
