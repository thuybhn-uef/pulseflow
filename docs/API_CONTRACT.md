# Hợp đồng API BFF V2 — PulseFlow + Bé Rái Cá Otti (`docs/API_CONTRACT.md`)

> **Nguồn sự thật duy nhất giữa `frontend/` (Claude Code) và `backend/` (Codex).**
> Phiên bản **V2** áp dụng đầy đủ kết luận từ Hội đồng 3 AI (`docs/COUNCIL_DECISION_V2.md`) và bổ sung linh vật nguyên bản **Otti (Bé Rái Cá Văn Phòng)** cùng hệ thống vỏ sò & phụ kiện.

---

## 1. Quy ước chung

- **Base URL (Local):** `http://localhost:3001`
- **Prefix BFF:** `/bff/v1`
- **CORS:** Cho phép `http://localhost:3000`, `http://127.0.0.1:3000`, `http://localhost:3005`, `http://127.0.0.1:3005` (`GET, POST, PATCH, DELETE, OPTIONS`, headers `Content-Type, x-user-id`).
- **Header định danh (tùy chọn):** `x-user-id: <string>` (mặc định `"demo-user"`).
- **Response Envelope chuẩn (giữ nguyên cấu trúc V1):**
  - Thành công (`200` / `201`): `{ ok: true, data: T, meta: { timestamp, layer: "bff", version: "v1" }, error: null }`
  - Lỗi (`400` / `404` / `500`): `{ ok: false, data: null, meta: { timestamp, layer: "bff", version: "v1" }, error: { code, message, details } }`
  - Mã lỗi: `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `INTERNAL_ERROR` (500).

---

## 2. Danh mục 12 đồ uống miễn phí (Việt Nam + Global) & Công thức Khoa học V2

### 2.1. Drink Catalog (`DrinkType` — 12 món, 100% miễn phí)
Mỗi món có **khẩu phần mặc định riêng (`defaultVolumeMl`)** để bấm 1 chạm luôn ra liều hợp lý (sửa triệt để lỗi Espresso 250ml = 521mg!).

| `type` | `label` | `region` | `hydrationFactor` | `defaultVolumeMl` | `defaultCaffeineMg` | `caffeineRangeMg` | `accentColor` |
|---|---|---|---:|---:|---:|---|---|
| `water` | Pure Water | `global` | `1.00` | `250` | `0` | `[0, 0]` | `#22D3EE` |
| `electrolyte` | Electrolyte Mix | `global` | `1.05` | `350` | `0` | `[0, 0]` | `#34D399` |
| `coconut_water` | Fresh Coconut Water | `vn` | `1.05` | `330` | `0` | `[0, 0]` | `#5EEAD4` |
| `herbal_tea` | Herbal Infusion | `global` | `1.00` | `250` | `0` | `[0, 0]` | `#2DD4BF` |
| `iced_tea_vn` | Vietnamese Iced Tea | `vn` | `0.95` | `300` | `20` | `[10, 35]` | `#A3E635` |
| `green_tea` | Sencha Green Tea | `global` | `0.95` | `250` | `35` | `[25, 50]` | `#84CC16` |
| `matcha` | Matcha Latte | `global` | `0.92` | `240` | `70` | `[55, 85]` | `#4ADE80` |
| `milk_tea` | Boba Milk Tea | `vn` | `0.90` | `400` | `55` | `[35, 80]` | `#F472B6` |
| `ca_phe_sua_da` | Phin Iced Milk Coffee | `vn` | `0.85` | `200` | `150` | `[110, 200]` | `#D97706` |
| `bac_xiu` | Bac Xiu Coffee | `vn` | `0.90` | `220` | `75` | `[50, 105]` | `#FBBF24` |
| `espresso` | Double Espresso | `global` | `0.85` | `60` | `125` | `[100, 150]` | `#F59E0B` |
| `cold_brew` | Cold Brew Coffee | `global` | `0.85` | `250` | `165` | `[130, 210]` | `#FB923C` |

- `effectiveHydrationMl = Math.round(volumeMl * hydrationFactor)` — gọi là **ước tính quy đổi bù nước (estimated hydration equivalent)**, KHÔNG gọi là "hấp thu sinh lý 100%".
- Nếu `customCaffeineMg` không truyền: `caffeineMg = Math.round((volumeMl / defaultVolumeMl) * defaultCaffeineMg)`.

### 2.2. Công thức Caffeine trung thực (3 kịch bản bán rã & cộng dồn tồn dư)
- Mô hình hàm mũ: $C(t) = C_0 \cdot 0.5^{\Delta t / t_{1/2}}$ với 3 kịch bản:
  - `fast3_5h` ($t_{1/2} = 3.5\text{h}$), `typical5h` ($t_{1/2} = 5.0\text{h}$), `slow7h` ($t_{1/2} = 7.0\text{h}$).
- `activeCaffeineMg`: tính theo kịch bản `typical5h` (làm tròn nguyên).
- `activeRangeMg`: `[active_at_3.5h, active_at_7h]` (dải bất định cho Progressive Disclosure).
- `projectedAtBedtimeMg`: ước tính còn lại tại giờ đi ngủ theo `typical5h`.
- `projectedRangeAtBedtimeMg`: `[bedtime_at_3.5h, bedtime_at_7h]`.
- `caffeineStatus` (**tách biệt** tổng nạp ngày và tồn dư lúc ngủ!):
  - `"caution"`: `totalLoggedMg > settings.caffeineLimitMg || projectedAtBedtimeMg > 80`
  - `"moderate"`: không phải caution và `(totalLoggedMg > settings.caffeineLimitMg * 0.75 || projectedAtBedtimeMg > 50)`
  - `"optimal"`: còn lại.
- `safeCutoffTime` (**cộng cả caffeine tồn dư hiện tại!**):
  - Tính giờ muộn nhất trong ngày để uống thêm 1 liều tham chiếu `125 mg` (cộng với tồn dư hiện có) vẫn giảm xuống `<= 50 mg` lúc đi ngủ (`typical5h`). Nếu tồn dư hiện tại đã khiến lúc ngủ `> 50 mg` hoặc đã qua giờ cắt, vẫn trả về `"HH:mm"` hợp lệ kèm cờ `cutoffPassed: boolean`.
- `decayCurve`: 7 điểm cách nhau 2h (`Now, +2h .. +12h`), mỗi điểm `{ hourOffset, label, mg, lowMg, highMg }` (`lowMg` theo `3.5h`, `mg` theo `5h`, `highMg` theo `7h`).

### 2.3. Nhịp theo giờ thức (Time-of-Day Pacing) & Cổng chặn Caffeine
- Giờ thức (`settings.wakeTime`, mặc định `"07:30"`), giờ ngủ (`settings.sleepTime`, mặc định `"23:00"`).
- `pacingFraction = clamp((nowMinutes - wakeMinutes) / plannedAwakeMinutes, 0.08, 1)` (nếu trước giờ thức thì `0.08`).
- `expectedHydrationMl = Math.round(settings.dailyWaterGoalMl * pacingFraction)`.
- `rhythmPercent`:
  - Nếu chưa có log nào trong ngày (`rawVolumeMl === 0 && completedEyeBreaks === 0 && totalLoggedMg === 0`) và `pacingFraction < 0.25`: trạng thái là **`"No Data Yet"`** (không phạt đỏ Low Battery!).
  - Nếu `caffeineStatus === "caution"`: **HARD GATE!** Trạng thái BẮT BUỘC là **`"Caffeine Caution"`**, điểm tối đa bị chặn ở `<= 60` (KHÔNG BAO GIỜ trả `"Peak Flow"`!).
  - Ngược lại tính tiến độ nhịp theo giờ thức (0..100):
    - Hydration pacing (`0..60`): `Math.min(60, Math.round((effectiveHydrationMl / Math.max(250, expectedHydrationMl)) * 60))`
    - Eye-Break pacing (`0..25`): mục tiêu lũy kế theo giờ thức `expectedBreaks = Math.max(1, Math.min(8, Math.round(pacingFraction * 8)))`, `Math.min(25, Math.round((completedEyeBreaks / expectedBreaks) * 25))`
    - Caffeine balance (`0..15`): `15` nếu `optimal`, `8` nếu `moderate`.
    - `state`:
      - `caffeineStatus === "caution"` → `"Caffeine Caution"`
      - chưa có dữ liệu buổi sáng → `"No Data Yet"`
      - `score >= 80` → `"Peak Flow"`
      - `score >= 55` → `"Steady Rhythm"`
      - `score >= 30` → `"Recharge Soon"`
      - `< 30` → `"Low Battery"`

### 2.4. Linh vật Bé Rái Cá Otti (`CompanionViewModel`) & Tủ phụ kiện
- **Cách kiếm Vỏ Sò (`shells`):**
  - Khởi tạo user mới có sẵn **`20` vỏ sò** để người dùng có thể thử mở ngay món phụ kiện đầu tiên và thấy vui lập tức!
  - Mỗi lần log đồ uống hợp lệ: `+5` vỏ sò (tối đa `+40` vỏ sò/ngày từ đồ uống để không khuyến khích uống dồn).
  - Mỗi lần hoàn thành nghỉ mắt 20s: `+10` vỏ sò (tối đa `+80` vỏ sò/ngày).
  - Nếu xóa/undo đồ uống hoặc reset ngày, giữ nguyên vỏ sò & phụ kiện đã mở khóa (không trừng phạt người dùng).
- **Cấp độ Otti (`level`):** `1 + Math.floor(totalEarnedShells / 40)` (`xp = totalEarnedShells % 40`, `nextLevelXp = 40`).
- **Tâm trạng Otti (`mood`):**
  - `caffeineStatus === "caution"` → `"overcaffeinated"` (ôm cốc run nhẹ, mắt thâm quầng!)
  - vừa uống caffeine trong 90 phút gần nhất & không caution → `"zoomies"` (đeo kính hào hứng tăng tốc!)
  - `effectiveHydrationMl >= expectedHydrationMl && effectiveHydrationMl > 0` → `"hydrated"` (bơi tung tăng vui vẻ, bong bóng sáng!)
  - còn lại → `"chill"` (thả nổi bình yên, nhắc nhẹ uống nước)
- **Danh mục phụ kiện (`AccessoryId`):**
  1. `none` — Classic Otti (`0` shells, mở sẵn)
  2. `sunglasses` — Cool Shades (`15` shells)
  3. `headphones` — Dev Headphones (`25` shells)
  4. `bucket_hat` — Beach Bucket Hat (`35` shells)
  5. `leaf_crown` — Lotus Leaf Crown (`50` shells)
  6. `boba_float` — Boba Pool Float (`70` shells)

---

## 3. Shared TypeScript Models (V2)

```ts
export type DrinkType =
  | "water"
  | "electrolyte"
  | "coconut_water"
  | "herbal_tea"
  | "iced_tea_vn"
  | "green_tea"
  | "matcha"
  | "milk_tea"
  | "ca_phe_sua_da"
  | "bac_xiu"
  | "espresso"
  | "cold_brew";

export type AccessoryId =
  | "none"
  | "sunglasses"
  | "headphones"
  | "bucket_hat"
  | "leaf_crown"
  | "boba_float";

export type OttiMood = "chill" | "hydrated" | "zoomies" | "overcaffeinated";

export type EnergyState =
  | "Peak Flow"
  | "Steady Rhythm"
  | "Recharge Soon"
  | "Low Battery"
  | "No Data Yet"
  | "Caffeine Caution";

export interface DrinkCatalogItem {
  type: DrinkType;
  label: string;
  region: "global" | "vn";
  hydrationFactor: number;
  defaultVolumeMl: number;
  defaultCaffeineMg: number;
  caffeineRangeMg: [number, number];
  accentColor: string;
}

export interface AccessoryItem {
  id: AccessoryId;
  label: string;
  costShells: number;
  unlocked: boolean;
  equipped: boolean;
}

export interface CompanionViewModel {
  name: "Otti";
  species: "sea_otter";
  mood: OttiMood;
  level: number;
  xp: number;
  nextLevelXp: number;
  shells: number;
  equippedAccessory: AccessoryId;
  unlockedAccessories: AccessoryId[];
  accessories: AccessoryItem[];
  speechBubble: string;
}

export interface UserSettings {
  dailyWaterGoalMl: number;       // default: 2200 (500..6000)
  caffeineLimitMg: number;        // default: 300 (50..600)
  wakeTime: string;               // "HH:mm", default: "07:30"
  sleepTime: string;              // "HH:mm", default: "23:00"
  eyeBreakIntervalMin: number;    // default: 20 (5..60)
  reminderIntervalMin: number;    // default: 45 (15..180)
  liveActivityEnabled: boolean;   // default: true
  soundEnabled: boolean;          // default: true
  onboardingCompleted: boolean;   // default: false
}

export interface DecayPoint {
  hourOffset: number;
  label: string;
  mg: number;
  lowMg: number;
  highMg: number;
}
```

- `DashboardViewModel` giữ toàn bộ nhóm `energy`, `hydration`, `caffeine`, `eyeBreak`, `weeklyStreak`, `recentIntakes`, `drinkCatalog`, `settings` **và bổ sung**:
  - `companion: CompanionViewModel`
  - trong `hydration`: bổ sung `expectedByNowMl: number`
  - trong `caffeine`: bổ sung `activeRangeMg: [number, number]`, `projectedRangeAtBedtimeMg: [number, number]`, `cutoffPassed: boolean`
  - trong `energy`: `hydrationPoints` (`0..60`), `eyeBreakPoints` (`0..25`), `caffeinePoints` (`0..15`), `state: EnergyState`, `isInsufficientData: boolean`
- `LiveActivityViewModel` bổ sung `companion: { name: "Otti"; mood: OttiMood; equippedAccessory: AccessoryId; shells: number; level: number }` để Dynamic Island, Lock Screen & Widget hiển thị Otti trực tiếp!

---

## 4. Danh sách Endpoints BFF (`/bff/v1/*`)

Giữ nguyên 9 endpoints V1 + nâng cấp nhẹ và thêm **1 endpoint phụ kiện cho Otti**:

1. `GET /bff/v1/health` → `{ status: "healthy", service: "pulseflow-bff", layers: { ... } }`
2. `GET /bff/v1/landing` → `{ brand, drinkCatalog, previewLiveActivity, architectureSummary, faqs }`
3. `GET /bff/v1/dashboard` → `DashboardViewModel` (kèm `companion`)
4. `GET /bff/v1/live-activity` → `LiveActivityViewModel` (kèm `companion`)
5. `POST /bff/v1/intakes` → body `{ drinkType, volumeMl, customCaffeineMg?, loggedAt? }` → `201` `{ intake, shellsEarned, dashboard, liveActivity }`
6. `DELETE /bff/v1/intakes/:id` → `200` `{ deletedId, dashboard, liveActivity }`
7. `POST /bff/v1/eye-breaks/complete` → body `{ durationSec? }` → `201` `{ eyeBreak, shellsEarned, dashboard, liveActivity }`
8. `PATCH /bff/v1/settings` → partial `UserSettings` (bao gồm `wakeTime`, `onboardingCompleted`) → `200` `{ settings, dashboard, liveActivity }`
9. `POST /bff/v1/day/reset` → `200` `{ reset: true, dashboard, liveActivity }` *(giữ nguyên `settings` + vỏ sò/phụ kiện của Otti)*
10. **`POST /bff/v1/companion/accessories`** *(MỚI trong V2)*:
    - Request Body: `{ "action": "unlock" | "equip", "accessoryId": AccessoryId }`
    - `unlock`: trừ `costShells` nếu đủ sò và mở khóa + tự động trang bị luôn (nếu không đủ sò trả `400 VALIDATION_ERROR` với message `"Not enough shells"`).
    - `equip`: trang bị phụ kiện đã mở khóa (nếu chưa mở trả `400 VALIDATION_ERROR`).
    - Response `200`: `{ companion, dashboard, liveActivity }`
