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

File cài đặt (`Focus-1.0.0-x64.exe` NSIS) và bản chạy ngay (`portable`) sẽ nằm trong thư mục `desktop/dist/`.
