# Kiến trúc Phân tầng & BFF — PulseFlow (ARCHITECTURE)

## 1. Sơ đồ tổng thể 4 Tầng + BFF

```mermaid
flowchart TB
    subgraph Clients["Clients (Presentation)"]
        WEB["Next.js Web App (:3000)\n/ Landing + /app Studio"]
        MOBILE["Future Expo / Swift iOS\n(Dynamic Island & Widget)"]
    end

    subgraph BFF["Tầng 4: BFF Layer (backend/src/bff — Fastify :3001)"]
        ROUTES["BFF Routes (/bff/v1/*)\nZod Validation + Error Envelope"]
        PRES["Surface Presenters / Aggregators\n• LandingPresenter\n• DashboardPresenter\n• LiveActivityPresenter"]
    end

    subgraph APP["Tầng 3: Application Layer (backend/src/application)"]
        UC["Use Cases\nLogIntake • DeleteIntake • CompleteEyeBreak\nUpdateSettings • GetDashboard • GetLiveActivity • ResetDay"]
    end

    subgraph DOM["Tầng 2: Domain Layer (backend/src/domain — Pure TS)"]
        ENT["Entities & Value Objects\nDrinkIntake • EyeBreak • UserSettings • DrinkCatalog"]
        SVC["Domain Services\nHydrationCalculator • CaffeineDecayModel • EnergyScoreCalculator"]
        PORTS["Repository Ports (Interfaces)\nIIntakeRepository • IEyeBreakRepository • ISettingsRepository"]
    end

    subgraph INFRA["Tầng 1: Infrastructure Layer (backend/src/infrastructure)"]
        DB["SQLite Engine (node:sqlite DatabaseSync)\nSchema Migrations & Local File / :memory:"]
        REPOS["Concrete Repositories\nSqliteIntakeRepo • SqliteEyeBreakRepo • SqliteSettingsRepo"]
    end

    WEB --> ROUTES
    MOBILE -. "Ready for Phase 2" .-> ROUTES
    ROUTES --> PRES
    PRES --> UC
    UC --> SVC
    UC --> ENT
    UC --> PORTS
    REPOS -. "implements" .-> PORTS
    REPOS --> DB
```

---

## 2. Quy tắc phụ thuộc bắt buộc (Dependency Rules)

1. **`domain/` là lõi thuần TypeScript:**
   - **CẤM** import `fastify`, `zod`, `node:sqlite`, hoặc bất kỳ file nào từ `application/`, `infrastructure/`, `bff/`.
   - Chứa toàn bộ công thức nghiệp vụ, hằng số danh mục đồ uống, kiểu thực thể và interface repository (*Ports*).
2. **`application/` chỉ phụ thuộc `domain/`:**
   - Nhận repository qua **Dependency Injection (constructor)** theo interface trong `domain/ports/`.
   - Không biết HTTP status code hay SQL query.
3. **`infrastructure/` triển khai `domain/ports/`:**
   - Dùng `node:sqlite` (`DatabaseSync` tích hợp sẵn trên Node 24) để tránh lỗi biên dịch native trên Windows.
   - Hỗ trợ truyền đường dẫn `:memory:` cho Integration/Contract tests chạy siêu nhanh và cô lập tuyệt đối.
4. **`bff/` là cổng giao tiếp duy nhất cho Frontend:**
   - Frontend **KHÔNG BAO GIỜ** gọi nhiều endpoint thô rồi tự tính toán công thức caffeine/energy score ở trình duyệt.
   - BFF gom dữ liệu từ các Use Cases và **đóng gói thành View-Model đúng khớp từng màn hình**:
     - `/bff/v1/landing` cho trang Landing Page
     - `/bff/v1/dashboard` cho màn hình chính `/app`
     - `/bff/v1/live-activity` cho Dynamic Island (Minimal/Compact/Expanded), Lock Screen và Square Widget
   - Các lệnh ghi (`POST /intakes`, `DELETE /intakes/:id`, `POST /eye-breaks/complete`, `PATCH /settings`, `POST /day/reset`) đều trả về **kèm sẵn snapshot `dashboard` và `liveActivity` mới nhất** trong 1 lần gọi (giảm round-trip, đảm bảo UI và Dynamic Island đồng bộ tức thì).

---

## 3. Bản đồ Thư mục & Tệp để Sửa Lỗi Nhanh (Repo Module Map)

Mỗi tệp chỉ đảm nhiệm **1 trách nhiệm duy nhất** (mục tiêu `≤ 450` dòng/tệp) để khi cần sửa lỗi hoặc nâng cấp, chỉ cần mở đúng 1 tệp:

### 3.1. Frontend (`frontend/src/`) — Claude Code phụ trách
- **Hệ sinh thái 3D Bể nước (`components/scene3d/`):**
  - `materials.ts` (`103` dòng) — Hằng số bể, toán học sóng nước, vật liệu `clay`/`gloss`, helper mesh, hệ thống hạt bong bóng/giọt nước/tim.
  - `accessories.ts` (`91` dòng) — 6 phụ kiện 3D trong Tủ đồ & logic tự ẩn mũ riêng chống chồng mesh.
  - `pets.ts` (`436` dòng) — Tạo hình 3D & trang phục riêng cho 5 loài (`sea_otter`, `capybara`, `axolotl`, `seal`, `penguin`) + biến thể bạn đôi (`isMate`).
  - `habitats.ts` (`255` dòng) — 5 hồ nước 3D, cá bơi, bờ cát & cầu gỗ nhảy mini trong bể.
  - `posture.ts` (`88` dòng) — Bảng tư thế & bộ khớp uốn sống lưng/đuôi/vây (`poseRig`).
  - `behaviors.ts` (`569` dòng) — Máy trạng thái 6 hành vi sống động (`glide_arc`, `backstroke_float`, `shore_sit`, `dock_jump`, `dive_swoop`, `pair_play`).
  - `Aquarium3D.tsx` (`400` dòng) — Component Canvas WebGL bể 3D & điều khiển camera kéo xoay.
  - `../aquarium3d.tsx` — Barrel re-export mỏng giữ tương thích ngược mọi import.
- **Thế giới ảo 3D Toàn màn hình (`components/dream/`):**
  - `palettes.ts` (`99` dòng) — Bảng màu Sáng trong / Hoàng hôn / Đêm sao.
  - `sky.ts` (`184` dòng) — Bầu trời 3D, 12 đám mây 360° vẽ mềm (CanvasTexture), mặt trời/trăng + halo, cực quang, đồi đảo mờ chân trời, sao & 25 đom đóm.
  - `island.ts` (`117` dòng) — Đảo cát, cầu gỗ nhảy, lồng đèn ấm, tán dừa/chòi tre/tinh thể & waypoints `ShoreSpots`.
  - `DreamScene.tsx` (`518` dòng) — Canvas WebGL 360° + camera follow.
  - `DreamHud.tsx` (`293` dòng) — HUD nổi tối giản (đồng hồ tập trung, rót `+250ml`, âm thanh, chuyển ngày/đêm, 5 nút hành động, ẩn/hiện HUD).
  - `../dream-world.tsx` — Barrel re-export mỏng.
- **Thú cưng 2D, Danh mục & Cửa hàng (`components/companion/` & `components/shop.tsx`):**
  - `companion/catalog.ts` (`67` dòng) — Tên, giá vỏ sò, mô tả song ngữ EN/VI của 5 loài, 5 hồ, 5 bạn đôi & 6 phụ kiện.
  - `companion/PetParts.tsx` (`338` dòng) & `PetSvg.tsx` (`209` dòng) — Đồ họa 2D SVG fallback & thẻ xem nhanh 5 loài.
  - `companion/Tank.tsx` (`415` dòng) — Bể 2D fallback có sóng nước & bọt khí.
  - `companion/HabitatPreview.tsx` (`136` dòng) — Khung xem trước hồ nước & Tủ phụ kiện `ShellWardrobe`.
  - `companion/OttiAquarium.tsx` (`444` dòng) — Khung bể 3D + 5 nút tương tác 1 chạm + fallback 2D.
  - `../otti.tsx` — Barrel re-export mỏng.
  - `shop.tsx` (`345` dòng) — Tab Cửa hàng Vịnh (Thú cưng, Thành đôi, Hồ nước, Phụ kiện).
- **Không gian làm việc chính (`components/studio/`):**
  - `StudioHeader.tsx` (`412` dòng) — Thanh điều hướng trên cùng (Desktop/Mobile) & thanh Tab đáy cho Mobile.
  - `HeroCards.tsx` (`306` dòng) — Thẻ Nhịp hôm nay, thanh rót nước nhanh & trình chọn `+ Món khác`.
  - `LogCards.tsx` (`448` dòng) — Dòng thời gian tương tác (Wake/Sleep inline), đường cong Caffeine, Đường & Chuỗi 7 ngày.
  - `Modals.tsx` (`320` dòng) — Cài đặt (`SettingsDrawer`) & Nghỉ mắt/Giãn cổ (`EyeBreakCard` / modal).
  - `PulseFlowStudio.tsx` (`599` dòng) — Component điều phối trạng thái chính ghép 4 Tab (`Otti`, `Tập trung`, `Nhật ký`, `Cửa hàng`).
  - `../studio.tsx` — Barrel re-export mỏng.
- **Xác thực (`components/auth/`):**
  - `copy.ts` (`175` dòng), `OtpVerify.tsx` (`70` dòng), `AuthForm.tsx` (`461` dòng — Đăng nhập/Đăng ký/Quên & Đặt lại mật khẩu), `AuthModal.tsx` (`109` dòng), `AccountMenu.tsx` (`153` dòng), re-export tại `../auth.tsx`.
- **Đa ngôn ngữ (`lib/i18n/`):**
  - `vi.ts` (`471` dòng), `en.ts` (`424` dòng), `index.tsx` (`71` dòng — import trực tiếp qua `@/lib/i18n`, đã xóa `lib/i18n.tsx` cũ).
- **Các module độc lập đã gọn:** `desk.tsx` (kèm `ShareCardModal`), `progression.tsx`, `phone.tsx`, `landing.tsx`, `ui.tsx`, `lib/bff.ts`, `lib/soundscapes.ts`, `lib/types.ts`.

### 3.2. Backend (`backend/src/`) & Tests (`tests/`) — Codex phụ trách
- Đã tổ chức gọn theo 4 tầng (`domain/`, `application/`, `infrastructure/`, `bff/`), toàn bộ 42 tệp đều từ `6–214` dòng.
- Bộ kiểm thử chia rõ 3 tầng: `tests/unit/`, `tests/integration/`, `tests/contract/` (19 file · 445 test).

