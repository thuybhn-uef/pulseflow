import ActivityKit
import Foundation

/// Shared ActivityKit attributes & App Group snapshot store for OttiSip iOS Live Activities + Home Widget.
/// App Group: `group.com.ottisip.shared`
public struct OttiSipActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    public var percent: Int
    public var effectiveMl: Int
    public var goalMl: Int
    public var species: String
    public var petName: String
    public var mateName: String?
    public var caffeineMg: Int
    public var nextSipMin: Int
    public var safetyStatus: String
    public var streakDays: Int
    public var updatedAtIso: String

    public var isCaution: Bool { safetyStatus != "ok" }
    public var clampedPercent: Int { min(100, max(0, percent)) }

    public static let preview = ContentState(
      percent: 68,
      effectiveMl: 1500,
      goalMl: 2200,
      species: "sea_otter",
      petName: "Otti",
      mateName: nil,
      caffeineMg: 85,
      nextSipMin: 25,
      safetyStatus: "ok",
      streakDays: 4,
      updatedAtIso: ISO8601DateFormatter().string(from: Date())
    )
  }

  public var userLabel: String
}

public enum OttiSipSharedStore {
  public static let appGroupId = "group.com.ottisip.shared"
  public static let snapshotKey = "ottisip_live_snapshot_v1"

  public static func save(_ state: OttiSipActivityAttributes.ContentState) {
    guard let defaults = UserDefaults(suiteName: appGroupId),
          let data = try? JSONEncoder().encode(state) else { return }
    defaults.set(data, forKey: snapshotKey)
  }

  public static func load() -> OttiSipActivityAttributes.ContentState {
    guard let defaults = UserDefaults(suiteName: appGroupId),
          let data = defaults.data(forKey: snapshotKey),
          let decoded = try? JSONDecoder().decode(OttiSipActivityAttributes.ContentState.self, from: data) else {
      return .preview
    }
    return decoded
  }
}
