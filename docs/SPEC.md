# PulseFlow — Đặc tả Sản phẩm & Kiến trúc (SPEC)

> **Dự án:** `PulseFlow` — Trợ lý Năng lượng & Nhịp sinh học cho dân văn phòng / lập trình viên
> **Kiến trúc:** Layered Architecture (4 tầng) kết hợp **BFF (Backend-for-Frontend)**
> **Chủ sở hữu tài liệu:** Antigravity (Coordinator / Architect / QA)
> **Tính nguyên bản (IP-Safe):** 100% thương hiệu, giao diện, cơ chế tính toán và trải nghiệm độc lập — không sao chép tên, linh vật (llama/capybara) hay hình ảnh của Water Llama / Brownie.

---

## 1. Ý tưởng sản phẩm & Điểm khác biệt cốt lõi

Thay vì chỉ đếm cốc nước đơn thuần, **PulseFlow** hợp nhất **3 trụ cột năng lượng làm việc** vào một **Nhịp Năng lượng (Energy Rhythm Score 0–100)** và đưa trực tiếp lên **Dynamic Island / Lock Screen / Widget**:

1. **Hydration thông minh (Bù nước theo hệ số sinh học):**
   - Mỗi loại đồ uống có hệ số bù nước khác nhau (`water: 1.0`, `electrolyte: 1.15`, `herbal_tea: 1.0`, `green_tea: 0.9`, `matcha: 0.88`, `espresso: 0.8`, `cold_brew: 0.82`).
   - Theo dõi cả tổng thể tích (`rawVolumeMl`) lẫn **lượng nước hấp thu thực tế (`effectiveHydrationMl`)** so với mục tiêu ngày.
2. **Caffeine Half-Life Tracker (Phân rã Caffeine theo thời gian thực):**
   - Áp dụng mô hình bán rã 5 giờ ($C(t) = C_0 \cdot 0.5^{\Delta t / 5}$).
   - Hiển thị lượng caffeine đang hoạt động trong cơ thể (`activeCaffeineMg`), biểu đồ đường cong phân rã 12 giờ tới và cảnh báo **giờ cắt caffeine (Sleep-Safe Cutoff)** dựa trên giờ ngủ của người dùng.
3. **Eye-Break 20-20-20 (Nghỉ mắt chuẩn y khoa cho người dùng máy tính):**
   - Đếm ngược chu kỳ 20 phút làm việc → nhắc nghỉ mắt 20 giây nhìn xa 20 feet, hiển thị trực tiếp trên **Dynamic Island** và **Lock Screen**.

---

## 2. Hai bề mặt Frontend (`frontend/` — Claude Code phụ trách)

### 2.1. Animated Marketing Landing Page (`/`)
- **Phong cách thẩm mỹ độc quyền:** *Circadian Pulse* — nền tối sâu (`#070B14`) kết hợp ánh sáng sinh học xanh ngọc (`#22D3EE` — Hydration), hổ phách (`#F59E0B` — Caffeine), tím oải hương (`#A78BFA` — Eye-Break), hiệu ứng kính mờ (*Frosted Glass*) và chuyển động mượt bằng **Framer Motion** (100% viết bằng code, không dùng video giả).
- **Nội dung (Copywriting hướng lợi ích — không dùng văn mẫu AI):**
  - **Hero Section:** Tiêu đề sắc gọn đánh trúng nỗi đau dân văn phòng (uống cà phê quá tay mất ngủ, quên uống nước, mỏi mắt chiều muộn), hiệu ứng tương tác theo vị trí chuột (*ambient bio-pulse orbs*), nút CTA mở `/app` và demo **Dynamic Island tương tác ngay trên Hero**.
  - **Interactive Live Activity Showcase:** Người dùng bấm thử ngay trên Landing Page giữa 3 chế độ Dynamic Island (**Minimal / Compact / Expanded**), **Lock Screen Frosted Live Activity**, và **Home Screen Square Widget** (dữ liệu lấy từ `GET /bff/v1/landing`).
  - **3 Pillars Bento Grid:** Trình diễn trực quan hệ số bù nước, đường cong bán rã Caffeine và vòng đếm 20-20-20.
  - **Pricing / Reviews / FAQ Accordion:** Rõ ràng, có đánh dấu rõ đây là dữ liệu minh họa (demo preview), không bịa số liệu lừa dối.

### 2.2. PulseFlow App & Live Activity Studio (`/app`)
- **Bố cục 2 cột trên Desktop / tab chuyển mượt trên Mobile:**
  - **Cột trái — Ứng dụng PulseFlow Mobile-First:**
    - Vòng tròn **Energy Rhythm Score (0–100)** có animation sóng nước & ánh sáng theo trạng thái (`Peak Flow`, `Steady`, `Need Hydration`, `Caffeine Caution`).
    - Thẻ nhanh 3 chỉ số: Hydration (`effectiveHydrationMl / dailyWaterGoalMl`), Active Caffeine (`mg` + trạng thái an toàn giấc ngủ + mini decay sparkline), Eye-Break countdown (kèm nút **"Start 20s Eye Break"** có vòng đếm ngược 20 giây tương tác và gọi `POST /bff/v1/eye-breaks/complete`).
    - **Quick-Log Drink Drawer/Bar:** Chọn nhanh đồ uống (Nước lọc, Điện giải, Trà xanh, Matcha, Espresso, Cold Brew, Trà thảo mộc) + dung tích (`150ml`, `250ml`, `350ml`, `500ml`) → gọi `POST /bff/v1/intakes` và cập nhật animation tức thì.
    - **Today's Timeline & Weekly 7-Day Streak:** Lịch sử uống trong ngày có nút Undo (`DELETE /bff/v1/intakes/:id`) và chuỗi 7 ngày.
    - **Settings Modal/Tab:** Chỉnh mục tiêu nước, giới hạn caffeine, giờ đi ngủ, chu kỳ nghỉ mắt, **công tắc bật/tắt Live Activity & Dynamic Island** (`PATCH /bff/v1/settings`).
  - **Cột phải — iPhone Live Activity & Widget Studio (dữ liệu thật từ `GET /bff/v1/live-activity`):**
    - Khung **iPhone 18 Mockup** sống động (chuyển qua lại 3 chế độ màn hình: **Active App + Dynamic Island**, **Lock Screen Frosted Live Activity**, **Home Screen với Square Widget**).
    - Nút chuyển đổi trực tiếp **Dynamic Island: Minimal ↔ Compact ↔ Expanded** (bấm vào đảo động là bung mượt bằng Framer Motion `layoutId` spring physics).
    - Trên **Home Screen Square Widget** có nút `+250ml Water` bấm trực tiếp để log nước không cần mở app (gọi thật `POST /bff/v1/intakes`!).
    - Thanh điều khiển **Simulate / Test Controls:** nút `+250ml Water`, `+Espresso`, `Complete Eye Break`, `Reset Today` (`POST /bff/v1/day/reset`) để test animation tức thì.

---

## 3. Kiến trúc Backend phân tầng qua BFF (`backend/` & `tests/` — Codex phụ trách)

Chi tiết sơ đồ và quy tắc phụ thuộc nằm tại `docs/ARCHITECTURE.md` và hợp đồng API nằm tại `docs/API_CONTRACT.md`.

```text
backend/
├── package.json
├── tsconfig.json
├── src/
│   ├── server.ts                         # Entrypoint khởi chạy Fastify trên port 3001
│   ├── domain/                           # Tầng 1: Pure Business Logic (0 phụ thuộc Fastify/SQLite)
│   │   ├── entities/                     # DrinkIntake, EyeBreakSession, UserSettings, DrinkCatalogItem
│   │   ├── services/                     # HydrationCalculator, CaffeineDecayModel, EnergyScoreCalculator
│   │   └── ports/                        # Repository interfaces (IIntakeRepo, IEyeBreakRepo, ISettingsRepo)
│   ├── application/                      # Tầng 2: Use Cases (điều phối Domain + Ports)
│   │   ├── use-cases/                    # LogIntake, DeleteIntake, CompleteEyeBreak, UpdateSettings,
│   │   │                                 # GetDashboardData, GetLiveActivityData, ResetDay
│   │   └── dto/
│   ├── infrastructure/                   # Tầng 3: Persistence & Adapters
│   │   ├── db/                           # SQLite (node:sqlite DatabaseSync) + SQL migrations + seed
│   │   └── repositories/                 # SqliteIntakeRepository, SqliteEyeBreakRepository, SqliteSettingsRepository
│   └── bff/                              # Tầng 4: Backend-for-Frontend (Fastify HTTP Layer)
│       ├── app.ts                        # Fastify instance, CORS, error handler, DI wiring
│       ├── presenters/                   # View-Model shapers riêng cho Web Dashboard, Landing, Live Activity
│       ├── schemas/                      # Zod request/response validation schemas
│       └── routes/                       # /bff/v1/health, /landing, /dashboard, /live-activity, /intakes, /eye-breaks, /settings, /day
└── data/                                 # File SQLite runtime (gitignored)

tests/
├── unit/domain/                          # Unit test thuần cho Hydration, Caffeine half-life, Energy score
├── integration/application/              # Test Use Cases + SQLite repository (in-memory `:memory:`)
└── contract/bff/                         # HTTP contract tests cho toàn bộ /bff/v1/* endpoints
```

---

## 4. Phân vai & Quyền sở hữu trong dự án PulseFlow

| Agent | Nhiệm vụ chính | Thư mục sở hữu |
|---|---|---|
| **Antigravity** (Coordinator/QA) | Khóa `SPEC.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`; điều phối Orca; merge nhánh; chạy server & kiểm thử trình duyệt thật | `docs/`, `AGENTS.md`, `CLAUDE.md`, `package.json` (root) |
| **Codex** (`--agent codex`, `GPT-6.1-Sol`) | Xây toàn bộ `backend/` theo 4 tầng chuẩn + BFF (`:3001`), viết đầy đủ Unit + Integration + Contract tests trong `tests/`, và review chéo nhánh Frontend của Claude | `backend/`, `tests/` |
| **Claude Code** (`--agent claude`, `Opus 5.5`) | Xây toàn bộ `frontend/` (Next.js App Router `:3000` + Tailwind + Framer Motion): Landing Page `/` + PulseFlow App & iPhone Dynamic Island/Widget Studio `/app`, nối 100% qua BFF `:3001` | `frontend/` |

---

## 5. Tiêu chí nghiệm thu (Definition of Done)

1. `backend/` tuân thủ nghiêm quy tắc phân tầng (`domain/` không import `fastify` hay `node:sqlite`), chạy ổn định ở `http://localhost:3001`, dữ liệu lưu bền vững vào SQLite.
2. Toàn bộ test trong `tests/` (Unit + Integration + BFF Contract) chạy **pass 100%**.
3. `frontend/` build TypeScript/Next.js **0 lỗi**, chạy ở `http://localhost:3000`, gọi 100% qua `/bff/v1/*` (có cấu hình `NEXT_PUBLIC_BFF_URL` mặc định `http://localhost:3001`).
4. Review chéo từ Codex cho nhánh Frontend không còn lỗi nghiêm trọng (lệch contract, bug state, XSS/security).
5. Antigravity kiểm thử trực tiếp trên trình duyệt thật cả `/` và `/app`: log đồ uống, xem Dynamic Island Minimal/Compact/Expanded, Lock Screen, Widget bấm `+250ml`, hoàn thành Eye-Break 20s, sửa Settings, reload trang vẫn giữ dữ liệu từ SQLite, không có lỗi Console/Network.
