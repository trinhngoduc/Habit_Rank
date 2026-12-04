# Focus Desktop (Windows · Electron)

Ứng dụng Windows bao bọc web **Focus** theo mô hình Remote URL, kèm System Tray và cửa sổ **Đồng hồ nổi** kiểu TickTick (hỗ trợ 2 cỡ Chuẩn `230×126` & Siêu nhỏ `148×54`, tự lưu vị trí, luôn nổi trên cùng).

## 1. Điền URL web Focus của bạn

Mở file `desktop/config.json` và thay `YOUR_DOMAIN_HERE` bằng domain đang deploy web của bạn:

```json
{
  "appUrl": "https://ten-web-cua-ban.web.app/focus/focus.html",
  "widgetUrl": ""
}
```

- Để trống `"widgetUrl"` thì app tự suy ra `<thư-mục-web>/widget.html` (tức `.../focus/widget.html`). Nếu mất mạng hoặc server chưa có `widget.html`, widget tự dùng bản `desktop/widget.html` nội bộ.
- Nếu muốn chạy thử với server cục bộ ở thư mục gốc (`npm run dev`), có thể đặt `appUrl` thành `http://localhost:3000/focus/focus.html` hoặc chạy bằng biến môi trường `FOCUS_URL`.

## 2. Cài đặt & chạy thử trên Windows

```powershell
cd desktop
npm install
npm start
```

## 3. Build ra file `.exe` trên Windows

```powershell
cd desktop
npm run build
```

File cài đặt (`Focus-Setup-1.0.0-x64.exe` NSIS) và bản chạy ngay (`Focus-Portable-1.0.0-x64.exe`) sẽ nằm trong thư mục `desktop/dist/`.

## 4. Nút Cập nhật tích hợp sẵn trong app

- **Trong app:** Thanh bên trái có nút **Cập nhật app** (và trong menu chuột phải của icon khay hệ thống có mục **Làm mới giao diện web** / **Kiểm tra cập nhật...**).
- Khi bấm nút này, app tự xóa cache web & Service Worker cũ (giữ nguyên dữ liệu việc làm và phiên đăng nhập Google) rồi tải lại giao diện Focus + Widget nổi mới nhất từ GitHub Pages.
- Khi dùng bản cài đặt **NSIS `.exe`** phát hành qua **GitHub Releases** (`npm run build -- --publish always` kèm `GH_TOKEN`), app cũng tự kiểm tra và tải bản cập nhật phần vỏ `.exe` mới qua `electron-updater`.

