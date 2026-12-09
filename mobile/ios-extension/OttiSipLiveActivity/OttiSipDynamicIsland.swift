import ActivityKit
import SwiftUI
import WidgetKit

/// Flagship Design A ("Otti Glass") Dynamic Island + Frosted Liquid Glass Lock Screen Live Activity.
/// Follows Apple Live Activities HIG: Minimal, Compact (Leading + Trailing), Expanded, and Lock Screen banner.
struct OttiSipLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: OttiSipActivityAttributes.self) { context in
      LockScreenLiquidGlassView(state: context.state)
        .activityBackgroundTint(Color.clear)
        .activitySystemActionForegroundColor(.white)
    } dynamicIsland: { context in
      let s = context.state
      let accent: Color = s.isCaution ? Color(hex: 0xF59E0B) : Color(hex: 0x5EEAD4)

      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          HStack(spacing: 8) {
            MiniWaterGlass(percent: s.clampedPercent, accent: accent)
              .frame(width: 28, height: 36)
            VStack(alignment: .leading, spacing: 1) {
              Text("OttiSip")
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.white.opacity(0.75))
              Text(s.petName)
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.white)
            }
          }
        }
        DynamicIslandExpandedRegion(.trailing) {
          VStack(alignment: .trailing, spacing: 1) {
            Text("\(s.clampedPercent)%")
              .font(.title2.weight(.bold).monospacedDigit())
              .foregroundStyle(accent)
            Text("\(s.effectiveMl)/\(s.goalMl) ml")
              .font(.caption2.monospacedDigit())
              .foregroundStyle(.white.opacity(0.75))
          }
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(spacing: 8) {
            ProgressView(value: Double(s.clampedPercent), total: 100)
              .tint(accent)
            HStack {
              Text(s.isCaution ? "Uống chậm lại chút nha" : "Ngụm tiếp sau \(s.nextSipMin)p · ☕ \(s.caffeineMg)mg")
                .font(.caption2.weight(.medium))
                .foregroundStyle(s.isCaution ? Color(hex: 0xFBBF24) : .white.opacity(0.8))
              Spacer()
              Link(destination: URL(string: "ottisip://pour?type=water&ml=250")!) {
                Text("+250 ml")
                  .font(.caption.weight(.bold).monospacedDigit())
                  .padding(.horizontal, 12)
                  .padding(.vertical, 6)
                  .background(accent.opacity(0.24), in: Capsule())
                  .foregroundStyle(accent)
              }
            }
          }
          .padding(.top, 4)
        }
      } compactLeading: {
        MiniWaterGlass(percent: s.clampedPercent, accent: accent)
          .frame(width: 18, height: 22)
      } compactTrailing: {
        Text("\(s.clampedPercent)%")
          .font(.caption.weight(.bold).monospacedDigit())
          .foregroundStyle(accent)
      } minimal: {
        MiniWaterGlass(percent: s.clampedPercent, accent: accent)
          .frame(width: 16, height: 20)
      }
      .widgetURL(URL(string: "ottisip://home"))
    }
  }
}

private struct LockScreenLiquidGlassView: View {
  let state: OttiSipActivityAttributes.ContentState

  var body: some View {
    let accent: Color = state.isCaution ? Color(hex: 0xFBBF24) : Color(hex: 0x5EEAD4)
    VStack(spacing: 10) {
      HStack(spacing: 12) {
        MiniWaterGlass(percent: state.clampedPercent, accent: accent)
          .frame(width: 38, height: 48)
        VStack(alignment: .leading, spacing: 2) {
          Text("OttiSip · \(state.petName)")
            .font(.caption.weight(.semibold))
            .foregroundStyle(.white.opacity(0.85))
          Text("\(state.clampedPercent)%")
            .font(.title.weight(.bold).monospacedDigit())
            .foregroundStyle(.white)
          Text("\(state.effectiveMl) / \(state.goalMl) ml")
            .font(.caption2.monospacedDigit())
            .foregroundStyle(.white.opacity(0.8))
        }
        Spacer()
        Link(destination: URL(string: "ottisip://pour?type=water&ml=250")!) {
          Text("+250")
            .font(.subheadline.weight(.bold).monospacedDigit())
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(.white.opacity(0.25), in: Capsule())
            .foregroundStyle(.white)
        }
      }
      ProgressView(value: Double(state.clampedPercent), total: 100)
        .tint(accent)
      HStack {
        Text(state.isCaution ? "Uống hơi nhanh: nghỉ nhịp chút nhé" : "Chuỗi \(state.streakDays) ngày · Ngụm tiếp sau \(state.nextSipMin)p")
          .font(.caption2.weight(.medium))
          .foregroundStyle(.white.opacity(0.85))
        Spacer()
      }
    }
    .padding(16)
    .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
  }
}

struct MiniWaterGlass: View {
  let percent: Int
  let accent: Color

  var body: some View {
    GeometryReader { geo in
      let fillH = geo.size.height * CGFloat(max(8, min(100, percent))) / 100.0
      ZStack(alignment: .bottom) {
        RoundedRectangle(cornerRadius: 6, style: .continuous)
          .fill(Color.white.opacity(0.14))
        RoundedRectangle(cornerRadius: 5, style: .continuous)
          .fill(accent)
          .frame(height: fillH)
      }
      .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
      .overlay(
        RoundedRectangle(cornerRadius: 6, style: .continuous)
          .stroke(Color.white.opacity(0.55), lineWidth: 1.2)
      )
    }
  }
}

extension Color {
  init(hex: UInt, alpha: Double = 1.0) {
    self.init(
      .sRGB,
      red: Double((hex >> 16) & 0xFF) / 255.0,
      green: Double((hex >> 8) & 0xFF) / 255.0,
      blue: Double(hex & 0xFF) / 255.0,
      opacity: alpha
    )
  }
}
