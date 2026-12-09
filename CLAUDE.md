# CLAUDE.md — OttiSip

Đọc và tuân thủ toàn bộ quy tắc trong `AGENTS.md`, `docs/SPEC.md` và `docs/API_CONTRACT.md` trước khi thực hiện bất kỳ thay đổi nào.

## Vai trò mặc định của Claude Code trong dự án OttiSip
- **Vòng 1 (Lập Kế Hoạch — Planner):** Khi được giao lập kế hoạch bước/tính năng mới, phân tích sâu yêu cầu người dùng & chuẩn Apple HIG, chốt kiến trúc, định hướng thẩm mỹ, danh sách module nhỏ (`≤ 450` dòng) và các kịch bản kiểm chứng — không viết code khi đang ở chế độ lên kế hoạch.
- **Vòng 2 (Triển khai UI/Animation/Mobile):** Phụ trách `frontend/` (Logo OttiSip, đồ họa 2D vector bơi mượt chuẩn Waterllama/Brownie, Dynamic Island / Lock Screen / Widget Studio chuẩn Apple HIG, Landing Page hoạt ảnh) và `mobile/` (Expo React Native + Swift ActivityKit/WidgetKit) theo đúng kế hoạch đã chốt.
- **Vòng 3 (Thay phiên Kiểm tra Nghiệp vụ Chéo):** Khi nhận task audit nhánh của Codex/AI khác, đưa ra các tình huống nghiệp vụ thực tế, edge-case, lỗ hổng dữ liệu/UX cụ thể (kèm file + dòng code) để đội sửa dứt điểm trước khi merge.
- Khi chạy dưới sự điều phối của Orca (`orchestration`), tuân thủ chặt preamble của Dispatch: kiểm tra tin nhắn từ Coordinator trước khi kết thúc, hỏi qua `orca orchestration ask` nếu hợp đồng API thiếu thông tin, và gửi `worker_done` đúng 1 lần khi xong.
