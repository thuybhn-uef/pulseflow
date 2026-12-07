# Council Round 1: Claude (UX & Behavioral Product)

> Phạm vi đọc: `docs/SPEC.md`, `frontend/src/components/{landing,studio,phone}.tsx`, `backend/src/domain/services/*`, cùng các file liên quan được trích dẫn bên dưới.
> Quy ước: **[XM]** = đã xác minh trong code · **[SL]** = suy luận về hành vi người dùng, chưa có dữ liệu thật.

UI do tôi dựng, nên tôi sẽ nói thẳng: PulseFlow hiện là một **bản demo kỹ thuật đẹp**. Nó chưa thành **công cụ hình thành thói quen**. Thứ được trau chuốt nhất là chiếc iPhone giả, trong khi phần người dùng phải tự làm (ghi đồ uống, nghỉ mắt) lại chưa có gì hỗ trợ.

## 1. Năm lỗi UX / hành vi cụ thể

**1. Lời nhắc không bao giờ đến tay người dùng. [XM]**
`nextReminderInMin` và `nextBreakInSec` chỉ hiện dưới dạng con số trong `HydrationCard` và `EyeBreakCard` (`studio.tsx`). Không có Notification API, push hay âm báo khi đến giờ. `beep()` chỉ kêu **sau khi** đã nghỉ mắt xong, không kêu lúc cần nghỉ. Khi countdown về 0, người dùng chỉ thấy dòng chữ "Đến giờ" trong một tab mà họ đã không còn nhìn. Dynamic Island, nơi SPEC đặt toàn bộ lời hứa "liếc là thấy", hiện chỉ là mockup trong `PhoneStudio`. Vòng thói quen thiếu hẳn **trigger**.

**2. Quick Log có cái bẫy dung tích gây sai số liệu nghiêm trọng. [XM]**
`QuickLog` giữ `vol` mặc định là 250ml cho **mọi** đồ uống. Bấm "Espresso đúp" lúc đó sẽ ghi 250ml espresso. `HydrationCalculator.caffeine` scale tuyến tính (250/60 × 125) ra **≈521mg**, vượt giới hạn 400mg chỉ sau một lần bấm, và trạng thái nhảy thẳng sang `caution`. Ngoài ra không có "lặp lại ly vừa rồi", không có đồ uống yêu thích, và mỗi lần ghi tốn hai thao tác.

**3. Mở app buổi sáng là bị chấm "Low Battery". [XM]**
`EnergyScoreCalculator`: 9 giờ sáng chưa uống gì, chưa nghỉ mắt thì điểm = 0 + 0 + 25 = **25**, rơi vào "Low Battery" màu đỏ `#F43F5E`. Điểm số đang đo *tiến độ trong ngày* nhưng lại trình bày như *trạng thái sức khỏe*. Câu đầu tiên app nói với người dùng mỗi sáng là "bạn đang hết pin". Thêm nữa, `targetToday: 8` bị hard-code (`get-dashboard-data.ts:62`), trong khi chu kỳ 20 phút trong 8 tiếng là 24 lần. Con số mâu thuẫn với chính quy tắc 20-20-20 mà app quảng cáo.

**4. Streak dễ gãy và gãy là mất luôn. [XM + SL]**
`WeeklyStreak` chỉ tính ngày đạt đủ `effectiveHydrationMl`. Người uống cà phê bị trừ hệ số (espresso ×0.8, cold brew ×0.82) nên khó đạt mục tiêu hơn. Thiếu một ngày là chuỗi về 0, không có ngày miễn hay "đóng băng". [SL] Đây đúng là công thức của hiệu ứng "kệ, hỏng rồi" (what-the-hell effect): gãy streak một lần, người dùng bỏ luôn.

**5. Dữ liệu thật trộn lẫn với nút test. [XM]**
`SimulateControls` (gồm `Complete Eye Break` và `Reset Today`) nằm ngay cạnh dữ liệu thật trong `/app`. Người dùng có thể tự cộng điểm nghỉ mắt mà không nghỉ, và điểm số mất ý nghĩa. `Reset Today` xóa sạch cả ngày, chỉ được chặn bằng `window.confirm`. Màn lỗi `LoadingOrError` hiện lệnh `npm run dev:backend` cho người dùng cuối.

## 2. Vì sao người dùng bỏ sau 2 ngày, và cách sửa vòng thói quen

[SL] Ngày 1: tò mò, bấm thử, thấy orb nước dâng lên, vui. Ngày 2: quên mở tab, không có gì nhắc, tối mở ra thấy "Low Battery", streak 0, phải ghi bù 5 ly. Ngày 3: không quay lại. Chi phí ghi lại (nhớ, mở, chọn dung tích, chọn loại) lớn hơn phần thưởng (một con số trừu tượng).

Sửa theo vòng Trigger → Action → Reward → Investment:
- **Trigger:** Web Notification + nhắc theo ngữ cảnh ("Ly cà phê lúc 15:30 sẽ còn 62mg lúc 23:00"), không nhắc theo giờ cố định. Đưa lên native widget hoặc extension trình duyệt/VS Code cho dev.
- **Action:** ghi một chạm. Nhớ dung tích riêng cho từng đồ uống, có nút "Như hôm qua", và cho phép ghi ngược giờ ("lúc 8h tôi uống một ly phin").
- **Reward:** đổi điểm sáng thành **"đúng nhịp so với giờ này"** (pacing curve), không chấm theo tổng tuyệt đối. Phần thưởng thật sự là giấc ngủ, nên cho người dùng chấm "Đêm qua ngủ thế nào?" và nối với caffeine lúc đi ngủ.
- **Investment:** streak có 1 ngày miễn mỗi tuần. Tính streak theo "ngày đúng nhịp", không chỉ theo lượng nước.

## 3. Thứ có thể thật sự giữ chân người dùng

- **Onboarding 3 câu, dưới 20 giây:** "Mấy giờ bạn ngủ?", "Bạn thường uống gì buổi sáng?", "Ly thứ mấy thì bắt đầu mất ngủ?". Hiện landing đẩy thẳng vào dashboard với mặc định, nên người dùng không thấy app hiểu mình. [XM] `safeCutoffTime` luôn giả định một liều 125mg, bỏ qua lượng caffeine đang có trong người. Giờ cắt caffeine phải tính theo cá nhân và theo thời gian thực thì mới thành "aha moment".
- **Micro-interactions:** orb sóng nước và spring animation đã tốt. Còn thiếu phản hồi *có ý nghĩa*: khi ghi một ly cà phê, cho đường cong caffeine "đổ bóng" tới giờ ngủ ngay lúc đó, kèm số mg dự kiến. Hiệu ứng nên trả lời được câu "hành động này làm gì với tối nay của tôi?".
- **Copywriting:** hero "Ly cà phê thứ ba lúc 4 giờ chiều? 11 giờ đêm vẫn tỉnh như sáo" đánh trúng nỗi đau, nên giữ. Nhưng giọng trong app thì sáo: tip từ `DashboardPresenter` là câu chung chung ("Take a water break…"). Nên viết cụ thể, có số, có giờ, và có chút hài hước dân văn phòng.
- **Preset Việt Nam / Global:** catalog hiện là thực đơn Silicon Valley (Ceremonial Matcha, Double Espresso, Cold Brew). Dân văn phòng Việt uống **cà phê sữa đá phin (Robusta, caffeine cao hơn Arabica rõ rệt), bạc xỉu, trà đá, trà sữa, nước dừa, Sting/Redbull**. Thiếu những món này thì caffeine bị đếm thiếu và người dùng thấy app "không phải cho mình". Nên làm preset theo vùng, tự chọn theo locale, mỗi món có dung tích và mg mặc định thực tế (ví dụ "ly phin văn phòng 200ml").

## 4. Năm câu hỏi chất vấn

**Gửi Codex (Health-Science / Backend):**
1. Bán thải caffeine ở người khỏe dao động khoảng 3–7 giờ, và lệch mạnh theo CYP1A2, hút thuốc, thuốc tránh thai, thai kỳ. Vì sao `halfLifeHours = 5` là hằng số? Có lộ trình hiệu chỉnh theo phản hồi giấc ngủ không, hay ta đang đưa ra "giờ cắt an toàn" với độ chính xác giả?
2. Các hệ số `espresso: 0.8`, `matcha: 0.88`, `electrolyte: 1.15` lấy từ nguồn nào? Beverage Hydration Index (Maughan et al., 2016) cho thấy cà phê ở liều vừa bù nước gần như nước lọc, còn sữa và ORS lại cao hơn nước. Nếu hệ số sai, toàn bộ trụ cột "hydration thông minh" đang dạy người dùng một điều sai.
3. Sao `targetToday` cố định là 8 trong khi chu kỳ nghỉ mắt cho chỉnh 5–60 phút? Và vì sao điểm năng lượng không chuẩn hóa theo giờ trong ngày, để người dùng không bị chấm "Low Battery" lúc 9 giờ sáng?

**Gửi Antigravity (Market / Strategy):**
4. Dynamic Island và Lock Screen Live Activity là tính năng iOS native. Ta đang có một web app. Kênh phân phối thật là gì: app iOS, PWA, extension trình duyệt/VS Code cho dev, hay Zalo Mini App? Nếu chưa trả lời được, phần lớn bề mặt UI hiện tại chỉ là marketing cho một sản phẩm chưa tồn tại.
5. Ai trả tiền, và vì sao không dùng app nhắc uống nước miễn phí hay Apple Health? Thị trường Việt Nam có mức sẵn lòng chi trả thấp cho app sức khỏe cá nhân. Hướng B2B (gói wellness cho HR công ty IT) có phải là mũi nhọn thực tế hơn B2C không? Có dữ liệu nào về thói quen caffeine của dân văn phòng Việt để biện minh cho định vị "caffeine + giấc ngủ" không?
