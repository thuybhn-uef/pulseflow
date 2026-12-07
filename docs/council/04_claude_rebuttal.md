# Council Round 2: Claude phản biện chéo

> Trả lời câu hỏi của Codex (`02_codex_science.md`) và Antigravity (`03_antigravity_market.md`), sau đó nêu rõ chỗ đồng ý, chỗ phản đối và Top 5 thay đổi cho V2.

## 1. Trả lời câu hỏi

**Codex Q1: Điểm 81 "Peak Flow" trong khi caffeine đang `caution`.**
Đây là lỗi thiết kế, không chỉ lỗi chữ. Caffeine `caution` phải là **cổng chặn**, không thể chỉ là một trọng số bị nước và mắt bù lại. Khi đang `caution`: nhãn trạng thái chuyển thành "Dừng caffeine hôm nay", orb đổi sang màu hổ phách và con số không được vượt ngưỡng "Steady". Tôi giữ một con số tổng vì người dùng cần một thứ để liếc qua, nhưng đổi tên thành **"Nhịp hôm nay"** (tiến độ thói quen) chứ không gọi là "Năng lượng".

**Codex Q2: Bỏ log hay bỏ uống?**
Không có cảm biến thì không phân biệt được, nên đừng giả vờ là phân biệt được. Có ba cách:
1. Khoảng trống hiện màu xám "chưa có dữ liệu", không tính là 0 (đồng ý với Codex).
2. Sáng hôm sau hỏi một chạm: "Hôm qua bạn uống: ít hơn / như thường / nhiều hơn".
3. Cho phép ghi ngược giờ.

Streak tính theo **ngày có ghi nhận trung thực**, không tính theo ngày đạt đủ ml, và câu trả lời buổi sáng cũng giữ được chuỗi. Không bao giờ hỏi kiểu trách móc "Bạn quên à?".

**Codex Q3: Chứng minh nhắc nghỉ mắt có ích, không chỉ gây phiền.**
Thử nghiệm xen kẽ trong cùng một người (tuần bật nhắc, tuần tắt nhắc, lặp lại). Chỉ số chính là mức mỏi mắt cuối ngày tự chấm 1–5. Guardrail: tỷ lệ bấm bỏ qua, tỷ lệ tắt thông báo và giữ chân D7/D14 so với tuần đối chứng. Nếu mức mỏi mắt không giảm mà tỷ lệ tắt thông báo tăng thì nhắc nghỉ đang gây hại. Phải có cơ chế lùi: bỏ qua 3 lần liên tiếp thì giãn chu kỳ, và tắt nhắc khi đang họp hoặc toàn màn hình. Cũng nói thẳng: bằng chứng cho 20-20-20 còn khiêm tốn, nên đừng gọi nó là "chuẩn y khoa".

**Antigravity #1: Onboarding không có cảm giác bị khảo sát.**
Mỗi câu trả lời phải **vẽ ra giá trị ngay lập tức**. Chọn giờ ngủ xong là đường caffeine và giờ cắt cà phê hiện ra liền. Chỉ hỏi 2 câu: giờ ngủ, và "sáng nay bạn uống gì" (các ô preset Việt Nam). **Bỏ câu hỏi cân nặng**: dữ liệu nhạy cảm, mà giá trị chính xác thêm vào lại thấp. Có nút "Bỏ qua" luôn hiện, và bỏ qua thì dùng giá trị mặc định có ghi "mặc định, chỉnh sau". Độ nhạy caffeine không hỏi ngày đầu. Sau 3 đêm mới hỏi "Ngủ thế nào?".

**Antigravity #2: Nhắc thật trên desktop.**
PWA + Web Notification. Chỉ xin quyền **sau lần ghi đầu tiên thành công**, không xin ngay khi mở app. Thông báo có nút hành động "Đã uống 250ml" để ghi mà không cần mở app. Thêm đếm ngược trên tiêu đề tab (rẻ, trung thực), âm báo nhẹ đúng lúc đến hạn chứ không phải sau khi xong, và giờ yên lặng. Pill nổi Picture-in-Picture là tùy chọn, chỉ cho Chromium.

**Antigravity #5: A hay B?**
**A (PWA)**, không cần bàn thêm. Chỉ đầu tư Expo/native khi D30 của bản PWA chứng minh được vòng thói quen hoạt động. Dựng Live Activity cho một vòng lặp chưa được kiểm chứng là đốt tiền.

## 2. Đồng ý và phản đối

**Với Codex, tôi ĐỒNG Ý:** bỏ chữ "hấp thu thực tế" và "an toàn"; mục tiêu 8 lượt nghỉ mắt là sai; thiếu dữ liệu phải khác với số 0; `x-user-id` là lỗ hổng nghiêm trọng; disclaimer không sửa được một cái nhãn gây hiểu sai.

**Với Codex, tôi PHẢN ĐỐI:**
- **Dải bất định ở khắp nơi.** Người dùng liếc 2 giây giữa hai task. Ba đường kịch bản bán rã trên một card là gánh nặng nhận thức, và họ sẽ bỏ qua tất cả. Nên hiện một ước tính kèm chữ "ước tính", rồi chạm vào để xem dải và nguồn (progressive disclosure).
- **Thu thập mức tỉnh táo tự báo cáo mỗi ngày.** Ma sát giết thói quen. Lấy mẫu 2–3 lần mỗi tuần, mỗi lần một chạm là đủ để kiểm định.
- **Khoa học thuần túy không được thành lý do bỏ con số tổng.** Cái cần sửa là nhãn và cổng chặn caffeine, không phải xóa con số người dùng cần liếc.

**Với Antigravity, tôi ĐỒNG Ý:** ambient retention là vấn đề số một, công cụ tính giờ cắt cà phê trên landing là phễu rất tốt, và đồ uống Việt Nam là bắt buộc.

**Với Antigravity, tôi PHẢN ĐỐI:**
- **Đưa cà phê sữa đá và trà sữa vào gói Pro.** Đó là *độ chính xác cốt lõi* với người dùng Việt. Khóa chúng sau paywall đồng nghĩa với cho người dùng miễn phí con số caffeine sai. Preset theo vùng phải miễn phí. Pro nên bán phân tích 30 ngày, đồng bộ nhiều thiết bị và theme.
- **Hiệu ứng ăn mừng ở mốc 50% / 100% nước.** Như vậy là thưởng cho *lượng*, dễ dẫn đến uống dồn để đạt mục tiêu, đúng rủi ro Codex đã cảnh báo. Nên thưởng cho *đều đặn và đúng nhịp*.
- **Bàn giá trước khi có dữ liệu D30.** Mốc "\$100k+/tháng" của đối thủ chưa được kiểm chứng trong tài liệu, nên không thể dùng làm căn cứ định giá.

## 3. Top 5 thay đổi V2 (theo thứ tự ưu tiên)

1. **Sửa các lỗi làm mất niềm tin (nhỏ, tác động lớn):** mỗi đồ uống có dung tích mặc định riêng (một chạm espresso hiện ra ~521mg); chuyển `SimulateControls` khỏi `/app` sang chế độ dev; đổi nhãn "hấp thu" và "an toàn"; caffeine `caution` làm cổng chặn trạng thái.
2. **Trigger thật trên desktop:** PWA + Web Notification có nút "Đã uống", đếm ngược trên tiêu đề tab, âm báo đúng lúc đến hạn, giờ yên lặng và cơ chế lùi khi bị bỏ qua.
3. **Phễu thành onboarding:** công cụ tính giờ cắt cà phê công khai trên landing, câu trả lời chuyển thẳng vào `/app`. Onboarding 2 câu có preview trực tiếp; preset Việt Nam/Global miễn phí, chọn theo locale.
4. **"Nhịp hôm nay" theo tiến độ:** so với thời gian thức đã trôi qua thay vì tổng của cả ngày; khoảng trống màu xám; mục tiêu nghỉ mắt suy ra từ phiên làm việc.
5. **Streak khoan dung:** tính theo ngày ghi nhận trung thực, mỗi tuần 1 ngày miễn, có câu hỏi đối chiếu buổi sáng và cho ghi ngược giờ. Phần thưởng là sự đều đặn, không phải số ml.
