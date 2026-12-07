# Hợp đồng API BFF V3 — PulseFlow Desk Focus Companion + Bé Rái Cá Otti (`docs/API_CONTRACT.md`)

> **Nguồn sự thật duy nhất giữa `frontend/` (Claude Code) và `backend/` (Codex).**
> **V3** mở rộng tương thích ngược từ V2: giữ nguyên 10 endpoints V2 và bổ sung **Phiên Tập Trung (Focus Timer)**, **Top 3 Việc Hôm Nay (Daily Tasks)** và **Ước lượng Lượng Đường (Sugar Crash)** cho 12 món đồ uống Việt Nam + Global.

---

## 1. Quy ước chung (Giữ nguyên từ V2)

- **Base URL:** `http://localhost:3001` | **Prefix:** `/bff/v1`
- **CORS:** `http://localhost:3000`, `http://127.0.0.1:3000`, `http://localhost:3005`, `http://127.0.0.1:3005` (`GET, POST, PATCH, DELETE, OPTIONS`, headers `Content-Type, x-user-id`).
- **Header:** `x-user-id` (tùy chọn, mặc định `"demo-user"`).
- **Envelope:** `{ ok: true, data: T, meta: { timestamp, layer: "bff", version: "v1" }, error: null }` và lỗi `{ ok: false, data: null, meta, error: { code, message, details } }`.

---

## 2. Mở rộng Domain V3 (Tương thích ngược 100% với V2)

### 2.1. Bổ sung Ước lượng Lượng Đường (`defaultSugarG`, `sugarRangeG`) cho 12 món đồ uống
Giữ nguyên toàn bộ trường V2 trong `DrinkCatalogItem` và **bổ sung 2 trường mới**:

| `type` | `defaultVolumeMl` | `defaultCaffeineMg` | `defaultSugarG` | `sugarRangeG` |
|---|---:|---:|---:|---|
| `water` | `250` | `0` | `0` | `[0, 0]` |
| `electrolyte` | `350` | `0` | `8` | `[0, 14]` |
| `coconut_water` | `330` | `0` | `12` | `[8, 16]` |
| `herbal_tea` | `250` | `0` | `0` | `[0, 0]` |
| `iced_tea_vn` | `300` | `20` | `0` | `[0, 0]` |
| `green_tea` | `250` | `35` | `0` | `[0, 0]` |
| `matcha` | `240` | `70` | `14` | `[6, 22]` |
| `milk_tea` | `400` | `55` | `36` | `[22, 48]` |
| `ca_phe_sua_da` | `200` | `150` | `24` | `[16, 32]` |
| `bac_xiu` | `220` | `75` | `28` | `[20, 38]` |
| `espresso` | `60` | `125` | `0` | `[0, 0]` |
| `cold_brew` | `250` | `165` | `0` | `[0, 0]` |

- `IntakeRecord` bổ sung `sugarG: number` (mặc định tính tỷ lệ `Math.round((volumeMl / defaultVolumeMl) * defaultSugarG)`, hoặc nhận `customSugarG` `0..150` từ `POST /bff/v1/intakes`).
- `DashboardViewModel` bổ sung khối **`sugar`**:
  ```ts
  sugar: {
    totalSugarG: number;
    limitG: number; // default reference 36g/day (WHO/AHA reference estimate)
    status: "low" | "moderate" | "crash_risk"; // low: <= 18, moderate: 19..36, crash_risk: > 36
  }
  ```

### 2.2. Phiên Tập Trung (`FocusSession`) & Top 3 Việc Hôm Nay (`DailyTask`)
- **`FocusSessionRecord`:** `{ id: string; durationMin: number; taskId: string | null; taskTitle: string | null; completedAt: string }`
  - Hoàn thành 1 phiên tập trung (`POST /bff/v1/focus/complete`): thưởng `+15` vỏ sò (trần `+90` vỏ sò/ngày từ Focus, lưu hạn mức ngày riêng giống đồ uống/nghỉ mắt để Reset/Undo không bị exploit).
  - Nếu có truyền `taskId` tồn tại của user: cộng dồn `durationMin` vào `task.focusMinutes`; nếu `markTaskDone === true` và task chưa `done` thì đánh dấu `done = true` (và cộng thêm thưởng hoàn thành task `+15` vỏ sò nếu chưa vượt trần task).
- **`DailyTaskRecord`:** `{ id: string; title: string; done: boolean; focusMinutes: number; createdAt: string; completedAt: string | null }`
  - Tối đa **3 việc trong ngày hôm nay** (nếu đã đủ 3 việc trong ngày mà tạo thêm → trả `400 VALIDATION_ERROR` với message `"Maximum 3 daily focus tasks reached"`).
  - Đánh dấu hoàn thành 1 việc (`PATCH /bff/v1/tasks/:id` với `done: true` lần đầu): thưởng `+15` vỏ sò (trần `+45` vỏ sò/ngày từ Tasks).
- **`DashboardViewModel` bổ sung 2 khối mới:**
  ```ts
  focus: {
    completedSessionsToday: number;
    totalFocusMinutesToday: number;
    recentSessions: FocusSessionRecord[];
  };
  tasks: DailyTaskRecord[]; // tối đa 3 việc hôm nay, sắp xếp theo createdAt tăng dần
  ```
- **`LiveActivityViewModel` bổ sung vào `expanded`:**
  - `focusMinutesToday: number`
  - `tasksCompleted: number`
  - `tasksTotal: number`
  - `sugarG: number`
  - `sugarStatus: "low" | "moderate" | "crash_risk"`
- **`POST /bff/v1/day/reset`:** Xóa thêm `focus_sessions` và `daily_tasks` của ngày hôm nay (vẫn giữ nguyên `settings`, vỏ sò, phụ kiện đã mở khóa và trần thưởng sò ngày).

---

## 3. Danh sách đầy đủ 14 Endpoints BFF (`/bff/v1/*`)

Giữ nguyên 10 endpoints V2:
1. `GET /bff/v1/health`
2. `GET /bff/v1/landing`
3. `GET /bff/v1/dashboard` *(trả thêm `sugar`, `focus`, `tasks`)*
4. `GET /bff/v1/live-activity` *(trả thêm thống kê focus/tasks/sugar trong `expanded`)*
5. `POST /bff/v1/intakes` *(bổ sung optional `customSugarG?: number` `0..150`)* → `201 { intake, shellsEarned, dashboard, liveActivity }`
6. `DELETE /bff/v1/intakes/:id` → `200 { deletedId, dashboard, liveActivity }`
7. `POST /bff/v1/eye-breaks/complete` *(dùng chung cho cả nghỉ mắt 20s và giãn cổ vai gáy 45s với `durationSec: 5..300`)* → `201 { eyeBreak, shellsEarned, dashboard, liveActivity }`
8. `PATCH /bff/v1/settings` → `200 { settings, dashboard, liveActivity }`
9. `POST /bff/v1/day/reset` → `200 { reset: true, dashboard, liveActivity }`
10. `POST /bff/v1/companion/accessories` → `200 { companion, dashboard, liveActivity }`

**4 Endpoints MỚI trong V3:**
11. **`POST /bff/v1/focus/complete`**
    - Body: `{ durationMin: number (1..120), taskId?: string, taskTitle?: string (max 120), markTaskDone?: boolean }`
    - Response `201`: `{ focusSession: FocusSessionRecord, shellsEarned: number, dashboard, liveActivity }`
12. **`POST /bff/v1/tasks`**
    - Body: `{ title: string (trim, 1..120) }`
    - Response `201`: `{ task: DailyTaskRecord, dashboard, liveActivity }` *(trả `400 VALIDATION_ERROR` nếu đã có 3 việc hôm nay)*
13. **`PATCH /bff/v1/tasks/:id`**
    - Body: `{ title?: string (1..120), done?: boolean }`
    - Response `200`: `{ task: DailyTaskRecord, shellsEarned: number, dashboard, liveActivity }` *(trả `404 NOT_FOUND` nếu không tồn tại)*
14. **`DELETE /bff/v1/tasks/:id`**
    - Response `200`: `{ deletedId: string, dashboard, liveActivity }` *(trả `404 NOT_FOUND` nếu không tồn tại)*
