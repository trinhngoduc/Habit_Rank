# Focus Android (APK cho điện thoại)

Dự án Android gốc (Kotlin + WebView + Foreground Service) để đóng gói Focus thành file **`.apk`** cài trực tiếp lên điện thoại (OPPO / Android), kèm **đồng hồ nổi tối giản chỉ hiện thời gian (`MM:SS`)** đè lên mọi ứng dụng khác.

## 1. Cấu hình URL web Focus (tùy chọn)

Mở `android/config.json` để kiểm tra hoặc đổi sang domain deploy của bạn:

```json
{
  "appUrl": "https://trinhngoduc.github.io/Habit_Rank/"
}
```

## 2. Cách tạo file `.apk`

### Cách A: Dùng Android Studio (dễ nhất)
1. Mở Android Studio → **Open** → chọn thư mục `android/`.
2. Chờ Gradle đồng bộ xong.
3. Chọn menu **Build → Build Bundle(s) / APK(s) → Build APK(s)** (hoặc **Generate Signed App Bundle / APK** nếu muốn ký release).
4. File APK tạo xong nằm tại:
   `android/app/build/outputs/apk/debug/Focus-1.0.0-debug.apk`
   *(hoặc `release/Focus-1.0.0-release.apk`)*.

### Cách B: Dùng dòng lệnh (nếu máy đã cài Android SDK + JDK 17)
```bash
cd android
gradle assembleDebug
```

### Cách C: Build APK tự động trên GitHub Actions (không cần cài Android Studio)
1. Push thư mục `android/` lên GitHub repo của bạn.
2. Vào tab **Actions → Build Focus Android APK → Run workflow**.
3. Sau khi chạy xong (~2 phút), tải artifact **Focus-APK** về máy và cài file `.apk` lên điện thoại.

## 3. Lưu ý trên điện thoại OPPO (ColorOS)

- **Thanh Live Alerts trên OPPO (thay đồng hồ nổi):**
  - **ColorOS 16 (Android 16+):** Ứng dụng hỗ trợ chuẩn `POST_PROMOTED_NOTIFICATIONS` / `Live Updates` của Android 16 nên có thể hiện đếm ngược trực tiếp trên thanh đen **Live Alerts** ở viền camera như app Đồng hồ. Vào *Cài đặt Pomodoro → Tự động → Mở cài đặt* (hoặc *Cài đặt máy → Thông báo & thanh trạng thái → Live Alerts*) và bật cho **Focus**.
  - **ColorOS 14 / 15:** OPPO giới hạn thanh đen Live Alerts hệ thống cho ứng dụng hệ thống và đối tác riêng, nên Focus sẽ hiện thẻ đếm ngược trực tiếp trên **màn hình khóa & thanh thông báo** (kèm nút Tạm dừng / Bỏ qua), hoặc bạn có thể bật **Đồng hồ nổi** và kéo gọn lên sát mép trên màn hình.
- **Bật đồng hồ nổi ngoài màn hình (tùy chọn):** Lần đầu bấm icon đồng hồ nổi ở tab *Tập trung* (hoặc bật *Tự động bật đồng hồ nổi khi chạy*), điện thoại sẽ mở màn hình cấp quyền → bật **"Hiển thị trên các ứng dụng khác"** cho **Focus**.
- **Giữ đồng hồ chạy ổn định khi ẩn app:** Trong *Cài đặt ứng dụng → Focus → Mức sử dụng pin*, nên chọn **"Cho phép hoạt động nền"** để ColorOS không tắt dịch vụ đếm giờ khi bạn chuyển sang app khác.
