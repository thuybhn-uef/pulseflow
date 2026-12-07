# Hợp đồng API BFF — PulseFlow (`docs/API_CONTRACT.md`)

> **Nguồn sự thật duy nhất giữa `frontend/` (Claude Code) và `backend/` (Codex).**
> Mọi thay đổi URL, trường JSON hoặc mã lỗi phải đi qua Coordinator (Antigravity).

---

## 1. Quy ước chung

- **Base URL (Local):** `http://localhost:3001`
- **Prefix BFF:** `/bff/v1`
- **CORS:** Cho phép `http://localhost:3000` và `http://127.0.0.1:3000` (các methods `GET, POST, PATCH, DELETE, OPTIONS`).
- **Header định danh người dùng (tùy chọn):** `x-user-id: <string>` — nếu không gửi, BFF mặc định dùng `"demo-user"`.
- **Content-Type:** `application/json; charset=utf-8`

### Response Envelope chuẩn

**Thành công (`200` / `201`):**
```json
{
  "ok": true,
  "data": {},
  "meta": {
    "timestamp": "2026-12-07T09:55:00.000Z",
    "layer": "bff",
    "version": "v1"
  },
  "error": null
}
```

**Lỗi (`400` / `404` / `500`):**
```json
{
  "ok": false,
  "data": null,
  "meta": {
    "timestamp": "2026-12-07T09:55:00.000Z",
    "layer": "bff",
    "version": "v1"
  },
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human readable error message",
    "details": []
  }
}
```

Mã lỗi chuẩn: `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `INTERNAL_ERROR` (500).

---

## 2. Danh mục đồ uống & Công thức Domain chuẩn (Backend tính, Frontend hiển thị)

### 2.1. Drink Catalog (`DrinkType`)
| `type` | `label` | `hydrationFactor` | `defaultVolumeMl` | `caffeineMgPer250ml` | `accentColor` |
|---|---|---:|---:|---:|---|
| `water` | Pure Water | `1.00` | `250` | `0` | `#22D3EE` |
| `electrolyte` | Electrolyte Mix | `1.15` | `350` | `0` | `#34D399` |
| `herbal_tea` | Herbal Infusion | `1.00` | `250` | `0` | `#2DD4BF` |
| `green_tea` | Sencha Green Tea | `0.90` | `250` | `35` | `#84CC16` |
| `matcha` | Ceremonial Matcha | `0.88` | `200` | `70` | `#4ADE80` |
| `espresso` | Double Espresso | `0.80` | `60` | `125` | `#F59E0B` |
| `cold_brew` | Cold Brew Coffee | `0.82` | `250` | `165` | `#FB923C` |

*(Ghi chú: với `espresso` mặc định `60ml` = `125mg` caffeine; công thức chung nếu không truyền `customCaffeineMg`: `caffeineMg = Math.round((volumeMl / defaultVolumeMl) * defaultCaffeineMg)` với `defaultCaffeineMg` của bảng trên là: `water: 0`, `electrolyte: 0`, `herbal_tea: 0`, `green_tea: 35`, `matcha: 70`, `espresso: 125`, `cold_brew: 165`.)*

### 2.2. Công thức Domain bắt buộc
1. **Effective Hydration:**
   `effectiveHydrationMl = Math.round(volumeMl * hydrationFactor)`
2. **Caffeine Active & Decay (Half-life = 5 giờ):**
   - Với mỗi lần uống caffeine `c0` vào thời điểm `t_intake`, tại thời điểm `t >= t_intake`:
     `remaining(t) = c0 * Math.pow(0.5, elapsedHours / 5)`
   - `activeCaffeineMg = Math.round(sum(remaining(now)))`
   - `projectedAtBedtimeMg`: tổng caffeine còn lại tại giờ đi ngủ (`settings.sleepTime`, định dạng `"HH:mm"`, mặc định `"23:00"`).
   - `caffeineStatus`:
     - `"optimal"`: `activeCaffeineMg <= dailyLimit * 0.75 && projectedAtBedtimeMg <= 50`
     - `"moderate"`: `activeCaffeineMg <= dailyLimit && projectedAtBedtimeMg <= 80`
     - `"caution"`: vượt ngưỡng trên
   - `decayCurve`: mảng 7 điểm cách nhau 2 giờ tính từ hiện tại (`+0h, +2h, +4h, +6h, +8h, +10h, +12h`), mỗi điểm `{ hourOffset: number, label: string, mg: number }`.
3. **Eye-Break 20-20-20:**
   - Mục tiêu trong ngày (8 tiếng làm việc): `targetBreaks = 8`.
   - `nextBreakInSec`: số giây còn lại từ lần nghỉ gần nhất (hoặc đầu phiên) theo `settings.eyeBreakIntervalMin` (mặc định `20` phút), tối thiểu `0`.
4. **Energy Rhythm Score (0–100):**
   - Thành phần Hydration (`0..50` điểm): `Math.min(50, Math.round((effectiveHydrationMl / dailyWaterGoalMl) * 50))`
   - Thành phần Eye-Break (`0..25` điểm): `Math.min(25, Math.round((completedEyeBreaks / 8) * 25))`
   - Thành phần Caffeine Balance (`0..25` điểm): `25` nếu `optimal`, `16` nếu `moderate`, `6` nếu `caution`.
   - Tổng: `score = clamp(0, 100, hydrationPts + eyePts + caffeinePts)`
   - `state`:
     - `score >= 80`: `"Peak Flow"`
     - `score >= 55`: `"Steady Rhythm"`
     - `score >= 30`: `"Recharge Soon"`
     - `score < 30`: `"Low Battery"`

---

## 3. Shared TypeScript Models (Shape chuẩn của BFF Response)

```ts
export type DrinkType =
  | "water"
  | "electrolyte"
  | "herbal_tea"
  | "green_tea"
  | "matcha"
  | "espresso"
  | "cold_brew";

export interface DrinkCatalogItem {
  type: DrinkType;
  label: string;
  hydrationFactor: number;
  defaultVolumeMl: number;
  defaultCaffeineMg: number;
  accentColor: string;
}

export interface UserSettings {
  dailyWaterGoalMl: number;       // default: 2400 (min 500, max 6000)
  caffeineLimitMg: number;        // default: 300 (min 50, max 600)
  sleepTime: string;              // "HH:mm", default: "23:00"
  eyeBreakIntervalMin: number;    // default: 20 (min 5, max 60)
  reminderIntervalMin: number;    // default: 45 (min 15, max 180)
  liveActivityEnabled: boolean;   // default: true
  soundEnabled: boolean;          // default: true
}

export interface IntakeRecord {
  id: string;
  drinkType: DrinkType;
  label: string;
  volumeMl: number;
  effectiveHydrationMl: number;
  caffeineMg: number;
  accentColor: string;
  loggedAt: string;               // ISO-8601
}

export interface DecayPoint {
  hourOffset: number;
  label: string;                  // e.g. "Now", "+2h", "+4h"
  mg: number;
}

export interface WeeklyStreakDay {
  date: string;                   // "YYYY-MM-DD"
  dayLabel: string;               // "Mon".."Sun"
  hydrationPct: number;           // 0..100+
  goalMet: boolean;
  isToday: boolean;
}

export interface DashboardViewModel {
  energy: {
    score: number;                // 0..100
    state: "Peak Flow" | "Steady Rhythm" | "Recharge Soon" | "Low Battery";
    hydrationPoints: number;      // 0..50
    eyeBreakPoints: number;       // 0..25
    caffeinePoints: number;       // 0..25
    nextActionTip: string;
  };
  hydration: {
    rawVolumeMl: number;
    effectiveHydrationMl: number;
    goalMl: number;
    percent: number;              // 0..100 (capped at 100 for progress bar)
    remainingMl: number;
    nextReminderInMin: number;
  };
  caffeine: {
    totalLoggedMg: number;
    activeCaffeineMg: number;
    limitMg: number;
    projectedAtBedtimeMg: number;
    sleepTime: string;
    safeCutoffTime: string;       // "HH:mm" recommended last coffee time
    status: "optimal" | "moderate" | "caution";
    decayCurve: DecayPoint[];
  };
  eyeBreak: {
    completedToday: number;
    targetToday: number;          // 8
    intervalMin: number;
    nextBreakInSec: number;
    lastBreakAt: string | null;
  };
  weeklyStreak: WeeklyStreakDay[];
  recentIntakes: IntakeRecord[];
  drinkCatalog: DrinkCatalogItem[];
  settings: UserSettings;
}

export interface LiveActivityViewModel {
  enabled: boolean;
  updatedAt: string;
  dynamicIsland: {
    minimal: {
      hydrationPct: number;
      accentColor: string;
      statusIcon: "drop" | "bolt" | "eye";
    };
    compact: {
      leadingText: string;        // e.g. "62%"
      trailingText: string;       // e.g. "18m" (next eye break or drink countdown)
      progress: number;           // 0..1
      accentColor: string;
    };
    expanded: {
      title: string;              // "PulseFlow Rhythm"
      energyScore: number;
      energyState: string;
      effectiveHydrationMl: number;
      goalMl: number;
      hydrationPct: number;
      activeCaffeineMg: number;
      caffeineStatus: "optimal" | "moderate" | "caution";
      nextEyeBreakMin: number;
      nextDrinkReminderMin: number;
      weeklyCompletedDays: boolean[]; // 7 booleans Mon..Sun
      quickActionLabel: string;   // "+250ml Water"
    };
  };
  lockScreen: {
    headline: string;             // e.g. "1,480 / 2,400 ml · Peak Flow"
    subline: string;              // e.g. "Next eye break in 14m · 78mg caffeine active"
    hydrationPct: number;
    energyScore: number;
    nextBreakMin: number;
    caffeineMg: number;
    theme: "frosted-obsidian";
  };
  homeWidget: {
    hydrationPct: number;
    effectiveHydrationMl: number;
    goalMl: number;
    energyScore: number;
    nextCountdownLabel: string;   // e.g. "Eye break · 14m"
    quickLogDrink: {
      drinkType: "water";
      volumeMl: 250;
      label: "+250ml";
    };
  };
}
```

---

## 4. Danh sách Endpoints BFF (`/bff/v1/*`)

### 4.1. `GET /bff/v1/health`
Kiểm tra tình trạng sống của cả 4 tầng.
- **Response `200`:**
  ```json
  {
    "ok": true,
    "data": {
      "status": "healthy",
      "service": "pulseflow-bff",
      "layers": {
        "bff": "ready",
        "application": "ready",
        "domain": "ready",
        "infrastructure": "sqlite-ready"
      }
    },
    "meta": { "timestamp": "...", "layer": "bff", "version": "v1" },
    "error": null
  }
  ```

### 4.2. `GET /bff/v1/landing`
Trả về dữ liệu tổng hợp riêng cho Landing Page `/`.
- **Response `200`:** `data` chứa:
  ```ts
  {
    brand: { name: "PulseFlow"; tagline: string; version: string };
    drinkCatalog: DrinkCatalogItem[];
    previewLiveActivity: LiveActivityViewModel;
    architectureSummary: Array<{ layer: string; role: string }>;
    faqs: Array<{ question: string; answer: string }>;
  }
  ```

### 4.3. `GET /bff/v1/dashboard`
Trả về toàn bộ `DashboardViewModel` cho `/app`.
- **Response `200`:** `data: DashboardViewModel`

### 4.4. `GET /bff/v1/live-activity`
Trả về `LiveActivityViewModel` tối ưu gọn nhẹ cho Dynamic Island, Lock Screen & Widget.
- **Response `200`:** `data: LiveActivityViewModel`

### 4.5. `POST /bff/v1/intakes`
Ghi nhận một lần uống mới.
- **Request Body:**
  ```json
  {
    "drinkType": "water",
    "volumeMl": 250,
    "customCaffeineMg": 0
  }
  ```
  - `drinkType`: bắt buộc, 1 trong 7 giá trị `DrinkType`.
  - `volumeMl`: bắt buộc, số nguyên `20..2000`.
  - `customCaffeineMg`: tùy chọn, số nguyên `0..600`.
- **Response `201`:**
  ```ts
  {
    intake: IntakeRecord;
    dashboard: DashboardViewModel;
    liveActivity: LiveActivityViewModel;
  }
  ```

### 4.6. `DELETE /bff/v1/intakes/:id`
Xóa (Undo) một bản ghi đồ uống. Trả `404 NOT_FOUND` nếu không tồn tại.
- **Response `200`:**
  ```ts
  {
    deletedId: string;
    dashboard: DashboardViewModel;
    liveActivity: LiveActivityViewModel;
  }
  ```

### 4.7. `POST /bff/v1/eye-breaks/complete`
Ghi nhận hoàn thành 1 lượt nghỉ mắt 20-20-20.
- **Request Body:**
  ```json
  {
    "durationSec": 20
  }
  ```
  - `durationSec`: tùy chọn (mặc định `20`, số nguyên `5..300`).
- **Response `201`:**
  ```ts
  {
    eyeBreak: { id: string; durationSec: number; completedAt: string };
    dashboard: DashboardViewModel;
    liveActivity: LiveActivityViewModel;
  }
  ```

### 4.8. `PATCH /bff/v1/settings`
Cập nhật một hoặc nhiều trường trong `UserSettings` (partial update).
- **Request Body:** bất kỳ tập con hợp lệ nào của `UserSettings`.
- **Response `200`:**
  ```ts
  {
    settings: UserSettings;
    dashboard: DashboardViewModel;
    liveActivity: LiveActivityViewModel;
  }
  ```

### 4.9. `POST /bff/v1/day/reset`
Xóa toàn bộ log uống nước và nghỉ mắt trong ngày hôm nay của user hiện tại (giữ nguyên `UserSettings`) để tiện test/demo animation từ 0%.
- **Response `200`:**
  ```ts
  {
    reset: true,
    dashboard: DashboardViewModel;
    liveActivity: LiveActivityViewModel;
  }
  ```
