# Quyết định Hội đồng 3 AI — Bản nâng cấp PulseFlow V2 (`COUNCIL_DECISION_V2`)

> **Nguồn dữ liệu tranh luận:** 6 biên bản phản biện độc lập & phản biện chéo qua Orca (`run_8044f284946d`):
> - Vòng 1: `docs/council/01_claude_ux.md` · `02_codex_science.md` · `03_antigravity_market.md`
> - Vòng 2: `docs/council/04_claude_rebuttal.md` · `05_codex_rebuttal.md` · `06_antigravity_rebuttal.md`
> **Nguyên tắc:** Không sửa một dòng code sản phẩm nào cho tới khi Chủ dự án duyệt bản quyết định này.

---

## 1. Các điểm ĐỒNG THUẬN TUYỆT ĐỐI (3/3 AI cùng bỏ phiếu)

1. **Chọn Hướng A (Web/PWA Desktop Companion) cho V2 — HOÃN Expo/iOS Native tới V3:**
   - Tập trung biến bản Web hiện tại thành công cụ thật sự hữu ích cho dân văn phòng & lập trình viên ngồi máy tính 8 tiếng/ngày. Chỉ đầu tư Expo/Swift Live Activity khi bản Web/PWA chứng minh được độ giữ chân thật.
2. **Sửa ngay 4 lỗi làm mất niềm tin & sai khoa học (P0):**
   - **Lỗi Quick Log `521 mg`:** Hiện bấm *Espresso đúp* bị áp dung tích `250 ml` mặc định → nhảy thành `521 mg` caffeine. Sửa: mỗi đồ uống nhớ/dùng dung tích mặc định riêng (`60 ml` cho Espresso, `200 ml` cho Cà phê sữa đá phin, `250 ml` cho Nước...) và hiển thị rõ `ml + ~mg` ngay trên nút.
   - **Lỗi điểm `81 — Peak Flow` khi Caffeine đang `caution`:** Biến `caffeine === "caution"` thành **cổng chặn trạng thái (hard gate)** — không thể hiển thị "Đỉnh phong độ", đổi trạng thái thành cảnh báo dừng caffeine và đổi tên điểm thành **"Nhịp hôm nay" (*Today's Rhythm*)** (đo tiến độ thói quen, không phóng đại thành "đo năng lượng sinh học").
   - **Lỗi tính `safeCutoffTime` & nhãn gây hiểu sai:** Cộng cả **caffeine tồn dư hiện có** khi mô phỏng giờ cắt; tách rạch ròi **tổng nạp ngày (`totalLoggedMg`)** với **lượng ước tính còn lại (`activeCaffeineMg`)**; bỏ các nhãn gây hiểu sai *"hấp thu thực tế"*, *"ngủ an toàn"*, *"chuẩn y khoa"*.
   - **Tách dữ liệu thật khỏi nút Demo/Dev:** Ẩn `SimulateControls` vào công tắc *Demo Mode* riêng (không đặt `Complete Eye Break` giả cạnh dữ liệu thật), sửa màn lỗi không lộ lệnh `npm run dev:backend`.
3. **Bỏ trạng thái "Low Battery" lúc 9h sáng — Chuyển sang Pacing theo giờ thức:**
   - So tiến độ uống nước với phần thời gian thức đã trôi qua (`expectedMl = goal × clamp(elapsedAwake / plannedAwake, 0, 1)`), đầu ngày/thiếu log hiện **"Chưa đủ dữ liệu"** màu trung tính thay vì phạt điểm đỏ, không thúc uống dồn.
4. **Cần Trigger thật trên Desktop (không còn là đồng hồ câm):**
   - PWA + **Web Notification** (chỉ xin quyền sau lần log đầu tiên, có nút thao tác nhanh *"Đã uống 250ml"*, có **Quiet Hours / Pause khi họp**, cơ chế giãn chu kỳ nếu bị bỏ qua 3 lần), đếm ngược ngay trên **tiêu đề tab trình duyệt (`19:24 · PulseFlow`)**, và âm báo nhẹ **đúng lúc đến hạn** (không phải sau khi xong).
5. **Bổ sung Preset Đồ uống Việt Nam + Global MIỄN PHÍ:**
   - Thêm *Cà phê sữa đá phin, Bạc xỉu, Trà đá, Trà sữa, Nước dừa* (chọn mặc định theo ngôn ngữ `VI`/`EN`, cho phép chỉnh `mg` ước tính vì lượng bột/đá mỗi quán khác nhau).

---

## 2. Các điểm TRANH LUẬN GAY GẮT & Cách giải quyết cân bằng

| Chủ đề tranh luận | Quan điểm đối lập | Phương án dung hòa khoa học cho V2 |
|---|---|---|
| **Hiển thị bất định Caffeine (3.5h / 5h / 7h)** | **Codex:** Bắt buộc hiện dải bất định để không tạo độ chính xác giả.<br>**Claude:** Hiện 3 đường ở mọi nơi gây rối mắt khi liếc 2 giây. | **Progressive Disclosure:** Thẻ chính hiện 1 con số gọn kèm chữ **"ước tính"**; khi chạm/hover vào biểu đồ caffeine sẽ bung dải kịch bản bán rã (`3.5h – 5h – 7h`) + ghi chú nguồn mô hình. |
| **Cá nhân hóa bán rã Caffeine & Onboarding** | **Antigravity:** Hỏi 3 câu (cân nặng, giờ ngủ, độ nhạy).<br>**Claude:** Bỏ cân nặng (2 câu: giờ ngủ + món sáng), đề xuất suy ra bán rã từ sleep rating.<br>**Codex:** Phản đối cả `30–35ml/kg` chưa kiểm định lẫn suy bán rã từ sleep rating (nhiều biến nhiễu). | **Onboarding siêu nhẹ 2 câu (<15 giây, có nút Bỏ qua):** (1) *Giờ bạn thường ngủ?* + (2) *Sáng nay bạn uống gì?* — vẽ ngay đường caffeine mô phỏng tức thì. **Không** hỏi cân nặng ngày đầu; **không** tự sửa bán rã từ sleep rating (nếu có đánh giá ngủ sau 3 đêm thì chỉ lưu làm nhật ký quan sát). |
| **Streak khoan dung (Forgiving Streak)** | **Claude:** Cho 1 ngày miễn/tuần để tránh bỏ app.<br>**Codex:** Không được tô ngày miễn thành "đạt mục tiêu" (sai lệch dữ liệu lịch sử). | Lưu 3 trạng thái riêng trong DB & UI: `goalMet` (đạt nhịp), `excused` (ngày miễn — giữ chuỗi nhưng hiển thị icon riêng, không tính là đạt ml), `unknown` (chưa có dữ liệu). Lưu kèm `goalMl` tại thời điểm ngày đó để đổi Settings không viết lại lịch sử cũ. |
| **Thu phí (Monetization) & Đồ uống VN** | **Antigravity:** Đưa món tùy chỉnh/món VN vào Pro.<br>**Claude:** Khóa món VN làm sai dữ liệu của user Việt; chưa bàn giá trước D30.<br>**Codex:** Chỉ mở rộng/monetize sau khi đạt bằng chứng retention. | **100% Preset vùng (VN/Global) đều MIỄN PHÍ.** Hoãn xây cổng thanh toán ở V2; ưu tiên kiểm chứng giữ chân với 100 người dùng thật trước, chỉ giữ phần kế hoạch Pro (đồng bộ đa thiết bị, báo cáo 30 ngày, B2B team) cho V3. |
| **Bảo mật & Hạ tầng Backend** | **Codex:** Cấm tin `x-user-id` trần, cần timezone IANA, idempotency, phiên bền vững, outbox.<br>**Antigravity:** Tránh over-engineer (giữ SQLite ở V2, chưa cần APNs/FCM). | Giữ **SQLite (`node:sqlite`)** cho V2, nhưng **khắc phục ngay lỗ hổng cốt lõi**: cấp phiên ẩn danh ký bằng cookie `HttpOnly` (cô lập hoàn toàn dữ liệu giữa từng trình duyệt/người dùng thay vì dùng chung `demo-user`), nhận **IANA timezone** từ trình duyệt, lưu phiên màn hình bền vững & hỗ trợ **idempotency key** chống log trùng. |

---

## 3. Bảng chấm điểm ưu tiên theo khung RICE (V2 Roadmap)

*(Thang điểm: Reach `1–10`, Impact `0.5–3`, Confidence `50%–100%`, Effort tính theo ngày công AI `0.5–3`. Công thức: `RICE = (R × I × C) / E`)*

| Hạng | Gói nâng cấp V2 | R | I | C | E | Điểm RICE | Độ ưu tiên | Chủ sở hữu |
|---:|---|---:|---:|---:|---:|---:|---|---|
| **1** | **Sửa 4 lỗi niềm tin P0:** dung tích mặc định theo từng món (fix `521mg`), cổng chặn caffeine `caution`, tách nhãn trung thực + disclaimer, ẩn `SimulateControls` vào Dev Mode | 10 | 3.0 | 100% | 0.5 | **60.0** | **P0 (Làm ngay)** | Codex + Claude |
| **2** | **Nhịp theo giờ thức (Time-of-Day Pacing) + Trạng thái "Chưa đủ dữ liệu" + Lịch sử mục tiêu không bị ghi đè** | 10 | 2.5 | 95% | 1.0 | **23.8** | **P0 (Làm ngay)** | Codex + Claude |
| **3** | **Desktop Trigger thật (PWA + Web Notification có nút hành động + Đếm ngược tiêu đề Tab + Âm báo đến hạn + Pause khi họp + Quiet Hours)** | 9 | 3.0 | 85% | 1.0 | **23.0** | **P0 (Làm ngay)** | Claude |
| **4** | **Phễu Công cụ Mô phỏng Caffeine lúc đi ngủ trên `/` nối thẳng vào Onboarding 2 câu trên `/app` + Preset món Việt miễn phí (kèm khoảng ước tính mg & cho chỉnh tay)** | 9 | 2.5 | 90% | 1.0 | **20.3** | **P1 (Đợt V2)** | Codex + Claude |
| **5** | **Dải bất định Caffeine (`3.5h / 5h / 7h` Progressive Disclosure) + Tách `activeMg` vs `dailyTotalMg` + Giờ cắt tính cả tồn dư** | 8 | 2.0 | 95% | 0.8 | **19.0** | **P1 (Đợt V2)** | Codex + Claude |
| **6** | **Cô lập người dùng bằng phiên ẩn danh (`HttpOnly` session cookie) + Múi giờ IANA + Idempotency + Ghi ngược giờ (`loggedAt`)** | 8 | 2.0 | 95% | 1.0 | **15.2** | **P1 (Đợt V2)** | Codex + Claude |
| **7** | **Streak khoan dung trung thực (`goalMet` / `excused` / `unknown`, 1 ngày miễn/tuần)** | 7 | 1.5 | 80% | 0.8 | **10.5** | **P2 (V2.1)** | Codex + Claude |
| **8** | **Expo iOS Native + Swift Dynamic Island + Paywall Pro / B2B** | 6 | 3.0 | 50% | 3.0 | **3.0** | **V3 (Hoãn)** | Chờ đạt D7/D30 |

---

## 4. Ranh giới An toàn Y tế & Tiêu chí Kiểm định (Kill Criteria)

- **Tuyên bố minh bạch bắt buộc (VI/EN):**
  > *"Ước tính từ dữ liệu bạn nhập và giả định mô hình tham khảo; không đo chuyển hóa thực tế, không bảo đảm giấc ngủ và không thay thế tư vấn y tế."*
- **An toàn sinh lý:** Không khuyến khích "uống dồn" cuối ngày để giữ chuỗi; nếu người dùng bật cờ *"Có chỉ định hạn chế dịch / thai kỳ / bệnh nền"* trong Settings, tắt gợi ý tăng lượng nước/caffeine.
- **Tiêu chí kiểm định sau khi phát hành V2 (Kill Criteria):**
  - Thử nghiệm với nhóm 50–100 người dùng văn phòng thật (kèm thử nghiệm tuần bật/tắt nhắc nghỉ mắt đo mỏi mắt 1–5 cuối ngày).
  - Nếu **D7 < 15%**, **D30 < 8%**, hoặc **> 40% tắt thông báo trong 72 giờ đầu** → dừng mở rộng tính năng/native và đánh giá lại giả thuyết cốt lõi.

---

## 5. Đề xuất thực thi tiếp theo (Chờ Chủ dự án duyệt)

- **Gói V2-Core (Ưu tiên 1–3, ~1 đợt chạy 3 AI qua Orca):** Sửa triệt để 4 lỗi P0 + Pacing theo giờ thức + Web Notification/Tab Countdown/Pause khi họp.
- **Gói V2-Full (Ưu tiên 1–6, ~2 đợt chạy 3 AI qua Orca):** Bao gồm toàn bộ Gói V2-Core + Công cụ mô phỏng Caffeine trên Landing `/` + Onboarding 2 câu + Preset món Việt miễn phí + Dải bất định 3.5h/5h/7h + Cô lập phiên người dùng & múi giờ IANA.
