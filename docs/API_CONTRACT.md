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


---

## 4. Hợp đồng Xác thực & Tài khoản V4 (Guest-to-User Merge + Email/Password + Google & Facebook OAuth 2.0)

### 4.1. Cơ chế Phiên & Cô lập Người dùng (`pf_session` HttpOnly Cookie)
- **Cookie phiên:** `pf_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=2592000`, `Secure` khi `NODE_ENV=production` hoặc `PUBLIC_API_URL` là `https://`). Ký HMAC-SHA256 bằng `AUTH_SESSION_SECRET`.
- **CORS:** Bật `credentials: true` cho danh sách origins (`http://localhost:3000`, `http://127.0.0.1:3000`, `http://localhost:3005`, `http://127.0.0.1:3005`, và thêm từ env `CORS_ORIGINS` phân tách bằng dấu phẩy).
- **Frontend:** Mọi `fetch()` tới BFF BẮT BUỘC đặt `credentials: "include"`.
- **Phân giải người dùng ở BFF:**
  1. Nếu có cookie `pf_session` hợp lệ → dùng `session.userId` (`isGuest: session.isGuest`).
  2. Nếu không có cookie nhưng có header `x-user-id` và `NODE_ENV !== "production"` (và `ALLOW_DEV_USER_HEADER !== "false"`) → giữ tương thích ngược cho bộ test tự động V1–V3.
  3. Nếu không có cả hai (trình duyệt mới mở lần đầu) → BFF tự sinh `guest_<uuid>`, đặt cookie `pf_session` (`isGuest: true`) và trả dữ liệu riêng cho khách đó!
- **Mã lỗi bổ sung:** `UNAUTHORIZED` (401), `CONFLICT` (409).

### 4.2. Kiểu dữ liệu Auth (`AuthViewModel`)
```ts
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  providers: Array<"password" | "google" | "facebook">;
  createdAt: string;
}

export interface AuthMeResponse {
  authenticated: boolean;
  isGuest: boolean;
  guestId: string | null;
  user: AuthUser | null;
  providers: {
    google: { enabled: boolean; loginUrl: string };
    facebook: { enabled: boolean; loginUrl: string };
  };
}
```

### 4.3. 7 Endpoints Auth MỚI trong V4 (`/bff/v1/auth/*`)
15. **`GET /bff/v1/auth/me`**
    - Response `200`: `AuthMeResponse` (nếu là trình duyệt mới chưa có cookie, tự cấp guest cookie `pf_session` luôn).
16. **`POST /bff/v1/auth/register`**
    - Body: `{ name: string (trim, 1..80), email: string (valid email, normalized lowercase), password: string (8..128) }`
    - Hash mật khẩu bằng Node built-in `crypto.scrypt` + random 16-byte salt (KHÔNG lưu plain text!).
    - Nếu request đang mang guest cookie (`guest_<uuid>`), **tự động gộp toàn bộ dữ liệu khách** (`intakes`, `eye_breaks`, `focus_sessions`, `daily_tasks`, `companion_state` vỏ sò + phụ kiện mở khóa, `settings`) sang tài khoản mới trong 1 transaction!
    - Đặt cookie `pf_session` cho tài khoản thật.
    - Response `201`: `{ user: AuthUser, mergedFromGuest: boolean, dashboard: DashboardViewModel, liveActivity: LiveActivityViewModel }`
    - Trả `409 CONFLICT` (`"Email is already registered"`) nếu email đã tồn tại.
17. **`POST /bff/v1/auth/login`**
    - Body: `{ email: string, password: string }`
    - So sánh mật khẩu bằng `crypto.timingSafeEqual`. Nếu đang mang guest cookie có dữ liệu, tự động gộp dữ liệu khách vào tài khoản vừa đăng nhập (`mergedFromGuest: boolean`).
    - Đặt cookie `pf_session` cho tài khoản thật.
    - Response `200`: `{ user: AuthUser, mergedFromGuest: boolean, dashboard: DashboardViewModel, liveActivity: LiveActivityViewModel }`
    - Trả `401 UNAUTHORIZED` (`"Invalid email or password"`) nếu sai.
18. **`POST /bff/v1/auth/logout`**
    - Xóa cookie `pf_session` (`Max-Age=0`).
    - Response `200`: `{ loggedOut: true }`
19. **`GET /bff/v1/auth/google`** & **`GET /bff/v1/auth/google/callback`**
    - Đọc `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PUBLIC_API_URL` (mặc định `http://localhost:3001`), `PUBLIC_APP_URL` (mặc định `http://localhost:3005`).
    - Nếu chưa cấu hình key: chuyển hướng về `${PUBLIC_APP_URL}/login?oauth_error=google_not_configured` (hoặc trả JSON `400 VALIDATION_ERROR` nếu client gửi `Accept: application/json`).
    - Khi đã có key: tạo `state` ngẫu nhiên lưu trong `HttpOnly` cookie `pf_oauth_state` (10 phút) kèm `guestId`, redirect sang `https://accounts.google.com/o/oauth2/v2/auth` (`scope=openid email profile`). Callback kiểm tra `state`, đổi `code` lấy token, lấy profile từ Google, tạo/liên kết `users` + `oauth_accounts`, gộp dữ liệu guest, đặt cookie `pf_session` và redirect về `${PUBLIC_APP_URL}/app?auth=google_ok`.
20. **`GET /bff/v1/auth/facebook`** & **`GET /bff/v1/auth/facebook/callback`**
    - Tương tự Google OAuth 2.0 với `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `https://www.facebook.com/v21.0/dialog/oauth` (`scope=public_profile,email`), đổi token qua `https://graph.facebook.com/v21.0/oauth/access_token`, lấy profile `https://graph.facebook.com/me?fields=id,name,email,picture.type(large)`, gộp dữ liệu guest, đặt cookie `pf_session` và redirect về `${PUBLIC_APP_URL}/app?auth=facebook_ok`.

---

## 5. Hợp đồng Xác minh Email OTP & Quên mật khẩu V5

### 5.1. Gửi Email thật (SMTP Gmail / Resend) & Chế độ Dev Preview
- Backend chọn cổng gửi thư tự động theo biến môi trường trong `backend/.env`:
  1. **Resend (`RESEND_API_KEY`):** Gửi email HTML qua `https://api.resend.com/emails` (`delivery: "sent"`).
  2. **SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, hỗ trợ Gmail App Password `smtp.gmail.com:465`):** Gửi email HTML qua `nodemailer` (`delivery: "sent"`).
  3. **Dev Preview (khi chưa cấu hình cả hai trong môi trường dev):** Lưu OTP băm HMAC-SHA256 vào SQLite (`email_otps`, hiệu lực 10 phút, tối đa 5 lần nhập sai, giãn cách gửi lại 60 giây), in mã 6 số ra log server và trả thêm `delivery: "dev_preview"`, `devPreviewCode: "123456"` (chỉ khi `NODE_ENV !== "production"` và `MAIL_DEV_PREVIEW !== "false"`). Khi đã cấu hình SMTP/Resend thật → `delivery: "sent"` và **không bao giờ** trả `devPreviewCode`.
- **Mã lỗi bổ sung:** `EMAIL_NOT_VERIFIED` (403), `RATE_LIMITED` (429).
- **Mở rộng `AuthUser` & `AuthMeResponse`:**
  - `AuthUser` có thêm `emailVerified: boolean` (tài khoản OAuth và tài khoản cũ trước migration V5 mặc định `true`).
  - `AuthMeResponse` có thêm:
    ```ts
    emailDelivery: {
      configured: boolean;
      provider: "resend" | "smtp" | "dev_preview";
    };
    ```
- **Quy tắc hiển thị OAuth trên UI:** Frontend **chỉ hiển thị** nút Google / Facebook (và đường ngăn `hoặc tiếp tục với`) cho những provider có `enabled === true`. Khi chưa gắn key Google/Facebook, UI gọn sạch tuyệt đối không hiện nút bị khóa.

### 5.2. Thay đổi & Endpoints MỚI trong V5
- **`POST /bff/v1/auth/register`** *(cập nhật V5 — yêu cầu xác minh OTP 6 số)*:
  - Body: `{ name: string (1..80), email: string, password: string (8..128) }`
  - Nếu email đã tồn tại **và đã xác minh** → trả `409 CONFLICT`.
  - Nếu email chưa tồn tại (hoặc đã tạo nhưng chưa xác minh) → lưu/cập nhật bản ghi user với `email_verified_at = NULL`, tạo mã OTP 6 số (`purpose = 'verify_email'`, TTL 10 phút), gửi email thật (hoặc dev preview). **Chưa** đặt cookie đăng nhập cho user mới (giữ nguyên guest cookie để bước verify gộp dữ liệu!).
  - Response `201`:
    ```ts
    {
      verificationRequired: true,
      email: string,
      expiresInSec: number, // 600
      cooldownSec: number,  // 60
      delivery: "sent" | "dev_preview",
      devPreviewCode?: string
    }
    ```
- **`POST /bff/v1/auth/verify-email`** *(MỚI)*:
  - Body: `{ email: string, code: string (6 digits) }`
  - Kiểm tra mã OTP (`purpose = 'verify_email'`), tăng `attempts` nếu sai (quá 5 lần → hết hiệu lực, trả `400 VALIDATION_ERROR`).
  - Nếu đúng: đánh dấu `users.email_verified_at = now`, đánh dấu OTP đã dùng, **gộp toàn bộ dữ liệu Guest (Otti, vỏ sò, nước, tập trung, task)** vào tài khoản trong 1 transaction, đặt cookie `pf_session`.
  - Response `200`: `{ user: AuthUser, mergedFromGuest: boolean, dashboard: DashboardViewModel, liveActivity: LiveActivityViewModel }`
- **`POST /bff/v1/auth/resend-verification`** *(MỚI)*:
  - Body: `{ email: string }`
  - Giới hạn giãn cách 60 giây (`429 RATE_LIMITED` kèm `retryAfterSec` nếu bấm liên tục).
  - Nếu tài khoản chưa xác minh tồn tại → gửi mã OTP 6 số mới.
  - Response `200`: `{ sent: true, expiresInSec: 600, cooldownSec: 60, delivery: "sent" | "dev_preview", devPreviewCode?: string }`
- **`POST /bff/v1/auth/login`** *(cập nhật V5)*:
  - Nếu đúng email + mật khẩu nhưng `email_verified_at === null` → trả `403 EMAIL_NOT_VERIFIED` (`"Email is not verified yet"`). Frontend chuyển thẳng sang màn hình nhập mã OTP 6 số kèm nút gửi lại mã.
  - Nếu đã xác minh → giữ nguyên V4 (`200 { user, mergedFromGuest, dashboard, liveActivity }` + đặt cookie `pf_session`).
- **`POST /bff/v1/auth/forgot-password`** *(MỚI)*:
  - Body: `{ email: string }`
  - Nếu email đã đăng ký → áp dụng cooldown 60 giây (`429 RATE_LIMITED`), tạo OTP 6 số (`purpose = 'reset_password'`, TTL 10 phút) và gửi email đặt lại mật khẩu. Nếu email không tồn tại → vẫn trả `200` ẩn danh (chống dò email), không gửi mail và không có `devPreviewCode`.
  - Response `200`: `{ sent: true, expiresInSec: 600, cooldownSec: 60, delivery: "sent" | "dev_preview", devPreviewCode?: string }`
- **`POST /bff/v1/auth/reset-password`** *(MỚI)*:
  - Body: `{ email: string, code: string (6 digits), newPassword: string (8..128) }`
  - Kiểm tra mã OTP (`purpose = 'reset_password'`, tối đa 5 lần thử).
  - Nếu đúng: cập nhật `password_hash` bằng `scrypt` mới, đánh dấu `email_verified_at` nếu còn null, tiêu thụ OTP.
  - Response `200`: `{ reset: true }`

---

## 6. Hợp đồng Tiến trình, Điểm danh, Chuỗi/Mất chuỗi, Nhiệm vụ XP & Giới hạn Khách V7

### 6.1. Quyền lợi Thành viên vs Giới hạn Khách (`isGuest === true`)
- **Khách** dùng miễn phí thoải mái trên trình duyệt hiện tại: rót nước/đồ uống, tập trung sâu, Top-3 việc, âm thanh nền, nghỉ mắt, tương tác Otti, và tích XP/vỏ sò từ nhiệm vụ hằng ngày.
- **Thành viên (đã đăng nhập, `isGuest === false`)** mới được thực hiện các thao tác lưu dài hạn sau (nếu request mang `isGuest === true` → BFF trả **`401 UNAUTHORIZED`** với message `"Sign in required to unlock accessories, check-in streaks, and streak shields"`):
  1. `POST /bff/v1/checkin` (Điểm danh hằng ngày, tích chuỗi & nhận thưởng chu kỳ 7 ngày)
  2. `POST /bff/v1/streak/freeze/buy` (Mua Khiên bảo vệ chuỗi bằng `30 🐚`)
  3. `POST /bff/v1/companion/accessories` (Mua & đeo phụ kiện trong Tủ đồ Otti)
  *(Lưu ý: dev header `x-user-id` trong các bộ test V1–V5 có `isGuest: false` nên vẫn tương thích ngược 100%.)*

### 6.2. Kiểu dữ liệu Tiến trình & Nhiệm vụ (`DashboardViewModel.progression`)
```ts
export type QuestId = "checkin" | "hydration" | "focus" | "wellness";

export interface DailyQuestItem {
  id: QuestId;
  xp: number;
  shells: number;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
}

export interface ProgressionViewModel {
  checkedInToday: boolean;
  checkinDayInCycle: number; // 1..7
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number; // 0..3
  streakFreezeCost: number; // 30
  streakStatus: "new" | "active" | "at_risk" | "saved_by_freeze" | "broken";
  lastBrokenStreak: number;
  xp: number;
  level: number;
  xpInCurrentLevel: number;
  nextLevelXp: number;
  dailyQuests: DailyQuestItem[];
}
```
- **4 Nhiệm vụ hằng ngày (tự động hoàn thành & cộng thưởng XP + Vỏ sò 1 lần/ngày):**
  1. `checkin`: Điểm danh hôm nay (`+15 XP`, `+5 🐚` cơ bản; riêng ngày 7 thưởng `+50 XP`, `+25 🐚` + `1` Khiên miễn phí!).
  2. `hydration`: Đạt `≥ 50%` mục tiêu nước hôm nay (`+25 XP`, `+10 🐚`).
  3. `focus`: Hoàn thành `≥ 1` phiên Tập trung sâu hôm nay (`+30 XP`, `+15 🐚`).
  4. `wellness`: Hoàn thành `≥ 1` lần Nghỉ mắt/Giãn cổ HOẶC hoàn thành `≥ 1` việc Top-3 hôm nay (`+20 XP`, `+10 🐚`).
- **Quy tắc Chuỗi (Streak) & Mất chuỗi:**
  - Mỗi ngày lịch (`YYYY-MM-DD`), nếu ngày trước đó đã điểm danh (`lastCheckinDate === yesterday`) → chuỗi giữ liên tục; nếu hôm nay chưa điểm danh → `streakStatus = "at_risk"`.
  - Nếu bỏ lỡ đúng 1 ngày (`lastCheckinDate === 2 days ago`):
    - Có Khiên (`streakFreezes > 0`) → khi điểm danh hôm nay, **tự động trừ 1 Khiên**, giữ nguyên chuỗi và cộng tiếp (`usedFreeze: true`, `streakStatus: "saved_by_freeze"`).
    - Không có Khiên (`streakFreezes === 0`) → **MẤT CHUỖI** (`lastBrokenStreak = oldStreak`, `currentStreak = 0` trước khi điểm danh và đặt lại về `1` khi điểm danh lại, `streakStatus: "broken"`).
  - Nếu bỏ lỡ `≥ 2` ngày → mất chuỗi (`lastBrokenStreak = oldStreak`).

### 6.3. 2 Endpoints MỚI trong V7
21. **`POST /bff/v1/checkin`** *(yêu cầu đăng nhập)*
    - Điểm danh hôm nay (idempotent nếu đã điểm danh trong ngày: trả `alreadyCheckedIn: true`, không cộng trùng thưởng).
    - Response `200`:
      ```ts
      {
        checkedIn: true,
        alreadyCheckedIn: boolean,
        dayInCycle: number,
        xpEarned: number,
        shellsEarned: number,
        freezeEarned: boolean,
        usedFreeze: boolean,
        previousStreakBroken: number,
        dashboard: DashboardViewModel,
        liveActivity: LiveActivityViewModel
      }
      ```
22. **`POST /bff/v1/streak/freeze/buy`** *(yêu cầu đăng nhập)*
    - Trừ `30 🐚` vỏ sò để mua `1` Khiên bảo vệ chuỗi (tối đa `3` Khiên; quá 3 trả `400 VALIDATION_ERROR`, thiếu vỏ sò trả `400 VALIDATION_ERROR "Not enough shells"`).
    - Response `200`: `{ streakFreezes: number, dashboard: DashboardViewModel, liveActivity: LiveActivityViewModel }`
23. **`POST /bff/v1/quests/:id/claim`** *(dùng được cho cả Khách & Thành viên)*
    - Nhận thưởng vỏ sò bổ sung cho nhiệm vụ hằng ngày đã hoàn thành (`hydration`, `focus`, `wellness`; riêng `checkin` nhận thưởng trực tiếp qua `POST /checkin` và tự đánh dấu `claimed: true`).
    - Idempotent: nếu đã nhận trong ngày trả `alreadyClaimed: true, shellsEarned: 0`; nếu nhiệm vụ chưa hoàn thành trả `400 VALIDATION_ERROR`.
    - Response `200`: `{ questId: QuestId, alreadyClaimed: boolean, shellsEarned: number, dashboard: DashboardViewModel, liveActivity: LiveActivityViewModel }`

---

## 7. Hợp đồng Cửa hàng Thú cưng & Hồ nước V8 (5 Loài + 5 Hồ + Bơi ngụp lặn)

### 7.1. Danh mục Thú cưng (`CompanionSpecies`) & Hồ nước (`HabitatId`)
- **5 Loài thú cưng (`CompanionSpecies`):**
  1. `sea_otter` — Otti Rái cá biển (`0 🐚`, mặc định đã mở)
  2. `capybara` — Capi Chuột lang nước (`60 🐚`)
  3. `axolotl` — Loti Kỳ nhông nước hồng (`75 🐚`)
  4. `seal` — Mochi Hải cẩu tròn (`90 🐚`)
  5. `penguin` — Pino Chim cánh cụt nhỏ (`110 🐚`)
- **5 Chủ đề Hồ nước (`HabitatId`):**
  1. `sunlit_cove` — Vịnh nắng trong (`0 🐚`, mặc định đã mở)
  2. `onsen_bamboo` — Suối nước nóng Onsen (`50 🐚`)
  3. `coral_reef` — Rạn san hô nhiệt đới (`65 🐚`)
  4. `koi_pond` — Hồ sen cá Koi (`80 🐚`)
  5. `aurora_lagoon` — Đầm cực quang đêm (`100 🐚`)

### 7.2. Mở rộng `CompanionViewModel` (tương thích ngược 100% V1–V7)
```ts
export type CompanionSpecies = "sea_otter" | "capybara" | "axolotl" | "seal" | "penguin";
export type HabitatId = "sunlit_cove" | "onsen_bamboo" | "coral_reef" | "koi_pond" | "aurora_lagoon";

export interface ShopCatalogItem<T extends string = string> {
  id: T;
  label: string;
  costShells: number;
  unlocked: boolean;
  equipped: boolean;
}

// Bổ sung vào CompanionViewModel:
// species: CompanionSpecies (giá trị mặc định vẫn là 'sea_otter')
// unlockedSpecies: CompanionSpecies[]
// speciesCatalog: ShopCatalogItem<CompanionSpecies>[]
// activeHabitat: HabitatId (mặc định 'sunlit_cove')
// unlockedHabitats: HabitatId[]
// habitatCatalog: ShopCatalogItem<HabitatId>[]
```

### 7.3. Endpoint MỚI trong V8
24. **`POST /bff/v1/companion/shop`** *(yêu cầu đăng nhập — Khách trả `401 UNAUTHORIZED`)*
    - Body: `{ category: "species" | "habitat" | "accessory", action: "unlock" | "equip", itemId: string }`
    - `unlock`: trừ `costShells` trong 1 transaction SQLite (idempotent nếu đã mở, không trừ tiền lần 2; trả `400 VALIDATION_ERROR "Not enough shells"` nếu thiếu vỏ sò), tự động trang bị (`equip`) luôn item vừa mua!
    - `equip`: chuyển sang thú cưng / hồ nước / phụ kiện đã mở khóa (trả `400 VALIDATION_ERROR` nếu chưa mở khóa).
    - Response `200`: `{ companion: CompanionViewModel, dashboard: DashboardViewModel, liveActivity: LiveActivityViewModel }`
    *(Giữ nguyên endpoint cũ `POST /bff/v1/companion/accessories` tương thích ngược 100%.)*

---

## 8. Hợp đồng V11: Mua Bạn Đôi Thành Đôi (`pair`) & Hành vi Thú 3D Tự nhiên

### 8.1. Danh mục Bạn Đôi (`PAIR_CATALOG`)
Người dùng có thể mua thêm **1 thú cưng thứ 2 cùng loài** để thành đôi (hai bé cùng xuất hiện trong Bể 3D chính & Thế giới ảo 3D Toàn màn hình, biết bơi lượn song song, nằm ngửa nắm tay nhau, cùng ngồi trên bờ cát ban đêm và lần lượt leo cầu gỗ nhảy xuống nước):

| `species` (`itemId`) | `mateName` | `label` | `costShells` |
|---|---|---|---|
| `sea_otter` | `Mây` | `Mây · Otter Mate` | `50 🐚` |
| `capybara` | `Mít` | `Mít · Capybara Mate` | `55 🐚` |
| `axolotl` | `Bông` | `Bông · Axolotl Mate` | `65 🐚` |
| `seal` | `Kem` | `Kem · Seal Mate` | `75 🐚` |
| `penguin` | `Bi` | `Bi · Penguin Mate` | `85 🐚` |

### 8.2. Mở rộng `CompanionViewModel` & Migration #8 (tương thích ngược 100%)
- SQLite Migration #8:
  `ALTER TABLE companions ADD COLUMN paired_species_json TEXT NOT NULL DEFAULT '[]';`
- Bổ sung vào `CompanionState` & `CompanionViewModel`:
  ```ts
  export interface PairCatalogItem {
    species: CompanionSpecies;
    mateName: string;
    label: string;
    costShells: number;
    speciesUnlocked: boolean;
    paired: boolean;
  }

  // Bổ sung vào CompanionViewModel:
  // pairedSpecies: CompanionSpecies[]            // mặc định []
  // pairCatalog: PairCatalogItem[]               // đủ 5 loài theo thứ tự SPECIES_CATALOG
  ```
- Mở rộng **`POST /bff/v1/companion/shop`**:
  - Body: `{ category: "species" | "habitat" | "accessory" | "pair", action: "unlock" | "equip", itemId: string }`
  - Khi `category === "pair"`:
    - `itemId` phải là `CompanionSpecies` hợp lệ (`sea_otter | capybara | axolotl | seal | penguin`), sai trả `400 VALIDATION_ERROR`.
    - Chỉ chấp nhận `action === "unlock"` (hoặc `"equip"` nếu đã paired — idempotent; nếu chưa paired mà gọi `"equip"` trả `400 VALIDATION_ERROR`).
    - Kiểm tra loài `itemId` phải đã mở khóa (`unlockedSpecies.includes(itemId)`) — nếu chưa, trả `400 VALIDATION_ERROR "Unlock species before adopting a mate"`.
    - Nếu đã paired (`pairedSpecies.includes(itemId)`) → idempotent (không trừ thêm vỏ sò, đồng thời chuyển `activeSpecies = itemId` để thấy ngay cặp đôi!).
    - Nếu chưa paired & thiếu vỏ sò → trả `400 VALIDATION_ERROR "Not enough shells"`.
    - Nếu đủ vỏ sò → trừ `costShells`, thêm `itemId` vào `pairedSpecies`, đặt `activeSpecies = itemId`, lưu SQLite trong 1 transaction và trả `200 { companion, dashboard, liveActivity }`.
  - Khách (`isGuest === true`) gọi `POST /bff/v1/companion/shop` vẫn nhận `401 UNAUTHORIZED` như V8 (Khách vẫn được xem thử cặp đôi 3D trong Cửa hàng).
  - Merge Guest → User hợp nhất `pairedSpecies` bằng phép hợp (union).

---

## 9. Hợp đồng V12: Chống Spam (Rate Limit), Tự Dọn Rác Dữ Liệu (TTL) & Xóa Tài Khoản chuẩn App Store

### 9.1. Rate Limiting chống spam ghi DB (trên mọi `/bff/v1/*` trừ `/health`)
- Áp dụng bộ giới hạn cửa sổ cố định/trượt theo cặp `(bucket, clientIp, sessionScope)` với 3 mức mặc định (cấu hình được qua biến môi trường):
  - **Auth/OTP** (`POST /bff/v1/auth/(register|login|verify-email|resend-verification|forgot-password|reset-password)`): `15 req / phút` (`RATE_LIMIT_AUTH_MAX`)
  - **Write** (`POST | PATCH | DELETE` trên `/bff/v1/*` còn lại): `60 req / phút` (`RATE_LIMIT_WRITE_MAX`)
  - **Read** (`GET /bff/v1/*` trừ `/health`): `180 req / phút` (`RATE_LIMIT_READ_MAX`)
- Gắn response header `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
- Khi vượt giới hạn: trả **`429 RATE_LIMITED`** theo đúng error envelope kèm header `Retry-After` (giây) và `details: [{ retryAfterSec }]`.
- Trong `buildApp(options)`: hỗ trợ `rateLimit?: boolean | Partial<RateLimitConfig>` (mặc định bật khi chạy thực tế, mặc định tắt khi `databasePath === ':memory:'` để không ảnh hưởng bộ test cũ trừ khi test bật tường minh).

### 9.2. Job Tự Dọn Rác & Chống Phình Data (`SqliteDataMaintenance`)
- Chạy định kỳ mỗi `6 giờ` (và 1 lần sau khởi động) khi dùng SQLite file (tắt timer khi `:memory:`, hủy sạch khi `app.close()`):
  1. Xóa bản ghi `email_otps` đã hết hạn hoặc đã dùng quá `24 giờ`.
  2. Xóa toàn bộ dữ liệu khách vãng lai (`user_id LIKE 'guest:%'`) không có hoạt động nào trong `14 ngày` gần nhất (`GUEST_RETENTION_DAYS`, mặc định `14`) trên toàn bộ 8 bảng (`intakes`, `eye_breaks`, `focus_sessions`, `daily_tasks`, `daily_shell_caps`, `companions`, `settings`, `user_progression`).
  3. Cắt gọn JSON theo ngày trong `companions.daily_rewards` và `user_progression.claimed_quests_json` chỉ giữ tối đa `30 ngày` gần nhất (`JSON_HISTORY_DAYS`, mặc định `30`).
  4. Chạy `PRAGMA wal_checkpoint(PASSIVE)` nhẹ nhàng để tránh file `-wal` phình lớn.

### 9.3. Endpoint MỚI chuẩn Apple App Store Guideline 5.1.1(v)
25. **`DELETE /bff/v1/auth/account`** *(yêu cầu đăng nhập thành viên — Khách trả `401 UNAUTHORIZED`)*
    - Xóa vĩnh viễn tài khoản thành viên hiện tại cùng toàn bộ dữ liệu liên quan trong 1 transaction (`intakes`, `eye_breaks`, `focus_sessions`, `daily_tasks`, `daily_shell_caps`, `companions`, `settings`, `user_progression`, `email_otps` theo email, `oauth_accounts`, `users`).
    - Xóa cookie phiên `pf_session` (`Max-Age=0`).
    - Response `200`: `{ deleted: true }`

### 9.4. Sẵn sàng chuyển PostgreSQL cho Cloud / App Store
- Cung cấp tệp DDL chuẩn `backend/db/postgres-schema.sql` tương ứng đầy đủ 8 migrations & indexes để triển khai lên Supabase / Neon / Render PostgreSQL khi vượt quy mô 1 máy chủ SQLite.

---

## 10. Hợp đồng V13: Cảnh báo Uống Nước An Toàn, Xuất Dữ Liệu Cá Nhân & Bearer Auth cho iOS App Store

### 10.1. Cảnh báo Uống Nước An Toàn (`dashboard.hydration.safety`)
Bổ sung trường `safety` vào `dashboard.hydration` (tương thích ngược 100% V1–V12):
```ts
export type HydrationSafetyLevel = "ok" | "pacing_fast" | "overhydration_caution" | "overhydration_high";

export interface HydrationSafety {
  minRecommendedMl: number;   // 1500 ml/ngày (mức tối thiểu khuyến nghị cho người trưởng thành)
  idealMinMl: number;         // 2000 ml/ngày
  idealMaxMl: number;         // 2500 ml/ngày
  hourlySafeMaxMl: number;    // 1000 ml / 60 phút gần nhất
  dailyCautionMl: number;     // Math.max(3500, Math.round(goalMl * 1.5))
  dailyHighRiskMl: number;    // Math.max(4500, Math.round(goalMl * 2.0))
  lastHourVolumeMl: number;   // tổng raw volumeMl trong 60 phút gần nhất
  status: HydrationSafetyLevel;
  rewardPaused: boolean;      // true khi status !== "ok"
}
```
- Quy tắc xác định `status`:
  1. Nếu `rawVolumeMl >= dailyHighRiskMl` → `"overhydration_high"`
  2. Ngược lại nếu `rawVolumeMl >= dailyCautionMl` → `"overhydration_caution"`
  3. Ngược lại nếu `lastHourVolumeMl > hourlySafeMaxMl` (`> 1000 ml` trong 60 phút gần nhất) → `"pacing_fast"`
  4. Ngược lại → `"ok"`
- **Chống gamification uống nước quá đà (Apple Safety Guideline):**
  - Trong `LogIntake.execute()`: sau khi tính lượng nước gồm cả lần rót mới, nếu `status !== "ok"` thì vẫn ghi nhận bản ghi trung thực nhưng **không thưởng thêm vỏ sò (`shellsEarned = 0`)**.

### 10.2. Hỗ trợ `Authorization: Bearer <token>` cho App iOS Native
- `registerAuthSession` chấp nhận `Authorization: Bearer <signedSessionToken>` song song với cookie `pf_session` (ưu tiên `Authorization: Bearer` nếu có, kế tiếp cookie `pf_session`).
- `POST /bff/v1/auth/login` và `POST /bff/v1/auth/verify-email` trả thêm `accessToken: string` (cùng token đã ký bằng `HmacSessionSigner`) để app iOS lưu vào Keychain mà web vẫn tiếp tục dùng HttpOnly cookie bình thường.

### 10.3. Xuất Dữ Liệu Cá Nhân (Data Portability — GDPR / App Store Privacy)
26. **`GET /bff/v1/auth/export`** *(yêu cầu đăng nhập thành viên — Khách trả `401 UNAUTHORIZED`)*
    - Trả toàn bộ dữ liệu cá nhân của thành viên trong 1 JSON nhất quán (`Content-Disposition: attachment; filename="pulseflow-data.json"`):
      ```ts
      {
        exportedAt: string,
        user: AuthUser,
        settings: UserSettings,
        companion: CompanionState,
        progression: ProgressionState,
        intakes: IntakeRecord[],
        eyeBreaks: EyeBreakSession[],
        focusSessions: FocusSessionRecord[],
        dailyTasks: DailyTaskRecord[]
      }
      ```

### 10.4. Trạng thái Lưu trữ tại `GET /bff/v1/health`
- Bổ sung `storage: { driver: "sqlite", persistent: boolean, maintenanceEnabled: boolean }` vào `GET /bff/v1/health` (`persistent: false` nếu đường dẫn là `:memory:` hoặc nằm trong `/tmp`, `true` với đĩa bền vững).






