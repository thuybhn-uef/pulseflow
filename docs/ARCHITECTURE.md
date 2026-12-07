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
