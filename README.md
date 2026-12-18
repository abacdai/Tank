# Mr Thank — game xe tăng mê cung

Game đấu xe tăng, chơi 1 người với bot, 2 người cùng máy, hoặc **chơi Local/Online nhiều người** qua phòng chơi.

## 1. Chơi Local không cần Internet (Wi-Fi / Hotspot)

Một máy làm "máy chủ", các máy khác cùng Wi-Fi/Hotspot mở trình duyệt để vào chơi.

Yêu cầu: [Node.js](https://nodejs.org) **22.18 trở lên** (chỉ cần mạng ở bước cài đặt lần đầu).

```bash
npm install        # chỉ cần mạng lần đầu
npm run build
npm start          # chạy được cả Windows / macOS / Linux
```

1. Máy chủ in ra dòng `Local Hotspot / LAN URLs: http://192.168.x.x:3000`.
2. Máy chủ mở `http://localhost:3000` → **Chơi Local** → **Tạo Phòng Local** → (tuỳ chọn) **Thêm Bot AI** → **Bắt Đầu Trận Đấu**.
3. Máy khác (cùng Wi-Fi/Hotspot) mở địa chỉ `http://192.168.x.x:3000` hoặc quét mã QR trong phòng → bấm vào phòng, hoặc nhập mã 4 số → **Vào Phòng**.

Nếu máy khác không vào được: tắt tường lửa cho cổng 3000, hoặc đổi cổng bằng biến `PORT` (ví dụ `PORT=4000 npm start`; trên Windows PowerShell: `$env:PORT=4000; npm start`).

Điều khiển: `W A S D` + `Space` (bắn), mũi tên + `Enter`, hoặc joystick cảm ứng trên điện thoại. `Esc` tạm dừng, `M` tắt/bật âm thanh.

## 2. Đưa lên mạng bằng Render

Game cần một **Web Service** chạy Node (có WebSocket), không phải Static Site.

1. Đẩy toàn bộ code lên GitHub (không cần đẩy `node_modules/` và `dist/`, đã có trong `.gitignore`).
2. Vào [render.com](https://render.com) → **New +** → **Web Service** → chọn repo.
3. Điền:
   - **Runtime:** Node
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Environment:** thêm `NODE_VERSION` = `22.18.0` (hoặc để mặc định, Node 24 cũng chạy được)
   - **Instance Type:** Free là đủ để thử
   
   (Hoặc dùng sẵn file `render.yaml` trong repo: **New +** → **Blueprint**.)
4. Bấm **Create Web Service**, đợi build xong. Mở link `https://<tên>.onrender.com`, vào **Chơi Local** → tạo phòng. Gửi link hoặc mã phòng cho bạn bè.

Lưu ý khi dùng Render:

- Gói **Free** tự tắt sau ~15 phút không có ai chơi; lần mở tiếp theo mất khoảng 1 phút để khởi động lại.
- Phòng chơi lưu trong bộ nhớ server: khi server khởi động lại hoặc deploy bản mới, các phòng đang mở sẽ mất.
- Tính năng tự dò phòng qua UDP chỉ hoạt động trong cùng mạng LAN, trên Render không dùng (không ảnh hưởng gì, vẫn tạo/vào phòng bình thường).

## 3. Chạy khi phát triển

```bash
npm install
npm run dev        # http://localhost:3000, tự reload giao diện
npm run lint       # kiểm tra TypeScript
```
