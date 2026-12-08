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

- **Bật đồng hồ nổi ngoài màn hình:** Lần đầu bấm icon đồng hồ nổi ở tab *Tập trung* (hoặc bật *Tự động bật đồng hồ nổi khi chạy*), điện thoại sẽ mở màn hình cấp quyền → bật **"Hiển thị trên các ứng dụng khác"** cho **Focus**.
- **Giữ đồng hồ chạy ổn định khi ẩn app:** Trong *Cài đặt ứng dụng → Focus → Mức sử dụng pin*, nên chọn **"Cho phép hoạt động nền"** để ColorOS không tắt dịch vụ đếm giờ khi bạn chuyển sang app khác.
- Chạm vào viên đồng hồ nổi để mở lại app, hoặc kéo để di chuyển tới góc bất kỳ.
