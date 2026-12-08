# Hướng dẫn Dữ liệu & Checklist Đưa PulseFlow lên Apple App Store

## 1. Kiến trúc dữ liệu khi mở công khai lên App Store
- **Tuyệt đối không dùng máy cá nhân / Cloudflare Tunnel / `/tmp` cho bản App Store** (sẽ mất dữ liệu khi máy tắt hoặc container khởi động lại).
- **Lựa chọn A (dưới ~2.000 người dùng thật — nhanh, rẻ ~\$7/tháng):**
  - Deploy Backend (`backend/Dockerfile`) lên Render Starter + gắn **Persistent Disk 10 GB** tại `/var/data` và đặt `DATABASE_PATH=/var/data/pulseflow.sqlite`.
  - Lớp bảo vệ đã tích hợp sẵn trong V12: **Rate Limit** (15 auth / 60 write / 180 read req/phút), **Tự dọn rác mỗi 6 giờ** (xóa OTP > 24h, xóa khách không hoạt động > 14 ngày, cắt JSON thưởng/nhiệm vụ > 30 ngày, WAL checkpoint).
  - Bật lịch sao lưu file `pulseflow.sqlite` 1 lần/ngày lên Cloudflare R2 / S3.
- **Lựa chọn B (từ 2.000 → 100.000+ người dùng — chuẩn scale App Store):**
  - Tạo database **PostgreSQL quản lý** trên **Supabase / Neon / Render Postgres** và chạy sẵn tệp schema `backend/db/postgres-schema.sql`.
  - Thay lớp `backend/src/infrastructure/repositories/` sang driver `pg` (không cần sửa `domain/`, `application/` hay giao diện).

## 2. 5 Yêu cầu BẮT BUỘC của Apple App Store Review
1. **Xóa tài khoản ngay trong app (`Guideline 5.1.1(v)`):**
   - Đã có sẵn trong PulseFlow V12 (`DELETE /bff/v1/auth/account` + nút **Xóa tài khoản & dữ liệu** xác nhận 2 bước trong menu tài khoản).
2. **Đăng nhập (`Guideline 4.8`):**
   - Nếu bật nút **Google / Facebook Login**, Apple bắt buộc phải có thêm **Sign in with Apple**.
   - Nếu chỉ bật **Email + OTP 6 số** (như cấu hình mặc định hiện tại khi chưa gắn key OAuth), không bị bắt buộc thêm Sign in with Apple.
3. **Trải nghiệm Native thật (`Guideline 4.2 — Minimum Functionality`):**
   - Không đóng gói web view trơ. Khi đóng gói iOS (SwiftUI hoặc Capacitor/Expo), hãy nối sẵn:
     - **iOS Dynamic Island & Lock Screen Widget** đọc trực tiếp từ `GET /bff/v1/live-activity`.
     - **Local Push Notifications** nhắc uống nước / nghỉ mắt 20-20-20.
     - **Haptic feedback** rung nhẹ khi rót nước hoặc vuốt rái cá.
4. **Quyền riêng tư & Tuyên bố sức khỏe (`Guideline 5.1.1` & `1.4`):**
   - Công khai trang **Privacy Policy** HTTPS (khai báo rõ thu thập Email, nhật ký uống nước/caffeine để đồng bộ tài khoản, không bán dữ liệu).
   - Giữ rõ thông báo: ước lượng nước/caffeine mang tính tham khảo thói quen, không thay thế tư vấn y tế.
5. **Thanh toán (`Guideline 3.1.1`):**
   - Hiện tại vỏ sò (`🐚`) kiếm hoàn toàn miễn phí từ uống nước & tập trung nên **không vi phạm**. Nếu sau này bán gói Pro / vỏ sò bằng tiền thật trên iOS thì bắt buộc đi qua **Apple In-App Purchase (IAP)**.
