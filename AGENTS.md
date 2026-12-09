# AGENTS.md — Luật Phân Vai Team 3 AI (Antigravity + Claude Code + Codex) qua Orca

Tệp này là quy tắc chung bắt buộc cho **mọi AI agent** làm việc trong dự án `earn money`.

## 1. Phân vai & Quyền sở hữu thư mục (Strict Ownership)

Để tránh xung đột khi chạy song song trên nhiều Git Worktree qua Orca, mỗi AI chỉ chỉnh sửa trong phạm vi được giao (trừ khi Coordinator chỉ định ngoại lệ trong `spec` của Task):

| Agent | Vai trò chính | Thư mục sở hữu | Không tự ý sửa |
|---|---|---|---|
| **Claude Code** (`claude`) | **Lập Kế hoạch kiến trúc & nghiệp vụ (Planner)**, Frontend/UI/3D & Kiểm tra nghiệp vụ chéo | `frontend/`, bản kế hoạch trong `docs/plans/` (khi được giao) | `backend/`, `prisma/`, `tests/backend/` |
| **ChatGPT / Codex** (`codex`) | Backend, Logic, Database, Tests & Kiểm tra nghiệp vụ chéo | `backend/`, `src/server/`, `src/api/`, `prisma/`, `tests/` | `frontend/`, `src/styles/` |
| **Antigravity** (`antigravity` / Coordinator) | Điều phối Orca, chốt `API_CONTRACT.md`, tích hợp, chạy build/QA & Kiểm tra nghiệp vụ chéo | `docs/`, `AGENTS.md`, `CLAUDE.md`, `.agents/`, file cấu hình gốc, nhánh tích hợp (`main`) | Không viết đè nhánh đang chạy của worker |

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

