# AGENTS.md — Luật Phân Vai Team 3 AI (Antigravity + Claude Code + Codex) qua Orca

Tệp này là quy tắc chung bắt buộc cho **mọi AI agent** làm việc trong dự án `earn money`.

## 1. Phân vai & Quyền sở hữu thư mục (Strict Ownership)

Để tránh xung đột khi chạy song song trên nhiều Git Worktree qua Orca, mỗi AI chỉ chỉnh sửa trong phạm vi được giao (trừ khi Coordinator chỉ định ngoại lệ trong `spec` của Task):

| Agent | Vai trò | Thư mục sở hữu | Không tự ý sửa |
|---|---|---|---|
| **Antigravity** (`antigravity` / Coordinator) | Nhạc trưởng, Kiến trúc sư, Tích hợp & QA trình duyệt | `docs/`, `AGENTS.md`, `CLAUDE.md`, `.agents/`, file cấu hình gốc, nhánh tích hợp (`main`) | Không viết đè nhánh đang chạy của worker |
| **Claude Code** (`claude`) | Frontend & UI/UX Engineer | `frontend/`, `src/components/`, `src/app/`, `src/styles/` | `backend/`, `prisma/`, `tests/backend/` |
| **ChatGPT / Codex** (`codex`) | Backend, Logic, Database, Tests & Cross-Reviewer | `backend/`, `src/server/`, `src/api/`, `prisma/`, `tests/` | `frontend/`, `src/styles/` |

## 2. Quy tắc Contract-First (Nguồn sự thật duy nhất)

1. Luôn đọc `docs/SPEC.md` và `docs/API_CONTRACT.md` trước khi viết code.
2. **Không tự ý đổi URL endpoint, tên trường JSON, hoặc mã lỗi** ngoài `docs/API_CONTRACT.md`.
3. Nếu phát hiện thiếu trường dữ liệu hoặc cần thay đổi hợp đồng API, **dừng và hỏi Coordinator** qua lệnh Orca:
   ```text
   orca orchestration ask ...
   ```
   (hoặc ghi chú rõ trong báo cáo khi không ở chế độ supervised).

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

