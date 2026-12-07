# Hợp đồng API & Dữ liệu chung (API_CONTRACT)

> **Nguồn sự thật duy nhất giữa `frontend/` (Claude Code) và `backend/` (Codex).**
> Mọi thay đổi endpoint hoặc schema phải được Coordinator (Antigravity) cập nhật tại đây trước khi triển khai.

## 1. Base URL & Quy ước chung
- Base URL local: `http://localhost:3001/api` *(cập nhật theo stack thực tế)*
- Định dạng dữ liệu: `application/json; charset=utf-8`
- Cấu trúc phản hồi chuẩn:
  ```json
  {
    "ok": true,
    "data": {},
    "error": null
  }
  ```

## 2. Danh sách Endpoints

### Health Check (Mẫu khởi tạo)
- **Method & Path:** `GET /api/health`
- **Response `200 OK`:**
  ```json
  {
    "ok": true,
    "data": {
      "status": "healthy",
      "service": "earn-money-api"
    },
    "error": null
  }
  ```

*(Bổ sung các endpoint tính năng mới bên dưới trước mỗi Wave trên Orca)*
