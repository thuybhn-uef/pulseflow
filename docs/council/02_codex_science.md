# Round 1 — Phản biện khoa học và kiến trúc

PulseFlow đang chấm hành vi ghi log rồi gọi đó là năng lượng sinh học. `docs/SPEC.md` và `docs/API_CONTRACT.md` §2.2 đóng đinh giả định chưa kiểm chứng; tuân thủ contract không chứng minh giá trị khoa học. Phạm vi: phản biện mã nguồn.

## 1. Công thức tạo độ chính xác giả

**Hydration:** `backend/src/domain/services/hydration-calculator.ts:5` tính `round(volumeMl × hydrationFactor)`; `backend/src/domain/entities/drink-catalog.ts:5` đặt điện giải bằng 1,15. Vì vậy 1.000 ml thành 1.150 ml: chỉ có thể gọi là quy đổi, không phải nước thực sự hấp thu như SPEC mô tả. Hệ số trà/cà phê thiếu nguồn, điều kiện áp dụng; tổng cộng bỏ qua thức ăn, thất thoát và thời gian. `frontend/src/components/studio.tsx:580` còn gọi bản dịch `absorbed`, củng cố hiểu lầm đo lường.

**Caffeine:** `backend/src/domain/services/caffeine-decay-model.ts:5–19` dùng `C₀ × 0,5^(Δt/5)`, giả định hấp thu tức thì, bán rã đồng nhất; không biểu diễn sai số liều hay biến thiên cá nhân. `status()` so lượng còn lại với giới hạn *mỗi ngày*, lẫn hai đại lượng khác nghĩa. `safeCutoffTime()` dòng 23–27 chỉ giải cho một liều 125 mg xuống 50 mg, bỏ caffeine tồn dư; chữ “safe” không được phép suy ra từ phép tính này. `studio.tsx:367–410` vẽ đường 50 mg và giờ “an toàn” nhưng không hiển thị bất định.

**Eye-Break:** `backend/src/application/use-cases/get-dashboard-data.ts:32,62–64` đếm từ lần nghỉ/đầu phiên, mục tiêu 8; trong khi 480/20 = 24 khoảng làm việc. Không có thời gian màn hình thực tế. `backend/src/application/use-cases/commands.ts:46–48` tin duration client; contract chấp nhận 5 giây, vẫn cộng một lượt. `studio.tsx:200` cho hoàn thành ngay bằng nút mô phỏng. Đồng hồ chạy không chứng minh người dùng nhìn xa; không được gọi là tuân thủ y khoa.

**Energy:** `backend/src/domain/services/energy-score-calculator.ts:5–9` cộng `min(50,H/G×50) + min(25,B/8×25) + {25,16,6}`. Trọng số không có biến đích hay hiệu chuẩn. Uống đủ và bấm tám lượt vẫn đạt **81, “Peak Flow”**, dù caffeine `caution`. Buổi sáng thiếu log thành “Low Battery”; hạ mục tiêu làm điểm tăng mà sinh lý không đổi. Không đo giấc ngủ, nhịp sinh học hay năng lượng: tên điểm vượt xa dữ liệu.

## 2. Mô hình có thể kiểm chứng, ranh giới an toàn

Tách thể tích ghi nhận, ước tính và cảm nhận tự báo cáo. Mỗi tham số cần nguồn, đối tượng áp dụng, phiên bản và bất định. Giữ caffeine dạng tổng liều suy giảm nhưng hiển thị dải kịch bản bán rã; không suy ngược chuyển hóa cá nhân chỉ từ cảm giác ngủ.

Thu thập tự nguyện múi giờ IANA, giờ thức/ngủ, lịch ca, khẩu phần, thời điểm uống và mức tỉnh táo. So tiến độ với thời gian thức đã trôi qua; nghỉ mắt theo phiên màn hình có pause, không theo ngày cố định. Đây là cá nhân hóa lịch nhắc, chưa phải đo pha sinh học.

Đổi điểm thành tiến độ thói quen; thiếu dữ liệu phải hiện “chưa đủ”, không bằng không. Kiểm định triển vọng với mức tỉnh táo tự báo cáo, tách người và thời gian giữa huấn luyện/đánh giá; so baseline đơn giản, báo sai số và tỷ lệ thiếu log. Thử nghiệm nhắc cần đo khó chịu, bỏ ứng dụng và lợi ích, không chỉ lượt bấm.

Không chẩn đoán mất nước, bảo đảm ngủ an toàn hay kê liều. Không thúc uống dồn để giữ streak. Với người có hạn chế dịch, thai kỳ, bệnh nền hoặc thuốc liên quan, tắt khuyến nghị tăng lượng và hướng tới chuyên gia; không thu hồ sơ bệnh án không cần thiết. Disclaimer không sửa được nhãn gây hiểu sai.

## 3. Khoảng trống triển khai thực tế

`backend/src/bff/routes/register-routes.ts:26` tin `x-user-id`, mặc định chung `demo-user`: biết định danh có thể đọc/xóa dữ liệu người khác. Cần danh tính xác thực, phân quyền từng tài nguyên, cô lập demo; CORS không thay thế xác thực.

`backend/src/domain/services/time.ts:1` dùng múi giờ server; `get-dashboard-data.ts:10,23–30` giữ phiên trong Map và tải toàn bộ lịch sử mỗi lần đọc. Restart/đa replica làm lệch phiên; SQLite đồng bộ (`backend/src/infrastructure/db/database.ts:73`) chặn event loop khi truy vấn. Cần phiên bền vững, phân trang, tổng hợp ngày, cửa sổ caffeine có sai số đuôi được kiểm soát; benchmark trước khi chọn database khác. Lưu phiên bản mục tiêu để đổi settings không viết lại streak cũ.

Polling 60 giây (`studio.tsx:80`) không phải push. Thiếu đăng ký thiết bị, consent, scheduler bền vững, outbox, retry/dedup, quiet hours và vòng đời token. BFF cần adapter Web Push/APNs/FCM, client native cho Live Activity, DTO theo khả năng client. Mobile/extension cần thời điểm sự kiện và nhận, idempotency, đồng bộ offline, revision chống snapshot cũ ghi đè, chính sách lưu/xóa dữ liệu. Coordinator phải duyệt contract mới trước triển khai.

## 4. Đúng năm câu hỏi thách thức

1. **Claude:** Khi caffeine caution nhưng điểm 81, UX nào chặn hiểu lầm “Peak Flow” nghĩa là an toàn?
2. **Claude:** Làm sao phân biệt bỏ log với bỏ uống mà không ép nhập liệu hoặc phá streak?
3. **Claude:** Thử nghiệm nào chứng minh nhắc nghỉ giúp ích thay vì chỉ tăng click và notification fatigue?
4. **Antigravity:** Ai trả tiền cho lợi ích nào, và chỉ số D30 nào bác bỏ giả thuyết giá trị?
5. **Antigravity:** Nếu bỏ “hấp thu thực tế” và “sleep-safe”, lợi thế nào còn đủ để tài trợ native, push và bảo mật?
