# AGENTS.md — Luật Phân Vai Team 3 AI cho OttiSip (Antigravity + Claude Code + Codex) qua Orca

Tệp này là quy tắc chung bắt buộc cho **mọi AI agent** làm việc trong dự án **OttiSip** (`D:\earn money`, đổi tên từ PulseFlow) — ứng dụng theo dõi uống nước tối giản chuẩn **Brownie / Waterllama** & **Apple Live Activities HIG**, với linh vật dẫn đầu là bé rái cá biển **Otti** cùng 4 người bạn nước (**Loti**, **Mochi**, **Pino**, **Capi**).

## 0. Kiến trúc 3 Bước (theo chuẩn video Jason Lee `ncQUil5c2Gw` & Apple HIG)
- **Bước 1 (`frontend/` — Web App + Studio Apple HIG):**
  - Thiết kế Logo **OttiSip** dễ nhận diện ngay (giọt nước + bé rái cá Otti cười tươi) & giao diện ứng dụng tối giản 100% tập trung vào **Uống nước + 5 Thú cưng bơi nghệ thuật 2D mượt mà + Sóng nước dâng thật**.
  - Xây **Live Activity & Dynamic Island Studio** trên khung **iPhone 18** tại `/studio` (và liên kết từ `/app`) gồm **3 biến thể A / B / C** (Minimal, Compact, Expanded), **3 kiểu Lock Screen** (gồm Liquid Glass / Frosted) và **3 kiểu Square Widget** (gồm Sóng nước dâng), có nút giả lập `+Uống nước / +Cà phê / Đặt lại` để người dùng chọn mẫu ưng nhất trước khi build sang iPhone.
- **Bước 2 (`mobile/` — App iPhone thật với Expo React Native + Swift WidgetKit/ActivityKit):**
  - Dựng ứng dụng iOS thật bằng **React Native (Expo) + TypeScript** và **Swift (SwiftUI + ActivityKit + WidgetKit)** cho mẫu người dùng đã chọn ở Bước 1, nối thẳng về `backend/` hiện có, sẵn sàng chạy **EAS Development Build**.
- **Bước 3 (`frontend/` — Animated Showcase Landing Page + Copywriting):**
  - Trang giới thiệu `/` lấy trọn hoạt ảnh bơi, sóng nước, Dynamic Island, Lock Screen & Widget từ app, viết lại toàn bộ lời chào hướng lợi ích người dùng + đánh giá + FAQ mở mượt.

## 1. Phân vai & Quyền sở hữu thư mục (Strict Ownership)

Để tránh xung đột khi chạy song song trên nhiều Git Worktree qua Orca, mỗi AI chỉ chỉnh sửa trong phạm vi được giao (trừ khi Coordinator chỉ định ngoại lệ trong `spec` của Task):

| Agent | Vai trò chính | Thư mục sở hữu | Không tự ý sửa |
|---|---|---|---|
| **Claude Code** (`claude`) | **Lập Kế hoạch kiến trúc & thẩm mỹ (Planner)**, Frontend/UI/Animation/Logo, Mobile UI & Swift WidgetKit, Kiểm tra nghiệp vụ chéo | `frontend/`, `mobile/`, bản kế hoạch trong `docs/plans/` (khi được giao) | `backend/`, `tests/` |
| **ChatGPT / Codex** (`codex`) | Backend BFF, Logic Hydration/Safety, Database, Tests & Kiểm tra nghiệp vụ chéo | `backend/`, `tests/` | `frontend/`, `mobile/` |
| **Antigravity** (`antigravity` / Coordinator) | Điều phối Orca, chốt `docs/plans/` & `API_CONTRACT.md`, tích hợp, chạy build/QA & Kiểm tra nghiệp vụ chéo | `docs/`, `AGENTS.md`, `CLAUDE.md`, `.agents/`, file cấu hình gốc, nhánh tích hợp (`main`) | Không viết đè nhánh đang chạy của worker |

## 2. Quy trình 3 Vòng Bắt buộc (Claude Lên Kế Hoạch → Code → Thay Phiên Ra Nghiệp Vụ Kiểm Tra)

1. **Vòng 1 — Claude Lên Kế hoạch (Planning First):**
   - Trước khi viết code cho tính năng/phiên bản mới, **Claude Code** lập kế hoạch rõ ràng: mục tiêu nghiệp vụ, thay đổi dữ liệu/API, danh sách tệp cần sửa (`≤ 450` dòng/tệp), edge-case và tiêu chí nghiệm thu.
   - Coordinator chốt kế hoạch thành hợp đồng duy nhất trong `docs/API_CONTRACT.md` & `docs/SPEC.md`.
2. **Vòng 2 — Thực thi Code (Contract-First Execution):**
   - Các AI triển khai code theo đúng kế hoạch & `docs/API_CONTRACT.md` trên worktree độc lập (**Codex** làm `backend/` + `tests/`, **Claude** hoặc **Antigravity** theo phân công phần còn lại).
   - **Không tự ý đổi URL endpoint, tên trường JSON, hoặc mã lỗi** ngoài `docs/API_CONTRACT.md`. Nếu cần đổi hợp đồng, dừng và hỏi Coordinator qua `orca orchestration ask ...`.
3. **Vòng 3 — Thay Phiên Đưa Ra Nghiệp Vụ Kiểm Tra Chéo (Rotating Business Audit):**
   - **Không để AI tự code rồi tự chấm đậu.** Sau khi code xong, các AI **thay phiên nhau** đóng vai người ra đề nghiệp vụ kiểm tra chéo (Business Auditor):
     - Code của **Codex** → **Claude** (và/hoặc **Antigravity**) đưa ra kịch bản nghiệp vụ thực tế, tình huống biên, lỗi bảo mật/dữ liệu để kiểm chứng.
     - Code của **Claude / Frontend** → **Codex** đưa ra kịch bản nghiệp vụ, kiểm tra lệch `API_CONTRACT.md`, trạng thái biên & viết test xác minh; **Antigravity** kiểm tra tích hợp end-to-end & build production.
   - Mọi lỗi phát hiện trong vòng kiểm tra nghiệp vụ chéo phải được sửa dứt điểm và xác minh lại trước khi chốt bản phát hành.

## 3. Quy tắc Git & Worktree trên Orca

- Mỗi worker chạy trong Git Worktree độc lập do Orca tạo.
- Commit gọn, thông điệp rõ ràng theo chuẩn Conventional Commits (`feat(ui): ...`, `feat(api): ...`, `test: ...`, `fix: ...`).
- Trước khi báo hoàn thành (`worker_done`):
  - Kiểm tra `git status` không sót file rác/bí mật (`.env`, credentials).
  - Chạy build/lint/test thuộc phạm vi mình phụ trách và báo cáo kết quả thực tế.
  - Chỉ gửi `worker_done` 1 lần kèm `--outcome succeeded` hoặc `--outcome failed`, tóm tắt ngắn gọn và danh sách file đã sửa.

## 4. Quy tắc Review chéo (Cross-Review)

- Khi nhận task review nhánh của AI khác: chỉ kiểm tra lỗi logic, bảo mật, lệch `API_CONTRACT.md`, thiếu edge-case và đề xuất sửa cụ thể (kèm tên file + dòng code). Không tự ý viết lại toàn bộ phong cách code nếu không cần thiết.

## 5. Quy tắc Chia Tệp Nhỏ Dễ Sửa (Modular Repo Hygiene)

- Mỗi tệp chỉ giữ **1 trách nhiệm rõ ràng** (khuyến nghị `≤ 450` dòng/tệp; tham khảo bản đồ module trong `docs/ARCHITECTURE.md` mục 3).
- Không dồn thêm code mới vào các barrel re-export (`aquarium3d.tsx`, `dream-world.tsx`, `otti.tsx`, `studio.tsx`, `auth.tsx`, `i18n.tsx`); hãy chỉnh trực tiếp đúng tệp con trong `scene3d/`, `dream/`, `companion/`, `studio/`, `auth/`, `lib/i18n/`.
- Luôn xóa worktree tạm sau khi merge; không commit file rác (`package-lock.json` ở root, `.sqlite`, `.env`, scratch scripts).

