import SwiftUI
import WidgetKit

@main
struct OttiSipWidgetBundle: WidgetBundle {
  var body: some Widget {
    OttiSipWidget()
    if #available(iOS 16.1, *) {
      OttiSipLiveActivity()
    }
  }
}
