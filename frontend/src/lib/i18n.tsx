"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { CaffeineStatus, DrinkType } from "./types";

export type Lang = "vi" | "en";
const STORAGE_KEY = "pulseflow-lang";

const en = {
  langLabel: "Language",
  modes: { minimal: "Minimal", compact: "Compact", expanded: "Expanded" },
  caffeine: { optimal: "Sleep-safe", moderate: "Moderate", caution: "Caution" } as Record<CaffeineStatus, string>,
  drinks: {
    water: "Pure Water",
    electrolyte: "Electrolyte Mix",
    herbal_tea: "Herbal Infusion",
    green_tea: "Sencha Green Tea",
    matcha: "Ceremonial Matcha",
    espresso: "Double Espresso",
    cold_brew: "Cold Brew Coffee",
  } as Record<DrinkType, string>,
  days: { Mon: "Mon", Tue: "Tue", Wed: "Wed", Thu: "Thu", Fri: "Fri", Sat: "Sat", Sun: "Sun" } as Record<string, string>,
  /** Translations of English strings the BFF sends; English shows them as-is. */
  srv: {} as Record<string, string>,
  min: (n: number) => `${n}m`,

  nav: {
    live: "Live Activity",
    pillars: "Three pillars",
    arch: "Architecture",
    pricing: "Pricing",
    faq: "FAQ",
    openApp: "Open app",
    connecting: "Connecting…",
    liveData: "Live BFF data",
    offline: "Offline sample",
    liveTitle: "Data from GET /bff/v1/landing",
    offlineTitle: "BFF unreachable — showing a static offline sample",
  },
  hero: {
    tagline: "Your workday, in rhythm.",
    h1a: "Third coffee at 4pm?",
    h1b: "Your 11pm self noticed.",
    body:
      "PulseFlow tracks the water you actually absorb, the caffeine still in your system, and the screen breaks your eyes keep asking for, then folds all three into one Energy Rhythm Score on your Dynamic Island.",
    cta: "Open PulseFlow",
    try: "Try the Live Activity",
    f1: "7 drinks, 7 hydration factors",
    f2: "5-hour caffeine half-life",
    f3: "20-20-20 eye breaks",
    tapHint: "Tap the island to expand it",
  },
  showcase: {
    eyebrow: "Live Activity Studio",
    title: "Your rhythm, one glance away",
    sub: "Switch screens and island sizes below. Everything here is rendered from the same view-model the BFF sends to the app.",
    app: {
      t: "Dynamic Island",
      d: "Minimal shows a single hydration ring. Compact adds your percentage and the next eye break. Expanded gives you the whole rhythm and a one-tap +250ml.",
    },
    lock: {
      t: "Lock Screen, frosted",
      d: "Glance at your phone between meetings: water absorbed, caffeine still active, minutes until your eyes get a break. No unlock needed.",
    },
    home: { t: "Square widget", d: "A liquid fill that rises as you drink. The +250ml button logs water straight from the home screen." },
    source: "Source:",
    offlineNote: " (BFF offline, static sample shown)",
  },
  pillars: {
    eyebrow: "Three pillars, one score",
    title: "Water, caffeine, eyes. Measured properly.",
    hydT: "Not every cup counts the same",
    hydD: "Each drink carries a hydration factor. PulseFlow logs the volume and what your body actually keeps.",
    cafT: "Half of that latte is still awake at 7pm",
    cafD: "Caffeine fades with a ~5-hour half-life. PulseFlow shows what's active now, what's left at bedtime, and your last safe cup.",
    sleepSafe: "sleep-safe ≤ 50mg",
    curveAria: "Illustrative caffeine decay curve from 200mg to 38mg over 12 hours",
    curveTimes: ["2pm", "4pm", "6pm", "8pm", "10pm", "12am", "2am"],
    curveNote: "Illustration: one 200mg coffee at 2pm.",
    eyeD: "Every 20 minutes, look 20 feet away for 20 seconds. Try one now.",
    again: "Again",
    lookFar: "Look far away…",
    start20: "Start 20s",
    eyeDone: "Nice. Your eyes just got their break.",
    scoreT: "One Energy Rhythm Score, 0–100",
    scoreD: "Peak Flow at 80+, Steady Rhythm at 55+, Recharge Soon at 30+. Below that, Low Battery.",
    parts: [
      { l: "Hydration", d: "absorbed water vs. your daily goal" },
      { l: "Eye breaks", d: "completed breaks out of 8 a day" },
      { l: "Caffeine balance", d: "active load and bedtime projection" },
    ],
    pts: "pts",
  },
  arch: {
    eyebrow: "Under the hood",
    title: "Layered core, one BFF door",
    sub: "The browser never does the math. Every screen asks the BFF for a ready-made view-model, and every write returns fresh dashboard and Live Activity snapshots in one round-trip.",
    web: "Next.js web",
    ios: "Native iOS (next)",
    iosSub: "Dynamic Island & widgets",
  },
  pricing: {
    eyebrow: "Pricing",
    title: "Simple plans, no surprises",
    demo: "Demo preview: illustrative pricing, not on sale yet",
    popular: "Most picked",
    perMonth: "/mo",
    cta: "Try the demo",
    tiers: [
      { n: "Free", d: "Everything you need to find your rhythm.", f: ["All 7 drinks + hydration factors", "Caffeine half-life tracker", "20-20-20 eye-break timer", "7-day streak"] },
      { n: "Pro", d: "For people who live on their lock screen.", f: ["Everything in Free", "Dynamic Island & Lock Screen Live Activity", "Home Screen widget quick-log", "Custom goals & bedtime cutoff"] },
      { n: "Team", d: "Per seat, for studios and dev teams.", f: ["Everything in Pro", "Shared break reminders", "Anonymous team rhythm trends", "Priority support"] },
    ],
  },
  reviews: {
    eyebrow: "What it feels like",
    title: "Small nudges, calmer evenings",
    demo: "Demo preview: sample personas written by the team, not real customer reviews",
    items: [
      { q: "I stopped ordering the 5pm cold brew once I saw the bedtime number. Sleeping noticeably better.", who: "Backend developer", tag: "Persona A" },
      { q: "The compact island is the only reminder I don't swipe away. My eyes feel less fried by Friday.", who: "Product designer", tag: "Persona B" },
      { q: "Matcha counting as 0.88 of a glass finally explained why I was always behind on water.", who: "QA engineer", tag: "Persona C" },
    ],
  },
  faq: { eyebrow: "FAQ", title: "Questions worth asking" },
  footer: { note: "PulseFlow is a wellness habit tool, not medical advice.", open: "Open the app →" },

  phone: {
    islandOff: "Dynamic Island (Live Activity off)",
    islandAria: (mode: string) => `Dynamic Island, ${mode} view. Tap to switch.`,
    hydrationAria: (n: number) => `Hydration ${n}%`,
    eyeBreak: "eye break",
    weeklyAria: "Weekly goal days",
    weekLetters: ["M", "T", "W", "T", "F", "S", "S"],
    nextNudge: (m: number) => `Next drink nudge in ${m}m`,
    lockDate: "Monday, December 7",
    liveOff: "Live Activity is turned off",
    energy: "Energy",
    subline: (m: number, mg: number) => `Next eye break in ${m}m · ${mg}mg caffeine active`,
    countdown: (m: number) => `Eye break · ${m}m`,
    quickWater: "+250ml Water",
    screens: { app: "Dynamic Island", lock: "Lock Screen", home: "Widget" },
    anyApp: "Any app — PulseFlow keeps pulsing above it",
    hydration: "Hydration",
    caffeineActive: "Caffeine active",
    eyeBreakIn: "Eye break in",
  },

  studio: {
    today: "Today",
    phoneTab: "iPhone Studio",
    openSettings: "Open settings",
    syncing: "Syncing your rhythm…",
    cantReach: "Can't reach the PulseFlow BFF",
    networkError: (url: string) => `Cannot reach the PulseFlow BFF at ${url}`,
    unknownError: "Unknown error",
    somethingWrong: "Something went wrong",
    expectedAt: "Expected at",
    startWith: "start it with",
    retry: "Retry",
    backHome: "Back home",
    energy: "Energy",
    scoreLabel: "Energy Rhythm Score",
    parts: { hydration: "Hydration", eye: "Eye breaks", caffeine: "Caffeine" },
    hydration: "Hydration",
    poured: "Poured",
    stillToGo: "Still to go",
    nextSip: "Next sip nudge",
    inMin: (n: number) => `in ${n} min`,
    activeCaffeine: "Active caffeine",
    atTime: (t: string) => `At ${t}`,
    lastSafe: "Last safe cup",
    loggedToday: "Logged today",
    decayAria: "Caffeine decay over the next 12 hours",
    eyeTitle: "Eye break 20-20-20",
    lookAway: "Look ~6 m away. Relax your focus.",
    dueNow: "Break due now",
    untilNext: "until next break",
    breaksAria: (a: number, b: number) => `${a} of ${b} breaks done`,
    todayCount: (a: number, b: number) => `${a}/${b} today`,
    cancel: "Cancel",
    startEye: "Start 20s Eye Break",
    quickLog: "Quick log",
    timeline: "Today's timeline",
    empty: "Nothing logged yet. Start with a glass of water.",
    absorbed: (v: number, e: number) => `${v}ml → ${e}ml absorbed`,
    undo: "Undo",
    undoAria: (l: string) => `Undo ${l}`,
    weekly: "7-day rhythm",
    streak: (n: number) => `${n}-day streak`,
    studioSub: "iPhone 18 concept · fed by",
    simulate: "Simulate",
    liveOff: "Live Activity off",
    water: "+250ml Water",
    espresso: "+Espresso",
    completeEye: "Complete Eye Break",
    reset: "Reset Today",
    confirmReset: "Clear today's drinks and eye breaks? Settings stay as they are.",
    toastLogged: (ml: number, name: string) => `Logged ${ml}ml ${name}`,
    toastEyeLogged: "Eye break logged. Nice reset.",
    toastRemoved: "Removed from today",
    toastEyeDone: "Eye break completed",
    toastReset: "Today reset to zero",
    toastSaved: "Settings saved",
  },
  settings: {
    title: "Settings",
    close: "Close settings",
    liveT: "Live Activity & Dynamic Island",
    liveSub: "Show your rhythm on the island and lock screen",
    soundT: "Sounds",
    soundSub: "Chime when an eye break ends",
    goal: "Daily water goal",
    cafLimit: "Caffeine limit",
    eyeCycle: "Eye-break cycle",
    reminder: "Drink reminder",
    minUnit: "min",
    bedtime: "Bedtime",
    bedtimeNote: "Bedtime drives your caffeine projection and last-safe-cup time.",
    saving: "Saving…",
    save: "Save changes",
  },
};

type Dict = typeof en;

const vi: Dict = {
  langLabel: "Ngôn ngữ",
  modes: { minimal: "Tối giản", compact: "Thu gọn", expanded: "Mở rộng" },
  caffeine: { optimal: "An toàn", moderate: "Vừa phải", caution: "Cần chú ý" },
  drinks: {
    water: "Nước lọc",
    electrolyte: "Nước điện giải",
    herbal_tea: "Trà thảo mộc",
    green_tea: "Trà xanh Sencha",
    matcha: "Matcha hảo hạng",
    espresso: "Espresso đúp",
    cold_brew: "Cà phê ủ lạnh",
  },
  days: { Mon: "T2", Tue: "T3", Wed: "T4", Thu: "T5", Fri: "T6", Sat: "T7", Sun: "CN" },
  srv: {
    // Energy states
    "Peak Flow": "Sung sức",
    "Steady Rhythm": "Nhịp ổn định",
    "Recharge Soon": "Sắp cần nạp lại",
    "Low Battery": "Cạn pin",
    // Live Activity / dashboard copy
    "PulseFlow Rhythm": "Nhịp PulseFlow",
    "+250ml Water": "+250ml nước",
    Now: "Bây giờ",
    "Find your workday rhythm.": "Tìm lại nhịp làm việc của bạn.",
    "Choose a caffeine-free drink to protect your sleep.": "Chọn đồ uống không caffeine để giữ giấc ngủ ngon.",
    "Look 20 feet away for 20 seconds.": "Nhìn xa khoảng 6 mét trong 20 giây nhé.",
    "Take a water break and keep your rhythm going.": "Uống một ngụm nước để giữ nhịp nào.",
    "Hydration goal reached. Keep a steady pace.": "Đã đạt mục tiêu nước. Cứ giữ nhịp đều như vậy.",
    // Architecture (BFF + offline fallback)
    "Pure hydration, caffeine decay and energy calculations": "Tính toán thuần: bù nước, suy giảm caffeine và điểm năng lượng",
    "Use cases orchestrate domain services through repository ports": "Các use case điều phối domain service thông qua repository port",
    "SQLite persistence and repository adapters": "Lưu trữ bằng SQLite và các repository adapter",
    "Surface-specific view models for dashboard and live activity": "View-model riêng cho từng bề mặt: dashboard và Live Activity",
    "Fastify routes + presenters shape one view-model per screen": "Route Fastify + presenter dựng sẵn một view-model cho mỗi màn hình",
    "Use cases: log intake, undo, eye break, settings, reset day": "Use case: ghi đồ uống, hoàn tác, nghỉ mắt, cài đặt, đặt lại ngày",
    "Pure TypeScript: hydration factors, 5h caffeine decay, energy score": "TypeScript thuần: hệ số bù nước, caffeine giảm dần trong 5 giờ, điểm năng lượng",
    "SQLite repositories behind domain ports": "Repository SQLite nằm sau các domain port",
    // FAQ (BFF)
    "Is this a live iOS app?": "Đây có phải ứng dụng iOS thật không?",
    "This is an interactive web demo of Dynamic Island, Lock Screen and widget surfaces. It does not install an iOS activity.":
      "Đây là bản demo web tương tác, mô phỏng Dynamic Island, màn hình khóa và widget. Nó không cài Live Activity nào lên iPhone của bạn.",
    "How is caffeine estimated?": "Caffeine được ước tính như thế nào?",
    "PulseFlow uses a five-hour half-life model. Estimates vary by person and are not medical advice.":
      "PulseFlow dùng mô hình chu kỳ bán thải 5 giờ. Kết quả khác nhau tùy cơ địa mỗi người và không phải lời khuyên y khoa.",
    "What counts toward hydration?": "Những gì được tính vào lượng nước?",
    "Each drink contributes its volume multiplied by its hydration factor. Your dashboard shows both raw volume and effective hydration.":
      "Mỗi đồ uống được tính bằng thể tích nhân với hệ số bù nước của nó. Dashboard hiển thị cả thể tích đã uống lẫn lượng nước cơ thể thực sự hấp thụ.",
    "Where is demo data stored?": "Dữ liệu demo được lưu ở đâu?",
    "Demo logs and settings are saved in local SQLite. Reset Today clears today’s logs and preserves settings and history.":
      "Nhật ký và cài đặt demo được lưu trong SQLite cục bộ. Nút Đặt lại hôm nay chỉ xóa nhật ký của hôm nay, giữ nguyên cài đặt và lịch sử.",
    // FAQ (offline fallback)
    "Why not just count glasses of water?": "Sao không chỉ đếm số ly nước cho xong?",
    "Because a double espresso and a glass of electrolyte mix don't hydrate you the same way. PulseFlow weighs each drink by its hydration factor and tracks what your body actually keeps.":
      "Vì một ly espresso đúp và một ly nước điện giải không bù nước cho bạn như nhau. PulseFlow tính từng đồ uống theo hệ số bù nước và theo dõi lượng nước cơ thể thực sự giữ lại.",
    "How is the caffeine number calculated?": "Con số caffeine được tính thế nào?",
    "Every caffeinated drink decays with a 5-hour half-life. PulseFlow adds up what's still active right now and projects how much will be left at your bedtime.":
      "Mọi đồ uống có caffeine đều giảm dần với chu kỳ bán thải 5 giờ. PulseFlow cộng dồn lượng caffeine còn hoạt động lúc này và dự báo lượng còn lại khi bạn đi ngủ.",
    "What is the 20-20-20 rule?": "Quy tắc 20-20-20 là gì?",
    "Every 20 minutes, look at something about 20 feet (6 m) away for 20 seconds. PulseFlow counts down the cycle and nudges you from the Dynamic Island.":
      "Cứ 20 phút, hãy nhìn một vật cách khoảng 6 mét (20 feet) trong 20 giây. PulseFlow đếm ngược từng chu kỳ và nhắc bạn ngay trên Dynamic Island.",
    "Is this medical advice?": "Đây có phải lời khuyên y khoa không?",
    "No. PulseFlow is a wellness habit tool. Talk to a doctor about caffeine sensitivity, eye strain or hydration needs tied to a health condition.":
      "Không. PulseFlow là công cụ giúp xây dựng thói quen lành mạnh. Hãy hỏi ý kiến bác sĩ nếu bạn nhạy cảm với caffeine, hay bị mỏi mắt hoặc có nhu cầu bù nước liên quan đến bệnh lý.",
  },
  min: (n) => `${n}p`,

  nav: {
    live: "Live Activity",
    pillars: "Ba trụ cột",
    arch: "Kiến trúc",
    pricing: "Bảng giá",
    faq: "Hỏi đáp",
    openApp: "Mở ứng dụng",
    connecting: "Đang kết nối…",
    liveData: "Dữ liệu BFF trực tiếp",
    offline: "Dữ liệu mẫu ngoại tuyến",
    liveTitle: "Dữ liệu từ GET /bff/v1/landing",
    offlineTitle: "Không kết nối được BFF — đang hiện dữ liệu mẫu tĩnh",
  },
  hero: {
    tagline: "Ngày làm việc, đúng nhịp.",
    h1a: "Ly cà phê thứ ba lúc 4 giờ chiều?",
    h1b: "11 giờ đêm vẫn tỉnh như sáo.",
    body:
      "PulseFlow theo dõi lượng nước cơ thể thực sự hấp thụ, lượng caffeine vẫn còn trong người và những lần nghỉ mắt mà đôi mắt bạn cứ đòi mãi, rồi gộp cả ba thành một Điểm Nhịp Năng Lượng ngay trên Dynamic Island.",
    cta: "Mở PulseFlow",
    try: "Trải nghiệm Live Activity",
    f1: "7 loại đồ uống, 7 hệ số bù nước",
    f2: "Caffeine bán thải sau 5 giờ",
    f3: "Nghỉ mắt theo quy tắc 20-20-20",
    tapHint: "Chạm vào Dynamic Island để mở rộng",
  },
  showcase: {
    eyebrow: "Live Activity Studio",
    title: "Nhịp của bạn, chỉ cần liếc qua",
    sub: "Chuyển màn hình và kích cỡ Dynamic Island bên dưới. Mọi thứ ở đây đều được dựng từ cùng một view-model mà BFF gửi cho ứng dụng.",
    app: {
      t: "Dynamic Island",
      d: "Chế độ Tối giản chỉ hiện một vòng nước. Thu gọn thêm phần trăm và lần nghỉ mắt kế tiếp. Mở rộng cho bạn thấy toàn bộ nhịp trong ngày, kèm nút +250ml chỉ một chạm.",
    },
    lock: {
      t: "Màn hình khóa, phủ kính mờ",
      d: "Liếc điện thoại giữa hai cuộc họp: lượng nước đã hấp thụ, caffeine còn hoạt động, bao nhiêu phút nữa tới giờ nghỉ mắt. Không cần mở khóa.",
    },
    home: { t: "Widget vuông", d: "Mực nước dâng lên theo từng ngụm bạn uống. Nút +250ml ghi nước ngay từ màn hình chính." },
    source: "Nguồn:",
    offlineNote: " (BFF ngoại tuyến, đang hiện dữ liệu mẫu)",
  },
  pillars: {
    eyebrow: "Ba trụ cột, một điểm số",
    title: "Nước, caffeine, đôi mắt. Đo cho đúng.",
    hydT: "Không phải ly nào cũng như nhau",
    hydD: "Mỗi loại đồ uống có một hệ số bù nước. PulseFlow ghi lại cả thể tích lẫn lượng nước cơ thể thực sự giữ lại.",
    cafT: "7 giờ tối, nửa ly latte vẫn còn thức",
    cafD: "Caffeine giảm dần với chu kỳ bán thải khoảng 5 giờ. PulseFlow cho bạn biết lượng đang hoạt động, lượng còn lại lúc đi ngủ và giờ uống ly an toàn cuối cùng.",
    sleepSafe: "ngưỡng ngủ ngon ≤ 50mg",
    curveAria: "Minh họa đường giảm caffeine từ 200mg xuống 38mg trong 12 giờ",
    curveTimes: ["14h", "16h", "18h", "20h", "22h", "0h", "2h"],
    curveNote: "Minh họa: một ly cà phê 200mg lúc 14h.",
    eyeD: "Cứ 20 phút, nhìn xa khoảng 6 mét trong 20 giây. Thử ngay một lần nhé.",
    again: "Làm lại",
    lookFar: "Nhìn ra xa nào…",
    start20: "Bắt đầu 20s",
    eyeDone: "Tốt lắm. Mắt bạn vừa được nghỉ ngơi.",
    scoreT: "Một Điểm Nhịp Năng Lượng, thang 0–100",
    scoreD: "Từ 80 trở lên là Sung sức, từ 55 là Nhịp ổn định, từ 30 là Sắp cần nạp lại. Thấp hơn nữa là Cạn pin.",
    parts: [
      { l: "Nước", d: "lượng nước hấp thụ so với mục tiêu trong ngày" },
      { l: "Nghỉ mắt", d: "số lần nghỉ đã hoàn thành trên 8 lần mỗi ngày" },
      { l: "Cân bằng caffeine", d: "lượng đang hoạt động và dự báo lúc đi ngủ" },
    ],
    pts: "điểm",
  },
  arch: {
    eyebrow: "Bên dưới lớp vỏ",
    title: "Lõi phân tầng, một cửa BFF duy nhất",
    sub: "Trình duyệt không phải tự tính toán gì. Mỗi màn hình xin BFF một view-model dựng sẵn, và mỗi lần ghi đều trả về dữ liệu mới của cả dashboard lẫn Live Activity chỉ trong một lượt gọi.",
    web: "Web Next.js",
    ios: "iOS native (sắp ra mắt)",
    iosSub: "Dynamic Island & widget",
  },
  pricing: {
    eyebrow: "Bảng giá",
    title: "Gói đơn giản, không phát sinh bất ngờ",
    demo: "Bản xem trước: giá chỉ mang tính minh họa, chưa mở bán",
    popular: "Được chọn nhiều nhất",
    perMonth: "/tháng",
    cta: "Dùng thử bản demo",
    tiers: [
      { n: "Miễn phí", d: "Mọi thứ bạn cần để tìm ra nhịp của mình.", f: ["Đủ 7 loại đồ uống + hệ số bù nước", "Theo dõi caffeine bán thải", "Hẹn giờ nghỉ mắt 20-20-20", "Chuỗi 7 ngày"] },
      { n: "Pro", d: "Dành cho người lúc nào cũng liếc màn hình khóa.", f: ["Mọi thứ trong gói Miễn phí", "Live Activity trên Dynamic Island & màn hình khóa", "Ghi nhanh từ widget màn hình chính", "Tùy chỉnh mục tiêu & giờ ngừng caffeine"] },
      { n: "Nhóm", d: "Tính theo người dùng, dành cho studio và đội dev.", f: ["Mọi thứ trong gói Pro", "Nhắc nghỉ chung cho cả nhóm", "Xu hướng nhịp của nhóm (ẩn danh)", "Hỗ trợ ưu tiên"] },
    ],
  },
  reviews: {
    eyebrow: "Cảm giác khi dùng",
    title: "Nhắc nhẹ nhàng, buổi tối thảnh thơi",
    demo: "Bản xem trước: nhân vật mẫu do nhóm tự viết, không phải đánh giá thật của khách hàng",
    items: [
      { q: "Từ lúc thấy con số caffeine lúc đi ngủ, tôi bỏ hẳn ly cold brew 5 giờ chiều. Ngủ ngon hơn thấy rõ.", who: "Lập trình viên backend", tag: "Nhân vật A" },
      { q: "Dynamic Island thu gọn là lời nhắc duy nhất tôi không vuốt đi. Đến thứ Sáu mắt đỡ mỏi hẳn.", who: "Nhà thiết kế sản phẩm", tag: "Nhân vật B" },
      { q: "Thấy matcha chỉ được tính bằng 0,88 ly nước, tôi mới hiểu vì sao lúc nào mình cũng uống thiếu.", who: "Kỹ sư QA", tag: "Nhân vật C" },
    ],
  },
  faq: { eyebrow: "Hỏi đáp", title: "Những câu hỏi đáng hỏi" },
  footer: { note: "PulseFlow là công cụ xây dựng thói quen lành mạnh, không phải lời khuyên y khoa.", open: "Mở ứng dụng →" },

  phone: {
    islandOff: "Dynamic Island (Live Activity đang tắt)",
    islandAria: (mode) => `Dynamic Island, chế độ ${mode}. Chạm để chuyển.`,
    hydrationAria: (n) => `Lượng nước ${n}%`,
    eyeBreak: "nghỉ mắt",
    weeklyAria: "Các ngày đạt mục tiêu trong tuần",
    weekLetters: ["T2", "T3", "T4", "T5", "T6", "T7", "CN"],
    nextNudge: (m) => `Nhắc uống nước sau ${m} phút`,
    lockDate: "Thứ Hai, 7 tháng 12",
    liveOff: "Live Activity đang tắt",
    energy: "Năng lượng",
    subline: (m, mg) => `Nghỉ mắt sau ${m} phút · ${mg}mg caffeine còn hoạt động`,
    countdown: (m) => `Nghỉ mắt · ${m}p`,
    quickWater: "+250ml nước",
    screens: { app: "Dynamic Island", lock: "Màn hình khóa", home: "Widget" },
    anyApp: "Mở app nào cũng được, PulseFlow vẫn giữ nhịp ở phía trên",
    hydration: "Nước",
    caffeineActive: "Caffeine hoạt động",
    eyeBreakIn: "Nghỉ mắt sau",
  },

  studio: {
    today: "Hôm nay",
    phoneTab: "iPhone Studio",
    openSettings: "Mở cài đặt",
    syncing: "Đang đồng bộ nhịp của bạn…",
    cantReach: "Không kết nối được PulseFlow BFF",
    networkError: (url) => `Không kết nối được PulseFlow BFF tại ${url}`,
    unknownError: "Lỗi không xác định",
    somethingWrong: "Đã có lỗi xảy ra",
    expectedAt: "Địa chỉ cần chạy:",
    startWith: "khởi động bằng",
    retry: "Thử lại",
    backHome: "Về trang chủ",
    energy: "Năng lượng",
    scoreLabel: "Điểm Nhịp Năng Lượng",
    parts: { hydration: "Nước", eye: "Nghỉ mắt", caffeine: "Caffeine" },
    hydration: "Lượng nước",
    poured: "Đã uống",
    stillToGo: "Còn thiếu",
    nextSip: "Nhắc uống tiếp",
    inMin: (n) => `sau ${n} phút`,
    activeCaffeine: "Caffeine đang hoạt động",
    atTime: (t) => `Lúc ${t}`,
    lastSafe: "Ly an toàn cuối",
    loggedToday: "Đã ghi hôm nay",
    decayAria: "Caffeine giảm dần trong 12 giờ tới",
    eyeTitle: "Nghỉ mắt 20-20-20",
    lookAway: "Nhìn xa khoảng 6 m. Thả lỏng mắt.",
    dueNow: "Đến giờ nghỉ mắt rồi",
    untilNext: "đến lần nghỉ tiếp theo",
    breaksAria: (a, b) => `Đã nghỉ ${a}/${b} lần`,
    todayCount: (a, b) => `${a}/${b} hôm nay`,
    cancel: "Hủy",
    startEye: "Bắt đầu nghỉ mắt 20s",
    quickLog: "Ghi nhanh",
    timeline: "Dòng thời gian hôm nay",
    empty: "Chưa ghi gì cả. Bắt đầu bằng một ly nước nhé.",
    absorbed: (v, e) => `${v}ml → hấp thụ ${e}ml`,
    undo: "Hoàn tác",
    undoAria: (l) => `Hoàn tác ${l}`,
    weekly: "Nhịp 7 ngày",
    streak: (n) => `Chuỗi ${n} ngày`,
    studioSub: "Ý tưởng iPhone 18 · dữ liệu từ",
    simulate: "Mô phỏng",
    liveOff: "Live Activity đang tắt",
    water: "+250ml nước",
    espresso: "+Espresso",
    completeEye: "Hoàn thành nghỉ mắt",
    reset: "Đặt lại hôm nay",
    confirmReset: "Xóa toàn bộ đồ uống và lần nghỉ mắt của hôm nay? Cài đặt vẫn giữ nguyên.",
    toastLogged: (ml, name) => `Đã ghi ${ml}ml ${name}`,
    toastEyeLogged: "Đã ghi lần nghỉ mắt. Mắt được thư giãn rồi.",
    toastRemoved: "Đã xóa khỏi hôm nay",
    toastEyeDone: "Đã hoàn thành nghỉ mắt",
    toastReset: "Đã đặt lại hôm nay về 0",
    toastSaved: "Đã lưu cài đặt",
  },
  settings: {
    title: "Cài đặt",
    close: "Đóng cài đặt",
    liveT: "Live Activity & Dynamic Island",
    liveSub: "Hiện nhịp của bạn trên Dynamic Island và màn hình khóa",
    soundT: "Âm thanh",
    soundSub: "Phát tiếng chuông khi hết giờ nghỉ mắt",
    goal: "Mục tiêu nước mỗi ngày",
    cafLimit: "Giới hạn caffeine",
    eyeCycle: "Chu kỳ nghỉ mắt",
    reminder: "Nhắc uống nước",
    minUnit: "phút",
    bedtime: "Giờ đi ngủ",
    bedtimeNote: "Giờ đi ngủ quyết định dự báo caffeine và giờ uống ly an toàn cuối cùng.",
    saving: "Đang lưu…",
    save: "Lưu thay đổi",
  },
};

const DICTS: Record<Lang, Dict> = { en, vi };

interface LanguageCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
  /** Translate an English string that came from the BFF; unknown strings pass through. */
  tr: (s: string) => string;
  /** Display name of a drink, keyed by its type so it follows the UI language. */
  drink: (type: DrinkType, fallback: string) => string;
  /** Locale tag for Intl formatting. */
  locale: string;
}

const Ctx = createContext<LanguageCtx | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("vi");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "vi") setLangState(saved);
    } catch {
      /* storage unavailable */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* storage unavailable */
    }
  }, []);

  const value = useMemo<LanguageCtx>(() => {
    const t = DICTS[lang];
    return {
      lang,
      setLang,
      t,
      tr: (s) => t.srv[s] ?? s,
      drink: (type, fallback) => t.drinks[type] ?? fallback,
      locale: lang === "vi" ? "vi-VN" : "en-US",
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLanguage() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return ctx;
}
