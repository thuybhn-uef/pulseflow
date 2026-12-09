/**
 * Step 3 Landing Page copy (VI / EN), drafted with the copywriting + CRO skills.
 * Concrete mechanisms, zero contrast reveals, zero negation lists, zero fabricated reviews.
 */
import type { Lang } from "./index";

export interface LandingCopy {
  nav: {
    preview: string;
    math: string;
    island: string;
    crew: string;
    faq: string;
    openApp: string;
  };
  hero: {
    eyebrow: string;
    h1: string;
    sub: string;
    ctaPrimary: string;
    ctaSecondary: string;
    micro: string;
    tryHint: string;
    waterBtn: string;
    coffeeBtn: string;
    resetBtn: string;
    drySpeech: string;
    swimSpeech: string;
    goalSpeech: string;
    cautionSpeech: string;
  };
  math: {
    eyebrow: string;
    h2: string;
    lead: string;
    factorTitle: string;
    factorNote: string;
    safetyTitle: string;
    safetyBody: string;
    safetyPills: Array<{ k: string; v: string }>;
    caffTitle: string;
    caffSub: string;
    drinkLabel: string;
    cupsLabel: string;
    whenLabel: string;
    bedLabel: string;
    leftAtBed: string;
    rangeNote: (lo: number, hi: number) => string;
    verdicts: { ok: string; mid: string; high: string };
    disclaimer: string;
  };
  island: {
    eyebrow: string;
    h2: string;
    lead: string;
    tabs: Array<{ id: "island" | "lock" | "widget"; title: string; body: string }>;
    pourDemo: string;
    resetDemo: string;
    openStudio: string;
  };
  crew: {
    h2: string;
    lead: string;
    mateLabel: (mate: string) => string;
    items: Array<{
      species: "sea_otter" | "axolotl" | "seal" | "penguin" | "capybara";
      name: string;
      title: string;
      mate: string;
      note: string;
      cost: string;
    }>;
  };
  faq: {
    h2: string;
    items: Array<{ q: string; a: string }>;
  };
  closing: {
    h2: string;
    body: string;
    ctaPrimary: string;
    ctaSecondary: string;
    note: string;
  };
  footer: {
    rights: string;
    studio: string;
  };
}

const vi: LandingCopy = {
  nav: {
    preview: "Hồ nước",
    math: "Hệ số uống",
    island: "Dynamic Island",
    crew: "5 thú cưng",
    faq: "Hỏi đáp",
    openApp: "Mở OttiSip",
  },
  hero: {
    eyebrow: "Theo dõi uống nước trên web và iPhone",
    h1: "Mỗi ly nước bạn uống làm đầy hồ cho Otti bơi.",
    sub: "Sáng mở máy hồ còn cạn, bé rái cá ngồi vẫy tay trên bãi cát chờ bạn. Rót ly đầu tiên, nước dâng qua mốc 20% là Otti nhảy ùm xuống bơi cùng hệ số bù nước thật cho 12 món từ nước lọc đến cà phê sữa đá.",
    ctaPrimary: "Rót ly đầu tiên cho Otti",
    ctaSecondary: "Xem Studio iPhone 18",
    micro: "Dùng ngay trên web. Không cần tạo tài khoản.",
    tryHint: "Bấm rót thử ngay tại đây để xem nước dâng và Otti nhảy xuống hồ:",
    waterBtn: "+250 ml Nước lọc",
    coffeeBtn: "+200 ml Cà phê",
    resetBtn: "Về 0%",
    drySpeech: "Rót 1 ly cho hồ đầy rồi mình nhảy xuống bơi nha",
    swimSpeech: "Nước lên rồi, bơi đã quá",
    goalSpeech: "Đủ mục tiêu hôm nay rồi",
    cautionSpeech: "Uống chậm lại chút để cơ thể kịp hấp thu",
  },
  math: {
    eyebrow: "Hệ số bù nước thật",
    h2: "Cà phê sữa đá không bù nước giống nước lọc",
    lead: "Đếm số ly nước thường làm bạn tưởng mình đã uống đủ dù cả buổi chỉ uống cà phê và trà sữa. OttiSip nhân từng loại đồ uống theo hệ số hấp thu riêng, đồng thời ước lượng caffeine còn lại trước giờ ngủ theo chu kỳ bán rã 5 giờ.",
    factorTitle: "12 món quen thuộc và hệ số bù nước thực tế",
    factorNote: "Mỗi lần ghi đồ uống tốn một chạm. Lượng nước hiệu dụng cập nhật ngay vào hồ.",
    safetyTitle: "Nhắc chậm lại khi bạn uống dồn quá nhanh",
    safetyBody: "Đặt mục tiêu cao giúp tạo động lực, nhưng uống dồn hơn 1 lít trong 1 giờ lại gây áp lực cho thận. Khi tốc độ vượt ngưỡng an toàn, OttiSip dừng hiệu ứng ăn mừng và nhắc bạn nghỉ nhịp.",
    safetyPills: [
      { k: "Giới hạn nhịp", v: "Nhắc nghỉ khi vượt 1.000 ml / giờ" },
      { k: "Trần tham khảo", v: "Cảnh báo từ 3.500 ml / ngày (mục tiêu 2.200 ml)" },
    ],
    caffTitle: "Tính thử caffeine còn lại lúc đi ngủ",
    caffSub: "Chọn ly cà phê hay trà sữa bạn hay uống buổi chiều để xem lượng còn lại lúc lên giường.",
    drinkLabel: "Đồ uống",
    cupsLabel: "Số ly",
    whenLabel: "Giờ uống",
    bedLabel: "Giờ đi ngủ",
    leftAtBed: "Ước tính lúc đi ngủ",
    rangeNote: (lo, hi) => `Dải bán rã 3,5h đến 7h: khoảng ${lo} đến ${hi} mg`,
    verdicts: {
      ok: "Dưới mốc 30 mg, hầu hết mọi người dễ vào giấc.",
      mid: "Quanh mức 30 đến 50 mg, người nhạy caffeine nên uống sớm hơn 1 tiếng.",
      high: "Trên 50 mg lúc đi ngủ, dễ trằn trọc hoặc ngủ nông.",
    },
    disclaimer: "Số liệu tham khảo thói quen cá nhân, thay đổi theo thể trạng từng người và không thay thế tư vấn y tế.",
  },
  island: {
    eyebrow: "Dynamic Island & Màn hình khóa",
    h2: "Nhìn phần trăm nước ngay trên màn hình khóa",
    lead: "Thiết kế đúng kích thước chuẩn Apple Live Activities HIG cho iPhone 18. Một lần nhìn lướt trên Dynamic Island, thẻ kính mờ màn hình khóa hoặc Widget sóng dâng ngoài màn hình chính là biết còn thiếu bao nhiêu ml.",
    tabs: [
      {
        id: "island",
        title: "Dynamic Island mẫu Ly Otti",
        body: "Thu gọn hiển thị ly nước mini bên trái và phần trăm bên phải. Nhấn giữ để mở rộng xem lượng ml, caffeine và nút rót nhanh +250 ml.",
      },
      {
        id: "lock",
        title: "Màn hình khóa Liquid Glass",
        body: "Lớp kính mờ khúc xạ hình nền kèm hồ bơi mini của Otti và thanh sóng tiến độ. Chạm nút +250 ngay ngoài màn hình khóa.",
      },
      {
        id: "widget",
        title: "Widget vuông Sóng dâng",
        body: "Đặt ngay màn hình chính iPhone kích thước 2x2. Nước dâng theo lượng bạn uống và Otti tự bơi bên trong ô vuông.",
      },
    ],
    pourDemo: "Rót thử +250 ml",
    resetDemo: "Đặt lại",
    openStudio: "So sánh cả 9 mẫu trong Studio",
  },
  crew: {
    h2: "Năm người bạn nước lớn lên cùng chuỗi ngày của bạn",
    lead: "Mỗi ngày điểm danh và uống đủ mốc nhận vỏ sò miễn phí để mở thêm thú cưng, mở bạn đôi bơi cùng cặp và đổi 5 bối cảnh hồ khác nhau.",
    mateLabel: (mate) => `Bạn đôi: ${mate}`,
    items: [
      { species: "sea_otter", name: "Otti", title: "Rái cá biển", mate: "Mây", note: "Mở sẵn ngày đầu. Biết ngồi vẫy tay trên cát, nằm ngửa ôm vỏ sò và nhảy cầu.", cost: "Mở sẵn" },
      { species: "axolotl", name: "Loti", title: "Kỳ nhông nước hồng", mate: "Mít", note: "Đội vương miện sao biển vàng, bơi uốn lượn mềm như dải lụa dưới nước.", cost: "120 vỏ sò" },
      { species: "seal", name: "Mochi", title: "Hải cẩu tròn", mate: "Bông", note: "Đội mũ len pom-pom xanh ngọc, tròn lẳn và khoái nhào lộn trong hồ sâu.", cost: "200 vỏ sò" },
      { species: "penguin", name: "Pino", title: "Chim cánh cụt", mate: "Kem", note: "Thắt nơ đỏ và đội mũ thủy thủ mỏ neo vàng, quạt cánh bơi cực nhanh.", cost: "280 vỏ sò" },
      { species: "capybara", name: "Capi", title: "Chuột lang nước", mate: "Bi", note: "Đội khăn Onsen cùng quả quýt yuzu, chuyên nổi lờ đờ sát mặt nước cực thư giãn.", cost: "360 vỏ sò" },
    ],
  },
  faq: {
    h2: "Câu hỏi thường gặp",
    items: [
      {
        q: "Tại sao cà phê hay trà sữa được tính ít nước hơn nước lọc?",
        a: "Đồ uống chứa caffeine hoặc nhiều đường có tỷ lệ giữ nước thấp hơn nước lọc tinh khiết. OttiSip áp dụng hệ số 1.00 cho nước lọc, 1.05 cho nước điện giải và 0.85 cho cà phê sữa đá hoặc trà sữa để phản ánh sát lượng nước cơ thể giữ lại.",
      },
      {
        q: "Tôi dùng thử không cần đăng nhập thì dữ liệu lưu ở đâu?",
        a: "Ngay khi bạn mở trang /app, hệ thống cấp một phiên khách riêng được lưu bằng cookie an toàn để giữ lịch sử uống nước và vỏ sò của bạn. Khi muốn đồng bộ sang điện thoại hoặc giữ chuỗi dài ngày, bạn có thể đăng ký bằng email bất kỳ lúc nào mà dữ liệu khách vẫn được gộp nguyên vẹn.",
      },
      {
        q: "Uống dồn thật nhiều nước có được thưởng thêm vỏ sò không?",
        a: "Không. Trần vỏ sò mỗi ngày được cố định ở mức lành mạnh và nếu bạn ghi vượt 1.000 ml trong 1 giờ hoặc vượt mốc tham khảo trong ngày, OttiSip sẽ hiện cảnh báo nhắc chậm lại thay vì thưởng thêm.",
      },
      {
        q: "Bản ứng dụng iPhone thật có Dynamic Island hoạt động thế nào?",
        a: "Dự án đã có sẵn mã nguồn React Native (Expo) kết hợp tiện ích SwiftUI ActivityKit và WidgetKit trong thư mục mobile/, nối thẳng vào cùng máy chủ dữ liệu của bản web để chạy trên iPhone thật qua EAS Build.",
      },
    ],
  },
  closing: {
    h2: "Bãi cát của Otti đang chờ ly nước đầu tiên hôm nay",
    body: "Mở hồ nước ngay trên trình duyệt, rót ly 250 ml đầu tiên và xem bé rái cá nhảy xuống bơi trong chưa tới 10 giây.",
    ctaPrimary: "Mở hồ nước của Otti",
    ctaSecondary: "Thử Studio Dynamic Island",
    note: "Miễn phí trên web. Không hỏi cân nặng, không cần thẻ thanh toán.",
  },
  footer: {
    rights: "OttiSip · Theo dõi uống nước và bạn đồng hành thủy sinh",
    studio: "Studio Dynamic Island",
  },
};

const en: LandingCopy = {
  nav: {
    preview: "Lagoon",
    math: "Hydration math",
    island: "Dynamic Island",
    crew: "5 companions",
    faq: "FAQ",
    openApp: "Open OttiSip",
  },
  hero: {
    eyebrow: "Hydration tracker for web and iPhone",
    h1: "Every glass you pour fills Otti's lagoon.",
    sub: "Each morning begins with a dry sandy beach and Otti waving from the shore. Pour your first glass, pass 20%, and Otti leaps into rising water tracked with real hydration factors across 12 drinks.",
    ctaPrimary: "Pour Otti's first glass",
    ctaSecondary: "Explore iPhone 18 Studio",
    micro: "Free on web. No account required.",
    tryHint: "Try pouring a glass right here to watch the water rise and Otti dive in:",
    waterBtn: "+250 ml Water",
    coffeeBtn: "+200 ml Coffee",
    resetBtn: "Reset 0%",
    drySpeech: "Pour a glass so I can jump in and swim",
    swimSpeech: "Water is rising, time to swim",
    goalSpeech: "Daily goal reached",
    cautionSpeech: "Slow down for a bit so your body keeps pace",
  },
  math: {
    eyebrow: "Real hydration factors",
    h2: "Iced coffee does not hydrate like water",
    lead: "Counting plain glasses hides how much water you actually keep when half your day is coffee and milk tea. OttiSip weights 12 everyday drinks by their hydration factor and projects leftover caffeine at bedtime using a 5-hour half-life.",
    factorTitle: "12 everyday drinks and their effective water multiplier",
    factorNote: "Logging a drink takes one tap. Your lagoon rises by the effective ml right away.",
    safetyTitle: "Built-in pacing guardrails when you drink too fast",
    safetyBody: "Chasing streaks should never push you to chug unsafe amounts. Passing 1,000 ml in one hour pauses celebrations and switches Otti to a calm reminder.",
    safetyPills: [
      { k: "Hourly pace", v: "Calm reminder above 1,000 ml / hour" },
      { k: "Daily ceiling", v: "Caution tier from 3,500 ml / day (2,200 ml goal)" },
    ],
    caffTitle: "Estimate caffeine left at bedtime",
    caffSub: "Pick your afternoon drink and usual bedtime to see how many milligrams remain.",
    drinkLabel: "Drink",
    cupsLabel: "Cups",
    whenLabel: "Drink time",
    bedLabel: "Bedtime",
    leftAtBed: "Estimated at bedtime",
    rangeNote: (lo, hi) => `3.5h to 7h half-life spread: about ${lo} to ${hi} mg`,
    verdicts: {
      ok: "Under 30 mg at bedtime. Most sleepers settle easily.",
      mid: "Between 30 and 50 mg. Sensitive sleepers may want it an hour earlier.",
      high: "Above 50 mg at bedtime. Likely to delay deep sleep.",
    },
    disclaimer: "Personal wellness estimate only. Individual metabolism varies and this is not medical advice.",
  },
  island: {
    eyebrow: "Dynamic Island & Lock Screen",
    h2: "Check your water level without opening the app",
    lead: "Designed to Apple Live Activities HIG dimensions for iPhone 18. One glance at the Dynamic Island, the frosted Lock Screen card, or the 2x2 Rising Wave widget shows how close you are to your goal.",
    tabs: [
      {
        id: "island",
        title: "Otti Glass Dynamic Island",
        body: "Compact mode pairs a filling water glass on the left with your percentage on the right. Press and hold to expand for quick +250 ml logging.",
      },
      {
        id: "lock",
        title: "Frosted Liquid Glass Lock Screen",
        body: "Translucent glass refracts your wallpaper alongside Otti's mini lagoon, wave progress bar, and a one-tap +250 button.",
      },
      {
        id: "widget",
        title: "Rising Wave Home Widget",
        body: "A 2x2 iPhone Home Screen widget where the water climbs throughout the day while your chosen companion swims inside.",
      },
    ],
    pourDemo: "Test +250 ml",
    resetDemo: "Reset",
    openStudio: "Compare all 9 designs in Studio",
  },
  crew: {
    h2: "Five water companions that grow with your daily streak",
    lead: "Daily check-ins and hitting hydration milestones earn free shells to unlock new swimmers, pair mates, accessories, and five lagoon habitats.",
    mateLabel: (mate) => `Pair mate: ${mate}`,
    items: [
      { species: "sea_otter", name: "Otti", title: "Sea Otter", mate: "Mây", note: "Included from day one. Sits and waves on the beach, floats with a scallop shell, and leaps off the dock.", cost: "Included" },
      { species: "axolotl", name: "Loti", title: "Pink Axolotl", mate: "Mít", note: "Wears a gold starfish tiara and glides with long ribbon-like turns across the water.", cost: "120 shells" },
      { species: "seal", name: "Mochi", title: "Harbor Seal", mate: "Bông", note: "Wears a knitted teal beanie and loves diving deep and looping back to the surface.", cost: "200 shells" },
      { species: "penguin", name: "Pino", title: "Penguin", mate: "Kem", note: "Dressed in a crimson bow tie and sailor beret, darting across the lagoon with fast wing strokes.", cost: "280 shells" },
      { species: "capybara", name: "Capi", title: "Capybara", mate: "Bi", note: "Balances an Onsen towel and yuzu fruit, floating calmly right along the waterline.", cost: "360 shells" },
    ],
  },
  faq: {
    h2: "Common questions",
    items: [
      {
        q: "Why do coffee and milk tea count less than plain water?",
        a: "Caffeinated and high-sugar drinks retain slightly less fluid than plain water. OttiSip applies 1.00 for plain water, 1.05 for electrolytes, and 0.85 for iced milk coffee or milk tea so your daily total reflects effective hydration.",
      },
      {
        q: "Where is my data stored if I start without an account?",
        a: "Opening /app creates an isolated guest session stored via a secure cookie so your drinks and shells stay intact. Registering an email later merges your guest history into your account automatically.",
      },
      {
        q: "Do I earn extra shells for chugging lots of water at once?",
        a: "No. Daily shell rewards are capped at healthy habits. Logging over 1,000 ml in a single hour or passing the daily caution tier stops celebrations and reminds you to pause.",
      },
      {
        q: "How does the real iPhone Dynamic Island app work?",
        a: "The repository includes a full Expo React Native + SwiftUI ActivityKit and WidgetKit project under mobile/, connected to the same backend API and ready for EAS Development Builds on iPhone.",
      },
    ],
  },
  closing: {
    h2: "Otti is waiting on the sand for today's first glass",
    body: "Open the lagoon in your browser, pour 250 ml, and watch Otti jump into the water in under 10 seconds.",
    ctaPrimary: "Open Otti's lagoon",
    ctaSecondary: "Try Dynamic Island Studio",
    note: "Free on web. No weight questions, no payment card.",
  },
  footer: {
    rights: "OttiSip · Minimalist hydration companion",
    studio: "Dynamic Island Studio",
  },
};

export const LANDING_COPY: Record<Lang, LandingCopy> = { vi, en };
