# OttiSip Mobile (Bước 2 — Expo React Native + SwiftUI ActivityKit / WidgetKit)

Ứng dụng iPhone thật của **OttiSip** kết nối trực tiếp vào máy chủ `backend/` hiện có (`/bff/v1/*`) và tích hợp sẵn:

- **Dynamic Island mẫu Ly Otti (`Design A`)** — Minimal · Compact · Expanded (`OttiSipDynamicIsland.swift`)
- **Màn hình khóa Liquid Glass** — kính mờ + nút `+250` chạm 1 lần (`OttiSipDynamicIsland.swift`)
- **Widget màn hình chính Sóng dâng (`systemSmall` & `systemMedium`)** — tự cập nhật qua App Group `group.com.ottisip.shared` (`OttiSipWidget.swift`)
- **Hồ nước từ `0%` → `100%`**, chế độ bãi cát khô `< 20%`, cảnh báo nhịp uống an toàn, lịch sử 7 ngày và 5 thú cưng.

## Chạy nhanh trên máy

```bash
cd mobile
npm install
npm test
npx expo start
```

> Lưu ý: Để chạy trên iPhone thật với backend cục bộ, đặt biến môi trường `EXPO_PUBLIC_API_BASE_URL` sang URL HTTPS (ví dụ Cloudflare Tunnel hoặc Render backend URL).

## Build bản iPhone thật có Dynamic Island (EAS Development Build)

```bash
npm install -g eas-cli
eas login
eas build --profile development --platform ios
```

Cài file `.ipa` / Development Client vào iPhone thật, mở app, vào tab **Cửa hàng & Cài đặt** bật công tắc **Dynamic Island & Màn hình khóa**.
