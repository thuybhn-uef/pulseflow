# PulseFlow V14 — Kế hoạch sửa âm thanh "nhỏ quá không nghe được" (Vòng 1, chỉ lập kế hoạch)

Phạm vi: chỉ `frontend/`. Không đổi API/BFF/`API_CONTRACT.md` (`settings.soundEnabled` đã có sẵn; tùy chọn âm thanh chỉ lưu localStorage).
Cách đo: mô phỏng offline bằng Node, chép đúng DSP trong `soundscapes.ts` (thuật toán noise, biquad kiểu WebAudio/RBJ, gain, chuẩn hóa), 6 s ở 48 kHz.
Script: `C:\Users\UEF\AppData\Local\Temp\claude\s\375955800901\scratchpad\sim.js` (hiện trạng) và `sim3.js` (đề xuất). Mô phỏng không tính phần makeup ngầm của DynamicsCompressor (khoảng +2..3 dB), cũng không tính LFO và envelope của pad (lấy mức sustain).
"Loa laptop" là phép xấp xỉ: highpass 200 Hz, 2 tầng, 24 dB/oct.

## 1. Nguyên nhân gốc (ĐÃ XÁC MINH bằng code + mô phỏng)

| # | Vị trí | Vấn đề | Tác động |
|---|---|---|---|
| R1 | `lib/soundscapes.ts:67` | Noise được chuẩn hóa về −16 dBFS RMS trên **toàn băng tần** *trước* khi lọc. Sau đó gần hết năng lượng bị lowpass cắt bỏ | Mỗi lớp còn: ocean −26.0, rain −31.7, brown −22.1, pad −24.3 dBFS *trước* gain kênh |
| R2 | `:183,193,198,207,214` | Gain nội bộ thấp chồng lên nhau: oceanSwell 0.28 (−11 dB), oceanDeep 0.22, rainBed 0.26 (−11.7), rainBus 0.7, brownGain 0.52 (−5.7) | −6..−12 dB nữa |
| R3 | `:347` | Đường cong slider `v^1.35 × 0.82`. Ở giá trị preset 0.2–0.6: brown 0.45 → 0.28 (−11.1 dB); pad 0.35 → 0.20 (−14 dB); rain 0.55 → 0.37 (−8.7); ocean 0.6 → 0.41 (−7.7) | −8..−17 dB |
| R4 | `:371` | playGain 0.85 (−1.4 dB). **Không có master volume và không có makeup gain**: dù kéo cả 4 slider lên 100% vẫn chỉ được −21 dBFS | Người dùng không có cách nào tăng âm lượng |
| R5 | `:186-194,216-218,223,126-129` | Phổ dồn xuống dưới 300 Hz: ocean LP 300/460, brown LP 260/340 (góc integrator brown ~61 Hz), pad nốt gốc 87–330 Hz và LP 820. Loa laptop/điện thoại gần như không phát được dải < 150–200 Hz | Qua loa laptop mất thêm 4–6 dB và nghe như "ù ù" thay vì âm thanh rõ |
| R6 | `:92,251-253` | Hạt mưa: biên độ 0.55, bandpass hẹp Q 1.5–2.9 nên chỉ còn ~2.5% năng lượng; gain 0.06–0.2; rainBus 0.7 | Hạt mưa ở **−64.6 dBFS** (dưới lớp nền mưa 33 dB) nên hoàn toàn không nghe thấy |
| R7 | `:160` | Compressor có threshold −14 dB nhưng tín hiệu chỉ khoảng −33 nên **không bao giờ kích hoạt**. Nó vô dụng cả vai trò limiter lẫn makeup | — |
| R8 | `:156-157` | High-shelf −5.5 dB @2.4 kHz cộng LP 4.4 kHz bóp mất dải 1–5 kHz, nơi tai người nhạy nhất (tiếng mưa nằm ở đây) | Rain càng nhỏ |

**Kết quả đo hiện trạng (RMS dBFS, chưa tính makeup của compressor):**

| Preset | Toàn dải | Qua loa laptop (>200 Hz) | Peak |
|---|---|---|---|
| Code sâu (deepCode) | −32.8 | −36.6 | −20.1 |
| Cà phê mưa (rainyCafe) | −37.9 (rain −41.9, hạt mưa ≈ −73) | −38.1 | −25.5 |
| Biển lặng (quietOcean) | −35.4 | **−40.1** | −23.3 |
| Cả 4 kênh 100% | −21.1 | −24.7 | −8.2 |

Mục tiêu là −18..−14, nên hiện trạng **thiếu 18–24 dB**. Một bài nhạc thông thường ở khoảng −14 LUFS, tức âm thanh của app nhỏ hơn nhạc khoảng 20 dB, nghe như bị tắt tiếng.

**Lỗi phụ trợ (ĐÃ XÁC MINH bằng code):**
- R9 `components/studio/StudioHeader.tsx:283-314` — `beep()`/`chime()` tạo **`new AudioContext()` mỗi lần gọi**, không bao giờ `close()` (rò context; Chrome cảnh báo hoặc chặn khi số context quá nhiều) và không gọi `resume()`. Hai hàm này được gọi từ timer (`StudioHeader.tsx:108`, `PulseFlowStudio.tsx:218`, `Modals.tsx:71`), tức nằm **ngoài user gesture**. Trên Safari/iOS context sẽ ở trạng thái `suspended` nên **chuông câm**. Nếu kêu được thì cũng chỉ 0.06–0.08 (peak −24/−22 dBFS, RMS ~−33), bị ambient che lấp sau khi đã sửa.
- R10 — **Hai engine độc lập**: `desk.tsx:354` và `DreamHud.tsx:61` mỗi nơi có `new Soundscape()` riêng (2 AudioContext, mỗi engine sinh lại 2 buffer 12 s stereo ~9 MB, gây khựng khi mở Dream). Desk đang phát mà bật tiếp trong Dream thì **hai preset kêu chồng lên nhau**. Chuyển tab section khỏi "focus" thì `SoundscapeMixer` unmount, gọi `dispose()`, nhạc tắt và mix reset về deepCode (`desk.tsx:356-357`). Đóng Dream cũng dispose (`DreamHud.tsx:91`). Hai bên không đồng bộ trạng thái.
- R11 — Không fallback `webkitAudioContext` (Safari < 14.1). Không xử lý trạng thái `interrupted` của iOS (cuộc gọi, Siri) và không bắt `statechange`. Công tắc im lặng của iPhone tắt luôn Web Audio. Ở `soundscapes.ts:366`, `await ctx.resume()` có thể treo trên Safari khi không có gesture.

## 2. Kiến trúc loudness mục tiêu

**Chuỗi master mới** (`soundscapes.ts init`):
```
channels(4) → HP 60 Hz (Q .65) → highshelf 4 kHz −3 dB → LP 8 kHz (Q .5)
→ DynamicsCompressor {threshold −8, knee 6, ratio 12, attack .003, release .25}
→ postTrim 0.71 (bù makeup ngầm ≈ +3 dB của compressor Chromium/WebKit; chỉnh theo meter)
→ softClip WaveShaper (oversample "4x"; y = x khi |x|≤0.6, ngược lại sign·(0.6+0.35·tanh((|x|−0.6)/0.35)) → trần 0.95 = −0.45 dBFS, trong suốt dưới −4.4 dBFS)
→ volumeGain = (vol/100)^1.5   (mặc định vol = 70 → −4.6 dB; setTargetAtTime τ 0.05)
→ playGain (fade 0 ↔ 1.0, 0.55 s / 0.35 s)
→ AnalyserNode (meter) → destination
```
- Đường cong kênh: `gain = CAL[ch] × v` (tuyến tính, **bỏ** `^1.35 × 0.82`).
- `CAL` được hiệu chuẩn để **mỗi kênh ở slider 100% cho −10 dBFS RMS** tại đầu vào compressor (đo bằng sim3): **ocean ×8.95, rain ×9.97, brown ×4.10, pad ×4.83**. Round 2 đặt các hằng số này làm `const CAL` rồi kiểm lại bằng `meter()`.
- **Kết quả dự kiến (sim3)** ở volume mặc định 70%: Code sâu **−16.2**, Cà phê mưa **−15.6**, Biển lặng **−15.6** dBFS RMS (qua loa laptop: −18.6 / −15.6 / −17.5). Nằm trong cửa sổ −18..−14.
- Volume 100%: khoảng −11 dBFS. Cả 4 kênh 100% cho −4 dBFS trước limiter; limiter và soft-clip giữ peak ≤ −0.45 dBFS, không vỡ tiếng.

**Dời phổ lên dải loa phát được (bỏ rumble, thêm độ "rõ" mà vẫn ấm):**

| Lớp | Hiện tại | Đề xuất |
|---|---|---|
| Ocean | LP1 300 (LFO ±165), LP2 460 (±150), deep 0.22 | LP1 **650 (±350)**, LP2 **900 (±300)**, deep **0.12**, thêm HP **90 Hz** cho bus ocean. Swell 0.28 ± 0.14 giữ nguyên. Phần nghe qua loa chỉ mất −1.4 dB (trước đây −5.2) |
| Rain bed | HP 300, LP 1500/1700 | HP **400**, LP **3200/3800** |
| Hạt mưa | biên độ 0.55, BP 850–2300 Q 1.5–2.9, gain 0.06–0.2, rainBus 0.7, density 0.4+0.6v | biên độ **0.9**, BP **1200–3500 Q 0.8–1.5**, gain **0.25–0.6**, rainBus **2.1** (hạt mưa ≈ nền −6 dB, nghe rõ tiếng lách tách), density **0.6+0.6v** |
| Brown | HP 48, LP 260/340 | HP **70**, LP **500/700** |
| Pad | triMix 0.14, padLp 820 | triMix **0.35** (thêm hài âm để loa nhỏ phát được), padLp **1400**. Hợp âm giữ nguyên |

## 3. Preset mới (giá trị slider 0..1)

| Preset | ocean | rain | brown | pad | RMS @70% |
|---|---|---|---|---|---|
| Code sâu `deepCode` | 0 | 0 | **0.70** | **0.45** | −16.2 |
| Cà phê mưa `rainyCafe` | 0 | **0.75** | **0.25** | **0.40** | −15.6 |
| Biển lặng `quietOcean` | **0.75** | 0 | **0.20** | **0.30** | −15.6 |

**Hiệu ứng âm (SFX)**: cùng dùng AudioContext chung, đi thẳng ra `destination` (không qua volume của soundscape) và **chỉ phát khi `settings.soundEnabled`**:
- `chime()` (đến giờ nghỉ mắt, hoàn thành focus): 659 → 988 Hz, sine + họa âm bậc 2 ở mức 0.15, **peak 0.4 (−8 dBFS)**, attack 15 ms, decay 0.9 s. Nghe rõ khi ambient đang ở −16.
- `beep()` (nghỉ xong): 880 Hz, **peak 0.35**, 0.5 s.
- `pour()` (tùy chọn, khi logDrink thành công): noise qua bandpass quét 500 → 1400 Hz trong 0.35 s, peak 0.25, 3 nhịp "glug" amplitude-mod 9 Hz.
- `pet()` (tùy chọn, khi vuốt Otti trong Dream): 784 → 1175 Hz, triangle, peak 0.18, 0.25 s.

## 4. Autoplay Safari/Chrome + trạng thái dùng chung

**`lib/audio.ts` (mới) — một AudioContext cho toàn trang:**
1. `getAudioContext()` tạo lười: `window.AudioContext ?? window.webkitAudioContext`. Nếu không có, trả `null` để UI tắt nút (an toàn khi SSR: kiểm `typeof window`).
2. Nếu có `navigator.audioSession` thì đặt `type = "playback"` (iOS Safari 17+, CHƯA XÁC MINH trên thiết bị thật). Mục đích là để công tắc im lặng không tắt âm thanh.
3. **Mở khóa một lần**: `pointerdown`/`keydown`/`touchend` (capture) gọi `ctx.resume()` rồi phát 1 buffer im lặng 1 sample (cách unlock cho iOS). Sau đó gỡ listener. Nhờ vậy chuông do timer kích hoạt vẫn kêu được.
4. `ensureRunning()`: `resume()` chạy race với timeout 800 ms (Safari có thể không bao giờ resolve). Trả về `ctx.state === "running"`.
5. `ctx.onstatechange` cộng `visibilitychange`: nếu state là `suspended`/`interrupted` và store đang playing, gắn lại listener unlock và đặt `blocked = true`. UI hiện "Chạm để tiếp tục âm thanh".
6. SFX: nếu `!ensureRunning()` thì bỏ qua lặng lẽ (Notification vẫn gửi). **Không bao giờ tạo context mới.**

**`Soundscape` (soundscapes.ts):** nhận ctx từ `getAudioContext()`; buffer chỉ sinh **một lần cho mỗi trang**. Trong handler bấm nút, `setPlaying(true)` phải gọi `resume()` **đồng bộ** (không có `await` nào trước nó, không gọi trong `useEffect`). Khi dừng: playGain → 0, dừng scheduler, rồi chỉ `suspend()` **sau 30 s nhàn rỗi** (không phải 380 ms), để tránh SFX ngay sau đó phải resume ngoài gesture. Thêm `setVolume(v)`, `meter(): {rmsDb, peakDb}`.

**`lib/useSoundscape.ts` (mới) — một nguồn sự thật:** module-level `engine` + state `{playing, volume, mix, preset|null, blocked, supported}`. Có `subscribe`/`getSnapshot` để dùng với **`useSyncExternalStore`**, và hàm `toggle(on?)`, `setVolume`, `setMix`, `applyPreset(name)`. `preset` = tên preset nếu mix trùng hoàn toàn, nếu không thì `null` (hiển thị "Tùy chỉnh"). Lưu `{volume, mix}` vào `localStorage["pf.audio.v1"]` (debounce 300 ms, try/catch). **Không lưu `playing`**: tải lại trang thì không tự phát (theo autoplay policy). **Không dispose khi unmount.** Desk mixer và Dream HUD chỉ là hai view của cùng một store, nên bật/tắt hay đổi volume/preset ở bên này hiện ngay bên kia và không bao giờ kêu chồng. Ở dev, thêm `window.__pfAudio = { meter, state }` để QA đo.

## 5. Danh sách file (dòng hiện tại → dự kiến)

| File | Thay đổi |
|---|---|
| `frontend/src/lib/soundscapes.ts` (398 → ~440) | Chuỗi master mới, CAL, retune lớp/preset, volume, meter, dùng ctx chung. Nếu vượt 450 dòng thì tách `createSeamlessStereoNoise`/`createDropBuffer` sang `lib/audio-buffers.ts` |
| `frontend/src/lib/audio.ts` (mới, ~130) | Context chung, unlock, audioSession, ensureRunning, `chime/beep/pour/pet` |
| `frontend/src/lib/useSoundscape.ts` (mới, ~100) | Store singleton, `useSyncExternalStore`, localStorage |
| `frontend/src/components/studio/SoundscapeMixer.tsx` (mới, ~120) | Chuyển `SoundscapeMixer` ra khỏi desk.tsx; thêm slider **Âm lượng** (mặc định 70), gợi ý blocked/iOS, dùng hook |
| `frontend/src/components/desk.tsx` (644 → ~570) | Xóa SoundscapeMixer và import audio (file đã >450 từ trước, lần này làm nó nhỏ đi) |
| `frontend/src/components/dream/DreamHud.tsx` (293) | Dùng hook, bỏ engine/dispose riêng; hiển thị preset/"Tùy chỉnh"; prop `soundEnabled` để phát `pet()` trong `onPet` |
| `frontend/src/components/studio/StudioHeader.tsx` (412 → ~380) | Xóa `tone/beep/chime`, import `chime` từ `@/lib/audio` |
| `frontend/src/components/studio/Modals.tsx` (360) | Import `beep` từ `@/lib/audio` |
| `frontend/src/components/studio/PulseFlowStudio.tsx` (636, đã >450 từ trước; thêm ~3 dòng) | Đổi import (`chime` và `SoundscapeMixer`); `logDrink` thành công và `soundEnabled` thì gọi `pour()`; truyền `soundEnabled` cho `<DreamWorld>` |
| `frontend/src/lib/i18n/vi.ts` (485, đã >450) / `en.ts` (438) | `desk.masterVolume` "Âm lượng"/"Volume", `desk.customMix` "Tùy chỉnh"/"Custom", `desk.audioBlocked` "Chạm để bật lại âm thanh"/"Tap to resume audio", `desk.iosSilentHint` "iPhone: tắt chế độ im lặng nếu không nghe thấy" |

Không sửa: backend, prisma, tests/backend, API_CONTRACT. Bỏ qua (YAGNI): lookahead scheduler theo `ctx.currentTime` cho hạt mưa (Chrome không throttle tab đang phát âm thanh), ducking ambient khi chuông kêu. Chỉ thêm khi QA cho thấy cần.

## 6. Kịch bản kiểm thử nghiệp vụ cho Vòng 3 (Codex/Antigravity)

1. **Loudness**: Chrome desktop, volume 70% mặc định, từng preset, đo `__pfAudio.meter()` trong 10 s. RMS phải nằm trong **−18..−14 dBFS**. Đặt cả 4 kênh và volume về 100% thì peak ≤ −0.4 dBFS, tiếng hạt mưa không lạo xạo hay vỡ.
2. **Loa thật**: MacBook/Windows laptop và loa điện thoại, âm lượng hệ thống 50%. Từ khoảng 1 m phải nghe rõ cả 3 preset. Biển lặng phải nghe ra sóng vỗ, không chỉ tiếng ù. Cà phê mưa phải nghe ra từng hạt mưa.
3. **Đồng bộ Tab 2 ↔ Dream**: Tab 2 phát Cà phê mưa, volume 55. Mở Dream: HUD hiện đang phát, đúng "Cà phê mưa". Ở HUD đổi sang Biển lặng rồi đóng Dream: Tab 2 có slider đúng preset Biển lặng, volume 55, **chỉ 1 nguồn âm** (không kêu chồng). Tắt ở Dream thì nút Tab 2 hiện "Phát".
4. **Chuyển section và reload**: đang phát ở Tập trung, chuyển sang Nhật ký: nhạc vẫn chạy. Quay lại: UI đúng trạng thái. Reload: volume/mix được khôi phục, **không tự phát**. localStorage hỏng/JSON sai: dùng mặc định, không crash.
5. **Safari iOS**: chạm Phát thì có tiếng trong < 300 ms. Có cuộc gọi chen ngang rồi quay lại: hiện "Chạm để bật lại âm thanh", chạm thì có tiếng lại. Công tắc im lặng bật: iOS 17+ vẫn nghe (audioSession), nếu không thì hiện gợi ý.
6. **Chuông theo soundEnabled**: đã bấm vào trang một lần, `soundEnabled = on`, giờ nghỉ mắt đến hạn: chuông nghe rõ ngay cả khi soundscape đang phát. Nghỉ xong: beep. Hoàn thành focus: chime. Rót nước: pour. Vuốt Otti: pet. Khi `soundEnabled = off` thì **không SFX nào kêu**, nhưng soundscape vẫn điều khiển độc lập. Trang chưa từng được tương tác (Safari): không ném lỗi, Notification vẫn gửi.
7. **Rò context**: giả lập 30 lần chime liên tiếp. Không có AudioContext mới (`__pfAudio.state().contexts === 1`), Chrome không cảnh báo.
8. **Spam nút**: Phát/Tắt 10 lần trong 2 s. Trạng thái cuối khớp với nút, không bị kẹt `suspended`, mật độ hạt mưa không nhân đôi (scheduler không trùng).
9. **Kéo volume nhanh 0 ↔ 100**: không có tiếng lụp bụp (zipper noise). Volume 0 thì im hẳn.
10. **Không hỗ trợ Web Audio / SSR**: nút bị vô hiệu kèm thông báo, build `next build` không lỗi tham chiếu `window`.
