import SwiftUI
import WidgetKit

/// Square (systemSmall) & Wide (systemMedium) Home Screen Widget: Rising Wave Lagoon.
struct OttiSipEntry: TimelineEntry {
  let date: Date
  let state: OttiSipActivityAttributes.ContentState
}

struct OttiSipProvider: TimelineProvider {
  func placeholder(in context: Context) -> OttiSipEntry {
    OttiSipEntry(date: Date(), state: .preview)
  }

  func getSnapshot(in context: Context, completion: @escaping (OttiSipEntry) -> Void) {
    completion(OttiSipEntry(date: Date(), state: OttiSipSharedStore.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<OttiSipEntry>) -> Void) {
    let entry = OttiSipEntry(date: Date(), state: OttiSipSharedStore.load())
    let next = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date().addingTimeInterval(900)
    completion(Timeline(entries: [entry], policy: .after(next)))
  }
}

struct OttiSipWidgetView: View {
  let entry: OttiSipEntry

  var body: some View {
    let s = entry.state
    let fillFraction = 0.08 + 0.80 * (Double(s.clampedPercent) / 100.0)
    let waterTop = s.isCaution ? Color(hex: 0xF59E0B) : Color(hex: 0x38D0DA)
    let waterBottom = s.isCaution ? Color(hex: 0xD97706) : Color(hex: 0x0B6D82)

    GeometryReader { geo in
      ZStack(alignment: .bottom) {
        LinearGradient(
          colors: [Color(hex: 0xE7F8FA), Color(hex: 0xC9EEF2)],
          startPoint: .top,
          endPoint: .bottom
        )

        // Rising wave water fill
        LinearGradient(colors: [waterTop, waterBottom], startPoint: .top, endPoint: .bottom)
          .frame(height: geo.size.height * fillFraction)
          .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))

        VStack(alignment: .leading) {
          HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 2) {
              Text("\(s.clampedPercent)%")
                .font(.system(size: 32, weight: .bold, design: .rounded).monospacedDigit())
                .foregroundStyle(Color(hex: 0x10343B))
              Text(String(format: "%.1f L", Double(s.effectiveMl) / 1000.0))
                .font(.caption.weight(.semibold).monospacedDigit())
                .foregroundStyle(Color(hex: 0x10343B).opacity(0.72))
            }
            Spacer()
            if s.isCaution {
              Text("!")
                .font(.caption.weight(.black))
                .padding(.horizontal, 7)
                .padding(.vertical, 2)
                .background(Color(hex: 0xFEF3C7), in: Capsule())
                .foregroundStyle(Color(hex: 0x92400E))
            }
          }
          Spacer()
          HStack {
            Text(s.petName)
              .font(.caption.weight(.bold))
              .foregroundStyle(.white)
            Spacer()
            Text("🔥 \(s.streakDays)")
              .font(.caption2.weight(.bold))
              .foregroundStyle(.white.opacity(0.9))
          }
        }
        .padding(14)
      }
    }
    .widgetURL(URL(string: "ottisip://pour?type=water&ml=250"))
  }
}

struct OttiSipWidget: Widget {
  let kind: String = "OttiSipRisingWaveWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: OttiSipProvider()) { entry in
      OttiSipWidgetView(entry: entry)
        .containerBackground(.clear, for: .widget)
    }
    .configurationDisplayName("OttiSip Sóng Dâng")
    .description("Theo dõi phần trăm nước và bé Otti ngay ngoài màn hình chính.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
