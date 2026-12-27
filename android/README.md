# Focus Android (APK cho điện thoại)

Dự án Android gốc (Kotlin + WebView + Foreground Service) để đóng gói Focus thành file **`.apk`** cài trực tiếp lên điện thoại OPPO / Android, hiển thị bộ đếm giờ trực tiếp trên **Live Alerts (ColorOS 16+)** và thông báo đếm ngược màn hình khóa với màu phân biệt **Tập trung** (xanh dương) và **Nghỉ ngơi** (xanh lá).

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
3. Sau khi chạy xong (~2 phút), tải artifact **Focus-APK-1.0.<số_lượt_build>** về máy và cài file `.apk` (`Focus-1.0.<số_lượt_build>-release.apk`) lên điện thoại.

Mỗi lượt build trên GitHub Actions sẽ tự động tăng `versionCode` (theo `github.run_number`) và `versionName` (`1.0.<run_number>`).

### Thiết lập chữ ký cố định cho bản Release (làm 1 lần duy nhất)

Để mọi file APK build sau này có cùng chữ ký số (cài đè trực tiếp không mất dữ liệu local), hãy tạo keystore và thêm 4 secret vào GitHub repo:

1. **Tạo file keystore** (chỉ cần JDK/Java có sẵn `keytool`):
   ```bash
   keytool -genkey -v -keystore focus-release.keystore -alias focus -keyalg RSA -keysize 2048 -validity 10000
   ```
   *(Lưu ý: `*.keystore` đã được thêm vào `.gitignore` — giữ file này an toàn ở máy cá nhân, không commit lên Git).*

2. **Chuyển keystore sang chuỗi Base64**:
   - **Windows (PowerShell):**
     ```powershell
     [Convert]::ToBase64String([IO.File]::ReadAllBytes("focus-release.keystore")) | Set-Clipboard
     ```
     *(Lệnh trên tự copy chuỗi Base64 vào clipboard).*
   - **macOS / Linux:**
     ```bash
     base64 -w 0 focus-release.keystore   # Linux (macOS dùng: base64 -i focus-release.keystore)
     ```

3. **Thêm 4 Repository Secrets** trên GitHub (**Settings → Secrets and variables → Actions → New repository secret**):
   - `ANDROID_KEYSTORE_BASE64`: Chuỗi Base64 vừa copy ở bước 2.
   - `ANDROID_KEYSTORE_PASSWORD`: Mật khẩu keystore bạn vừa nhập (`storePassword`).
   - `ANDROID_KEY_ALIAS`: `focus` (hoặc alias bạn đã đặt).
   - `ANDROID_KEY_PASSWORD`: Mật khẩu key (`keyPassword`, thường giống mật khẩu keystore).

> **Lưu ý khi chuyển từ bản Debug cũ sang bản Release ký cố định đầu tiên:** Chỉ riêng lần đầu tiên này bạn cần gỡ bản Debug cũ trên điện thoại trước khi cài bản Release mới (dữ liệu đã đồng bộ cloud vẫn giữ nguyên). Từ các bản cập nhật sau trở đi, chỉ cần tải APK mới và bấm **Cài đè (Update)** là giữ nguyên toàn bộ dữ liệu.

## 3. Lưu ý trên điện thoại OPPO (ColorOS)

- **Thanh Live Alerts trên OPPO:**
  - **ColorOS 16 (Android 16+):** Ứng dụng hỗ trợ chuẩn `POST_PROMOTED_NOTIFICATIONS` / `Live Updates` + `ProgressStyle` của Android 16, cập nhật trực tiếp **thời gian đếm ngược (`MM:SS`)** trên thanh đen **Live Alerts** kèm màu xanh dương lúc **Tập trung** và xanh lá lúc **Nghỉ ngơi**. Vào *Cài đặt Pomodoro → Tự động → Mở cài đặt* (hoặc *Cài đặt máy → Thông báo & thanh trạng thái → Live Alerts*) và bật cho **Focus**.
  - **ColorOS 14 / 15:** OPPO giới hạn thanh đen Live Alerts hệ thống cho ứng dụng hệ thống và đối tác riêng, nên Focus sẽ hiện thẻ đếm ngược trực tiếp trên **màn hình khóa & thanh thông báo** (kèm nút Tạm dừng / Bỏ qua).
- **Giữ đồng hồ chạy ổn định khi ẩn app:** Trong *Cài đặt ứng dụng → Focus → Mức sử dụng pin*, nên chọn **"Cho phép hoạt động nền"** để ColorOS không tắt dịch vụ đếm giờ khi bạn chuyển sang app khác.
