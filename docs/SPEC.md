# Đặc tả Dự án / Tính năng (SPEC)

> **Trạng thái:** Khởi tạo (Chờ người dùng điền ý tưởng dự án `earn money`)
> **Chủ sở hữu:** Antigravity (Coordinator)

## 1. Mục tiêu sản phẩm
- *(Mô tả bài toán, người dùng mục tiêu và cách kiếm tiền/giá trị cốt lõi của dự án)*

## 2. Kiến trúc thư mục chuẩn (cho Team 3 AI)
```text
earn money/
├── AGENTS.md              # Luật chơi chung cho Antigravity, Claude, Codex
├── CLAUDE.md              # Hướng dẫn vào việc cho Claude Code
├── docs/
│   ├── SPEC.md            # Đặc tả tính năng & Definition of Done
│   └── API_CONTRACT.md    # Hợp đồng API chung giữa Frontend & Backend
├── frontend/              # Claude Code phụ trách (UI/UX, Client)
├── backend/               # Codex (ChatGPT) phụ trách (API, DB, Logic)
└── tests/                 # Codex + Antigravity (Unit/Integration/E2E)
```

## 3. Tính năng ưu tiên (MVP)
- [ ] *(Cập nhật khi bắt đầu tính năng đầu tiên)*

## 4. Tiêu chí nghiệm thu (Definition of Done)
- Frontend và Backend khớp 100% `docs/API_CONTRACT.md`.
- Không có lỗi build/typecheck/lint.
- Đã qua Review chéo (Codex/Claude) và kiểm thử luồng thật trên trình duyệt (Antigravity).
