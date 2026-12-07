# Hướng dẫn bật Đăng nhập Google / Facebook & Đưa PulseFlow lên Tên miền riêng

## 1. Cấu hình file `backend/.env`

Sao chép file mẫu `backend/.env.example` thành `backend/.env` và điền các biến cần thiết:

```env
PORT=3001
NODE_ENV=development
PUBLIC_API_URL=http://localhost:3001
PUBLIC_APP_URL=http://localhost:3005
CORS_ORIGINS=http://localhost:3000,http://localhost:3005

# Chuỗi bí mật ký phiên đăng nhập (nên dùng chuỗi ngẫu nhiên >= 32 ký tự khi lên production)
AUTH_SESSION_SECRET=change-me-to-a-long-random-secret-at-least-32-chars

# Google OAuth 2.0 (lấy miễn phí từ Google Cloud Console)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Facebook OAuth 2.0 (lấy miễn phí từ Meta for Developers)
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
```

*(Lưu ý: Khi chưa cấu hình Google/Facebook trong `backend/.env`, 2 nút đó tự động ẩn đi để giao diện gọn sạch; ngay khi điền key và khởi động lại Backend, nút sẽ tự động xuất hiện và hoạt động thật.)*

---

## 1B. Bật gửi Email thật (OTP xác minh & Quên mật khẩu) trong 2 phút

PulseFlow V5 hỗ trợ **2 cách gửi email miễn phí** (chỉ cần chọn 1 trong 2):

### Cách 1: Dùng Gmail cá nhân (Nhanh nhất, miễn phí 100%, không cần tên miền)
1. Bật **Xác minh 2 bước (2-Step Verification)** cho tài khoản Google của bạn.
2. Vào [Google App Passwords](https://myaccount.google.com/apppasswords) → tạo App Password tên `PulseFlow` → Google cấp cho bạn mật khẩu ứng dụng 16 ký tự (ví dụ `abcd efgh ijkl mnop`).
3. Điền vào `backend/.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=emailcuaban@gmail.com
   SMTP_PASS=abcdefghijklmnop
   MAIL_FROM=PulseFlow <emailcuaban@gmail.com>
   ```
4. Khởi động lại Backend → mọi mã OTP đăng ký & đặt lại mật khẩu sẽ gửi thẳng vào hộp thư thật trong 2 giây!

### Cách 2: Dùng Resend (Miễn phí 3.000 email/tháng, chuyên nghiệp cho Production)
1. Đăng ký tài khoản miễn phí tại [resend.com](https://resend.com) → vào **API Keys** → tạo key `re_...`.
2. Điền vào `backend/.env`:
   ```env
   RESEND_API_KEY=re_xxxxxxxxxxxxx
   MAIL_FROM=PulseFlow <onboarding@resend.dev>
   ```
3. Khởi động lại Backend là chạy ngay.

---

## 2. Cách lấy khóa Google OAuth 2.0 miễn phí (3 phút)

1. Vào [Google Cloud Console](https://console.cloud.google.com/) → tạo dự án mới (ví dụ `PulseFlow`).
2. Vào **APIs & Services → OAuth consent screen** → chọn **External**, điền tên app `PulseFlow` và email hỗ trợ.
3. Vào **Credentials → Create Credentials → OAuth client ID → Web application**:
   - **Authorized JavaScript origins:**
     - Local: `http://localhost:3005`
     - Production: `https://tenmiencuaban.com`
   - **Authorized redirect URIs:**
     - Local: `http://localhost:3001/bff/v1/auth/google/callback`
     - Production: `https://api.tenmiencuaban.com/bff/v1/auth/google/callback`
4. Copy **Client ID** và **Client Secret** dán vào `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `backend/.env`, sau đó khởi động lại Backend.

---

## 3. Cách lấy khóa Facebook Login miễn phí (3 phút)

1. Vào [Meta for Developers](https://developers.facebook.com/) → **My Apps → Create App → Authenticate and request data from users with Facebook Login**.
2. Vào **Facebook Login → Settings → Valid OAuth Redirect URIs**, thêm:
   - Local: `http://localhost:3001/bff/v1/auth/facebook/callback`
   - Production: `https://api.tenmiencuaban.com/bff/v1/auth/facebook/callback`
3. Vào **App Settings → Basic**, copy **App ID** và **App Secret** dán vào `FACEBOOK_APP_ID` và `FACEBOOK_APP_SECRET` trong `backend/.env`, sau đó khởi động lại Backend.

---

## 4. Quy trình mở tên miền riêng cho mọi người truy cập (Web + sau này iOS/Android)

1. **Mua tên miền** (~250k–350k/năm, ví dụ `pulseflow.app` trên Cloudflare / Namecheap / Tenten).
2. **Deploy Frontend (`frontend/`) lên Vercel (Miễn phí):**
   - Root directory: `frontend`
   - Env: `NEXT_PUBLIC_BFF_URL=https://api.pulseflow.app`
   - Trỏ tên miền `pulseflow.app` vào Vercel.
3. **Deploy Backend (`backend/`) lên Railway / Render / VPS:**
   - Env: `NODE_ENV=production`, `PUBLIC_API_URL=https://api.pulseflow.app`, `PUBLIC_APP_URL=https://pulseflow.app`, `CORS_ORIGINS=https://pulseflow.app`, cùng `AUTH_SESSION_SECRET` và key Google/Facebook.
   - Trỏ subdomain `api.pulseflow.app` vào server Backend (SSL HTTPS cấp tự động).
4. **Khi có trên 1.000 người dùng hoặc lên iOS/Android:**
   - Gắn PostgreSQL (Supabase/Neon) vào lớp `backend/src/infrastructure/repositories/` (giữ nguyên toàn bộ Domain, Application, BFF và Frontend).
