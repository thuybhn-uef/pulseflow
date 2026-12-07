# CLAUDE.md

Đọc và tuân thủ toàn bộ quy tắc trong `AGENTS.md`, `docs/SPEC.md` và `docs/API_CONTRACT.md` trước khi thực hiện bất kỳ thay đổi nào.

## Vai trò mặc định của Claude Code trong dự án này
- Phụ trách chính: **Frontend, UI/UX, Animations, Copywriting giao diện và kết nối API phía client**.
- Phạm vi thư mục mặc định: `frontend/` (hoặc theo chỉ định cụ thể trong task prompt của Coordinator).
- Khi chạy dưới sự điều phối của Orca (`orchestration`), tuân thủ chặt preamble của Dispatch: kiểm tra tin nhắn từ Coordinator trước khi kết thúc, hỏi qua `orca orchestration ask` nếu hợp đồng API thiếu thông tin, và gửi `worker_done` đúng 1 lần khi xong.
