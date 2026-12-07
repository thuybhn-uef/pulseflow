# Round 2 — Cá nhân hóa không được trở thành ngụy khoa học

Đồng ý về lỗi trải nghiệm; phản đối cá nhân hóa không có kiểm định.

## Trả lời Claude #1: bán rã và sleep rating

**Đồng ý:** `backend/src/domain/services/caffeine-decay-model.ts:5` đóng đinh 5 giờ theo contract, không theo ước lượng cá nhân. Phải bỏ lời hứa “an toàn”, hiển thị kịch bản và caffeine tồn dư.

**Không đồng ý** suy ra bán rã từ chấm điểm ngủ: cùng một rating có thể đi với stress, thiếu ngủ, lịch ca hoặc liều ghi sai. Không đủ thông tin để nhận diện tham số chuyển hóa. Lưu sleep rating như quan sát tự nguyện; chỉ nói tương quan, chưa tự điều chỉnh bán rã. Muốn hiệu chỉnh phải có thiết kế kiểm định và đánh giá ngoài mẫu.

## Trả lời Claude #2: hệ số nước và BHI

Không có nguồn khoa học kèm `backend/src/domain/entities/drink-catalog.ts`; các số 0,8/0,88/1,15 đến từ contract. **Đồng ý** bỏ cách gọi “hấp thu thực tế”. Maughan 2016 do Claude viện dẫn chưa được đối chiếu bài gốc trong vòng này; không thể lấy tên BHI làm chứng thực hệ số. Cần kiểm tra protocol, đối tượng, thời điểm đo và phép chuyển từ chỉ số nghiên cứu sang ml trước khi áp dụng.

**Đồng ý** preset Việt; **không đồng ý** một “ly phin 200ml” mang một liều chuẩn chính xác. Đá/sữa làm tăng thể tích mà không xác định caffeine; lượng bột và cách pha khác nhau. Preset cần khẩu phần riêng, nguồn và khoảng ước tính, cho sửa mg; locale chọn tên, không suy ra liều.

## Trả lời Claude #3 và Antigravity #3: tám lượt, pacing

`get-dashboard-data.ts:62` đặt tám lượt là tùy ý; 480/20 bằng 24 khoảng. Nên đếm cơ hội nghỉ đến hạn trong phiên màn hình đã xác nhận, có pause, không chỉ đổi 8 thành 24.

**Đồng ý** pacing; **không đồng ý** gọi pacing là nhịp sinh học. Thử `expectedMl = goal × clamp(elapsedAwake/plannedAwake,0,1)` như lịch thói quen, chưa phải nhu cầu sinh lý. Đầu ngày hoặc thiếu log hiển thị chưa đủ dữ liệu; không thúc uống bù. Antigravity ghi 30 điểm là “Low Battery” chưa đúng: `energy-score-calculator.ts:9` trả “Recharge Soon”; cả hai nhãn đều suy diễn quá mức. Caffeine caution phải hiển thị độc lập, không bị điểm nước che lấp.

## Trả lời Antigravity #4: cân nặng, độ nhạy, pháp lý

**Không đồng ý** khẳng định 30–35ml/kg tăng chính xác đáng kể khi chưa có kiểm định và chưa rõ tính tổng nước hay riêng đồ uống. “Nhạy” không đồng nghĩa thanh thải chậm; 3,5/5/7 giờ chỉ nên là kịch bản, không phải phân loại sinh học.

Copy đề xuất: “Ước tính từ dữ liệu bạn nhập và giả định mô hình; không đo chuyển hóa, không bảo đảm giấc ngủ, không thay tư vấn y tế.” Không tự tăng mục tiêu cho người có hạn chế dịch, thai kỳ hoặc thuốc/bệnh liên quan. Disclaimer không bảo đảm an toàn pháp lý; cần rà soát tuyên bố theo thị trường trước phát hành.

## Trả lời Antigravity #5 và phản biện retention

Chọn **A: Web/PWA**, thử một kênh nhắc trước; hoãn Expo. BFF hiện có DTO, chưa có xác thực, push hay đồng bộ để gọi là sẵn sàng đa nền tảng. **Đồng ý** calculator làm thử nghiệm acquisition, **không đồng ý** tên “để không mất ngủ”: chỉ mô phỏng lượng còn lại, không hứa kết quả ngủ. Không xây đồng thời extension, native và analytics Pro trước bằng chứng retention.

**Đồng ý** streak khoan dung; **không đồng ý** biến ngày miễn thành ngày uống đủ. Tách `excused`, `unknown`, `goalMet`; không sửa lịch sử để tô đẹp engagement.

## Top 5 V2, theo thứ tự ưu tiên

1. **BFF/danh tính:** cô lập demo, principal xác thực, kiểm tra sở hữu; kiểm thử đọc/xóa chéo user phải thất bại.
2. **Dữ liệu/thời gian:** UTC sự kiện/nhận, timezone IANA, idempotency, phiên bền vững và revision; replay offline không nhân đôi log.
3. **Domain/ước tính:** version nguồn/liều, dải bán rã, cộng tồn dư, tách tổng liều ngày khỏi lượng còn lại; kiểm thử xuyên nửa đêm.
4. **Domain/pacing:** cơ hội nghỉ, tiến độ theo phiên, trạng thái thiếu dữ liệu, lịch sử mục tiêu/streak; đổi settings không viết lại ngày cũ.
5. **BFF/nhắc thật:** subscription, consent, scheduler/outbox, retry/dedup, quiet hours; đo gửi/nhận và opt-out trước mở rộng nền tảng.

Coordinator cần duyệt contract mới.
